"""Local-only, disposable shop + real FastAPI process. No marketplace or bank traffic."""
import base64
import hashlib
import io
import zxingcpp
from PIL import Image
import hmac
import json
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import time
from contextlib import ExitStack
from urllib.request import urlopen

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
KEY = secrets.token_hex(32)


def port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return str(s.getsockname()[1])


def server(stack, cwd, args, url, **env):
    proc = subprocess.Popen(args, cwd=ROOT / cwd, env={**os.environ, **env})
    stack.callback(proc.wait)
    stack.callback(proc.terminate)
    for _ in range(100):
        assert proc.poll() is None
        try:
            with urlopen(url, timeout=1):
                return
        except OSError:
            time.sleep(.1)
    raise RuntimeError(url)


def submit(page, form, **fields):
    node = page.locator(f'form[data-form="{form}"]').first
    for name, value in fields.items():
        field = node.locator(f'[name="{name}"]')
        if isinstance(value, bool):
            field.set_checked(value)
        elif field.evaluate("e => e.tagName") == "SELECT":
            field.select_option(value)
        else:
            field.fill(value)
    with page.expect_response(lambda r: (form != "checkout" or r.url.endswith("/checkout")) and r.request.method in ("POST", "PATCH", "PUT")) as event:
        node.locator('[type=submit]').click()
    response = event.value
    assert response.ok, (form, response.text())
    if form in ('login','register'):
        return
    expect(node.locator('[type=submit]:disabled')).to_have_count(0)
    return response.json()


def link(page, role):
    page.click('#account-button')
    page.get_by_text('Liên kết bằng mã phiên',exact=True).click()
    challenge = page.locator('#dialog .break').text_content()
    user = f'00000000-0000-4000-8000-00000000000{role}'
    exp = int(time.time()) + 120
    msg = f'account-link:{user}.{exp}.{challenge}'
    token = hmac.new(KEY.encode(), msg.encode(), hashlib.sha256).hexdigest()
    submit(page, 'link-account', user_id=user, token=f'{exp}.{token}')
    expect(page.locator('#dialog')).to_be_hidden()


