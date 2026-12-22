import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accountId, adminId, browser, linkProof, startApp } from './helpers/api.js';

test('MooZ admin settings, access control and 50% / full VietQR quotes', async t => {
  const { base } = await startApp(t, '');
  const admin = browser(base);
  const guest = browser(base);
  const wallet = '/api/admin/wallets/' + accountId;
  await guest.get(wallet, 403);
  await guest.put('/api/admin/ai', { enabled: true }, 403);
  const challenge = (await admin.get('/api/session')).link_challenge;
  await admin.post('/api/session/link', linkProof(challenge, undefined, adminId));
  await admin.put('/api/admin/ai', { enabled: 'false' }, 400);
  await admin.put('/api/admin/ai', { enabled: false });
  await admin.put('/api/admin/payment-config', {
    bank_bin: '970436', bank_name: 'Ngân hàng mẫu', account_number: '0000000000',
    account_name: 'TAI KHOAN MAU', bank_transfer: true,
  });
  assert.equal((await admin.get('/api/admin/ai')).enabled, false);
  assert.deepEqual(await admin.get(wallet), { balance: 500000, history: [] });
  await guest.put('/api/recipient', {
    customer_name: 'Khách mẫu', phone: '0900000000', shipping_address: 'Hà Nội', copy_phone_to_zalo: true,
  });
  const product = await guest.post('/api/products/custom-link', { url: 'https://detail.1688.com/offer/85858585.html' });
  assert.equal(product.total_vnd, 109883);
  for (const [plan, amount] of [['deposit', 54942], ['full', 109883]]) {
    const cart = await guest.post('/api/cart/items', { product_id: product.id, quantity: 1 });
    const order = await guest.post('/api/checkout', { cart_id: cart.id }, 201);
    const path = '/api/orders/' + order.id + '/transfer-intents';
    await guest.post(path, { plan: 'unknown' }, 400);
    await guest.post(path, { plan, amount_vnd: 1 }, 400);
    const { intent } = await guest.post(path, { plan }, 201);
    assert.equal(intent.amount_vnd, amount);
    assert.ok(intent.qr_payload.includes('540' + String(amount).length + amount));
    assert.equal((await guest.post(path, { plan })).intent.id, intent.id);
    await guest.post(path, { plan: plan === 'full' ? 'deposit' : 'full' }, 409);
  }
});

test('1688 blocked preview returns no product, manual estimate cannot create a cart line', async t => {
  const { base } = await startApp(t, '');
  const guest = browser(base);
  const url = 'https://detail.1688.com/offer/blocked.html';
  const error = await guest.post('/api/products/custom-link', { url }, 422);
  assert.match(error.error, /1688/);
  assert.equal(error.price_cny, undefined);
  const input = { url, title: 'Cốc mẫu', price_cny: 29.9, quantity: 1 };
  const quote = await guest.post('/api/products/estimate', input);
  assert.equal(quote.total_vnd, 109883);
  assert.equal(quote.service_fee_vnd, 5233);
  assert.equal(quote.verified, false);
  assert.equal(quote.id, undefined);
  assert.equal((await guest.get('/api/cart')).items.length, 0);
  await guest.post('/api/products/estimate', { ...input, quantity: 0 }, 400);
  await guest.post('/api/products/estimate', { ...input, price_cny: -2 }, 400);
  await guest.post('/api/products/estimate', { ...input, url: 'https://example.test' }, 400);
});

async function adminSession(base) {
  const admin = browser(base);
  const { link_challenge } = await admin.get('/api/session');
  await admin.post('/api/session/link', linkProof(link_challenge, undefined, adminId));
  return admin;
}

