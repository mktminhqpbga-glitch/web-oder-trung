import tempfile,zipfile,subprocess,secrets,socket
from pathlib import Path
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
            p.goto(url);check('home')
            p.locator('.toggle').tap();check('nav')
            p.locator('.link-action').tap()
            expect(p.locator('h1')).to_have_text('Đặt theo link')
            check('links')
            p.goto(url)
            p.locator('.quick').tap()
            p.locator('dialog form button').tap()
            expect(p.locator('.bag b')).to_have_text('1')
            p.locator('dialog .heading button').tap()
            p.locator('.bag').tap()
            expect(p.locator('h2').first).to_contain_text('3.675')
            check('cart')
            for key,v in [('name','Khách TEST'),('phone','0000000000'),('address','Địa chỉ thử')]:
                p.locator('[name='+key+']').fill(v)
            p.get_by_text('Chốt đơn').tap()
            expect(p.locator('.order small')).to_contain_text('giờ Việt Nam')
            check('orders')
            p.screenshot(path='touch-'+str(w)+'.png',full_page=True)
            p.close()
            print(w,'touch Chromium 2x: nav, quote page, quick add, cart, 1 CNY = 3675, pay later, tracking VN OK')
    finally:srv.terminate();srv.wait()
