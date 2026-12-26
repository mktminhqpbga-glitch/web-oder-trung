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
        import base64,re
        raw=Path('backend/public/index.html').read_text()
        photos=[base64.b64decode(data) for data in re.findall(r"'https://[^']+':'data:image/webp;base64,([^']+)'",raw)]
        assert len(set(photos))==4
        admin=p
        admin.set_default_timeout(7000)
        host='https://images.invalid/'
        def publish(sources):
            admin.goto(url+'admin/?p=banners')
            for i,src in enumerate(sources,1):
                row=admin.locator(f'[data-slide="{i}"]')
                row.locator('.toggle-line input').check()
                row.locator('[name$="[headline]"]').fill(['MooZ','Gợi ý cho bạn','Khám phá thêm'][i-1])
                row.locator('[name$="[photo]"]').fill(src)
                row.locator('[name$="[target]"]').fill(['/products','/?p=products','/san-pham/'][i-1])
                row.locator('[name$="[cta]"]').fill('Sản phẩm')
            with admin.expect_navigation():
                admin.get_by_role('button',name='Xuất bản',exact=True).first.click()
        def snap(page,key,w):
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(key,w)
            page.screenshot(path=out/f'{key}-{w}.png',full_page=True)
        def load(route):
            key=route.request.url.split('/')[-1].split('?')[0]
            if key=='broken':
                route.abort()
                return
            route.fulfill(body={'bag':photos[0],'cup':photos[2],'main':(d/'hero.webp').read_bytes()}[key],content_type='image/webp')
        admin.route(host+'**',load)
        publish([host+'main',host+'bag',host+'bag?utm_source=shop#same'])
        expect(admin.locator('[data-slide="3"] .pill')).to_contain_text('Ẩn do trùng')
        for w in [1366,390]:
            admin.set_viewport_size({'width':w,'height':844})
            admin.evaluate('window.scrollTo(0,0)')
            snap(admin,'admin-duplicate',w)
            held=[]
            page=b.new_page(viewport={'width':w,'height':844})
            page.set_default_timeout(6000)
            def serve(route):
                if route.request.url.endswith('/main'):held.append(route)
                else:route.fulfill(body=photos[0],content_type='image/webp')
            page.route(host+'**',serve)
            page.goto(url,wait_until='domcontentloaded')
            expect(page.locator('.secondary-cover')).to_have_count(1)
            for link in page.locator('.hero-actions a.btn,.banner-strip a').all():
                expect(link).to_have_attribute('href','/?p=shop#shop')
                response=page.request.get(link.evaluate('e=>e.href'))
                assert response.status==200 and 'id="shop"' in response.text()
            print('PASS',w,'banner catalog links and destination')
            expect(page.locator('.cover.loading + span')).to_be_visible()
            before=page.locator('.finder').bounding_box()
            frame=page.locator('.cover-frame').bounding_box()
            page.wait_for_timeout(1600)
            snap(page,'slow',w)
            held.pop().fulfill(path=d/'hero.webp',content_type='image/webp')
            expect(page.locator('.cover.loading')).to_have_count(0)
            assert page.locator('.finder').bounding_box()==before
            assert page.locator('.cover-frame').bounding_box()==frame
            assert page.locator('.cover,.secondary-cover').evaluate_all('imgs=>imgs.length===2 && imgs.every(i=>i.naturalWidth>0)')
            snap(page,'unique',w)
            page.reload(wait_until='domcontentloaded')
            expect(page.locator('.cover.loading')).to_be_visible()
            held.pop().abort()
            expect(page.locator('.banner-unavailable')).to_be_visible()
            assert page.locator('.cover-frame').bounding_box()==frame
            assert page.locator('.finder').bounding_box()==before
            snap(page,'failed',w)
            page.close()
            print('PASS',w,'slow hero 1600ms, load and failure shift 0, repeated URL reduced to one secondary')
        publish([host+'main',host+'bag',host+'cup'])
        for w in [1366,390]:
            page=b.new_page(viewport={'width':w,'height':844})
            page.route(host+'**',load)
            page.goto(url)
            assert page.locator('.secondary-cover').evaluate_all('els=>els.length===2 && els.every(i=>i.naturalWidth>0)')
            snap(page,'distinct',w)
            page.close()
        publish([host+'main','',host+'broken'])
        page=b.new_page(viewport={'width':390,'height':844})
        page.route(host+'**',lambda r:r.abort())
        for where in ('','?p=quotes'):
            page.goto(url+where)
            expect(page.locator('.banner-unavailable')).to_be_visible()
            expect(page.locator('.banner-strip,.secondary-cover')).to_have_count(0)
            expect(page.locator('main img[src$="hero.webp"]')).to_have_count(0)
        print('PASS distinct retained, missing and broken secondaries omitted, quote and home report failed image')
    finally:
        srv.terminate()
        srv.wait()
