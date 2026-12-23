import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { chromium } from 'playwright-core';
import { adminId, browser, linkProof, startApp } from './helpers/api.js';
import { validateUpdateMigration } from '../src/services/systemUpdateMigrations.js';

const recipient = {
  customer_name: 'Lan Nguyễn', phone: '0901234567', copy_phone_to_zalo: true, shipping_address: 'Hà Nội',
};
const review = { title_vi: 'Túi da thật', price_cny: 45.5, skus: ['Nâu', 'Đen'], confirmed: true };
const strict = { env: { REQUIRE_PRODUCT_REVIEW: 'true' } };

for (const [mode, database] of [['memory',''], ['PostgreSQL', process.env.PURCHASE_TEST_DATABASE_URL]]) {
  test('Verified links and checkout snapshots / ' + mode, {
    skip: database === undefined ? 'Set PURCHASE_TEST_DATABASE_URL to a separate seeded test DB' : false,
  }, async t => {
    const { base } = await startApp(t, database, strict);
    const admin = browser(base), buyer = browser(base), outsider = browser(base);
    await admin.post('/api/session/link', linkProof((await admin.get('/api/session')).link_challenge, undefined, adminId));
    await t.test('catalog sorting across pages and invalid sort', async () => {
      const first = await buyer.get('/api/products?sort=price_asc&limit=2');
      assert.equal(first.has_more, true);
      const second = await buyer.get('/api/products?sort=price_asc&limit=2&offset=2');
      assert.ok(first.products.at(-1).price_cny <= second.products[0].price_cny);
      assert.equal(second.has_more, false);
      await buyer.get('/api/products?sort=wrong',400);
    });
    await t.test('private fallback requires one Admin review and grants no cross-session or public access', async () => {
      const url = 'https://item.taobao.com/item.htm?id=' + randomUUID();
      const preview = await buyer.post('/api/products/crawl', { url });
      const item = { product_id: preview.id, quantity: 1, sku_name: 'Nâu' };
      assert.equal(preview.purchase_blocked, true);
      const history = '/api/products/my-links';
      assert.equal((await buyer.get(history)).products[0].total_vnd,undefined);
      assert.deepEqual((await outsider.get(history)).products,[]);
      await buyer.post('/api/cart/items', item, 409);
      await buyer.post('/api/orders', {items:[item]}, 409);
      const queue = '/api/admin/product-reviews', endpoint = queue + '/' + preview.id;
      await buyer.get(queue, 403);
      await buyer.post(endpoint, review, 403);
      assert.ok((await admin.get(queue)).products.some(p => p.id === preview.id));
      for (const patch of [{confirmed:false},{price_cny:0},{skus:['Đen',' Đen ']},
        {images:['https://alicdn.com.invalid/img.jpg']},{source_type:'admin_catalog'}]) {
        await admin.post(endpoint, {...review,...patch},400);
      }
      const calls = await Promise.all([1,2].map(() => admin.request(endpoint, {
        method:'POST', data:{...review,images:['https://img.alicdn.com/test.jpg']}, status:[200,409],
      })));
      assert.deepEqual(calls.map(row => row.status).sort(),[200,409]);
      const checked = await buyer.post('/api/products/crawl',{url});
      assert.equal(checked.source_type,'customer_link');
      assert.equal(checked.purchase_blocked,false);
      assert.equal(checked.price_cny,review.price_cny);
      assert.equal((await buyer.get(history)).products[0].title_vi,review.title_vi);
      await admin.put('/api/admin/product-config',{customer_custom_link_enabled:false});
      await buyer.get(history,409);
      await admin.put('/api/admin/product-config',{customer_custom_link_enabled:true});
      assert.ok(checked.image_cn_warnings_json.some(row => row.status === 'contains_chinese'));
      await outsider.get('/api/products/' + preview.id,404);
      await outsider.post('/api/orders',{items:[item]},404);
      await buyer.post('/api/cart/items',{...item,sku_name:'Sai'},409);
      assert.ok(!(await outsider.get('/api/products')).products.some(row => row.id === preview.id));
      const ordered = await buyer.post('/api/orders',{items:[item]},201);
      assert.equal(ordered.items[0].product_title,review.title_vi);
      assert.equal(ordered.items[0].source_url,url);
      await admin.post('/api/admin/products/import',{url,publish:true},409);
    });
    await t.test('published listing requires review, two tabs cannot silently change the confirmed order', async () => {
      const url = 'https://item.taobao.com/item.htm?id=' + randomUUID();
      const product = await admin.post('/api/admin/products/import',{url,publish:true});
      assert.equal(product.is_active,false);
      const catalog = '/api/products/' + product.id;
      await admin.patch(catalog,{is_active:true},409);
      await admin.post('/api/admin/product-reviews/' + product.id,review);
      await admin.patch(catalog,{is_active:true});
      const item = {product_id:product.id, sku_name:'Đen', quantity:2, note:'Đóng gói kỹ'};
      const first = await buyer.post('/api/cart/items',item);
      const checkout = cart => ({cart_id:cart.id,checkout_revision:cart.checkout_revision,recipient});
      const second = await browser(base,buyer.cookie).post('/api/cart/items',{
        product_id:product.id, sku_name:'Đen', quantity:1, increment:true,
      });
      assert.equal(second.items[0].quantity,3);
      assert.equal(second.items[0].note,item.note);
      await buyer.post('/api/checkout',checkout(first),409);
      await admin.patch(catalog,{price_cny:55});
      await buyer.post('/api/checkout',checkout(second),409);
      assert.equal((await buyer.get('/api/recipient')).recipient,null);
      assert.equal((await buyer.get('/api/cart')).items[0].unit_price_cny,45.5);
      const updated = await buyer.patch('/api/cart/items/' + second.items[0].id,{quantity:3});
      const data = checkout(updated);
      await buyer.post('/api/checkout',{...data,recipient:{...recipient,phone:'bad'}},400);
      const order = await buyer.post('/api/checkout',data,201);
      assert.equal(order.total_cny,165);
      assert.equal(order.zalo_phone,recipient.phone);
      await buyer.put('/api/recipient',{...recipient,customer_name:'Hồ sơ mới'});
      await admin.patch(catalog,{title_vi:'Tên mới',price_cny:75,is_active:false});
      const replay = await buyer.post('/api/checkout',data);
      assert.equal(replay.id,order.id);
      assert.equal((await buyer.get('/api/recipient')).recipient.customer_name,'Hồ sơ mới');
      const result = await admin.get('/api/admin/orders?q=' + order.order_code);
      assert.deepEqual(result.orders.map(row => row.id),[order.id]);
      assert.equal((await admin.get('/api/admin/orders?q=unknown-xyz')).orders.length,0);
      for (const detail of [await buyer.get('/api/orders/' + order.id), (await admin.get('/api/admin/orders/' + order.id)).order]) {
        assert.equal(detail.items[0].product_title,review.title_vi);
        assert.equal(detail.items[0].source_url,url);
        assert.equal(detail.items[0].note,item.note);
        assert.equal(detail.customer_name,recipient.customer_name);
      }
      assert.equal((await buyer.get(order.inspection_qr.payload)).checklist[0].product_title,review.title_vi);
      assert.equal((await admin.get('/api/admin/orders/' + order.id + '/reconciliation')).consistent,true);
    });
  });
}