test('AI settings redact keys, restrict endpoints, test mock connection and control draft output', async t => {
  const { base } = await startApp(t, '');
  const admin = await adminSession(base);
  const path = '/api/admin/ai';
  await browser(base).post(path + '/test', {}, 403);
  const initial = await admin.get(path);
  assert.equal(initial.has_key, true);
  assert.equal(initial.key, undefined);
  await admin.put(path, { enabled: true, url: 'https://unlisted.invalid/chat' }, 400);
  const saved = await admin.put(path, {
    enabled: true, model: 'test-model', url: initial.url, key: 'fixture-only', images: true, descriptions: true,
  });
  assert.equal(saved.key, undefined);
  const persisted = await admin.get('/api/admin/payment-config');
  assert.equal(persisted.ai_preferences.model, 'test-model');
  assert.equal(Object.hasOwn(persisted.ai_preferences, 'key'), false);
  assert.equal(JSON.stringify(persisted).includes('fixture-only'), false);
  assert.equal(saved.model, 'test-model');
  assert.equal(saved.images, true);
  assert.equal(saved.descriptions, true);
  assert.equal((await admin.post(path + '/test', {})).ok, true);
  const items = [
    { url: 'https://detail.1688.com/offer/500.html', title: 'Cốc', price_cny: 12 },
    { url: 'https://detail.1688.com/offer/501.html', title: 'Túi', price_cny: 20, images: ['https://img.alicdn.com/test.jpg'] },
  ];
  const { drafts } = await admin.post('/api/drafts/scan-and-queue', { items }, 201);
  const { results } = await admin.post('/api/drafts/process-batch', { limit: 10 });
  const clean = results.find(row => row.source_url === items[0].url);
  const flagged = results.find(row => row.source_url === items[1].url);
  assert.equal(drafts.length, 2);
  assert.equal(clean.description_vi, 'Mô tả mẫu');
  assert.equal(clean.draft_status, 'review');
  assert.equal(flagged.has_remaining_chinese, true);
  assert.equal(flagged.image_cn_warnings_json[0].translation, 'Chữ mẫu');
  await admin.post('/api/drafts/' + flagged.id + '/approve', {}, 409);
  await admin.put(path, { enabled: false, clear_key: true });
  assert.equal((await admin.get(path)).configured, false);
  await admin.post(path + '/test', {}, 409);
});

test('extension draft requires explicit approval, deduplicates and only publishes once', async t => {
  const { base } = await startApp(t, '');
  const admin = await adminSession(base);
  const guest = browser(base);
  const item = { source_url: 'https://detail.1688.com/offer/88001.html', title_cn: '自动发布测试', price_cny: 13 };
  const queue = '/api/drafts/scan-and-queue';
  const { drafts: [draft] } = await admin.post(queue, { items: [item] }, 201);
  const path = '/api/drafts/' + draft.id + '/approve';
  await admin.post(path, {}, 409);
  await admin.post('/api/drafts/process-batch', {});
  const review = await admin.get('/api/drafts?status=review');
  assert.equal(review.drafts[0].title_vi, 'Bản dịch tự động');
  assert.equal((await admin.post(queue, { items: [item] })).drafts.length, 0);
  const visible = async () => (await guest.get('/api/products')).products.some(p => p.source_url === item.source_url);
  assert.equal(await visible(), false);
  const replies = await Promise.all([1, 2].map(() => admin.request(path, { method: 'POST', data: {}, status: [200,409] })));
  assert.deepEqual(replies.map(r => r.status).sort(), [200,409]);
  assert.equal(await visible(), true);
});

test('inspection outcomes and proof are scoped to the order, warranty starts on inspection', async t => {
  const { base } = await startApp(t, '');
  const admin = await adminSession(base);
  const guest = browser(base);
  const product = (await guest.get('/api/products')).products[0];
  const order = await guest.post('/api/orders', { items: [{ product_id: product.id, quantity: 4 }] }, 201);
  for (const fulfillment_status of ['ordered', 'shipping', 'delivered']) {
    await admin.patch('/api/admin/orders/' + order.id + '/fulfillment', { fulfillment_status });
  }
  const path = '/api/orders/' + order.id + '/inspection';
  const rows = ['complete', 'missing', 'defect', 'exchange'].map((outcome, index) => ({
    order_item_id: order.items[0].id, quantity: 1, outcome,
    status: index ? 'issue' : 'passed', issue_type: index ? 'Lý do mẫu' : null,
  }));
  await guest.post(path, { checklist_items: [{ ...rows[0], outcome: 'exchange' }] }, 400);
  await guest.post(path, { checklist_items: [{ ...rows[1], issue_type: null }] }, 400);
  await guest.post(path, { checklist_items: [{ ...rows[2], photo: 'data:text/html,invalid' }] }, 400);
  const result = await guest.post(path, { checklist_items: rows }, 201);
  assert.deepEqual(result.report.checklist_items_json.map(i => i.outcome), rows.map(i => i.outcome));
  assert.equal(result.warranty.remaining_days, 15);
  await browser(base).get(order.inspection_qr.path, 404);
  assert.equal((await guest.get(order.inspection_qr.path)).reports.length, 1);
});
