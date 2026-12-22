import { testPhoto } from './helpers/photo.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import pg from 'pg';

import { accountId, adminId, browser, linkProof, startApp } from './helpers/api.js';

for (const [mode, databaseUrl] of [['memory', ''], ['PostgreSQL 16', process.env.INTEGRITY_TEST_DATABASE_URL]]) {
  test(`cross-service integrity (${mode})`, {
    skip: databaseUrl === undefined ? 'Set INTEGRITY_TEST_DATABASE_URL to a separate seeded test database' : false,
    timeout: 30000,
  }, async (t) => {
    const { base } = await startApp(t, databaseUrl);
    const admin = browser(base);
    const customer = browser(base);
    const outsider = browser(base);
    const run = randomUUID();
    await admin.post('/api/session/link', linkProof((await admin.get('/api/session')).link_challenge, undefined, adminId));
    const database = databaseUrl ? new pg.Client({ connectionString: databaseUrl }) : null;
    if (database) {
      await database.connect();
      t.after(() => database.end());
    }
    let product, order, receipt, intent, report, request, refundId, cartItemId;
    const recipient = { customer_name: 'Khách kiểm thử', phone: '090 123 4567', shipping_address: 'Hà Nội', copy_phone_to_zalo: true };
    const orderPath = () => '/api/orders/' + order.id;
    const adminPath = () => '/api/admin/orders/' + order.id;
    const audit = (id) => admin.get(`/api/admin/orders/${id}/reconciliation`);

    await t.test('categories, contact, strict pagination and unchanged HTML serving', async () => {
      const html = await fetch(base + '/');
      assert.equal(html.status, 200);
      assert.match(html.headers.get('content-type'), /text\/html/);
      assert.match(await html.text(), /<html/);
      const slug = 'test_' + run.replaceAll('-', '').slice(0, 20);
      await outsider.post('/api/admin/categories', { slug, name: 'Không hợp lệ' }, 403);
      await admin.post('/api/admin/categories', { slug, name: 'Danh mục kiểm thử' });
      await admin.post('/api/admin/categories', { slug, name: 'Trùng mã' }, 409);
      await admin.patch('/api/admin/categories/general', { is_active: false }, 400);
      await admin.patch('/api/admin/categories/' + slug, { is_active: false });
      assert.ok(!(await customer.get('/api/shop-info')).categories.some((row) => row.slug === slug));
      await customer.post('/api/products/custom-link', { url: `https://item.taobao.com/item.htm?id=${run}-hidden-category`, category: slug }, 400);
      await admin.patch('/api/admin/categories/' + slug, { is_active: true });
      await admin.put('/api/admin/shop-info', { name: 'Shop kiểm thử', phone: '0901234567', zalo: '0901234567', email: 'shop@example.test' });
      assert.equal((await customer.get('/api/shop-info')).contact.email, 'shop@example.test');
      await admin.put('/api/admin/shop-info', { email: 'invalid-email' }, 400);
      assert.equal((await customer.get('/api/shop-info')).contact.email, 'shop@example.test');
      for (const path of ['/api/admin/orders', '/api/admin/chats', '/api/products']) {
        for (const query of ['offset=1e1', 'offset=', 'offset=0&offset=1', 'offset=2147483648']) {
          await admin.get(`${path}?${query}`, 400);
        }
      }
      product = await admin.post('/api/admin/products/import', {
        url: `https://item.taobao.com/item.htm?id=${run}-catalog`, category: slug, publish: true,
      });
      assert.equal(product.category, slug);
      assert.equal(product.images[0], 'https://img.alicdn.com/test.jpg');
      assert.equal(product.image_cn_warnings_json[0].status, 'contains_chinese');
      assert.equal((await customer.get(`/api/products?category=${slug}`)).products[0].id, product.id);
    });

    await t.test('customer account claims guest order and profile, logout revokes session, login restores cart', async () => {
      const client = browser(base);
      const creds = {login:'user-'+run.slice(0,10), password:randomUUID()};
      const guest = await client.post('/api/orders',{items:[{product_id:product.id, quantity:1}]},201);
      await client.put('/api/recipient',recipient);
      await client.post('/api/cart/items',{product_id:product.id,quantity:2});
      await client.post('/api/account/register',{...creds,password:'short'},400);
      const result = await client.post('/api/account/register',{...creds,role:'admin',wallet_balance:1000},201);
      assert.equal(result.cart.items[0].quantity,2);
      const signedIn = await client.get('/api/session');
      assert.equal(signedIn.role,'customer');
      assert.equal(signedIn.wallet_balance_vnd,0);
      assert.equal(signedIn.login,creds.login);
      assert.equal(signedIn.password_hash,undefined);
      await client.get('/api/admin/orders',403);
      const old = browser(base,client.cookie);
      await client.post('/api/account/logout',{});
      await old.get('/api/orders/'+guest.id,404);
      assert.equal((await client.get('/api/cart')).items.length,0);
      await client.post('/api/account/register',creds,409);
      await client.post('/api/account/login',{...creds,password:randomUUID()},401);
      await client.post('/api/account/login',{...creds,login:creds.login.toUpperCase()});
      assert.equal((await client.get('/api/orders/'+guest.id)).user_id,result.user_id);
      assert.equal((await client.get('/api/recipient')).recipient.customer_name,recipient.customer_name);
      assert.equal((await client.get('/api/cart')).items[0].quantity,2);
    });

    await t.test('checkout reads server prices and preserves snapshots after later edits', async () => {
      const cart = await customer.post('/api/cart/items', { product_id: product.id, quantity: 2, unit_price_cny: 0, total_vnd: 1 });
      assert.equal(cart.items[0].unit_price_cny, 29.9);
      await admin.patch('/api/products/' + product.id, { price_cny: 34.12 });
      const attempts = await Promise.all([1, 2].map(() => customer.request('/api/checkout', {
        method: 'POST', data: { cart_id: cart.id, exchange_rate: 1, service_fee: 0 }, status: [200, 201],
      })));
      assert.deepEqual(attempts.map((row) => row.status).sort(), [200, 201]);
      order = attempts[0].body;
      assert.equal(attempts[1].body.id, order.id);
      assert.equal(order.total_cny, 68.24);
      assert.equal(order.total_vnd, 250782);
      assert.equal(order.exchange_rate, 3500);
      await admin.patch('/api/products/' + product.id, { price_cny: 99 });
      assert.equal((await customer.get(orderPath())).items[0].unit_price_cny, 34.12);
      assert.equal((await audit(order.id)).consistent, true);
      await outsider.get(orderPath(), 404);
      await outsider.get(order.inspection_qr.path, 404);
      await customer.get(adminPath() + '/reconciliation', 403);
    });

    await t.test('crawler errors leave no product; OCR distinguishes detected Chinese from unreadable images', async () => {
      const before = (await admin.get('/api/admin/products')).products.length;
      await admin.post('/api/admin/products/import', { url: `https://item.taobao.com/item.htm?id=${run}-crawler-failure` }, 502);
      assert.equal((await admin.get('/api/admin/products')).products.length, before);
      const preview = await customer.post('/api/products/custom-link', {
        url: `https://item.taobao.com/item.htm?id=${run}-unreadable-image`,
      });
      assert.equal(preview.fallback_used, true);
      assert.deepEqual(preview.image_cn_warnings_json.map((row) => row.status), ['contains_chinese', 'needs_review']);
      assert.equal(preview.image_cn_warnings_json[1].reason, 'IMAGE_UNREADABLE');
      await outsider.get('/api/products/' + preview.id, 404);
    });

    await t.test('recipient copy, required fields, payment toggles and frozen address', async () => {
      await customer.post(orderPath() + '/payment-method', { method: 'pay_later' }, 409);
      await customer.put('/api/recipient', { ...recipient, shipping_address: '' }, 400);
      const saved = await customer.put('/api/recipient', recipient);
      assert.equal(saved.recipient.zalo_phone, '0901234567');
      await admin.put('/api/admin/payment-config', { pay_later: false });
      await customer.post(orderPath() + '/payment-method', { method: 'pay_later' }, 409);
      await customer.post(orderPath() + '/transfer-intents', {}, 409);
      await admin.put('/api/admin/payment-config', { pay_later: true });
      const selected = await customer.post(orderPath() + '/payment-method', { method: 'pay_later' });
      assert.equal(selected.order.customer_name, recipient.customer_name);
      await customer.put('/api/recipient', { ...recipient, shipping_address: 'Địa chỉ mới' });
      assert.equal((await customer.get(orderPath())).shipping_address, 'Hà Nội');
      await admin.put('/api/admin/payment-config', {
        bank_transfer: true, bank_bin: '970436', bank_name: 'Ngân hàng mẫu',
        account_number: '0000000000', account_name: 'CHU TAI KHOAN',
      });
    });

    await t.test('transfer report reserves money without collecting; only Admin reconciles', async () => {
      const transfers = orderPath() + '/transfer-intents';
      intent = (await customer.post(transfers, { amount_vnd: 10000 }, 201)).intent;
      assert.equal(Date.parse(intent.expires_at) - Date.parse(intent.created_at), 43200000);
      await customer.post(transfers, { amount_vnd: 10001 }, 409);
      await customer.post(`${transfers}/${intent.id}/report`, {});
      assert.equal((await customer.get(orderPath())).paid_amount_vnd, 0);
      const waiting = await audit(order.id);
      assert.equal(waiting.consistent, true);
      assert.equal(waiting.totals.collected_vnd, 0);
      const reconciliation = `${adminPath()}/transfer-intents/${intent.id}/reconcile`;
      const input = { action: 'confirm', amount_vnd: 10000, reference_code: run + '-receipt' };
      await outsider.post(reconciliation, input, 403);
      await admin.post(reconciliation, { ...input, amount_vnd: 10001 }, 409);
      const calls = await Promise.all([admin.post(reconciliation, input), admin.post(reconciliation, input)]);
      assert.equal(calls.filter((row) => row.replayed).length, 1);
      receipt = calls[0].intent.payment_id;
      assert.equal((await customer.get(orderPath())).paid_amount_vnd, 10000);
      assert.equal((await audit(order.id)).totals.collected_vnd, 10000);
    });

    await t.test('QR issues, repeat warranty activation, return caps and refund ledger agree', async () => {
      for (const fulfillment_status of ['ordered', 'shipping', 'delivered']) {
        await admin.patch(adminPath() + '/fulfillment', { fulfillment_status });
      }
      const items = (await customer.get(orderPath())).items;
      const inspected = await customer.post(orderPath() + '/inspection', { checklist_items: [{
        order_item_id: items[0].id, quantity: 1, status: 'issue', photo: testPhoto, issue_type: 'Lỗi mẫu kiểm thử',
      }, { order_item_id: items[0].id, quantity: 1, status: 'passed' }] }, 201);
      report = inspected.report;
      const again = await customer.post(orderPath() + '/warranty/activate', {});
      assert.equal(again.warranty_started_at, inspected.warranty.warranty_started_at);
      assert.equal(Date.parse(again.warranty_expires_at) - Date.parse(again.warranty_started_at), 1296000000);
      const linked = { inspection_report_id: report.id, inspection_item_index: 0 };
      await outsider.post(orderPath() + '/returns', linked, 404);
      await customer.post(orderPath() + '/returns', { ...linked, quantity: 2 }, 409);
      await customer.post(orderPath() + '/returns', { ...linked, inspection_item_index: 1 }, 400);
      const calls = await Promise.all([1, 2].map(() => customer.request(orderPath() + '/returns', {
        method: 'POST', data: linked, status: [200, 201],
      })));
      assert.deepEqual(calls.map((row) => row.status).sort(), [200, 201]);
      request = calls[0].body.return_request;
      const review = `${adminPath()}/returns/${request.id}`;
      await admin.patch(review, { status: 'approved' });
      const refund = { payment_id: receipt, amount_vnd: 10000, reference_code: run + '-refund', confirmed: true };
      await admin.post(review + '/refunds', { ...refund, amount_vnd: 10001 }, 409);
      const refunds = await Promise.all([1, 2].map(() => admin.request(review + '/refunds', {
        method: 'POST', data: refund, status: [200, 201],
      })));
      assert.deepEqual(refunds.map((row) => row.status).sort(), [200, 201]);
      assert.equal(refunds[0].body.refund.id, refunds[1].body.refund.id);
      refundId = refunds[0].body.refund.id;
      await admin.post(review + '/refunds', { ...refund, reference_code: run + '-duplicate-refund' }, 409);
      await customer.post(orderPath() + '/transfer-intents', { amount_vnd: 1 }, 409);
      const result = await audit(order.id);
      assert.equal(result.consistent, true, JSON.stringify(result));
      assert.deepEqual(result.totals, { total_cny: 68.24, total_vnd: 250782,
        collected_vnd: 10000, refunded_vnd: 10000, net_collected_vnd: 0 });
    });

    await t.test('failed account merge rolls back chat, link grants and cart together', async () => {
      const member = browser(base);
      const guest = browser(base);
      await member.post('/api/session/link', linkProof((await member.get('/api/session')).link_challenge));
      const memberChat = await member.post('/api/chat/messages', { body: 'Tin tài khoản', client_message_id: randomUUID() }, 201);
      const preview = await guest.post('/api/products/custom-link', { url: `https://item.taobao.com/item.htm?id=${run}-private` });
      const guestChat = await guest.post('/api/chat/messages', { body: 'Tin khách cần giữ', client_message_id: randomUUID() }, 201);
      const guestCart = await guest.post('/api/cart/items', { product_id: product.id, sku_name: 'merge', quantity: 1 });
      const memberCart = await member.post('/api/cart/items', { product_id: product.id, sku_name: 'merge', quantity: 2147483647 });
      cartItemId = memberCart.items.find((row) => row.sku_name === 'merge').id;
      const challenge = (await guest.get('/api/session')).link_challenge;
      await guest.post('/api/session/link', linkProof(challenge), 409);
      assert.equal((await guest.get('/api/session')).user_id, null);
      assert.equal((await guest.get('/api/cart')).id, guestCart.id);
      assert.equal((await guest.get('/api/chat')).conversation.id, guestChat.conversation.id);
      assert.equal((await guest.get('/api/products/' + preview.id)).id, preview.id);
      assert.equal((await member.get('/api/chat')).messages.length, 1);
      assert.equal((await member.get('/api/chat')).conversation.id, memberChat.conversation.id);
      const line = memberCart.items.find((row) => row.sku_name === 'merge');
      await member.patch('/api/cart/items/' + line.id, { quantity: 1 });
      const stale = browser(base, guest.cookie);

      // Hold the guest cart lock to force link and direct-order requests to overlap.
      if (database) {
        await database.query('BEGIN');
        const cookieId = guest.cookie.split('=')[1].split('.')[0];
        await database.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', ['cart:cookie:' + cookieId]);
      }
      const linking = guest.post('/api/session/link', linkProof(challenge));
      if (database) {
        // Wait until link is queued before queuing the stale direct-order request.
        for (let i = 0; i < 100; i++) {
          const { rows } = await database.query("SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND wait_event = 'advisory'");
          if (rows.length) break;
          await delay(10);
          if (i === 99) assert.fail('Account linking did not wait for cart lock');
        }
      }
      const staleOrder = stale.post('/api/orders', { items: [{ product_id: preview.id, quantity: 1 }] }, 404);
      if (database) {
        try {
          for (let i = 0; i < 100; i++) {
            const { rows } = await database.query("SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND wait_event = 'advisory'");
            if (rows.length >= 2) break;
            await delay(10);
            if (i === 99) assert.fail('Direct orders must share the account-link cart lock');
          }
        } finally {
          await database.query('COMMIT');
        }
      }
      await linking;
      await staleOrder;
      const history = await guest.get('/api/chat');
      assert.equal(history.temporary, false);
      assert.equal(history.conversation.expires_at, null);
      assert.deepEqual(history.messages.map((row) => row.body).sort(), ['Tin khách cần giữ', 'Tin tài khoản']);
      assert.equal((await stale.get('/api/chat')).conversation, null);
      await stale.get('/api/products/' + preview.id, 404);
      assert.equal((await guest.get('/api/products/' + preview.id)).id, preview.id);
      assert.equal((await guest.get('/api/cart')).items.find((row) => row.sku_name === 'merge').quantity, 2);
      // Avoid retaining an enormous demo quantity in the account cart on test failure/retry.
      assert.equal((await member.get('/api/cart')).id, memberCart.id);
    });

    if (database) await t.test('database guards reject NaN, mismatched owners, snapshots and cross-order receipts', async () => {
      for (const [table, field, id] of [
        ['users', 'wallet_balance', accountId], ['products', 'price_cny', product.id],
        ['orders', 'total_vnd', order.id], ['order_items', 'unit_price_cny', order.items[0].id],
        ['payments', 'amount_vnd', receipt], ['transfer_intents', 'amount_vnd', intent.id],
        ['refunds', 'amount_vnd', refundId], ['cart_items', 'unit_price_cny', cartItemId],
      ]) {
        await assert.rejects(database.query(`UPDATE ${table} SET ${field} = 'NaN'::numeric WHERE id = $1`, [id]), { code: '23514' });
      }
      await assert.rejects(database.query('UPDATE orders SET total_vnd = total_vnd + 1 WHERE id = $1', [order.id]),
        { code: '23514', constraint: 'orders_price_snapshot_check' });
      await assert.rejects(database.query("UPDATE orders SET payment_status = 'partial' WHERE id = $1", [order.id]),
        { code: '23514', constraint: 'orders_refund_status_check' });
      await assert.rejects(database.query("UPDATE recipient_profiles SET owner_key = 'user:wrong' WHERE user_id = $1", [accountId]),
        { code: '23514', constraint: 'recipient_owner_check' });
      await assert.rejects(database.query("UPDATE customer_link_access SET owner_key = 'user:wrong' WHERE user_id = $1", [accountId]),
        { code: '23514', constraint: 'customer_link_owner_check' });
      await assert.rejects(database.query("UPDATE refunds SET method = 'manual' WHERE payment_id = $1", [receipt]),
        { code: '23503', constraint: 'refunds_payment_method_fk' });
      await assert.rejects(database.query("UPDATE transfer_intents SET order_code = 'WRONG' WHERE id = $1", [intent.id]),
        { code: '23503', constraint: 'transfer_intents_order_code_fk' });
      const { rows: [otherPayment] } = await database.query('SELECT id FROM payments WHERE order_id <> $1 LIMIT 1', [order.id]);
      assert.ok(otherPayment);
      await assert.rejects(database.query('UPDATE transfer_intents SET payment_id = $2 WHERE id = $1', [intent.id, otherPayment.id]),
        { code: '23503', constraint: 'transfer_intents_order_payment_fk' });
    });

    await t.test('reconciliation detects ledger drift without correcting money', async () => {
      const unpaid = await customer.post('/api/orders', { items: [{ product_id: product.id, quantity: 1 }] }, 201);
      if (database) {
        await database.query("UPDATE orders SET paid_amount_vnd = 1, payment_status = 'partial' WHERE id = $1", [unpaid.id]);
        const result = await audit(unpaid.id);
        assert.equal(result.consistent, false);
        assert.ok(result.issues.some((row) => row.code === 'COLLECTED_MISMATCH'));
        const { rows: [row] } = await database.query('SELECT paid_amount_vnd FROM orders WHERE id = $1', [unpaid.id]);
        assert.equal(row.paid_amount_vnd, '1');
        await database.query("UPDATE orders SET paid_amount_vnd = 0, payment_status = 'unpaid' WHERE id = $1", [unpaid.id]);
      }
      for (const row of (await admin.get('/api/admin/orders')).orders) {
        const result = await audit(row.id);
        assert.equal(result.consistent, true, JSON.stringify(result));
      }
    });

    await t.test('SKU minimum, bulk price, invalid tier order and price snapshots', async () => {
      const client = browser(base);
      const item = await admin.post('/api/admin/products/import', {
        url:'https://item.taobao.com/item.htm?id='+run+'-sku',publish:true,
      });
      const path = '/api/products/'+item.id;
      const tiers = [{min_quantity:5,price_cny:18},{min_quantity:10,price_cny:15}];
      const sample = {name:'TEST SKU',price_cny:20,min_quantity:2,tiers};
      await admin.patch(path,{variants:[{...sample,tiers:[...tiers].reverse()}]},400);
      await admin.patch(path,{variants:[sample,sample]},400);
      await admin.patch(path,{variants:[sample,{name:'TEST B',price_cny:25}]});
      assert.equal((await client.get(path)).variant_prices[0].tiers[1].total_vnd,55125);
      const line = {product_id:item.id,sku_name:sample.name,quantity:1};
      await client.post('/api/cart/items',line,409);
      await client.post('/api/orders',{items:[{...line,sku_name:'unknown',quantity:2}]},409);
      const cart = await client.post('/api/cart/items',{...line,quantity:2,unit_price_cny:1});
      assert.equal(cart.total_vnd,147000);
      const updated = await client.patch('/api/cart/items/'+cart.items[0].id,{quantity:5});
      assert.equal(updated.total_vnd,330750);
      const order = await client.post('/api/checkout',{cart_id:cart.id},201);
      assert.equal(order.items[0].unit_price_cny,18);
      await admin.patch(path,{variants:[{name:sample.name,price_cny:10}]});
      assert.equal((await client.get('/api/orders/'+order.id)).total_vnd,330750);
      assert.equal((await audit(order.id)).consistent,true);
    });

    await t.test('zero-value orders retain recipient without accepting a transfer', async () => {
      await admin.patch('/api/products/' + product.id, { price_cny: 0 });
      const free = await customer.post('/api/orders', { items: [{ product_id: product.id, quantity: 1 }] }, 201);
      assert.equal(free.payment_status, 'paid');
      const selected = await customer.post(`/api/orders/${free.id}/payment-method`, { method: 'pay_later' });
      assert.equal(selected.order.shipping_address, 'Địa chỉ mới');
      assert.equal(selected.order.payment_method_selected, 'pay_later');
      await customer.post(`/api/orders/${free.id}/transfer-intents`, {}, 409);
      assert.equal((await audit(free.id)).consistent, true);
    });
    await t.test('MooZ rates, guest inbox, ordered → warehouse, deposit and quote guard', async () => {
      const client = browser(base);
      const {rates} = await client.get('/api/shop-info');
      assert.deepEqual(rates, {exchange_rate:3500,service_fee_percent:5,deposit_percent:50,
        china_shipping_vnd:0,local_shipping_vnd:0,minimum_deposit_vnd:0});
      const url = 'https://item.taobao.com/item.htm?id=' + run + '-pricing';
      await client.post('/api/products/custom-link',{url:url+'-crawler-failure'},502);
      await client.get('/api/admin/inbox',403);
      assert.ok((await admin.get('/api/admin/inbox')).links.some(link=>link.source_url===url+'-crawler-failure'));
      const preview = await client.post('/api/products/custom-link',{url});
      await client.put('/api/admin/rates',rates,403);
      await admin.put('/api/admin/rates',{...rates,exchange_rate:0},400);
      await admin.put('/api/admin/rates',{...rates,local_shipping_vnd:-1},400);
      const cart = await client.post('/api/cart/items',{product_id:preview.id,quantity:2});
      assert.equal(cart.total_vnd,219765);
      await client.put('/api/recipient',recipient);
      await admin.put('/api/admin/rates',{...rates,exchange_rate:4000,service_fee_percent:10,
        china_shipping_vnd:10000,local_shipping_vnd:20000,minimum_deposit_vnd:180000});
      await client.post('/api/checkout',{plan:'deposit',cart_id:cart.id,expected_total:cart.total_vnd},409);
      const updated = await client.get('/api/cart');
      assert.equal(updated.total_vnd,293120);
      assert.equal(updated.deposit_vnd,180000);
      assert.equal((await client.get('/api/products/'+preview.id)).total_vnd,131560);
      const body={cart_id:cart.id,plan:'deposit',expected_total:293120,expected_due:180000};
      const order=await client.post('/api/checkout',body,201);
      assert.equal((await client.post('/api/checkout',body)).id,order.id);
      assert.equal(order.due_now_vnd,180000);
      assert.equal(order.shipping_address,recipient.shipping_address);
      assert.equal((await audit(order.id)).consistent,true);
      for (const fulfillment_status of ['ordered','warehouse','shipping']) {
        await admin.patch('/api/admin/orders/'+order.id+'/fulfillment',{fulfillment_status});
      }
      await admin.put('/api/admin/rates',rates);
      const snapshot=await client.get('/api/orders/'+order.id);
      assert.ok(snapshot.warehouse_at);
      assert.equal(snapshot.total_vnd,293120);
      assert.equal(snapshot.exchange_rate,4000);
      assert.equal(snapshot.due_now_vnd,180000);
      const queue=await admin.post('/api/drafts/scan-and-queue',{items:[{
        product_id:preview.id,title_cn:'自动发布测试',images:[],
      }]},201);
      const draft=queue.drafts[0];
      await admin.post('/api/drafts/process-batch',{limit:20});
      await outsider.get('/api/products/'+preview.id,404);
      await admin.post('/api/drafts/'+draft.id+'/approve',{publish_catalog:true});
      assert.equal((await outsider.get('/api/products/'+preview.id)).source_type,'admin_catalog');
      const viaLink = await client.post('/api/cart/items',{product_id:preview.id,quantity:1,via_link:true});
      assert.equal(viaLink.items[0].source_type,'customer_link');
      assert.equal((await client.post('/api/cart/items',{product_id:preview.id,quantity:1,increment:true})).items[0].quantity,2);
    });

    await t.test('AI configuration hides key, blocks unapproved URLs and tests local mock', async () => {
      await customer.get('/api/admin/ai',403);
      const ai=await admin.get('/api/admin/ai');
      assert.equal(ai.configured,true);
      assert.deepEqual(Object.keys(ai).sort(),['configured','model','tasks','url']);
      assert.ok((await admin.post('/api/admin/ai/test',{})).ok);
      await admin.put('/api/admin/ai',{...ai,url:'https://unapproved.invalid',key:''},400);
      const tasks={translate:false,describe:true,images:false};
      await admin.put('/api/admin/ai',{url:'',model:'',key:'',tasks});
      assert.deepEqual((await admin.get('/api/admin/ai')).tasks,tasks);
      await admin.post('/api/admin/ai/test',{},409);
    });
  });
}