test('Order line migration is supported by the Admin updater', async () => {
  validateUpdateMigration(await readFile(new URL('../../database/migrations/20261218_001_order_item_details.sql',import.meta.url),'utf8'));
});

test('Customer and Admin can review a blocked link, order and find the right line on mobile', {
  skip: process.env.BROWSER_EXECUTABLE ? false : 'Set BROWSER_EXECUTABLE', timeout:60000,
}, async t => {
  const {base} = await startApp(t,'',strict);
  const engine = await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(() => engine.close());
  const options = {baseURL:base,viewport:{width:390,height:844}};
  const customer = await engine.newContext(options), admin = await engine.newContext(options);
  const session = await (await admin.request.get('/api/session')).json();
  await admin.request.post('/api/session/link',{data:linkProof(session.link_challenge,undefined,adminId)});
  const shop = await customer.newPage(), operator = await admin.newPage();
  const errors = [];
  for (const page of [shop,operator]) {
    page.setDefaultTimeout(8000);
    page.on('pageerror', error => errors.push(error.message));
  }
  await shop.goto('/');
  await shop.locator('.product-title').first().waitFor();
  assert.equal(await shop.locator('.menu').evaluate(menu => menu.scrollWidth <= menu.clientWidth),true);
  assert.equal(await shop.locator('.chat-shortcut').evaluate(link => getComputedStyle(link).position),'static');
  await shop.locator('[name=catalog_sort]').selectOption('price_desc');
  await shop.locator('.product-title').first().getByText('Tai nghe không dây').waitFor();
  await shop.goto('/#links');
  const link = 'https://item.taobao.com/item.htm?id=' + randomUUID();
  await shop.locator('[name=url]').fill(link);
  await shop.locator('[data-form=preview] [type=submit]').click();
  await shop.locator('[data-action=check-link]').waitFor();
  assert.equal(await shop.locator('[data-form=add-cart]').count(),0);
  await operator.goto('/#admin?tab=products');
  await operator.locator('.review-queue summary').click();
  const panel = operator.locator('[data-form=review-product]');
  await panel.locator('[name=title_vi]').fill(review.title_vi);
  await panel.locator('[name=price_cny]').fill(String(review.price_cny));
  await panel.locator('[name=skus]').fill('Nâu\nĐen');
  await panel.locator('[name=confirmed]').check();
  await panel.locator('[type=submit]').click();
  await panel.waitFor({state:'detached'});
  await shop.reload();
  await shop.getByRole('button',{name:'Chọn mua',exact:true}).click();
  await shop.locator('dialog [name=sku_name]').selectOption('Nâu');
  await shop.locator('dialog [type=submit]').click();
  await shop.locator('dialog').waitFor({state:'hidden'});
  await shop.goto('/#cart');
  const checkout = shop.locator('[data-form=checkout]');
  for (const field of ['customer_name','phone','shipping_address']) await checkout.locator('[name='+field+']').fill(recipient[field]);
  await shop.locator('[data-form=edit-item] [name=note]').fill('Gói riêng');
  await checkout.locator('[type=submit]').click();
  await shop.getByText(/Bạn vừa sửa giỏ hàng/).waitFor();
  assert.equal((await (await customer.request.get('/api/orders')).json()).length,0);
  await shop.locator('[data-form=edit-item] [type=submit]').click();
  await shop.getByText('Đã cập nhật món.',{exact:true}).waitFor();
  assert.equal(await checkout.locator('[name=customer_name]').inputValue(), recipient.customer_name);
  await checkout.locator('[type=submit]').click();
  await shop.waitForURL(/#orders\?id=/);
  await shop.locator('.order-item').first().waitFor();
  const [order] = await (await customer.request.get('/api/orders')).json();
  await operator.goto('/#admin?tab=orders');
  await operator.locator('[data-form=admin-order-search] input').fill(order.order_code);
  await operator.locator('[data-form=admin-order-search] [type=submit]').click();
  for (const page of [operator,shop]) {
    const row = page.locator('.order-item').first();
    assert.match(await row.innerText(),/Gói riêng/);
    if (page === operator) {
      assert.equal(await row.locator('a').getAttribute('href'),link);
    } else {
      assert.equal(await row.locator('.source-link').count(),0);
      assert.ok(!(await row.innerHTML()).includes(link));
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
  }
  assert.deepEqual(errors,[]);
});
