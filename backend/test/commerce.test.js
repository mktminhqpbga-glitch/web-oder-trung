import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import pg from 'pg';
import { accountId, adminId, confirmationSecret, browser, linkProof, startApp } from './helpers/api.js';

const postgresUrl = process.env.COMMERCE_TEST_DATABASE_URL;

for (const [mode, databaseUrl] of [['memory', ''], ['PostgreSQL', postgresUrl]]) {
  test(`catalog, commerce isolation, inspection returns and payment races (${mode})`, {
    skip: databaseUrl === undefined ? 'Set COMMERCE_TEST_DATABASE_URL to a seeded test database' : false,
    // This end-to-end scenario also checks DB constraints, races and backdated deadlines.
    timeout: databaseUrl ? 90000 : 30000,
  }, async (t) => {
    const { base, previewStarted, releasePreview } = await startApp(t, databaseUrl);
    const owner = browser(base);
    const outsider = browser(base);
    const member = browser(base);
    const operator = browser(base);
    const admin = browser(base);
    const run = randomUUID();
    const sourceUrl = `https://item.taobao.com/item.htm?id=${run}`;
    const product = await owner.post('/api/products/custom-link', { url: sourceUrl });
    assert.equal(product.source_type, 'customer_link');
    assert.equal(product.price_vnd, 104650);
    assert.deepEqual(product.source_chinese_fields, ['title']);
    assert.deepEqual(product.images, ['https://img.alicdn.com/test.jpg']);
    assert.equal(product.image_cn_warnings_json[0].status, 'contains_chinese');
    assert.ok(!(await outsider.get('/api/products')).products.some(({ id }) => id === product.id));
    await outsider.get('/api/products/' + product.id, 404);
    await outsider.post('/api/cart/items', { product_id: product.id, quantity: 1 }, 404);
    await outsider.post('/api/orders', { items: [{ product_id: product.id, quantity: 1 }] }, 404);
    const challenge = (await owner.get('/api/session')).link_challenge;
    assert.notEqual(challenge, (await outsider.get('/api/session')).link_challenge);
    await outsider.post('/api/session/link', linkProof(challenge), 401);
    await owner.post('/api/session/link', linkProof(challenge, Math.floor(Date.now() / 1000) - 1), 401);
    assert.equal((await outsider.get('/api/session')).user_id, null);
    const configPath = '/api/admin/payment-config';
    await outsider.get(configPath, 403);
    const adminChallenge = (await admin.get('/api/session')).link_challenge;
    await admin.post('/api/session/link', linkProof(adminChallenge, undefined, adminId));
    const productConfig = '/api/admin/product-config';
    const catalogUrl = `https://item.taobao.com/item.htm?id=${run}-catalog`;
    await outsider.put(productConfig, { customer_custom_link_enabled: false }, 403);
    await outsider.post('/api/admin/products/import', { url: catalogUrl, publish: true }, 403);
    const inflight = owner.post('/api/products/custom-link', { url: sourceUrl + '-toggle-race' }, 409);
    await previewStarted;
    await admin.put(productConfig, { customer_custom_link_enabled: false });
    releasePreview();
    await inflight;
    assert.deepEqual(await owner.get('/api/products/options'), { customer_custom_link_enabled: false });
    await owner.post('/api/products/crawl', { url: sourceUrl }, 409);
    await owner.get('/api/products/' + product.id, 409);
    await owner.post('/api/cart/items', { product_id: product.id, quantity: 1 }, 409);
    await owner.post('/api/orders', { items: [{ product_id: product.id, quantity: 1 }] }, 409);
    const reviewedCatalog = await admin.post('/api/admin/products/import', { url: catalogUrl, category: 'accessories' });
    assert.equal(reviewedCatalog.is_active, false);
    await outsider.get('/api/products/' + reviewedCatalog.id, 404);
    assert.ok((await admin.get('/api/admin/products?category=accessories')).products.some(({ id }) => id === reviewedCatalog.id));
    const uniqueTitle = `Túi kiểm thử ${run}`;
    await outsider.patch('/api/products/' + reviewedCatalog.id, { is_active: true }, 403);
    await admin.patch('/api/products/' + reviewedCatalog.id, { title_vi: uniqueTitle, price_cny: 32.5, is_active: true });
    const catalog = (await outsider.get(`/api/products?q=${encodeURIComponent(uniqueTitle)}&category=accessories`)).products;
    assert.equal(catalog.length, 1);
    assert.equal(catalog[0].id, reviewedCatalog.id);
    assert.ok(!(await outsider.get(`/api/products?q=${encodeURIComponent(uniqueTitle)}&category=electronics`))
      .products.some(({ id }) => id === reviewedCatalog.id));
    assert.equal((await outsider.get('/api/products?q=%25')).products.length, 0);
    const catalogOrder = await outsider.post('/api/orders', { items: [{ product_id: reviewedCatalog.id, quantity: 1 }] }, 201);
    assert.equal(catalogOrder.items[0].source_type, 'admin_catalog');
    assert.equal(catalogOrder.items[0].unit_price_cny, 32.5);
    const catalogCart = await outsider.post('/api/cart/items', { product_id: reviewedCatalog.id, quantity: 1 });
    await admin.patch('/api/products/' + reviewedCatalog.id, { is_active: false });
    await outsider.get('/api/products/' + reviewedCatalog.id, 404);
    await outsider.post('/api/cart/items', { product_id: reviewedCatalog.id, quantity: 2 }, 404);
    await outsider.post('/api/orders', { items: [{ product_id: reviewedCatalog.id, quantity: 1 }] }, 404);
    await outsider.post('/api/checkout', { cart_id: catalogCart.id }, 404);
    assert.equal((await outsider.get('/api/cart')).id, catalogCart.id);
    await admin.patch('/api/products/' + reviewedCatalog.id, { is_active: true });
    const reopened = await outsider.post('/api/checkout', { cart_id: catalogCart.id }, 201);
    assert.equal(reopened.items[0].source_type, 'admin_catalog');
    await admin.patch('/api/products/' + reviewedCatalog.id, { is_active: false });
    await admin.put(productConfig, { customer_custom_link_enabled: true });
    await owner.post('/api/products/custom-link', { url: catalogUrl }, 404);
    await admin.put(configPath, { bank_transfer: true }, 400);
    await admin.put(configPath, {
      order_prefix: 'TST', order_format: '{seq}-{prefix}', order_padding: 5,
      bank_bin: '970436', bank_name: 'Ngân hàng fixture',
      account_number: '0000000000', account_name: 'TAI KHOAN MAU',
      transfer_content_template: 'DH {order_code}', pay_later: false,
    });

    const line = { product_id: product.id, sku_name: 'Kem', quantity: 2, note: 'Giao buổi sáng' };
    const cart = await owner.post('/api/cart/items', line);
    await admin.put(productConfig, { customer_custom_link_enabled: false });
    await owner.post('/api/checkout', { cart_id: cart.id }, 409);
    assert.equal((await owner.get('/api/cart')).id, cart.id);
    await admin.put(productConfig, { customer_custom_link_enabled: true });
    assert.equal(cart.total_vnd, 219765);
    assert.equal((await outsider.get('/api/cart')).items.length, 0);
    await outsider.patch('/api/cart/items/' + cart.items[0].id, { quantity: 1 }, 404);
    const modified = await owner.patch('/api/cart/items/' + cart.items[0].id, { quantity: 3, note: 'Tạm đổi' });
    assert.equal(modified.items[0].id, cart.items[0].id);
    assert.equal(modified.items[0].quantity, 3);
    await owner.patch('/api/cart/items/' + cart.items[0].id, { quantity: 2, note: line.note });
    await outsider.request('/api/cart/items/' + cart.items[0].id, { method: 'DELETE', status: 404 });
    await outsider.post('/api/checkout', { cart_id: cart.id }, 409);
    await outsider.post('/api/cart/items', { ...line, user_id: accountId }, 403);

    const originalCookie = owner.cookie;
    const sameSession = browser(base, originalCookie);
    const checkout = { method: 'POST', data: { cart_id: cart.id }, status: [200, 201] };
    const results = await Promise.all([owner.request('/api/checkout', checkout), sameSession.request('/api/checkout', checkout)]);
    assert.deepEqual(results.map(({ status }) => status).sort(), [200, 201]);
    const order = results.find(({ status }) => status === 201).body;
    const cached = results.find(({ status }) => status === 200).body;
    assert.equal(cached.id, order.id);
    assert.equal(cached.replayed, true);
    assert.deepEqual(cached.items, order.items);
    assert.equal(order.user_id, null);
    assert.equal(order.items[0].source_type, 'customer_link');
    assert.match(order.order_code, /^\d{5}-TST$/);
    assert.equal(order.items[0].note, line.note);
    assert.equal(order.total_vnd, 219765);
    assert.equal((await owner.get('/api/orders')).length, 1);
    assert.ok(!(await outsider.get('/api/orders')).some(({ id }) => id === order.id));

    const replacement = await owner.post('/api/cart/items', { ...line, quantity: 1 });
    assert.notEqual(replacement.id, cart.id);
    assert.equal((await owner.post('/api/checkout', { cart_id: cart.id })).id, order.id);
    assert.equal((await owner.get('/api/cart')).id, replacement.id);
    await outsider.post('/api/checkout', { cart_id: cart.id }, 409);

    const pay = `/api/orders/${order.id}/payments`;
    const method = `/api/orders/${order.id}/payment-method`;
    const transfers = `/api/orders/${order.id}/transfer-intents`;
    const deposit = { method: 'bank_transfer', amount_vnd: 100000, reference_code: `${run}-deposit` };
    const stale = { method: 'manual', amount_vnd: 150000, reference_code: `${run}-stale` };
    const recipientInput = {
      customer_name: 'Người nhận thử', phone: '090 000 0000', shipping_address: 'Hà Nội',
      copy_phone_to_zalo: true,
    };
    await outsider.post(pay, deposit, 404);
    await owner.post(pay, { ...deposit, method: 'wallet' }, 403);
    await owner.post(pay, { ...deposit, confirmed: true }, 403);
    assert.match((await owner.post(method, { method: 'pay_later' }, 409)).error, /đang tắt/);
    await owner.post(transfers, { amount_vnd: 100000 }, 409);
    await admin.put(configPath, { pay_later: true, bank_transfer: true });
    assert.deepEqual(await owner.get('/api/payment-options'), { pay_later: true, bank_transfer: true });
    assert.match((await owner.post(method, { method: 'pay_later' }, 409)).error, /người nhận/);
    assert.match((await owner.post(transfers, { amount_vnd: 100000 }, 409)).error, /người nhận/);
    await owner.put('/api/recipient', { ...recipientInput, phone: 'bad' }, 400);
    const profile = (await owner.put('/api/recipient', recipientInput)).recipient;
    assert.equal(profile.zalo_phone, '0900000000');
    assert.equal((await outsider.get('/api/recipient')).recipient, null);
    const later = (await owner.post(method, { method: 'pay_later' })).order;
    assert.equal(later.payment_method_selected, 'pay_later');
    assert.equal(later.customer_name, recipientInput.customer_name);
    assert.equal((await owner.get(transfers)).intents.length, 0);
    await owner.put('/api/recipient', { ...recipientInput, customer_name: 'Đổi hồ sơ' });
    assert.equal((await owner.post(pay, stale, 201)).payment.status, 'pending');
    await owner.post(pay, deposit, 409);
    await owner.post(transfers, { amount_vnd: 0 }, 400);
    await owner.post(transfers, { amount_vnd: 219766 }, 409);
    const intents = await Promise.all([
      owner.request(method, { method: 'POST', data: { method: 'bank_transfer', amount_vnd: 100000 }, status: [200, 201] }),
      sameSession.request(transfers, { method: 'POST', data: { amount_vnd: 100000 }, status: [200, 201] }),
    ]);
    assert.deepEqual(intents.map(({ status }) => status).sort(), [200, 201]);
    const transfer = intents[0].body.intent;
    assert.equal(intents[1].body.intent.id, transfer.id);
    assert.equal(transfer.order_code, order.order_code);
    assert.equal(transfer.transfer_content, `DH ${order.order_code}`);
    assert.equal(Date.parse(transfer.expires_at) - Date.parse(transfer.created_at), 43200000);
    assert.equal(transfer.bank_info.account_number, '0000000000');
    assert.match(transfer.qr_payload, /^00020101021238/);
    assert.match(transfer.qr_payload, /5406100000/);
    assert.match(transfer.qr_payload, /6304[\dA-F]{4}$/);
    const report = `${transfers}/${transfer.id}/report`;
    const reconcile = `${transfers}/${transfer.id}/reconcile`;
    await outsider.get(transfers, 404);
    await outsider.post(report, {}, 404);
    const confirmation = { action: 'confirm', reference_code: deposit.reference_code, amount_vnd: 100000 };
    await owner.post(reconcile, confirmation, 403);
    await operator.post(reconcile, confirmation, 409, confirmationSecret);
    await operator.post(pay, { ...stale, confirmed: true }, 409, confirmationSecret);
    await admin.put(configPath, { bank_transfer: false, account_name: 'TAI KHOAN MOI' });
    await owner.post(transfers, { amount_vnd: 100000 }, 409);
    assert.equal((await owner.get(transfers)).intents[0].bank_info.account_name, 'TAI KHOAN MAU');
    const reported = (await owner.post(report, {})).intent;
    assert.equal(reported.status, 'pending_verification');
    assert.ok(reported.reported_at);
    assert.equal((await owner.post(report, {})).replayed, true);
    const awaiting = (await owner.get('/api/orders')).find(({ id }) => id === order.id);
    assert.equal(awaiting.transfer_status, 'pending_verification');
    assert.equal(awaiting.paid_amount_vnd, 0);
    assert.equal(awaiting.customer_name, recipientInput.customer_name);
    await operator.post(reconcile, { ...confirmation, amount_vnd: 99999 }, 409, confirmationSecret);
    const receipts = await Promise.all([
      operator.post(reconcile, confirmation, 200, confirmationSecret),
      operator.post(reconcile, confirmation, 200, confirmationSecret),
    ]);
    assert.equal(receipts.filter(({ replayed }) => replayed).length, 1);
    for (const receipt of receipts) {
      assert.equal(receipt.intent.status, 'confirmed');
      assert.equal(receipt.intent.payment_id, receipts[0].intent.payment_id);
      assert.equal(receipt.order.payment_status, 'partial');
      assert.equal(receipt.order.paid_amount_vnd, 100000);
    }
    await operator.post(pay, { ...stale, confirmed: true }, 409, confirmationSecret);
    await operator.post(reconcile, { ...confirmation, reference_code: `${run}-wrong` }, 409, confirmationSecret);
    await owner.post(pay, { ...deposit, method: 'manual' }, 409);
    const final = await operator.post(pay, {
      method: 'manual', amount_vnd: 119765, reference_code: `${run}-rest`, confirmed: true,
    }, 200, confirmationSecret);
    assert.equal(final.order.payment_status, 'paid');
    assert.equal(final.order.remaining_amount_vnd, 0);

    const track = `/api/orders/${order.id}`;
    const adminOrder = `/api/admin/orders/${order.id}`;
    const detail = await owner.get(track);
    assert.equal(detail.fulfillment_status, 'pending');
    assert.equal(detail.warranty_status, 'not_started');
    assert.equal(detail.items[0].id, order.items[0].id);
    await outsider.get(track, 404);
    await outsider.get(detail.inspection_qr.payload, 404);
    assert.equal((await owner.get(detail.inspection_qr.payload)).checklist[0].sku_name, 'Kem');
    await owner.post(track + '/warranty/activate', {}, 409);
    await outsider.patch(adminOrder + '/fulfillment', { fulfillment_status: 'ordered' }, 403);
    await admin.patch(adminOrder + '/fulfillment', { fulfillment_status: 'delivered' }, 409);
    for (const fulfillment_status of ['ordered', 'shipping', 'delivered']) {
      assert.equal((await admin.patch(adminOrder + '/fulfillment', { fulfillment_status })).fulfillment_status,
        fulfillment_status);
    }
    const checklist = [
      { order_item_id: detail.items[0].id, quantity: 1, status: 'passed' },
      { order_item_id: detail.items[0].id, quantity: 1, status: 'issue', issue_type: 'Đường may lỗi', note: 'Chỉ bị bung' },
    ];
    await owner.post(track + '/inspection', { checklist_items: [...checklist, checklist[0]] }, 400);
    await outsider.post(track + '/inspection', { checklist_items: checklist }, 404);
    const inspected = await owner.post(track + '/inspection', { checklist_items: checklist }, 201);
    assert.equal(inspected.report.has_issue, true);
    assert.equal(inspected.report.checklist_items_json[1].issue_type, 'Đường may lỗi');
    assert.equal(inspected.warranty.remaining_days, 15);
    assert.equal(Date.parse(inspected.warranty.warranty_expires_at) - Date.parse(inspected.warranty.warranty_started_at),
      15 * 86400000);
    const activation = await owner.post(track + '/warranty/activate', {});
    assert.equal(activation.warranty_started_at, inspected.warranty.warranty_started_at);
    await outsider.get('/api/admin/inspections', 403);
    assert.ok((await admin.get('/api/admin/inspections')).reports.some(({ id }) => id === inspected.report.id));
    const reviewed = await admin.patch(`/api/admin/inspections/${inspected.report.id}`, { admin_note: 'Đã kiểm tra' });
    assert.ok(reviewed.report.admin_reviewed_at);
    assert.equal((await owner.get(track + '/inspection')).reports[0].admin_note, 'Đã kiểm tra');

    const returned = { inspection_report_id: inspected.report.id, inspection_item_index: 1, quantity: 1 };
    await outsider.post(track + '/returns', returned, 404);
    await owner.post(track + '/returns', { ...returned, inspection_item_index: 0 }, 400);
    const linkedReturns = await Promise.all([
      owner.request(track + '/returns', { method: 'POST', data: returned, status: [200, 201] }),
      sameSession.request(track + '/returns', { method: 'POST', data: returned, status: [200, 201] }),
    ]);
    assert.deepEqual(linkedReturns.map(({ status }) => status).sort(), [200, 201]);
    const request = linkedReturns[0].body.return_request;
    assert.equal(linkedReturns[1].body.return_request.id, request.id);
    assert.equal(request.order_item_id, detail.items[0].id);
    assert.equal(request.reason, 'Đường may lỗi. Chỉ bị bung');
    await owner.post(track + '/returns', { ...returned, quantity: 2 }, 409);
    assert.ok((await admin.get('/api/admin/returns')).returns.some(({ id }) => id === request.id));
    const adminReturn = `${adminOrder}/returns/${request.id}`;
    await admin.patch(adminReturn, { status: 'approved', admin_note: 'Đã nhận hàng trả' });
    const refund = {
      payment_id: receipts[0].intent.payment_id, amount_vnd: 50000,
      reference_code: `${run}-bank-refund`, confirmed: true,
    };
    await admin.post(adminReturn + '/refunds', { ...refund, amount_vnd: 100001 }, 409);
    await admin.post(adminReturn + '/refunds', { ...refund, confirmed: false }, 400);
    const refunded = await Promise.all([
      admin.request(adminReturn + '/refunds', { method: 'POST', data: refund, status: [200, 201] }),
      admin.request(adminReturn + '/refunds', { method: 'POST', data: refund, status: [200, 201] }),
    ]);
    assert.deepEqual(refunded.map(({ status }) => status).sort(), [200, 201]);
    assert.equal(refunded[0].body.refund.id, refunded[1].body.refund.id);
    const returnList = await owner.get(track + '/returns');
    assert.equal(returnList.returns[0].status, 'refunded');
    assert.equal(returnList.refunds.length, 1);
    assert.equal(returnList.refunds[0].inspection_report_id, inspected.report.id);
    assert.equal(returnList.refunds[0].inspection_item_index, 1);
    assert.equal((await owner.get(track)).net_paid_amount_vnd, 169765);

    const memberChallenge = (await member.get('/api/session')).link_challenge;
    await member.post('/api/session/link', linkProof(memberChallenge));
    await member.put('/api/recipient', recipientInput);
    await member.get('/api/products/' + product.id, 404);
    const retained = await owner.post('/api/products/custom-link', { url: sourceUrl + '-retain' });
    await member.post('/api/products/custom-link', { url: sourceUrl });
    const accountCart = await member.post('/api/cart/items', { ...line, quantity: 2 });
    const linked = await owner.post('/api/session/link', linkProof(challenge));
    assert.equal(linked.cart.id, accountCart.id);
    assert.equal(linked.cart.items.find((item) => item.product_id === product.id).quantity, 3);
    assert.equal((await sameSession.get('/api/session')).user_id, null);
    assert.equal((await sameSession.get('/api/cart')).items.length, 0);
    assert.equal((await member.get('/api/products/' + retained.id)).id, retained.id);
    await sameSession.get('/api/products/' + retained.id, 404);
    const spoofed = browser(base, owner.cookie.replace(accountId, '00000000-0000-4000-8000-000000000002'));
    assert.equal((await spoofed.get('/api/session')).user_id, null);

    const orderSpec = { items: [{ product_id: product.id, quantity: 8 }] };
    const [left, right] = await Promise.all([
      owner.post('/api/orders', orderSpec, 201), member.post('/api/orders', orderSpec, 201),
    ]);
    await owner.post(`/api/orders/${left.id}/payment-method`, { method: 'pay_later' });
    await member.post(`/api/orders/${right.id}/payment-method`, { method: 'pay_later' });
    assert.equal(left.user_id, accountId);
    assert.ok((await member.get('/api/orders')).some(({ id }) => id === left.id));
    assert.ok(!(await sameSession.get('/api/orders')).some(({ id }) => id === left.id));

    const wallet = { method: 'wallet', amount_vnd: 100000, reference_code: `${run}-wallet` };
    const debit = { method: 'POST', data: wallet, status: [200, 201] };
    const duplicate = await Promise.all([
      owner.request(`/api/orders/${left.id}/payments`, debit),
      member.request(`/api/orders/${left.id}/payments`, debit),
    ]);
    assert.deepEqual(duplicate.map(({ status }) => status).sort(), [200, 201]);
    assert.equal(duplicate.find(({ status }) => status === 201).body.wallet_balance_vnd, 400000);
    await member.post(`/api/orders/${right.id}/payments`, wallet, 409);

    const competing = [left, right].map((current, index) => owner.request(`/api/orders/${current.id}/payments`, {
      method: 'POST', status: [201, 409], data: {
        method: 'wallet', amount_vnd: 350000, reference_code: `${run}-race-${index}`,
      },
    }));
    const outcome = await Promise.all(competing);
    assert.deepEqual(outcome.map(({ status }) => status).sort(), [201, 409]);
    assert.match(outcome.find(({ status }) => status === 409).body.error, /Số dư ví/);
    assert.equal(outcome.find(({ status }) => status === 201).body.wallet_balance_vnd, 50000);
    const orders = await owner.get('/api/orders');
    const accountPayments = orders.filter(({ id }) => [left.id, right.id].includes(id));
    assert.equal(accountPayments.reduce((total, row) => total + row.paid_amount_vnd, 0), 450000);

    await admin.put(configPath, { bank_transfer: true });
    const leftPath = `/api/orders/${left.id}`;
    const open = (await owner.post(leftPath + '/transfer-intents', { amount_vnd: 1000 }, 201)).intent;
    const openPath = `${leftPath}/transfer-intents/${open.id}`;
    await outsider.post(openPath + '/cancel', {}, 404);
    assert.equal((await owner.post(openPath + '/cancel', {})).intent.status, 'cancelled');
    assert.equal((await owner.post(openPath + '/cancel', {})).replayed, true);
    const replacementTransfer = (await owner.post(leftPath + '/transfer-intents', { amount_vnd: 1000 }, 201)).intent;
    assert.notEqual(replacementTransfer.id, open.id);
    assert.equal(Date.parse(replacementTransfer.expires_at) - Date.parse(replacementTransfer.created_at), 43200000);
    await owner.post(`${leftPath}/transfer-intents/${replacementTransfer.id}/cancel`, {});

    const actual = (await owner.post(leftPath + '/payments', {
      method: 'manual', amount_vnd: 10000, reference_code: `${run}-received`,
    }, 201)).payment;
    const actualPath = `/api/admin/orders/${left.id}/payments/${actual.id}/confirm`;
    await outsider.post(actualPath, { amount_vnd: 10000, confirmed: true }, 403);
    await admin.post(actualPath, { amount_vnd: 1, confirmed: true }, 409);
    assert.equal((await admin.post(actualPath, { amount_vnd: 10000, confirmed: true })).payment.status, 'completed');
    assert.equal((await admin.post(actualPath, { amount_vnd: 10000, confirmed: true })).replayed, true);

    await outsider.post('/api/drafts/process-batch', { limit: 20 }, 403);
    const draft = (await admin.post('/api/drafts/scan-and-queue', { items: [{
      url: `https://item.taobao.com/item.htm?id=${run}-draft`,
      title_cn: '未识别的测试商品', price_cny: 19.9,
    }] }, 201)).drafts[0];
    let draftResult;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const batch = await admin.post('/api/drafts/process-batch', { limit: 20 });
      draftResult = batch.results.find(({ id }) => id === draft.id);
    }
    assert.equal(draftResult.attempt_count, 3);
    assert.equal(draftResult.error_code, 'MAX_RETRIES_EXCEEDED');
    assert.ok((await admin.get('/api/drafts?status=failed')).drafts.some(({ id }) => id === draft.id));
    await outsider.post(`/api/drafts/${draft.id}/retry`, {}, 403);
    const reset = await admin.post(`/api/drafts/${draft.id}/retry`, {});
    assert.deepEqual(reset, { id: draft.id, draft_status: 'pending_draft', attempt_count: 0 });
    const next = (await admin.post('/api/drafts/process-batch', { limit: 20 })).results.find(({ id }) => id === draft.id);
    assert.equal(next.attempt_count, 1);
    assert.equal(next.draft_status, 'retry_queued');
    const localized = (await admin.post('/api/drafts/scan-and-queue', { items: [{
      product_id: retained.id, title_cn: '自动发布测试', images: [],
    }] }, 201)).drafts[0];
    const published = (await admin.post('/api/drafts/process-batch', { limit: 20 })).results
      .find(({ id }) => id === localized.id);
    assert.equal(published.draft_status, 'published');
    const translated = await member.get('/api/products/' + retained.id);
    assert.equal(translated.title_vi, 'Bản dịch tự động');
    assert.equal(translated.source_type, 'customer_link');
    await outsider.get('/api/products/' + retained.id, 404);

    if (databaseUrl) {
      const database = new pg.Client({ connectionString: databaseUrl });
      await database.connect();
      t.after(() => database.end());
      const { rows: [state] } = await database.query(
        `SELECT (SELECT count(*) FROM orders WHERE cart_id = $1) AS checkouts,
                (SELECT status FROM carts WHERE id = $2) AS guest_cart,
                (SELECT wallet_balance FROM users WHERE id = $3) AS balance,
                (SELECT count(*) FROM payments WHERE method = 'wallet' AND order_id IN ($4, $5)) AS debits,
                (SELECT status FROM payments WHERE reference_code = $6) AS stale_payment`,
        [cart.id, replacement.id, accountId, left.id, right.id, stale.reference_code],
      );
      assert.deepEqual(state, {
        checkouts: '1', guest_cart: 'merged', balance: '50000', debits: '2', stale_payment: 'pending',
      });
      await assert.rejects(database.query(
        "UPDATE orders SET payment_status = 'paid', paid_amount_vnd = total_vnd - 1 WHERE id = $1", [order.id],
      ), { code: '23514', constraint: 'orders_payment_status_amount_check' });
      await assert.rejects(database.query(
        `INSERT INTO payments (order_id, method, amount_vnd, reference_code)
         VALUES ($1, 'wallet', 1, $2)`, [order.id, `${run}-no-wallet-user`],
      ), { code: '23514', constraint: 'payments_wallet_user_check' });

      await admin.put(configPath, { bank_transfer: true });
      await outsider.put('/api/recipient', recipientInput);
      await outsider.post('/api/products/custom-link', { url: sourceUrl });
      const expiringOrder = await outsider.post('/api/orders', orderSpec, 201);
      const expiringPath = `/api/orders/${expiringOrder.id}/transfer-intents`;
      const beforeDeadline = (await outsider.post(expiringPath, {} , 201)).intent;
      assert.equal(beforeDeadline.amount_vnd, expiringOrder.total_vnd);
      const backdate = (intent) => database.query(
        `WITH fixture AS (SELECT clock_timestamp() AS ts)
         UPDATE transfer_intents SET
           created_at = fixture.ts - interval '13 hours', expires_at = fixture.ts - interval '1 hour',
           reported_at = CASE WHEN reported_at IS NOT NULL THEN fixture.ts - interval '2 hours' END
         FROM fixture WHERE id = $1`,
        [intent.id],
      );
      await backdate(beforeDeadline);
      const expiredOrder = (await outsider.get('/api/orders')).find(({ id }) => id === expiringOrder.id);
      assert.equal(expiredOrder.transfer_status, 'expired');
      await outsider.post(`${expiringPath}/${beforeDeadline.id}/report`, {}, 409);
      const recreated = (await outsider.post(expiringPath, { amount_vnd: 10000 }, 201)).intent;
      assert.notEqual(recreated.id, beforeDeadline.id);
      assert.equal(recreated.order_code, beforeDeadline.order_code);
      assert.equal(Date.parse(recreated.expires_at) - Date.parse(recreated.created_at), 43200000);
      assert.equal(recreated.bank_info.account_name, 'TAI KHOAN MOI');
      const recreatedPath = `${expiringPath}/${recreated.id}`;
      await outsider.post(`${recreatedPath}/report`, {});
      await backdate(recreated);
      assert.equal((await outsider.get(expiringPath)).intents.find(({ id }) => id === recreated.id).status,
        'pending_verification');
      const afterDeadline = await operator.post(`${recreatedPath}/reconcile`, {
        action: 'confirm', reference_code: `${run}-deadline`, amount_vnd: 10000,
      }, 200, confirmationSecret);
      assert.equal(afterDeadline.order.paid_amount_vnd, 10000);
      const cancellable = (await outsider.post(expiringPath, { amount_vnd: 12000 }, 201)).intent;
      assert.equal((await operator.post(`${expiringPath}/${cancellable.id}/reconcile`, {
        action: 'cancel',
      }, 200, confirmationSecret)).intent.status, 'cancelled');

      await database.query(
        `WITH fixture AS (SELECT clock_timestamp() AS ts)
         UPDATE orders SET warranty_started_at = fixture.ts - interval '361 hours',
           warranty_expires_at = fixture.ts - interval '1 hour' FROM fixture WHERE id = $1`, [order.id],
      );
      const expiredWarranty = await sameSession.get(track + '/warranty');
      assert.equal(expiredWarranty.warranty_status, 'expired');
      assert.equal(expiredWarranty.remaining_seconds, 0);
      assert.equal((await sameSession.post(track + '/warranty/activate', {})).warranty_started_at,
        expiredWarranty.warranty_started_at);
    }

    for (const fulfillment_status of ['ordered', 'shipping', 'delivered']) {
      await admin.patch(`/api/admin/orders/${left.id}/fulfillment`, { fulfillment_status });
    }
    const deliveredWalletOrder = await member.get(leftPath);
    await member.post(leftPath + '/returns', returned, 404);
    const walletInspection = (await member.post(leftPath + '/inspection', { checklist_items: [{
      order_item_id: deliveredWalletOrder.items[0].id, quantity: 1, status: 'issue', issue_type: 'Lỗi mẫu trả bằng ví',
    }] }, 201)).report;
    const walletReturn = (await member.post(leftPath + '/returns', {
      inspection_report_id: walletInspection.id, inspection_item_index: 0,
    }, 201)).return_request;
    assert.equal(walletReturn.inspection_report_id, walletInspection.id);
    const walletAdmin = `/api/admin/orders/${left.id}/returns/${walletReturn.id}`;
    await admin.patch(walletAdmin, { status: 'approved' });
    const walletPayment = (await member.get(leftPath + '/payments')).payments.find((row) => row.reference_code === wallet.reference_code);
    const walletOption=(await admin.get(walletAdmin+'/refund-options')).options.find((row) => row.payment_id===walletPayment.id);
    assert.equal(walletOption.method,'wallet');
    assert.ok(walletOption.refundable_amount_vnd>=20000);
    const refundInput = {
      payment_id: walletPayment.id, amount_vnd: 20000, reference_code: `${run}-wallet-refund`,
    };
    await admin.post(walletAdmin + '/refunds', { ...refundInput, amount_vnd: 100001 }, 409);
    const refundCalls = await Promise.all([
      admin.request(walletAdmin + '/refunds', { method: 'POST', data: refundInput, status: [200, 201] }),
      admin.request(walletAdmin + '/refunds', { method: 'POST', data: refundInput, status: [200, 201] }),
    ]);
    assert.deepEqual(refundCalls.map(({ status }) => status).sort(), [200, 201]);
    assert.equal(refundCalls[0].body.refund.id, refundCalls[1].body.refund.id);
    const walletRefund = refundCalls[0].body;
    assert.equal(walletRefund.refund.method, 'wallet');
    assert.equal(walletRefund.refund.amount_vnd, 20000);
    assert.equal(walletRefund.refund.inspection_report_id, walletInspection.id);
    assert.equal((await admin.get(walletAdmin+'/refund-options')).blocked_code,'RETURN_ALREADY_REFUNDED');
    await admin.post(walletAdmin + '/refunds', { ...refundInput, reference_code: `${run}-refund-again` }, 409);
    await member.post(leftPath + '/payments', {
      method: 'wallet', amount_vnd: 1, reference_code: `${run}-after-refund`,
    }, 409);
    const spend = await member.post(`/api/orders/${right.id}/payments`, {
      method: 'wallet', amount_vnd: 70000, reference_code: `${run}-wallet-refund-balance`,
    }, 201);
    assert.equal(spend.wallet_balance_vnd, 0);
  });
}
