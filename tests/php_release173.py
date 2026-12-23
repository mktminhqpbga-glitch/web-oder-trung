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
        p=b.new_page()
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
        v=b.new_page()
        for x in [a,u,v]:x.set_default_timeout(3500)
        def go(x,path=''):x.goto(url+path)
        def click(x,t):x.get_by_role('button',name=t,exact=True).first.click()
        def fill(x,**data):
            for k,value in data.items():x.locator('[name='+k+']').first.fill(value)
        def snap(x,n):
            for w in (1920,390):
                x.set_viewport_size({'width':w,'height':844 if w==390 else 1080})
                x.wait_for_timeout(150)
                assert x.evaluate('document.documentElement.scrollWidth<=innerWidth'),n
                x.screenshot(path=out/f"{n}-{w}.png",full_page=True,scale="css")
        u=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
        a.set_default_timeout(7000)
        import base64,hashlib,time
        assets=Path(sys.argv[3])/'workflow/assets'
        images=[d/'hero.webp',assets/'fashion.jpg',assets/'portrait.jpg']
        def verify(node,path):
            assert node.evaluate('img=>img.complete && img.naturalWidth>0')
            original=path.read_bytes()
            received=base64.b64decode(node.get_attribute('src').split(',',1)[1],validate=True)
            assert original==received
            print(path.name,len(received),'original and browser bytes identical SHA256',hashlib.sha256(received).hexdigest())
        go(a,'admin/?p=announcement')
        go(u)
        snap(u,'before')
        fill(a,announcement='MooZ · Thông báo thử 173')
        start=time.monotonic()
        click(a,'Xuất bản')
        expect(u.locator('body')).to_contain_text('Thông báo thử 173',timeout=20000)
        print('Customer already open, no manual reload. Publish visible after %.2fs'%(time.monotonic()-start))
        snap(u,'published')
        snap(a,'audit')
        start=time.monotonic()
        click(a,'Quay lại bản trước')
        expect(u.locator('body')).not_to_contain_text('Thông báo thử 173',timeout=20000)
        print('Single click undo, no manual reload. Previous content restored after %.2fs'%(time.monotonic()-start))
        snap(u,'restored')
        go(a,'admin/?p=banners')
        for i,path in enumerate(images,1):
            slide=a.locator(f'[data-slide="{i}"]')
            slide.locator('.keep-original').check()
            slide.locator('.toggle-line input').check()
            slide.locator('[name$="[headline]"]').fill('MooZ · Banner thử '+str(i))
            with a.expect_file_chooser() as picker:click(slide,'Chọn ảnh tải lên')
            picker.value.set_files(path)
            expect(slide.locator('.image-status')).to_contain_text('Ảnh gốc')
        with a.expect_request(lambda r:r.method=='POST') as req:click(a,'Xuất bản')
        assert 'multipart/form-data' in req.value.headers['content-type']
        a.reload()
        for i,path in enumerate(images,1):
            verify(a.locator(f'[data-slide="{i}"] .sample img'),path)
        snap(a,'three-admin')
        go(u)
        for i,path in enumerate(images):
            verify(u.locator('.cover,.secondary-cover').nth(i),path)
        snap(u,'three-live')
        print('Three distinct original banners persisted and served OK')
        go(u,'?p=links')
        fill(u,url='https://detail.1688.com/offer/99173.html');click(u,'Gửi link')
        go(a,'admin/?p=links')
        a.get_by_text('Nhập tay',exact=True).first.click()
        fill(a,title='Mẫu thử nội bộ 173',price='1')
        a.check('[name=reviewed]');a.locator('[name=send_offer]').click()
        u.reload()
        expect(u.locator('.request')).to_contain_text('Mẫu thử nội bộ')
        snap(u,'no-photo')
        go(a,'admin/?p=products&id=1')
        fill(a,shop='TEST SHOP',origin='TEST PLACE',moq='1',freight='TEST COST')
        a.locator('[name=product_file]').set_input_files(images[1])
        click(a,'Lưu sản phẩm')
        u.reload()
        expect(u.locator('.request')).to_contain_text('TEST SHOP')
        verify(u.locator('.request .card img'),images[1])
        go(v,'?p=detail&id=1')
        expect(v.locator('body')).not_to_contain_text('Mẫu thử nội bộ')
        snap(u,'original')
        go(a,'admin/?p=products&id=1')
        fill(a,price='2');click(a,'Lưu sản phẩm')
        go(u,'?p=detail&id=1')
        expect(u.locator('body')).not_to_contain_text('Mẫu thử nội bộ')
        print('Private offer survives photo edit. Other owner denied. Price change invalidates old grant OK')
    finally:srv.terminate();srv.wait()
