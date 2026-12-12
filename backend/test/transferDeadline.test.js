import assert from 'node:assert/strict';
import { test } from 'node:test';

test('memory transfer expiry at 12 hours and report protection after the deadline', async (t) => {
  const original = process.env.DATABASE_URL;
  process.env.DATABASE_URL = '';
  t.after(() => {
    if (original === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = original;
  });
  const { store } = await import('../src/services/store.js');
  const { createOrder } = await import('../src/services/orderService.js');
  const { adminPaymentConfig } = await import('../src/services/paymentConfigService.js');
  const { saveRecipient } = await import('../src/services/recipientService.js');
  const { startTransfer, reportTransfer, listTransfers } = await import('../src/services/transferService.js');

  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-01-01T00:00:00Z') });
  const owner = { cookieSessionId: 'deadline-fixture-cookie', userId: null };
  const admin = { userId: '00000000-0000-4000-8000-000000000002' };
  const product = await store.saveProduct({
    source_url: 'https://item.taobao.com/item.htm?id=777', platform: 'taobao', category: 'general',
    title_cn: 'Túi mẫu', title_vi: 'Túi mẫu', price_cny: 29.9, images: [], skus: [],
  });
  await adminPaymentConfig(admin, {
    bank_transfer: true, bank_bin: '970436', bank_name: 'Bank fixture',
    account_number: '0000000000', account_name: 'TAI KHOAN MAU',
  });
  await saveRecipient(owner, { customer_name: 'Khách mẫu', phone: '0900000000', shipping_address: 'Hà Nội' });
  const order = await createOrder(owner, { items: [{ product_id: product.id, quantity: 1 }] });

  const first = (await startTransfer(owner, order.id, {})).intent;
  assert.equal(first.amount_vnd, order.total_vnd);
  assert.equal(first.expires_at - first.created_at, 43_200_000);
  t.mock.timers.tick(43_200_000);
  await assert.rejects(reportTransfer(owner, order.id, first.id), { status: 409 });
  assert.equal((await listTransfers(owner, order.id)).intents[0].status, 'expired');

  const second = (await startTransfer(owner, order.id, { amount_vnd: 10000 })).intent;
  assert.notEqual(second.id, first.id);
  assert.equal(second.order_code, first.order_code);
  assert.equal(second.expires_at - second.created_at, 43_200_000);
  t.mock.timers.tick(43_199_999);
  assert.equal((await reportTransfer(owner, order.id, second.id)).intent.status, 'pending_verification');
  t.mock.timers.tick(2);
  const pending = (await listTransfers(owner, order.id)).intents.find((intent) => intent.id === second.id);
  assert.equal(pending.status, 'pending_verification');
});