def shop(browser, base):
    errors = []

    def session():
        page = browser.new_page()
        page.set_default_timeout(4000)
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base)
                   else route.fulfill(content_type='image/svg+xml', body='<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="grey"/></svg>'))
        page.goto(base)
        expect(page.locator('.product-card')).to_have_count(4)
        return page

    customer, admin = session(), session()
    out = ROOT / 'docs/evidence'
    out.mkdir(exist_ok=True)
    guest = session()
    expect(guest.locator('.brand')).to_have_text('MooZ')
    assert 'Admin' not in guest.inner_text('body')
    guest.hover('.drop')
    expect(guest.locator('.submenu')).to_be_visible()
    guest.hover('.hero .primary')
    assert guest.locator('.hero .primary').evaluate('e=>getComputedStyle(e).color!==getComputedStyle(e).backgroundColor')
    assert guest.locator('.benefit').evaluate_all('els => els.length===3 && els.every(e=>parseFloat(getComputedStyle(e).borderTopWidth)>=1)')
    guest.screenshot(path=out/'home.png',full_page=True)
    guest.goto(base + '#admin?tab=config')
    guest.wait_for_url('**/#shop')
    assert guest.request.get(base+'admin').status == 403
    for path in ('admin/ai','admin/orders','drafts','admin/inbox','admin/payment-config'):
        assert guest.request.get(base + 'api/' + path).status == 403
    print('Guest: no Admin text, /admin 403, direct hash redirected, 5 protected APIs 403. Hover menu, 3 borders, button contrast OK')
    guest.set_viewport_size({'width':390,'height':844})
    guest.click('#hamburger')
    expect(guest.locator('.menu')).to_be_visible()
    guest.screenshot(path=out/'mobile.png')
    guest.click('#hamburger')
    guest.locator('.add').first.click()
    assert guest.locator('#dialog>.row').evaluate("el=>getComputedStyle(el).position") == 'sticky'
    submit(guest,'add-cart')
    expect(guest.locator('#dialog')).to_be_visible()
    expect(guest.locator('#cart-count')).to_have_text('1')
    assert guest.evaluate('document.body.scrollWidth') == 390
    guest.screenshot(path=out/'quick.png')
    submit(guest,'add-cart')
    expect(guest.locator('#cart-count')).to_have_text('2')
    guest.click('#dialog [aria-label=Đóng]')
    guest.goto(base+'#cart')
    expect(guest.locator('#due')).to_be_visible()
    assert guest.evaluate('document.body.scrollWidth') == 390
    guest.click('#account-button')
    guest.get_by_text('Tạo tài khoản',exact=True).first.click()
    credentials = dict(login='test-'+secrets.token_hex(5),password=secrets.token_urlsafe(20))
    with guest.expect_navigation():
        submit(guest,'register',**credentials)
    expect(guest.locator('#cart-count')).to_have_text('2')
    guest.click('#account-button')
    guest.click('[data-action=profile]')
    submit(guest,'profile',customer_name='TEST PROFILE',phone='0000000000',shipping_address='TEST ADDRESS')
    guest.click('#account-button')
    with guest.expect_navigation():
        guest.click('[data-action=logout]')
    expect(guest.locator('#cart-count')).to_have_text('0')
    guest.click('#account-button')
    with guest.expect_navigation():
        submit(guest,'login',**credentials)
    guest.goto(base+'#cart')
    expect(guest.locator('[name=customer_name]')).to_have_value('TEST PROFILE')
    expect(guest.locator('#cart-count')).to_have_text('2')
    print('Registration, saved recipient, logout resets cart, login restores profile and cart OK')
    guest.close()
    print('390px mobile menu + quick popup stays open + badge 1 then 2 + cart without overflow OK')
    link(admin, 2)
    assert admin.request.get(base+'admin',max_redirects=0).status==302
    admin.goto(base + '#admin?tab=updates')
    expect(admin.locator('main')).to_contain_text('Chế độ tải ZIP')
    head = 'b'*40
    admin.route('**/api/admin/updates/check', lambda r: r.fulfill(json={
        'latest':head,'history':[],'message':'TEST · Cập nhật giao diện',
        'download':'https://github.com/mktminhqpbga-glitch/web-oder-trung/archive/'+head+'.zip'}))
    admin.click('[data-action=checkUpdates]')
    expect(admin.get_by_text('Tải mã nguồn ZIP')).to_have_attribute('href','https://github.com/mktminhqpbga-glitch/web-oder-trung/archive/'+head+'.zip')
    expect(admin.locator('[data-action=installUpdate]')).to_have_count(0)
    admin.screenshot(path=out/'updates.png',full_page=True)
    print('Admin updates: real local config, mock GitHub ZIP link pinned, install hidden OK')
    admin.unroute('**/api/admin/updates/check')
    admin.route('**/api/admin/updates/check',lambda r:r.fulfill(json={
        'latest':head,'message':'TEST','current':'a'*40,'previous':'c'*40,
        'ready':True,'enabled':True,'history':[],'download':'https://github.com/'}))
    sent = []
    def capture_update(route):
        sent.append(route.request.post_data_json)
        route.fulfill(status=202,json={'id':'TEST'})
    admin.route('**/api/admin/updates',capture_update)
    for name, action, target in [('installUpdate','install',head),('rollbackUpdate','rollback','c'*40)]:
        admin.click('[data-action=checkUpdates]')
        admin.once('dialog',lambda dialog:dialog.accept())
        admin.click('[data-action='+name+']')
        expect(admin.locator('#update-result')).to_contain_text('đã nhận yêu cầu TEST')
        assert sent[-1]=={'action':action,'from':'a'*40,'target':target}
    assert len(sent)==2
    print('Admin update and rollback confirmation + expected commit IDs OK (mock hosting, no deploy)')
    admin.goto(base + '#admin?tab=config')
    expect(admin.locator('main')).to_contain_text('Chưa cấu hình')
    assert admin.request.post(base+'api/admin/ai/test').status==409
    assert not admin.request.get(base+'api/payment-options').json()['bank_transfer']
    expect(admin.locator('[name=key]')).to_have_attribute('type','password')
    submit(admin,'ai',describe=True,images=False)
    ai=admin.request.get(base+'api/admin/ai').json()
    assert ai['tasks']==dict(describe=True,translate=True,images=False)
    submit(admin,'ai',describe=False,images=True)
    expect(admin.locator('#toast')).to_be_hidden()
    admin.screenshot(path=out/'settings.png',full_page=True)
    print('AI switches persisted in runtime and password input masked. AI unconfigured -> test 409, bank transfer disabled by default')
    submit(admin, 'payment-config', bank_transfer=True, bank_bin='000000',
           bank_name='TEST', account_number='00000000', account_name='TEST')
    admin.goto(base + '#admin?tab=import')
    imported = submit(admin, 'import', url='https://detail.1688.com/offer/99000.html')
    assert not imported['is_active']
    admin.goto(base + '#admin?tab=products')
    admin.locator('summary', has_text='Chỉnh sửa sản phẩm').first.click()
    admin.locator('.variant-editor summary').first.click()
    row = admin.locator('form[data-form=edit-product]').first.locator('[data-variant]').first
    row.locator('[data-key=price]').fill('20')
    row.locator('[data-key=min]').fill('2')
    row.locator('[data-key=tiers]').fill('5:18, 10:15')
    submit(admin, 'edit-product', title_vi='TEST shop', is_active=True)
    assert customer.request.get(base+'api/products/'+imported['id']).json()['title_vi']=='TEST shop'
    print('Admin direct URL 302, configure TEST QR, import, edit product OK')

    customer.goto(base+'#detail?id='+imported['id'])
    expect(customer.locator('[data-unit-price]')).to_contain_text('55.125')
    customer.select_option('[name=sku_name]',index=1)
    expect(customer.locator('[name=quantity]')).to_have_value('2')
    expect(customer.locator('[data-unit-price]')).to_contain_text('73.500')
    customer.fill('[name=quantity]','5')
    expect(customer.locator('[data-unit-price]')).to_contain_text('66.150')
    customer.screenshot(path=out/'variant.png', full_page=True)
    customer.goto(base+'#shop')
    expect(customer.locator('.product-card')).to_have_count(5)
    print('Price range includes 55125 VND before selection. Admin SKU price 20 CNY min 2; quantity 5 updates to 18 CNY = 66150 VND per item OK')
    def order():
        customer.locator('.product-title').first.click()
        customer.wait_for_url('**/#detail?id=*')
        expect(customer.get_by_text('Xem link gốc')).to_be_visible()
        if customer.locator('[name=sku_name]').evaluate('el=>el.tagName') == 'SELECT':
            customer.select_option('[name=sku_name]',index=1)
        submit(customer, 'add-cart', note='TEST')
        assert '#detail' in customer.url
        customer.goto(base + '#cart')
        submit(customer, 'edit-item', quantity=customer.locator('[data-form=edit-item] [name=quantity]').first.input_value())
        customer.fill('[name=phone]','0000000000')
        customer.click('[data-action=copy-phone]')
        data = submit(customer, 'checkout', customer_name='TEST', phone='0000000000',
                      shipping_address='Địa chỉ TEST')
        customer.wait_for_url('**/#orders?id=*')
        assert data["zalo_phone"]=="0000000000"
        return data

    first = order()
    customer.click('[data-action=pay-later]')
    customer.locator('summary', has_text='Báo đã trả').click()
    submit(customer, 'manual', amount_vnd=str(first['total_vnd']), reference_code='TEST-CASH')
    admin.goto(base + '#admin?tab=orders&id=' + first['id'])
    submit(admin, 'confirm-payment', confirmed=True)
    print('Guest checkout, phone -> Zalo + cash OK')
    link(customer, 1)
    customer.goto(base + '#links')
    for domain, platform in [('item.taobao.com/item.htm?id=99001', 'taobao'),
                             ('detail.tmall.com/item.htm?id=99002', 'tmall'),
                             ('detail.1688.com/offer/99003.html', '1688')]:
        preview = submit(customer, 'preview', url='https://' + domain)
        assert preview['platform'] == platform and preview['fallback_used']
    data = order()
    customer.locator('summary', has_text='Trả bằng ví').click()
    assert submit(customer, 'wallet')['order']['payment_status'] == 'paid'
    admin.goto(base + '#admin?tab=orders&id=' + data['id'])
    expect(admin.locator('main')).to_contain_text('99003.html')
    with admin.expect_download() as dl:
        admin.click('[data-action=download]')
    assert dl.value.path().read_bytes().startswith(b'\x89PNG')
    decoded = zxingcpp.read_barcode(Image.open(dl.value.path())).text
    assert decoded.startswith(base+'api/orders/inspection-qr/')
    print('Inspection QR label PNG downloaded and decoded by ZXing OK')
    for status in ('ordered', 'warehouse', 'shipping', 'delivered'):
        submit(admin, 'fulfillment', fulfillment_status=status)
    customer.reload()
    expect(customer.locator('.timeline')).to_contain_text('✓ Hàng về kho')
    expect(customer.locator('.timeline')).to_contain_text('✓ Đã giao')
    customer.click('[data-action=inspection-qr]')
    url = customer.locator('#dialog canvas').get_attribute('data-qr')
    assert url==decoded
    customer.goto(url)
    customer.wait_for_url('**/#orders?qr=*')
    customer.click('[data-action=warranty]')
    expect(customer.locator('[data-action=warranty]')).to_have_count(0)
    check = customer.locator('[data-form=inspection]')
    expect(check).to_be_visible()
    line = check.locator('[name=item_0]').input_value()
    api_path=base+'api/orders/'+data['id']+'/inspection'
    for issue in ({}, {'issue_type':'test'}, {'issue_type':'test','photo':'data:image/png;base64,AAAA'}):
        assert customer.request.post(api_path,data={'checklist_items':[dict(order_item_id=line,status='issue',**issue)]}).status==400
    print('QR owner route + warehouse/delivery timeline + missing reason/photo and corrupt image -> 400 OK')
    photo = (ROOT / 'backend/test/helpers/photo.js').read_text().split('base64,')[1].split("'")[0]
    customer.set_input_files('[name=photo_0]',dict(name='test.png',mimeType='image/png',buffer=base64.b64decode(photo)))
    submit(customer, 'inspection', status_0='issue', issue_0='TEST')
    customer.click('[data-action=linked-return]')
    submit(customer, 'linked-return')
    admin.goto(base + '#admin?tab=claims')
    expect(admin.locator('.proof')).to_be_visible()
    submit(admin, 'review-return')
    admin.click('[data-action=refund-dialog]')
    submit(admin, 'refund', amount_vnd=str(data['total_vnd']), reference_code='TEST-REFUND')
    assert customer.request.get(base + 'api/session').json()['wallet_balance_vnd'] == 500000
    print('Links + wallet + delivery + inspection + refund OK')
    customer.goto(base + '#shop')
    qr = order()
    intent = submit(customer, 'transfer')['intent']
    assert intent['order_code']==qr['order_code'] and qr['order_code'] in intent['transfer_content']
    assert intent['amount_vnd']==qr['total_vnd']
    print('VietQR fixture amount + order code + memo verified')
    expect(customer.locator('canvas[data-qr]')).to_be_visible()
    qr_png = customer.locator('canvas[data-qr]').screenshot()
    assert zxingcpp.read_barcode(Image.open(io.BytesIO(qr_png))).text == intent['qr_payload']
    print('VietQR decoded matches intent; no banking service involved')
    customer.click('[data-action=transfer-report]')
    expect(customer.locator('[data-action=transfer-report]')).to_have_count(0)
    admin.goto(base + '#admin?tab=orders&id=' + qr['id'])
    submit(admin, 'reconcile', verified=True, reference_code='TEST-QR')
    assert customer.request.get(base + 'api/orders/' + qr['id']).json()['payment_status'] == 'paid'
    customer.goto(base + '#chat')
    submit(customer, 'chat-send', body='TEST chat')
    admin.goto(base + '#admin?tab=chat')
    admin.click('#support-chat-list a')
    submit(admin, 'chat-send', body='TEST reply')
    customer.click('[data-action=chat-refresh]')
    expect(customer.locator('#chat-messages')).to_contain_text('TEST reply')
    admin.goto(base + '#admin?tab=import')
    expect(admin.locator('main')).to_contain_text('99003.html')
    fixture = browser.new_page()
    fixture.route('**/*', lambda route: route.fulfill(content_type='text/html; charset=UTF-8',body="""
        <h1>帆布购物袋</h1><div class="price-text">¥29.90</div>
        <div class="gallery"><img data-src="//img.alicdn.com/a.jpg"><img data-src="//img.alicdn.com/b.jpg"></div>
        <div class="sku-item" title="黑色"><img data-src="//img.alicdn.com/b.jpg"></div>
        <div class="attribute-item">TEST 20cm</div>"""))
    fixture.goto('https://detail.1688.com/offer/1230099.html?track=test')
    fixture.add_script_tag(path=ROOT/'mooz-extension/extract.js')
    item = fixture.evaluate('extractProduct()')
    assert item['price_cny']==29.90 and len(item['images'])==2 and len(item['skus'])==1 and item['specs']==['TEST 20cm']
    fixture.evaluate("document.querySelector('.price-text').innerText='10 - 13'")
    assert fixture.evaluate('extractProduct().price_cny') is None
    fixture.close()
    popup = browser.new_page()
    popup.set_content((ROOT/'mooz-extension/popup.html').read_text().split('<script')[0])
    popup.add_script_tag(path=ROOT/'mooz-extension/extract.js')
    popup.add_script_tag(path=ROOT/'mooz-extension/popup.js')
    # No extension privileges or real clipboard. Exercise popup.js against the captured fixture.
    popup.evaluate("""item => {
      window.chrome = {tabs:{query:async()=>[{id:1}]},
                       scripting:{executeScript:async()=>[{result:item}]}};
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>window.copied=value}});
    }""", item)
    popup.click('button')
    expect(popup.locator('[role=status]')).to_contain_text('Đã sao chép')
    copied = popup.evaluate('window.copied')
    assert json.loads(copied) == item
    popup.close()
    print('popup.js simulated Chrome APIs + simulated clipboard JSON round-trip OK')
    result = submit(admin,'paste',json=copied)
    assert result['drafts'][0]['has_remaining_chinese']
    expect(admin.locator('main')).to_contain_text('Còn chữ Hán')
    admin.click('[data-action=batch]')
    expect(admin.locator('[data-action=approve]')).to_be_visible()
    assert len(customer.request.get(base+"api/products").json()["products"])==5
    admin.screenshot(path=out/'review.png',full_page=True)
    with admin.expect_response(lambda r: r.url.endswith('/approve')) as approve:
        admin.click('[data-action=approve]')
    product_id = approve.value.json()['product_id']
    customer.goto(base+'#detail?id='+product_id)
    expect(customer.locator('main')).to_contain_text('Túi mua sắm vải canvas')
    expect(customer.locator('main')).to_contain_text('TEST 20cm')
    customer.click('.thumbs button:nth-child(2)')
    expect(customer.locator('.gallery>button img')).to_have_attribute('src',item['images'][1])
    customer.click('.thumbs button:first-child')
    customer.select_option('[name=sku_name]','Màu đen')
    expect(customer.locator('.gallery>button img')).to_have_attribute('src',item['images'][1])
    customer.click('[data-action=zoom]')
    expect(customer.locator('.zoom')).to_be_visible()
    customer.click('#dialog [aria-label=Đóng]')
    print('Mock 1688 DOM -> JSON title/price/images/SKU/specs, ambiguous price null, Han alert, review before publish, thumbnails/SKU/zoom OK')
    admin.goto(base+'#admin?tab=config')
    submit(admin,'payment-config',pay_later=False)
    submit(admin,'rates',china_shipping_vnd='12000',local_shipping_vnd='8000',minimum_deposit_vnd='90000')
    customer.goto(base+'#links')
    submit(customer,'preview',url='https://detail.1688.com/offer/99004.html')
    customer.click('.product-title')
    customer.select_option('[name=sku_name]','Màu kem')
    submit(customer,'add-cart',quantity='2')
    customer.goto(base+'#cart')
    customer.select_option('[name=plan]','deposit')
    expect(customer.locator('#due')).to_contain_text('119.883')
    customer.screenshot(path=out/'deposit.png',full_page=True)
    submit(customer,'edit-item',quantity='1')
    customer.select_option('[name=plan]','deposit')
    expect(customer.locator('#due')).to_contain_text('90.000')
    dep=submit(customer,'checkout',customer_name='TEST',phone='0000000000',shipping_address='TEST')
    assert dep['total_vnd']==129883 and dep['due_now_vnd']==90000
    expect(customer.locator('[data-form=transfer] [name=amount_vnd]')).to_have_value('90000')
    expect(customer.locator('[data-action=pay-later]')).to_have_count(0)
    customer.locator('summary',has_text='Trả bằng ví').click()
    paid=submit(customer,'wallet')['order']
    assert paid['remaining_amount_vnd']==39883 and paid['payment_status']=='partial'
    expect(customer.locator('.timeline')).to_contain_text('✓ Xác nhận cọc')
    customer.screenshot(path=out/'timeline.png',full_page=True)
    print('TEST fees 12000+8000 once/order: 2 pcs 239765 -> 119883; 1 pc 129883 -> min 90000; wallet partial remaining 39883. Disabled pay-later hidden.')
    assert not errors, errors
    print('QR reconciliation + chat OK')


with ExitStack() as stack:
    crawler_port, app_port = port(), port()
    crawler = 'http://127.0.0.1:' + crawler_port
    base = 'http://127.0.0.1:' + app_port + '/'
    server(stack, 'crawler-tool', [sys.executable, '-m', 'uvicorn', 'main:app',
           '--port', crawler_port, '--log-level', 'error'], crawler + '/openapi.json',
           PRODUCT_API_URL='', PRODUCT_DEMO='true')
    server(stack, 'backend', ['node', 'src/app.js'], base + 'health', DATABASE_URL='',
           BACKEND_PORT=app_port, CRAWLER_URL=crawler, ACCOUNT_LINK_SECRET=KEY, AI_API_URL='',
           AI_API_KEY='', SESSION_COOKIE_SECURE='false', SHOP_PUBLIC_ORIGIN='', NODE_ENV='test',
           EXCHANGE_RATE_CNY_VND='3500', SERVICE_FEE_PERCENT='5', SESSION_COOKIE_SECRET=secrets.token_hex(32))
    pw = stack.enter_context(sync_playwright())
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    stack.callback(browser.close)
    shop(browser, base)
