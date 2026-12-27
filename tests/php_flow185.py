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
        u=b.new_page(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)
        v=b.new_page(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)
        for x in [a,u,v]:x.set_default_timeout(30000)
        def go(x,path=''):x.goto(url+path)
        def click(x,t):
            button=x.get_by_role('button',name=t,exact=True).first
            if x==a:button.click()
            else:
                with x.expect_navigation():button.tap()
        def fill(x,**data):
            for k,value in data.items():x.locator('[name='+k+']').first.fill(value)
        def snap(x,n):
            for w in (1920,390):
                x.set_viewport_size({'width':w,'height':844 if w==390 else 1080})
                x.wait_for_timeout(150)
                assert x.evaluate('document.documentElement.scrollWidth<=innerWidth'),n
                x.screenshot(path=out/f'{n}-{w}.png',full_page=True)
        for x,n in [(u,'buyer_a'),(v,'buyer_b')]:
            go(x,'?p=login');x.get_by_text('Tạo tài khoản',exact=True).click()
            for k,t in dict(login=n,password=password).items():x.locator('details [name='+k+']').fill(t)
            click(x,'Đăng ký')
            go(x,'?p=links')
            fill(x,url='https://detail.1688.com/offer/99003.html')
            click(x,'Gửi link')
            go(x,'?p=chat');fill(x,body=n+' private');click(x,'Gửi')
        expect(v.locator('body')).not_to_contain_text('buyer_a private')
        go(a,'admin/?p=links')
        def post(x,path,**fields):
            fields['csrf']=x.locator('[name=csrf]').first.input_value()
            return x.request.post(url+path,form=fields,max_redirects=0)
        source='https://detail.1688.com/offer/99003.html'
        def offer(price):
            r=post(a,'admin/?p=products',action='save',id='0',title='Túi riêng',source=source,
                   price=price,reviewed='on',send_offer='1',hours='24',request='1',moq='3')
            assert r.status==303,r.text()[-400:]
        slides={f'slides[{i}][headline]':f'TEST {i}' for i in [1,2,3]}
        slides['slides[1][enabled]']='on'
        assert 'Thay tiêu đề mẫu' in post(a,'admin/?p=banners',action='content',mode='publish',rev='0',**slides).text()
        go(u)
        assert 'TEST 1' not in u.content()
        print('PASS numbered TEST banner blocked')
        offer('2')
        go(u,'?p=links')
        expect(u.locator('.quoted')).to_have_count(1)
        go(u,'?p=detail&id=1&bg=1')
        click(u,'Mua ngay')
        for qty in ('4','3'):
            fill(u,quantity=qty)
            click(u,'Cập nhật giỏ')
            expect(u.locator('.cart-info')).to_contain_text('× '+qty)
        old=dict(action='checkout',plan='later',name='An',phone='0000000000',address='Nhà A',
                 confirm_order=u.locator('[name=confirm_order]').get_attribute('value'),quote=u.locator('[name=quote]').input_value())
        offer('1')
        assert 'không còn bán' in post(u,'?p=cart',**old).text()
        go(u,'?p=orders')
        assert not u.locator('.order').count()
        go(u,'?p=cart')
        u.locator('form:has([value=remove]) button').first.click()
        click(u,'Xác nhận')
        expect(u.locator('.cart-item')).to_have_count(0)
        go(u,'?p=links')
        expect(u.locator('.request')).to_contain_text('Túi riêng')
        go(v,'?p=detail&id=2&bg=1')
        assert 'Túi riêng' not in v.content()
        assert post(v,'?p=cart',action='add',id='2',qty='3',variant='').status!=303
        assert 'MOQ tối thiểu 3' in post(u,'?p=cart',action='add',id='2',qty='1',variant='').text()
        print('PASS mobile accounts, same link, private chat, quote replacement, stale checkout, MOQ')
        u.set_viewport_size(dict(width=390,height=844))
        from urllib.parse import parse_qsl
        posts=[]
        u.on('request',lambda r:posts.append(r.post_data) if r.method=='POST' else None)
        for count,plan in enumerate(['deposit','later','full'],1):
            go(u,'?p=detail&id=2')
            fill(u,qty='3');click(u,'Mua ngay')
            posts.clear()
            for value in ['full','later',plan]:u.select_option('[name=plan]',value)
            u.wait_for_timeout(250)
            assert not posts
            if count==1:
                for t in ['10.500','525','11.025','5.513','5.512']:assert t in u.inner_text('body'),t
                snap(u,'checkout')
            fill(u,name='An',phone='0000000000',address='Nhà A')
            click(u,'Chốt đơn')
            assert len(posts)==1
            fields=dict(parse_qsl(posts[0]))
            assert fields['plan']==plan
            expect(u.locator(".order").first).to_contain_text({"deposit":"Đặt cọc 50%","full":"Trả đủ 100%","later":"Trả sau"}[plan])
            if plan!='later':
                expect(u.locator('.qr svg').first).to_have_count(1)
                assert 'không phải mã chuyển khoản' in u.locator('.order').first.text_content()
            expect(u.locator('.service-note')).to_contain_text('Thanh toán mô phỏng')
            expect(u.locator('.order').first.locator('.actual-paid')).to_have_text('Đã thu thực tế 0 ₫ · Thanh toán mô phỏng')
            assert 'mô phỏng' not in u.locator('.order').first.text_content().replace(chr(160),' ').replace('Đã thu thực tế 0 ₫ · Thanh toán mô phỏng','')
            u.request.post(url+'?p=cart',form=fields)
            go(u,'?p=orders')
            expect(u.locator('.order')).to_have_count(count)
            print(plan,'zero selection posts, single submit, replay count',count)
        snap(u,'orders')
        code=u.locator('.order h2 a').last.inner_text()
        go(v,'?p=orders&code='+code)
        expect(v.locator('.order')).to_have_count(0)
        go(a,'admin/?p=orders&code='+code)
        stale=dict(action='advance',id='1',revision=a.locator('[name=revision]').first.input_value())
        for op in ['edit','deposit','cancel','restore','reject','restore','full']:
            a.locator('.ops summary').click()
            a.select_option('[name=op]',op)
            if op=='edit':fill(a,china='100',memo='GhiChuRieng')
            click(a,'Áp dụng thao tác');click(a,'Xác nhận')
            expect(a.locator('.ops')).to_be_visible()
            assert a.locator('[name=revision]').count()
            if op=='edit':assert 'Đơn đã thay đổi' in post(a,'admin/?p=orders',**stale).text()
            if op=='cancel':expect(a.locator('.order h2')).to_contain_text('Đã hủy')
        expect(a.locator('.ops')).to_contain_text('GhiChuRieng')
        snap(a,'manage')
        go(u,'?p=orders&code='+code)
        expect(u.locator('.order')).not_to_contain_text('Đã nhận đủ')
        expect(u.locator('body')).not_to_contain_text('GhiChuRieng')
        print('Direct cross-owner code blocked, ship edit, deposit, cancel, restore, reject, full, note privacy OK')
        go(u,'?p=detail&id=2');fill(u,line_note='LienHeRieng');click(u,'Lưu yêu cầu Zalo')
        expect(u.locator('body')).to_contain_text('LienHeRieng')
        expect(u.locator('body')).not_to_contain_text('99003')
        expect(u.locator('body')).to_contain_text('Túi riêng')
        go(v,'?p=chat')
        assert 'LienHeRieng' not in v.content()
        go(v,'admin/?p=orders')
        assert code not in v.content()
        go(a,'admin/?p=orders&code='+code)
        for stage in ['Đã đặt','Xác nhận đơn hoặc cọc','Shop đã đặt','Hàng về kho','Đang giao','Đã giao']:
            if stage!='Đã đặt':
                click(a,stage);click(a,'Xác nhận')
            go(u,'?p=orders&code='+code)
            for x in [u,a]:expect(x.locator('.order h2 .pill')).to_have_text(stage)
            print('PASS buyer/admin',stage)
        assert not a.locator('input[value=advance]').count()
        go(u,'?p=chat')
        body=u.locator('main').inner_text()
        for status in ['Đã hủy','Mở lại · Đã đặt','Đã từ chối','Xác nhận đơn hoặc cọc','Shop đã đặt','Hàng về kho','Đang giao','Đã giao']:
            assert body.count(code+' · '+status)==(2 if status.startswith('Mở lại') else 1),(status,body[:900])
        assert 'GhiChuRieng' not in body
        snap(u,'notifications')
        go(v,'?p=chat')
        assert code not in v.locator('main').inner_text()
        go(a,'admin/?p=inventory&history='+code)
        log=a.locator('#operations').text_content()
        for label,count in [('Tạo đơn',1),('Chỉnh tiền',1),('Ghi nhận cọc',1),('Đã hủy · '+code,1),('Mở lại · '+code,2),('Đã từ chối · '+code,1),('Ghi nhận đủ',1),('Tiến một bước',5)]:
            assert log.count(label)==count,(label,log[:500])
        assert log.count('test_admin')==12 and log.count('giờ Việt Nam')>=13
        a.locator('#operations').evaluate('el=>el.open=true')
        snap(a,'closing-history')
        print('PASS 12 Admin events plus creation, timestamp/actor, nine status messages only to owner')
        go(a,'admin/?p=products')
        r=post(a,'admin/?p=products',action='save',id='0',price='5',title='Áo mùa hè',shop='Sen Hồng',
               description='#cotton',origin='Quảng Châu',freight='2',moq='2',active='on',reviewed='on',source=source)
        assert r.status==303
        go(u)
        expect(u.locator('.catalog')).to_contain_text('Áo mùa hè')
        from urllib.parse import quote
        for term in ['ao mua he','sen hong','#cotton',source,'https://m.1688.com/offer/99003.html?spm=x']:
            go(u,'?p=quotes&keyword='+quote(term))
            result=u.locator('.offer')
            expect(result).to_have_count(1)
            for value in ['Áo mùa hè','Sen Hồng','Quảng Châu','2,00 CNY','MOQ']:expect(result).to_contain_text(value)
            assert 'Túi riêng' not in result.inner_text()
        print('PASS catalog, title, shop, tag, exact/mobile link, origin, MOQ and freight')
    finally:
        srv.terminate()
        srv.wait()
