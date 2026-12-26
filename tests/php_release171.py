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
        for x in [a,u,v]:x.set_default_timeout(15000)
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
        u=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2)
        u.set_default_timeout(15000)
        # Avoid racing the explicit manual reload after publishing.
        u.route('**/?public_revision=1',lambda route:route.abort())
        for x in [a,u]:
            x.route('https://img.invalid/**',lambda r:r.fulfill(path=d/'hero.webp',content_type='image/webp') if r.request.url.endswith('mock.webp') else r.abort())
        go(a,'admin/?p=content')
        fill(a,address='TEST CONTACT',warehouse='TEST WAREHOUSE')
        click(a,'Xuất bản');go(a,'admin/?p=logo')
        a.locator('#logo-file').set_input_files(d/'hero.webp')
        expect(a.locator('#logo-preview')).to_be_visible()
        click(a,'Xuất bản');go(u)
        for t in ['TEST CONTACT','TEST WAREHOUSE']:expect(u.locator('.contact')).to_contain_text(t)
        assert u.locator('.brand-img').last.evaluate('i=>i.naturalWidth')>0
        snap(a,'logo')
        click(a,'Quay lại bản trước')
        u.reload();expect(u.locator('.brand-img')).to_have_count(0);expect(u.locator('.contact')).to_contain_text('TEST WAREHOUSE')
        go(a,'admin/?p=content');click(a,'Quay lại bản trước')
        u.reload();expect(u.locator('.contact')).not_to_contain_text('TEST WAREHOUSE')
        print('Logo upload, separate contact and warehouse, rollback OK')
        go(a,'admin/?p=banners')
        for i in (2,3):
            row=a.locator('[data-slide="'+str(i)+'"]')
            row.locator('.toggle-line input[type=checkbox]').check()
            row.locator('[name$="[headline]"]').fill('Bộ sưu tập '+str(i))
            row.locator('[name$="[photo]"]').fill('https://img.invalid/broken.webp')
            expect(row.locator('.image-status')).to_contain_text('Không tải được ảnh')
            row.locator('.keep-original').uncheck()
            with a.expect_file_chooser() as picker:click(row,'Chọn ảnh tải lên')
            picker.value.set_files(d/'hero.webp')
            expect(row.locator('.image-status')).to_contain_text('Ảnh đã cắt')
            with a.expect_navigation():click(row,'Tải lên hosting và lưu nháp')
            a.reload()
            assert row.locator('.sample img').get_attribute('src').startswith('data:image')
        click(a,'Xuất bản')
        u.reload()
        expect(u.locator('.secondary-cover')).to_have_count(1)
        assert u.locator('.secondary-cover').evaluate_all('els=>els.every(i=>i.naturalWidth===1000)')
        snap(u,'banners')
        print('Broken HTTPS fallback, file chooser uploads slots 2/3, reload and publish, one unique 1000px banner OK')
        go(a,'admin/?p=products')
        link='https://detail.1688.com/offer/99123.html'
        fill(a,title='Túi thử nghiệm',source=link,photo='https://img.invalid/mock.webp',price='1',shop='TEST SHOP',moq='3',origin='TEST PLACE',freight='TEST COST',description='TEST DESCRIPTION')
        a.check('[name=reviewed]');click(a,'Lưu sản phẩm')
        go(u);u.locator('.toggle').tap();u.locator('header a[href="/?p=quotes"]').tap()
        for q in ('TUI',link+'?ref=test',link.replace('99123','99121')):
            u.fill('[name=keyword]',q);u.get_by_role('button',name='Tìm báo giá').tap()
            if '99121' in q:
                expect(u.locator('.offer')).to_have_count(0)
                expect(u.locator('[name=url]')).to_have_value('')
                assert u.locator('[name=source_ref]').input_value()
                assert 'detail.1688.com' not in u.locator('main').inner_html()
                expect(u.locator('body')).to_contain_text('Chờ báo giá')
                break
            card=u.locator('.offer')
            for val in ['TEST SHOP','TEST PLACE','TEST COST','MOQ','3.675','TEST DESCRIPTION']:expect(card).to_contain_text(val)
            assert card.locator('.card img').evaluate('i=>i.naturalWidth')>0
            assert card.locator('.card .money').first.bounding_box()['height']<36
            snap(u,'quote-result')
        print('Touch menu, keyword, tracked 1688 link, image, shop, MOQ, freight, single-line price and unknown fallback OK')
        go(u,'?p=detail&id=1');fill(u,qty='3')
        u.get_by_role('button',name='Mua ngay').tap()
        expect(u.locator('.deposit-example')).to_contain_text('5.512')
        snap(u,'deposit')
        u.select_option('[name=plan]','full');fill(u,name='TEST',phone='0000000000',address='TEST')
        u.get_by_role('button',name='Chốt đơn').tap()
        expect(u.locator(".order")).to_have_count(1)
        go(u,'?p=orders')
        expect(u.locator('.payment-label')).to_have_text('Trả đủ 100%')
        u.get_by_text('Xem chi tiết đơn →').tap()
        expect(u.locator('h1')).to_have_text('Chi tiết đơn hàng')
        expect(u.locator('.single-order .order')).to_have_count(1)
        snap(u,'order-detail')
        print('Remaining after deposit 5512 visible on initial cart, full badge, touch order detail OK')
    finally:srv.terminate();srv.wait()
