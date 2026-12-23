import tempfile,zipfile,subprocess,secrets,socket
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import sys
out=Path(sys.argv[2])
out.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    d=Path(tmp)
    zipfile.ZipFile(sys.argv[1]).extractall(d)
    with socket.socket() as s:
        s.bind(('127.0.0.1',0));addr='127.0.0.1:'+str(s.getsockname()[1])
    srv=subprocess.Popen(['php8.4','-d','extension=curl','-d','session.save_path=/tmp','-S',addr],cwd=d,stderr=subprocess.DEVNULL)
    try:
        b=pw.chromium.launch(executable_path='/usr/bin/chromium')
        touch='--touch' in sys.argv
        p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2) if touch else b.new_page()
        print('Admin Chromium touch emulation 390px' if touch else 'Admin Chromium desktop and 390px')
        url='http://'+addr+'/'
        p.goto(url)
        (d/p.locator('code').inner_text()).touch()
        password=secrets.token_hex(16)
        for btn in ['Cài đặt MooZ','Đăng nhập']:
            p.fill('[name=login]','test_admin')
            p.fill('[name=password]',password)
            p.get_by_role('button',name=btn,exact=True).click()
        a=p
        u=b.new_page()
        v=b.new_page(has_touch=touch)
        for x in [a,u,v]:x.set_default_timeout(3500)
        def go(x,path=''):x.goto(url+path)
        def click(x,t):
            button=x.get_by_role('button',name=t,exact=True).first
            if touch:
                with x.expect_navigation():button.tap()
            else:button.click()
        def fill(x,**data):
            for k,value in data.items():x.locator('[name='+k+']').first.fill(value)
        def snap(x,n):
            for w in ((390,) if touch else (1920,390)):
                x.set_viewport_size({'width':w,'height':844 if w==390 else 1080})
                x.wait_for_timeout(150)
                assert x.evaluate('document.documentElement.scrollWidth<=innerWidth'),n
                x.screenshot(path=out/f"{n}-{w}.png",full_page=True,scale="css")
        u=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
        a.set_default_timeout(7000)
        import time,base64,hashlib
        go(a,'admin/?p=logo')
        expect(a.locator('#wordmark')).to_be_visible()
        expect(a.locator('#wordmark')).to_have_text('MooZ')
        snap(a,'logo')
        a.locator('#logo-file').set_input_files(d/'hero.webp')
        expect(a.locator('#logo-preview')).to_be_visible()
        expect(a.locator('#wordmark')).to_be_hidden()
        a.locator('#reset-logo').click()
        expect(a.locator('#wordmark')).to_be_visible()
        print('PASS logo text -> image -> text')
        go(a,'admin/?p=announcement')
        expect(a.locator('[name=announcement_enabled]')).to_be_checked()
        snap(a,'notice')
        go(u)
        expect(u.locator('.shop-alert')).to_contain_text('không chuyển tiền thật')
        a.uncheck('[name=announcement_enabled]')
        click(a,'Xuất bản')
        u.reload()
        expect(u.locator('.shop-alert')).to_have_count(0)
        click(a,'Quay lại bản trước')
        u.reload()
        expect(u.locator('.shop-alert')).to_have_count(1)
        print('PASS default notice ON, publish OFF, undo ON')
        go(a,'admin/?p=inventory&priority=P1')
        expect(a.locator('.inventory')).to_contain_text('Mobile 390px')
        snap(a,'inventory')
        link='https://detail.1688.com/offer/99174.html'
        go(a,'admin/?p=products')
        fill(a,title='TEST BG-16',source=link,price='1')
        a.check('[name=reviewed]');click(a,'Lưu sản phẩm')
        go(u,'?p=links')
        csrf=u.locator('[name=csrf]').first.input_value()
        for i in range(15):
            assert u.request.post(url+'?p=links',form=dict(action='link',csrf=csrf,url=f'https://detail.1688.com/offer/990{i}.html'),max_redirects=0).status==303
        for x in [u,v]:
            go(x,'?p=links');fill(x,url=link);click(x,'Gửi link')
        go(a,'admin/?p=links&q=BG-16')
        action=a.get_by_role('link',name='Bổ sung ảnh BG-16',exact=True)
        if touch:action.tap()
        else:action.click()
        expect(a.locator('h1')).to_contain_text('BG-16')
        expect(a.locator('[name=price]')).to_have_count(0)
        expect(a.locator('.locked')).to_contain_text('3.675')
        fields=a.locator('.photo-desk form').evaluate('f=>Object.fromEntries(new FormData(f))')
        fields.pop('product_file',None)
        denied=a.request.post(a.url,form={**fields,'price':'999'})
        assert 'không được sửa giá' in denied.text()
        print('BG-16 direct price field rejected; no price input')
        path=Path(sys.argv[3])/'workflow/assets/fashion.jpg'
        a.locator('[name=product_file]').set_input_files(path)
        fill(a,freight_cny='2.50')
        snap(a,'bg16')
        click(a,'Lưu ảnh BG-16')
        expect(a.locator('body')).to_contain_text('Đã lưu ảnh riêng')
        snap(a,'saved')
        u.reload();v.reload()
        photo=u.locator('#quote-16 .card img')
        expect(photo).to_have_count(1)
        assert base64.b64decode(photo.get_attribute('src').split(',')[1])==path.read_bytes()
        expect(u.locator('#quote-16')).to_contain_text('3.675')
        expect(v.locator('#quote-17 .card img')).to_have_count(0)
        expect(u.locator('#quote-16 .cn-freight')).to_contain_text('8.750')
        expect(v.locator('#quote-17 .cn-freight')).to_contain_text('Chờ shop xác nhận')
        expect(u.locator('#quote-16')).not_to_contain_text('detail.1688.com')
        u.locator('#quote-16').screenshot(path=out/'quote-390.png',scale='css')
        snap(u,'customer')
        go(v,'?p=detail&id=1&bg=16')
        expect(v.locator('.detail img')).to_have_count(0)
        go(u,'?p=detail&id=1&bg=16')
        expect(u.locator('.detail img')).to_have_count(1)
        expect(u.locator('.detail .cn-freight')).to_contain_text('8.750')
        print('PASS BG-16 2.50 CNY = 8750 VND, item 3675, BG-17 unknown, mobile overflow 0')
        print('Synthetic BG-16 bytes match, price 3675 unchanged, BG-17 same URL and direct cross-owner photo denied OK')
    finally:srv.terminate();srv.wait()
