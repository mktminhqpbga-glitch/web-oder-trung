import assert from 'node:assert/strict';
import { test } from 'node:test';

test('warranty countdown stops at exactly 15 days and cannot be restarted', async (t) => {
  const previous = process.env.DATABASE_URL;
  process.env.DATABASE_URL = '';
  t.after(() => {
    if (previous === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous;
  });

  const { store } = await import('../src/services/store.js');
  const { createOrder } = await import('../src/services/orderService.js');
  const { readWarranty, updateFulfillment } = await import('../src/services/orderTrackingService.js');

  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-01-01T00:00:00Z') });
  const owner = { cookieSessionId: 'warranty-fixture-cookie', userId: null };
  const admin = { userId: '00000000-0000-4000-8000-000000000002' };
  const product = await store.saveProduct({
    source_url: 'https://item.taobao.com/item.htm?id=800', platform: 'taobao', category: 'general',
    title_cn: 'Túi mẫu', title_vi: 'Túi mẫu', price_cny: 29.9, images: [], skus: [],
  });
  const order = await createOrder(owner, { items: [{ product_id: product.id, quantity: 1 }] });
  await assert.rejects(readWarranty(owner, order.id, true), { status: 409 });
  for (const status of ['ordered', 'shipping', 'delivered']) {
    await updateFulfillment(admin, order.id, status);
  }
  const [first, second] = await Promise.all([
    readWarranty(owner, order.id, true), readWarranty(owner, order.id, true),
  ]);
  assert.deepEqual(first, second);
  assert.equal(first.remaining_seconds, 1296000);
  assert.equal(first.remaining_days, 15);
  t.mock.timers.tick(1295999999);
  assert.equal((await readWarranty(owner, order.id)).remaining_seconds, 1);
  t.mock.timers.tick(1);
  const expired = await readWarranty(owner, order.id, true);
  assert.equal(expired.warranty_status, 'expired');
  assert.equal(expired.remaining_seconds, 0);
  assert.equal(expired.warranty_expires_at.getTime(), first.warranty_expires_at.getTime());
});
