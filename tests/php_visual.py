"""Capture a disposable package with local fixtures only. Usage: python tests/php_visual.py ZIP OUTPUT"""
import json, secrets, socket, subprocess, sys, tempfile, time, zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

out=Path(sys.argv[2])
out.mkdir(exist_ok=True,parents=True)
errors=[]
metrics={}
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    d=Path(tmp)
    zipfile.ZipFile(sys.argv[1]).extractall(d)
    cart_ui=(d/'version.txt').read_text().strip()>='1.6.5'
    current=(d/'version.txt').read_text().strip()!='1.6.1'
    revised=(d/'version.txt').read_text().strip()>'1.6.3'
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        addr='127.0.0.1:'+str(sock.getsockname()[1])
    base='http://'+addr+'/'
    log=tempfile.TemporaryFile()
    server=subprocess.Popen(['php8.4','-d','log_errors=1','-d','session.save_path=/tmp','-S',addr],cwd=d,stderr=log)
    try:
        browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
        a,u=browser.new_page(),browser.new_page()
        def mock(route):
            url=route.request.url
            if url.startswith(base):return route.continue_()
            if url=='https://img.invalid/sample.webp':return route.fulfill(path=d/'hero.webp',content_type='image/webp')
            route.fulfill(status=404,body='')
        for p in [a,u]:
            p.route('**/*',mock)
            p.on('pageerror',lambda err:errors.append(str(err)))
            p.on('response',lambda r:errors.append(r.status) if r.status>=500 else None)
            p.set_default_timeout(4000)
        def go(p,path):
            assert p.goto(base+path).ok
        def fill(p,**fields):
            for k,v in fields.items():p.locator('[name='+k+']').first.fill(v)
        def click(p,label):p.get_by_role('button',name=label,exact=True).first.click()
        def snap(p,key):
            for w,h in [(1920,1080),(320,844),(360,844),(430,844),(390,844)]:
                p.set_viewport_size(dict(width=w,height=h))
                p.mouse.move(0,0)
                p.evaluate('window.scrollTo(0,0)')
                p.wait_for_timeout(80)
                if cart_ui and key in ('cart-no-photo','checkout','invalid-phone'):
                    price=p.locator('.cart-info .money').bounding_box()
                    for box in p.locator('.cart-edit input:visible,.cart-edit button').all():
                        assert box.bounding_box()['y'] >= price['y']+price['height']
                    expect(p.locator('[data-plan=later]')).to_be_visible()
                    expect(p.locator('[data-plan=deposit]')).to_be_hidden()
                if cart_ui and key=='admin-links':expect(p.locator('.request .quoted')).to_be_visible()
                if cart_ui and key in ('waiting','orders') and (d/'version.txt').read_text().strip()>='1.6.6':
                    assert p.locator('main > [role=status]').evaluate('e=>getComputedStyle(e).borderLeftWidth')=='0px'
                name=f'{key}-{w}'
                metrics[name]=p.evaluate("""() => {
                    const visible=e=>e.getClientRects().length;
                    const all=[...document.querySelectorAll('a,button,input,select,textarea,summary')].filter(visible);
                    const size=e=>e.getBoundingClientRect();
                    return {
                        colored:[...document.querySelectorAll('body,body *')].filter(visible).filter(e=>{
                            const s=getComputedStyle(e);
                            return [s.color,s.backgroundColor,s.borderTopColor,s.boxShadow,s.outlineColor,s.fill,s.stroke,s.backgroundImage].some(v=>
                                v.includes('gradient(')||[...v.matchAll(/rgba?\\((\\d+), (\\d+), (\\d+)/g)].some(m=>m[1]!==m[2]||m[2]!==m[3]));
                        }).length,
                        overflow:document.documentElement.scrollWidth-innerWidth,
                        broken:[...document.images].filter(i=>visible(i)&&!i.naturalWidth).length,
                        smallButtons:all.filter(e=>e.matches('button,.btn')&&(size(e).height<44||size(e).width<44)).length,
                        clipped:all.filter(e=>e.matches('button,a,summary')&&e.scrollWidth>e.clientWidth+2&&e.clientWidth>0).length,
                        tiny:all.filter(e=>parseFloat(getComputedStyle(e).fontSize)<12).length,
                        logo:document.querySelector('.logo').textContent
                    }
                }""")
                p.screenshot(path=out/(name+'.png'),full_page=True,mask=[p.locator('code,input[type=password]')])
            print(key,metrics[name],flush=True)
        go(a,'')
        snap(a,'setup')
        (d/a.locator('code').inner_text()).touch()
        creds=dict(login='visual_test',password=secrets.token_hex(16))
        fill(a,**creds);click(a,'Cài đặt MooZ')
        snap(a,'admin-login')
        fill(a,**creds);click(a,'Đăng nhập')
        go(u,'');snap(u,'empty')
        for query in ['register','support']:
            response=u.goto(base+'?p='+query)
            if revised:assert response.status==404
            snap(u,'unknown-'+query)
        go(u,'?p=login');snap(u,'login')
        u.get_by_text('Tạo tài khoản',exact=True).click();snap(u,'register')
        go(u,'?p=cart');snap(u,'empty-cart')
        if cart_ui:expect(u.locator('article .link-action')).to_be_visible()
        go(u,'?p=links')
        fill(u,url='https://example.invalid/test');click(u,'Gửi link');snap(u,'invalid-link')
        link='https://detail.1688.com/offer/99003.html'
        fill(u,url=link);click(u,'Gửi link');snap(u,'waiting')
        if cart_ui:expect(u.locator('[role=status]')).to_contain_text('Đã gửi link thành công')
        if current:
            fill(u,url=link);click(u,'Gửi link')
            expect(u.locator('.request')).to_have_count(1)
            expect(u.locator('[role=status]')).to_contain_text('đã gửi link')
        go(a,'admin/?p=links&pending=1');snap(a,'admin-queue')
        if cart_ui:expect(a.locator('.request .waiting')).to_be_visible()
        a.get_by_text('Nhập tay').click()
        fill(a,title='Túi vải màu kem',price='20',variants='Kem,Đen',photo='https://img.invalid/sample.webp',description='Túi vải dùng hằng ngày. Dữ liệu kiểm thử.')
        a.locator('[name=active]').uncheck();click(a,'Lưu sản phẩm')
        go(a,'admin/?p=products&status=0');snap(a,'admin-draft')
        go(a,'admin/?p=links&pending=1');snap(a,'admin-pending-draft')
        if cart_ui:expect(a.locator('.request .waiting')).to_be_visible()
        if current:
            a.get_by_text('Tiếp tục nháp').click()
            expect(a.locator('[name=title]')).to_have_value('Túi vải màu kem')
            u.reload()
            expect(u.locator('.product')).to_have_count(0)
            print('Repeated URL, resume matching draft, no unpublished customer price OK')
        else:go(a,'admin/?p=products&id=1')
        a.locator('[name=active]').check();a.locator('[name=reviewed]').check()
        click(a,'Lưu sản phẩm');snap(a,'admin-products')
        if revised:
            expect(u.locator('.request .card')).to_have_count(1,timeout=14000)
            print('Waiting customer tab updated without manual reload')
        snap(u,'quote-live')
        if revised:
            u.get_by_text('Xem sản phẩm →',exact=True).click()
            expect(u.locator('h1')).to_have_text('Túi vải màu kem')
            assert 'detail&id=1' in u.url
            print('Quote CTA opens matching product OK')
        go(u,'?p=links');snap(u,'quoted')
        if cart_ui:expect(u.locator('.request .quoted')).to_be_visible()
        for title,photo in [('Mẫu thiếu ảnh','https://img.invalid/broken.jpg'),('Túi thử nghiệm có tên rất dài dùng để kiểm tra xuống dòng',''),('Mẫu thử thứ tư','https://img.invalid/sample.webp')]:
            go(a,'admin/?p=products')
            fill(a,title=title,photo=photo,price='30')
            click(a,'Lưu sản phẩm')
        go(u,'');snap(u,'home')
        click(u,'Menu');u.screenshot(path=out/'menu-390.png',full_page=True)
        if current:
            for term in ('TÚI','tui'):
                go(u,'?group=1688&q='+term)
                expect(u.locator('.catalog .product')).to_have_count(1)
            print('Vietnamese uppercase and unaccented search OK')
        go(u,'?group=1688&q=T%C3%BAi');snap(u,'filtered')
        click(u,'Chọn nhanh Túi vải màu kem');snap(u,'quick')
        go(u,'?p=detail&id=3');snap(u,'no-photo')
        click(u,'Thêm giỏ');expect(u.locator('.bag b')).to_have_text('1');snap(u,'added')
        go(u,'?p=cart');snap(u,'cart-no-photo');click(u,'Bỏ món');click(u,'Xác nhận')
        go(u,'?p=detail&id=2');snap(u,'broken-photo')
        go(u,'?p=detail&id=1');snap(u,'detail')
        click(u,'Thêm giỏ');expect(u.locator('.bag b')).to_have_text('1')
        go(u,'?p=cart');snap(u,'checkout')
        fill(u,name='Khách TEST',phone='123',address='Địa chỉ thử')
        click(u,'Chốt đơn');snap(u,'invalid-phone')
        if current:
            expect(u.locator('[name=address]')).to_have_value('Địa chỉ thử')
            expect(u.locator('[name=name]')).to_have_value('Khách TEST')
            print('Checkout form retained OK')
        fill(u,name='Khách TEST',phone='0000000000',address='Địa chỉ thử')
        u.select_option('select[name=plan]','deposit');click(u,'Chốt đơn');snap(u,'orders')
        if cart_ui:expect(u.locator('[role=status]')).to_contain_text('Đã lưu đơn, không thu tiền')
        if revised:
            expect(u.locator('.order small')).to_contain_text('giờ Việt Nam')
        go(u,'?p=chat');fill(u,body='TEST nhờ kiểm tra báo giá');click(u,'Gửi')
        go(a,'admin/?p=chat');fill(a,body='TEST đã có giá');click(a,'Gửi')
        u.reload();snap(u,'chat')
        for page in ['','?p=links','?p=chat','?p=settings','?p=banners','updates/','?stage=1']:
            go(a,'admin/'+page);snap(a,'admin-'+(page.strip('/').split('=')[-1] or 'orders'))
        go(a,'admin/?p=banners')
        a.locator('[name="slides[1][headline]"]').fill("Bộ sưu tập thử");a.locator('[name="slides[1][photo]"]').fill("https://img.invalid/broken.jpg")
        click(a,"Xuất bản")
        go(u,'');snap(u,'banner')
        btn=u.locator('.finder button')
        for state in ['hover','focus','disabled']:
            if state=='disabled':btn.evaluate('b=>b.disabled=true')
            else:getattr(btn,state)()
            u.locator('.discover').screenshot(path=out/(state+'.png'))
            print(state,(btn.locator('span') if btn.locator('span').count() else btn).evaluate('b=>[getComputedStyle(b).color,getComputedStyle(b).backgroundColor,getComputedStyle(b.closest("button")).outlineStyle]'))
        (out/'metrics.json').write_text(json.dumps(metrics,indent=2))
        log.seek(0)
        issues=sum(b'PHP '+s in line for line in log for s in [b'Fatal',b'Warning',b'Notice',b'Parse'])
        print('Screens:',len(metrics),'PHP issues:',issues,'JS or HTTP 5xx:',len(errors))
        assert not issues and not errors
        if current:
            for name,values in metrics.items():
                assert values['logo']=='MooZ' and not any(values[k] for k in ('colored','overflow','broken','smallButtons','clipped','tiny')), (name,values)
    finally:
        server.terminate();server.wait()
