import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { test } from 'node:test';
import { chromium } from 'playwright-core';
import { adminId, linkProof, startApp } from './helpers/api.js';

for (const width of [1280, 390])
  test(
    `one-file storefront purchase and operations at ${width}px`,
    {
      skip: process.env.BROWSER_EXECUTABLE ? false : 'Set BROWSER_EXECUTABLE to installed Chromium',
      timeout: 90000,
    },
    async (t) => {
      const { base } = await startApp(t, '');
      const browser = await chromium.launch({
        executablePath: process.env.BROWSER_EXECUTABLE,
        headless: true,
        args: ['--no-sandbox', '--disable-dev-shm-usage'],
      });
      t.after(() => browser.close());
      const customer = await browser.newContext({ baseURL: base, viewport: { width, height: 900 } });
      const page = await customer.newPage();
      page.setDefaultTimeout(10000);
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto('/');
      await page.locator('.product-card').first().waitFor();
      assert.match(await page.title(), /^MooZ/);
      await page.locator('.brand-logo').first().evaluate(image => image.decode());
      assert.equal(await page.locator('.product-card').count(), 4);
      const supplierCard = await page.evaluate(() => productCard({
        id:'test', platform:'1688', title_vi:'Áo 防水 detail.1688.com', title_cn:'防水',
        source_url:'https://detail.1688.com/offer/123.html', images:[], category:'general',
        price_cny:1, total_vnd:3675
      }));
      assert.match(supplierCard,/Áo/);
      assert.doesNotMatch(supplierCard,/\p{Script=Han}|1688\.com/u);
      assert.match(await page.locator('.price-note').first().innerText(), /Gồm phí dịch vụ/);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      if (process.env.BROWSER_ARTIFACT_DIR) {
        await mkdir(process.env.BROWSER_ARTIFACT_DIR, { recursive: true });
        await page.screenshot({
          path: `${process.env.BROWSER_ARTIFACT_DIR}/shop-${width}.png`,
          fullPage: true,
        });
      }
      await page.locator('.product-title').first().click();
      await page.locator('dialog [name=quantity]').fill('2');
      assert.equal(await page.locator('dialog .source-link').count(), 0);
      await page.locator('dialog [data-form=add-cart] button[type=submit]').click();
      await page.locator('dialog').waitFor({ state: 'hidden' });
      await page.goto('/#cart');
      const checkout = page.locator('[data-form=checkout]');
      await checkout.locator('[name=customer_name]').fill('Khách trình duyệt');
      await checkout.locator('[name=phone]').fill('0901234567');
      await checkout.locator('[data-action=copy-phone]').click();
      assert.equal(await checkout.locator('[name=zalo_phone]').inputValue(), '0901234567');
      await checkout.locator('[name=shipping_address]').fill('Địa chỉ kiểm thử, Hà Nội');
      await checkout.locator('button[type=submit]').click();
      await page.waitForURL(/#orders\?id=/);
      await page.getByRole('button', { name: 'Thanh toán sau', exact: true }).click();
      await page.waitForFunction(() =>
        document.querySelector('#toast')?.textContent.includes('Đã chọn thanh toán sau'),
      );
      const orders = await (await customer.request.get('/api/orders')).json();
      const order = orders[0];
      await page.goto('/#chat');
      await page.locator('#chat-guest-notice').waitFor();
      assert.match(await page.locator('#chat-guest-notice').innerText(), /hết hạn sau 1 tiếng/);
      await page.locator('[data-form=chat-send] [name=body]').fill('Hỗ trợ đơn của tôi');
      await page.locator('[data-form=chat-send] button[type=submit]').click();
      await page.locator('.chat-message').first().waitFor();
      await page.locator('[data-action=chat-account]').click();
      await page.locator('[data-action=auth-mode][data-id=register]').click();
      const register = page.locator('[data-form=register]');
      await register.locator('[name=name]').fill('Khách trình duyệt');
      await register.locator('[name=email]').fill(`ui-${randomUUID()}@example.test`);
      await register.locator('[name=password]').fill('Browser strong password 123!');
      await register.locator('button[type=submit]').click();
      await page.locator('dialog').waitFor({ state: 'hidden' });
      await page.locator('#chat-panel').waitFor();
      await page.waitForFunction(() => !document.querySelector('#chat-guest-notice'));
      assert.match(await page.locator('.chat-messages').innerText(), /Hỗ trợ đơn của tôi/);

      const admin = await browser.newContext({ baseURL: base, viewport: { width: 1280, height: 900 } });
      const session = await (await admin.request.get('/api/session')).json();
      assert.equal(
        (
          await admin.request.post('/api/session/link', {
            data: linkProof(session.link_challenge, undefined, adminId),
          })
        ).status(),
        200,
      );
      await admin.request.put('/api/admin/payment-config', {
        data: {
          bank_transfer: true,
          bank_bin: '970436',
          bank_name: 'Ngân hàng mẫu',
          account_number: '0000000000',
          account_name: 'TAI KHOAN MAU',
        },
      });
      const operator = await admin.newPage();
      operator.setDefaultTimeout(10000);
      operator.on('pageerror', (error) => errors.push(error.message));
      await operator.goto('/#admin');
      await operator.locator('.work-card').first().waitFor();
      assert.equal(await operator.locator('.work-card').count(), 6);
      await operator.goto('/#admin?tab=orders&id=' + order.id);
      await operator.getByText('Lập báo phí cân nặng / nội địa Trung', { exact: true }).click();
      const quote = operator.locator('[data-form=quote]');
      await quote.locator('[name=weight_kg]').fill('1.5');
      await quote.locator('[name=domestic_shipping_cny]').fill('5');
      await quote.locator('[name=rate_per_kg_vnd]').fill('30000');
      await quote.locator('[name=other_fee_vnd]').fill('1000');
      await quote.locator('[name=reason]').fill('Phí vận chuyển kiểm thử');
      await quote.locator('button[type=submit]').click();
      await operator.locator('.quote-card').first().waitFor();
      await page.goto('/#orders?id=' + order.id);
      await page.locator('[data-action=charge-accept]').click();
      await page.waitForFunction(() => !document.querySelector('[data-action=charge-accept]'));
      const updated = await (await customer.request.get('/api/orders/' + order.id)).json();
      assert.equal(updated.additional_fee_vnd, 63500);
      assert.equal(updated.total_vnd, order.total_vnd + 63500);
      const transfer = page.locator('[data-form=transfer]');
      await transfer.locator('[name=amount_vnd]').fill('10000');
      await transfer.locator('button[type=submit]').click();
      await page.locator('[data-action=transfer-report]').waitFor();
      assert.ok(await page.locator('canvas[data-qr]').first().getAttribute('data-qr'));
      await page.locator('[data-action=transfer-report]').click();
      await page.waitForFunction(() =>
        document.querySelector('#toast')?.textContent.includes('Chờ xác nhận'),
      );
      assert.equal((await (await customer.request.get('/api/orders/' + order.id)).json()).paid_amount_vnd, 0);
      await operator.getByRole('button', { name: 'Tải trạng thái mới', exact: true }).click();
      const reconciliation = operator.locator('[data-form=reconcile]');
      await reconciliation.locator('[name=reference_code]').fill('ui-' + randomUUID());
      await reconciliation.locator('[name=verified]').check();
      await reconciliation.locator('button[type=submit]').click();
      await reconciliation.waitFor({ state: 'detached' });
      assert.equal(
        (await (await customer.request.get('/api/orders/' + order.id)).json()).paid_amount_vnd,
        10000,
      );
      for (const status of ['ordered', 'shipping', 'delivered']) {
        const form = operator.locator('[data-form=fulfillment]');
        await form.locator(`option[value=${status}]`).waitFor({ state: 'attached' });
        await form.locator('select').selectOption(status);
        await form.locator('button[type=submit]').click();
        await operator.waitForFunction(
          (target) => !document.querySelector(`[data-form=fulfillment] option[value=${target}]`),
          status,
        );
      }
      await page.getByRole('button', { name: 'Tải trạng thái mới', exact: true }).click();
      await page.getByText('Gửi báo cáo từng phần', { exact: true }).click();
      const inspection = page.locator('[data-form=inspection]');
      await inspection.locator('[name=status_0]').selectOption('issue');
      await inspection.locator('[name=qty_0]').fill('1');
      await inspection.locator('[name=issue_0]').fill('Đường may lỗi');
      await inspection.locator('button[type=submit]').click();
      await page.locator('[data-action=linked-return]').first().waitFor();
      await page.locator('[data-action=linked-return]').first().click();
      await page.locator('dialog [data-form=linked-return] button[type=submit]').click();
      await page.locator('dialog').waitFor({ state: 'hidden' });
      const warranty = await (await customer.request.get(`/api/orders/${order.id}/warranty`)).json();
      assert.equal(warranty.warranty_status, 'active');
      assert.equal(
        Date.parse(warranty.warranty_expires_at) - Date.parse(warranty.warranty_started_at),
        1296000000,
      );
      const returns = await (await customer.request.get(`/api/orders/${order.id}/returns`)).json();
      assert.ok(returns.returns[0].inspection_report_id);
      await operator.goto('/#admin?tab=claims');
      const review=operator.locator('[data-form=review-return]');
      await review.locator('[name=status]').selectOption('approved');
      await review.locator('button[type=submit]').click();
      await review.waitFor({state:'detached'});
      await operator.locator('[data-action=refund-dialog]').click();
      const refund=operator.locator('dialog [data-form=refund]');
      assert.equal(await refund.locator('[name=amount_vnd]').getAttribute('max'),'10000');
      assert.equal(await refund.locator('[name=amount_vnd]').inputValue(),'10000');
      assert.equal(await refund.locator('[name=confirmed]').getAttribute('required'),'');
      await refund.locator('[name=reference_code]').fill('ui-refund-'+randomUUID());
      await refund.locator('[name=confirmed]').check();
      await refund.locator('button[type=submit]').click();
      await operator.locator('dialog').waitFor({state:'hidden'});
      await page.getByRole('button',{name:'Tải trạng thái mới',exact:true}).click();
      await page.waitForFunction(() => document.querySelector('#app')?.textContent.includes('Đã hoàn tiền'));
      assert.equal((await (await customer.request.get(`/api/orders/${order.id}`)).json()).net_paid_amount_vnd,0);
      const audit = await (await admin.request.get(`/api/admin/orders/${order.id}/reconciliation`)).json();
      assert.equal(audit.consistent, true, JSON.stringify(audit));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      if (process.env.BROWSER_ARTIFACT_DIR)
        await page.screenshot({
          path: `${process.env.BROWSER_ARTIFACT_DIR}/order-${width}.png`,
          fullPage: true,
        });
      await page.goto('/#guide');
      await page.getByRole('heading', { name: 'Cách thức đặt hàng & Cam kết uy tín' }).waitFor();

      await t.test('cart checks hidden products, fresh prices and disabled custom-link items',async () => {
        const productId=order.items[0].product_id;
        await customer.request.post('/api/cart/items',{data:{product_id:productId,quantity:1}});
        await admin.request.patch('/api/products/'+productId,{data:{is_active:false}});
        await page.goto('/#cart');
        const checkout=page.locator('[data-form=checkout] button[type=submit]');
        await page.getByText(/Không thể đặt món này/).waitFor();
        assert.equal(await checkout.isDisabled(),true);
        assert.equal(await page.locator('[data-form=edit-item] button[type=submit]').isDisabled(),true);
        assert.equal(await page.locator('[data-action=remove-item]').isEnabled(),true);
        await admin.request.patch('/api/products/'+productId,{data:{is_active:true,price_cny:30}});
        await page.getByRole('button',{name:'Kiểm tra giỏ hàng',exact:true}).click();
        await page.getByText(/Giá hiện tại là/).waitFor();
        assert.equal(await checkout.isDisabled(),true);
        await page.locator('[data-form=edit-item] button[type=submit]').click();
        await page.waitForFunction(() => !document.querySelector('[data-form=checkout] button[type=submit]')?.disabled);
        assert.equal((await (await customer.request.get('/api/cart')).json()).items[0].unit_price_cny,30);

        await page.goto('/#links');
        await page.locator('[data-form=preview] [name=url]').fill(`https://item.taobao.com/item.htm?id=states-${randomUUID()}-unreadable-image`);
        await page.locator('[data-form=preview] button[type=submit]').click();
        await page.locator('.product-title').click();
        await page.locator('dialog[open]').waitFor();
        assert.match(await page.locator('dialog').innerText(),/ảnh có chữ Hán/);
        assert.match(await page.locator('dialog').innerText(),/ảnh chưa quét được/);
        await page.locator('dialog [data-form=add-cart] button[type=submit]').click();
        await page.locator('dialog').waitFor({state:'hidden'});
        const cart=await (await customer.request.get('/api/cart')).json();
        const custom=cart.items.find((item) => item.product_id!==productId);
        await admin.request.put('/api/admin/product-config',{data:{customer_custom_link_enabled:false}});
        await page.goto('/#cart');
        await page.getByText(/Không thể đặt món này/).waitFor();
        assert.equal(await checkout.isDisabled(),true);
        await page.locator(`[data-action=remove-item][data-id="${custom.id}"]`).click();
        await page.waitForFunction(() => !document.querySelector('[data-form=checkout] button[type=submit]')?.disabled);
        assert.equal((await (await customer.request.get('/api/cart')).json()).items.length,1);
      });

      await t.test('recipient snapshot is read-only, disabled payments explain why, and free order can confirm',async () => {
        await customer.request.put('/api/recipient',{data:{customer_name:'Địa chỉ mới',phone:'0901234567',shipping_address:'Hồ sơ mới',copy_phone_to_zalo:true}});
        await page.goto('/#orders?id='+order.id);
        await page.getByText('Thông tin người nhận đã xác nhận',{exact:true}).click();
        assert.equal(await page.locator('[data-form=recipient]').count(),0);
        assert.match(await page.locator('#app').innerText(),/Địa chỉ kiểm thử, Hà Nội/);
        await admin.request.put('/api/admin/payment-config',{data:{pay_later:false,bank_transfer:false}});
        const normal=await (await customer.request.post('/api/orders',{data:{items:[{product_id:order.items[0].product_id,quantity:1}]}})).json();
        await page.goto('/#orders?id='+normal.id);
        await page.getByText(/Shop đang tạm tắt các lựa chọn thanh toán mới/).waitFor();
        assert.equal(await page.locator('[data-form=transfer]').count(),0);
        assert.equal(await page.locator('[data-action=pay-later]').count(),0);
        await admin.request.patch('/api/products/'+order.items[0].product_id,{data:{price_cny:0}});
        await admin.request.put('/api/admin/payment-config',{data:{pay_later:true}});
        const free=await (await customer.request.post('/api/orders',{data:{items:[{product_id:order.items[0].product_id,quantity:1}]}})).json();
        await page.goto('/#orders?id='+free.id);
        await page.getByRole('button',{name:'Xác nhận thông tin đơn 0 VND',exact:true}).click();
        await page.getByText('Thông tin người nhận đã xác nhận',{exact:true}).waitFor();
        const confirmed=await (await customer.request.get('/api/orders/'+free.id)).json();
        assert.equal(confirmed.payment_status,'paid');
        assert.equal(confirmed.shipping_address,'Hồ sơ mới');
        assert.equal(await page.locator('[data-form=transfer]').count(),0);
      });

      await t.test('expired QR hides old instructions and disables report without submitting money',async () => {
        await admin.request.patch('/api/products/'+order.items[0].product_id,{data:{price_cny:29.9}});
        await admin.request.put('/api/admin/payment-config',{data:{bank_transfer:true}});
        const target=await (await customer.request.post('/api/orders',{data:{items:[{product_id:order.items[0].product_id,quantity:1}]}})).json();
        await customer.request.post(`/api/orders/${target.id}/transfer-intents`,{data:{amount_vnd:1000}});
        let reports=0;
        page.on('request',(request) => { if (request.method()==='POST' && request.url().endsWith('/report')) reports++; });
        await page.route(`**/api/orders/${target.id}/transfer-intents`,async (route) => {
          const response=await route.fetch();
          const body=await response.json();
          // Simulate an awaiting response reaching the browser at the expiry boundary.
          body.intents[0].expires_at=new Date(Date.now()-1000).toISOString();
          await route.fulfill({response,json:body});
        });
        await page.goto('/#orders?id='+target.id);
        await page.getByRole('button',{name:'Tải lại để tạo lượt mới',exact:true}).waitFor();
        assert.equal(await page.locator('[data-transfer-instructions]').isVisible(),false);
        assert.equal(await page.locator('[data-action=transfer-report]').isDisabled(),true);
        assert.equal(reports,0);
        assert.equal((await (await customer.request.get('/api/orders/'+target.id)).json()).paid_amount_vnd,0);
        await page.unroute(`**/api/orders/${target.id}/transfer-intents`);
      });
      await t.test('MooZ branding and Admin update check, review, start and reconnect stay in the single HTML file', async () => {
        await operator.goto('/#admin?tab=updates');
        await operator.getByText(/Thiết lập một lần trên máy chủ/).waitFor();
        let data={enabled:true,managed:true,configured:true,repository:'https://github.com/mktminhqpbga-glitch/web-oder-trung.git',
          branch:'main',current_commit:'a'.repeat(40),busy:false,last_check:null,job:null,history:[]};
        const plan={current_commit:'a'.repeat(40),target_commit:'b'.repeat(40),has_update:true,checked_at:new Date().toISOString(),
          files:[{path:'backend/public/index.html',status:'M'}],migrations:[],dependencies_changed:false};
        let applied=0;
        await operator.route('**/api/admin/system-update',route => route.fulfill({json:data}));
        await operator.route('**/api/admin/system-update/check',route => {
          data={...data,last_check:plan}; return route.fulfill({json:plan});
        });
        await operator.route('**/api/admin/system-update/apply',route => {
          assert.deepEqual(route.request().postDataJSON(),{current_commit:plan.current_commit,target_commit:plan.target_commit});
          applied+=1;
          const job={id:'fixture',from_commit:plan.current_commit,target_commit:plan.target_commit,status:'queued',logs:[]};
          data={...data,current_commit:plan.target_commit,busy:false,last_check:null,job:{...job,status:'succeeded',logs:[{at:new Date().toISOString(),message:'Cập nhật hoàn tất.'}]}};
          return route.fulfill({status:202,json:{job}});
        });
        await operator.getByRole('button',{name:'Tải trạng thái',exact:true}).click();
        await operator.getByRole('button',{name:'Kiểm tra cập nhật',exact:true}).click();
        await operator.getByText('Có bản cập nhật mới',{exact:true}).waitFor();
        assert.match(await operator.locator('.update-files').innerText(),/backend\/public\/index.html/);
        await operator.getByRole('button',{name:'Cập nhật ngay',exact:true}).click();
        assert.equal(applied,0);
        await operator.locator('dialog').getByRole('button',{name:'Bắt đầu cập nhật',exact:true}).click();
        await operator.locator('dialog').waitFor({state:'hidden'});
        await operator.getByRole('button',{name:'Mở phiên bản mới',exact:true}).waitFor();
        assert.equal(applied,1);
        if (process.env.BROWSER_ARTIFACT_DIR) await operator.screenshot({path:`${process.env.BROWSER_ARTIFACT_DIR}/admin-updates-${width}.png`,fullPage:true});
        for (const path of ['**/api/admin/system-update','**/api/admin/system-update/check','**/api/admin/system-update/apply']) await operator.unroute(path);
      });
      assert.deepEqual(errors, []);
    },
  );
