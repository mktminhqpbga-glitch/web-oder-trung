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
