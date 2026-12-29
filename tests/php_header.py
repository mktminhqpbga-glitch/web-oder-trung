import tempfile,zipfile,subprocess,secrets,socket
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import sys
out=Path(sys.argv[2])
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
        out.mkdir(parents=True,exist_ok=True)
        p.goto(url+'admin/?p=products')
        p.fill('[name=title]','Túi thử nghiệm')
        p.fill('[name=price]','1')
        p.get_by_text('Lưu sản phẩm').click()
        guest=b.new_page()
        guest.goto(url)
        assert not guest.locator('.manager-entry').count()
        guest.close()
        for width in (1366,320,360,390,430):
            p.set_viewport_size(dict(width=width,height=844))
            for path,screen in [('', 'home'),('?p=account','account')]:
                p.goto(url+path)
                bar=p.locator('.manager-entry')
                expect(bar).to_be_in_viewport()
                assert bar.locator('a').evaluate_all('links=>links.length===3 && links.every(a=>a.offsetHeight>=44 && a.getBoundingClientRect().right<=innerWidth && a.scrollWidth<=a.clientWidth+1)')
                assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
                p.screenshot(path=out/f'entry-{screen}-{width}.png')
            for label,dest in [('Vào Admin','admin/'),('Xử lý BG','admin/?p=links'),('Ảnh BG','admin/?p=inventory#bg-status')]:
                p.goto(url+'?p=account')
                p.locator('.manager-entry').get_by_text(label,exact=True).click()
                assert p.url==url+dest,p.url
            expect(p.locator('#bg-status')).to_have_attribute('open','')
            if width in (1366,390):
                p.locator('#flow-checks summary').first.click()
                p.locator('#flow-checks a[href="#operations"]').click()
                expect(p.locator('#operations')).to_have_attribute('open','')
                p.locator('[name=history]').fill('BG-16')
                p.locator('#operations button').click()
                clear=p.get_by_text('Xóa bộ lọc lịch sử',exact=True)
                expect(clear).to_be_visible()
                p.locator('#operations').screenshot(path=out/f'history-filter-{width}.png')
                clear.click()
                expect(p.locator('#operations input[name=history]')).to_have_value('')
                expect(p.locator('#operations')).to_have_attribute('open','')
                print('PASS deep link, history filter, clear and reopen',width)
            print('PASS manager shortcuts above fold, account and storefront',width)
        for w,h in [(1920,1080),(390,844)]:
            p.set_viewport_size(dict(width=w,height=h))
            for path in ['admin/','admin/?p=inventory','admin/updates/']:
                p.goto(url+path)
                target=p.locator('header nav a[href="/admin/?p=products"]')
                expect(target).to_be_visible()
                target.click()
                expect(p.locator('[name=title]').first).to_be_visible()
                assert p.url==url+'admin/?p=products'
            print('PASS',w,'Admin products from orders, inventory, updates')
            u=b.new_page(viewport=dict(width=w,height=h),is_mobile=w==390,has_touch=w==390)
            u.set_default_timeout(5000)
            def snap(key):
                if w==390 and not key.startswith('loading'):u.wait_for_timeout(300)
                assert u.evaluate('document.documentElement.scrollWidth===innerWidth')
                u.screenshot(path=out/f'{key}-{w}.png',full_page=True)
            held=[]
            u.route('**/hero.webp',lambda r:held.append(r),times=1)
            u.goto(url,wait_until='domcontentloaded')
            expect(u.locator('.cover.loading')).to_be_visible()
            y=u.locator('.finder').bounding_box()['y']
            motion="getComputedStyle(document.querySelector('.cover-frame'),'::before').transform"
            x=u.evaluate(motion)
            u.wait_for_timeout(180)
            assert u.evaluate(motion)!=x
            for n,f in enumerate([.25,.5,.75]):
                u.evaluate("""f=>{const a=document.getAnimations().find(a=>a.animationName==='sweep');
                    a.pause();a.currentTime=f*a.effect.getTiming().duration}""",f)
                snap('loading'+str(n))
            u.emulate_media(reduced_motion='reduce')
            assert u.evaluate(motion)=='none'
            held.pop().continue_()
            expect(u.locator('.cover.loading')).to_have_count(0)
            assert u.locator('.finder').bounding_box()['y']==y
            print(w,'sweep motion, reduced motion, shift 0 OK')
            u.emulate_media(reduced_motion='no-preference')
            for key in ['shop','detail','cart','links','orders','login','chat']:
                u.goto(url+('' if key=='shop' else '?p='+key+('&id=1' if key=='detail' else '')))
                if w==390:u.locator('.toggle').tap()
                target='/?p=shop#shop' if key in ('shop','detail') else '/?p='+key
                expect(u.locator('header [aria-current]')).to_have_count(1)
                expect(u.locator('header [aria-current]')).to_have_attribute('href',target)
                assert u.locator("header [aria-current]").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(237, 237, 237)"
                for link in u.locator('header a,footer a').all():
                    response=u.request.get(link.evaluate('a=>a.href'))
                    assert response.status==200,(response.url,response.status)
                if key=='shop':
                    expect(u.locator('footer a[href="/?p=shop#shop"]')).to_have_count(1)
                    u.locator('#navigation [aria-current]').click()
                    expect(u.locator('#shop')).to_be_visible()
                    if w==390:u.locator('.toggle').tap()
                snap(key)
                if w==390:u.locator('.toggle').tap()
                if key=='detail':
                    expect(u.locator('.detail .pending-photo')).to_have_count(0)
                    expect(u.locator('.detail.no-photo .purchase')).to_be_visible()
                    u.get_by_role('button',name='Thêm giỏ',exact=True).click()
                    expect(u.locator('.bag b')).to_have_text('1')
                if key=='cart':
                    expect(u.locator('.bag b')).to_have_text('1')
                    expect(u.locator('.checkout')).to_contain_text('3.675')
                    snap('basket')
            print(w,'7 routes and basket OK')
            u.close()
    finally:srv.terminate();srv.wait()
