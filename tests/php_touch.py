import os
import tempfile,zipfile,subprocess,secrets,socket
from pathlib import Path
shots=Path(os.environ.get('MOOZ_SHOTS','.'))
from playwright.sync_api import sync_playwright,expect
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    d=Path(tmp)
    zipfile.ZipFile('MooZ-InfinityFree.zip').extractall(d)
    with socket.socket() as s:
        s.bind(('127.0.0.1',0));addr='127.0.0.1:'+str(s.getsockname()[1])
    srv=subprocess.Popen(['php8.4','-d','session.save_path=/tmp','-S',addr],cwd=d,stderr=subprocess.DEVNULL)
    try:
        b=pw.chromium.launch(executable_path='/usr/bin/chromium')
        url='http://'+addr+'/'
        a=b.new_page()
        a.goto(url)
        (d/a.locator('code').inner_text()).touch()
        password=secrets.token_hex(16)
        for btn in ['Cài đặt MooZ','Đăng nhập']:
            a.fill('[name=login]','test_admin')
            a.fill('[name=password]',password)
            a.get_by_role('button',name=btn,exact=True).click()
        a.goto(url+'admin/?p=products')
        a.fill('[name=title]','Đồ dùng thử')
        a.fill('[name=price]','1')
        a.get_by_text('Lưu sản phẩm').click()
        for w in [320,360,390,430]:
            p=b.new_page(viewport=dict(width=w,height=844),is_mobile=True,has_touch=True,device_scale_factor=2)
            p.set_default_timeout(3500)
            def check(label):
                assert p.evaluate('innerWidth===document.documentElement.scrollWidth && innerWidth')==w,(w,label,p.evaluate('[innerWidth,document.documentElement.scrollWidth]'))
            if w==390:
                held=[]
                p.route('**/hero.webp',lambda route:held.append(route),times=1)
                p.goto(url,wait_until='domcontentloaded')
                expect(p.locator('.cover.loading')).to_be_visible()
                p.screenshot(path=shots/'loading-390.png')
                y=p.locator('.finder').bounding_box()['y']
                expect(p.get_by_text('Đang tải ảnh…')).to_be_visible()
                assert p.locator('.cover-frame').evaluate("e=>getComputedStyle(e).backgroundImage==='none' && ['rgb(230, 230, 230)','rgb(237, 237, 237)'].includes(getComputedStyle(e).backgroundColor)")
                held.pop().continue_()
                expect(p.locator('.cover.loading')).to_have_count(0)
                assert p.locator('.finder').bounding_box()['y']==y
                print('390 banner held, loading text and reserved frame OK')
            p.goto(url);check('home')
            p.locator('.toggle').tap();check('nav')
            p.locator('#navigation a[href="/?p=links"]').tap()
            expect(p.locator('h1')).to_have_text('Đặt theo link')
            check('links')
            p.goto(url)
            p.locator('.quick').tap()
            if w==390:
                def replace_response(route):
                    result=route.fetch()
                    assert result.json()['count']==1
                    route.fulfill(status=200,content_type='text/html',body='<p>Test host</p>')
                p.route(url,replace_response,times=1)
            p.locator('dialog form button').tap()
            expect(p.locator('.bag b')).to_have_text('1')
            expect(p.locator('dialog form button')).to_be_enabled()
            expect(p.locator('dialog .cart-toast')).to_contain_text('Đã thêm')
            box=p.locator('dialog .cart-toast').bounding_box()
            assert abs(box['x']+box['width']/2-w/2)<1 and abs(844-box['y']-box['height']-18)<1
            if w==390:
                print('390 HTML instead of JSON after add, counter 1 and toast OK')
                p.route(url,lambda route:route.abort(),times=1)
                p.locator('dialog form button').tap()
                expect(p.locator('dialog .cart-toast')).to_contain_text('Chưa xác nhận')
                expect(p.locator('dialog form button')).to_be_enabled()
                expect(p.locator('.bag b')).to_have_text('1')
                print('390 failed POST, counter unchanged and button enabled OK')
            p.locator('dialog .heading button').tap()
            p.locator('.bag').tap()
            expect(p.locator('h2').first).to_contain_text('3.675')
            check('cart')
            assert p.locator('.cart-edit').bounding_box()['y']>p.locator('.cart-info .money').bounding_box()['y']
            p.screenshot(path=shots/f'cart-{w}.png',full_page=True)
            p.select_option('select[name=plan]','deposit')
            expect(p.locator('[data-plan=deposit]')).to_be_visible()
            p.select_option('select[name=plan]','full')
            for key,v in [('name','Khách TEST'),('phone','0000000000'),('address','Địa chỉ thử')]:
                p.locator('[name='+key+']').fill(v)
            p.get_by_role('button',name='Chốt đơn',exact=True).tap()
            expect(p.locator('.order small')).to_contain_text('giờ Việt Nam')
            check('orders')
            p.screenshot(path=shots/f'touch-{w}.png',full_page=True)
            p.close()
            print(w,'touch Chromium 2x: nav, quote page, quick add, cart, 1 CNY = 3675, full simulation, tracking VN OK')
    finally:srv.terminate();srv.wait()
