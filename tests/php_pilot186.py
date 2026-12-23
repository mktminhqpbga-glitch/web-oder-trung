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
        from urllib.parse import quote
        def go(page,path):
            page.goto(url+path)
        def post(page,path,**fields):
            fields['csrf']=page.locator('[name=csrf]').first.input_value()
            return page.request.post(url+path,form=fields,max_redirects=0)
        def tap(page,button):
            with page.expect_navigation():page.get_by_role('button',name=button,exact=True).first.tap()
        def meta(key):
            import json
            code="""define('MOOZ_ROOT',getcwd());define('MOOZ_CONFIG',true);
            function check($ok,$msg=''){if(!$ok)throw new Exception($msg);}
            require 'json-store.php';
            $db=(new MoozSnapshot(require 'config.php',false))->open(false);
            $q=$db->prepare('SELECT body FROM mz_meta WHERE k=?');
            $q->execute([$argv[1]]);echo $q->fetchColumn();"""
            return json.loads(subprocess.check_output(['php8.4','-r',code,key],cwd=d))
        query='Túi xanh lá'
        go(u,'?p=quotes&keyword='+quote(query))
        expect(u.locator('[name=query]')).to_have_value(query)
        u.fill('[name=model]','Viền xanh')
        u.fill('[name=qty]','3')
        tap(u,'Gửi link')
        expect(u.locator('#quote-1')).to_contain_text(query)
        assert post(u,'?p=links',action='link',query=query,model='Viền xanh',qty='3').status==303
        u.reload()
        expect(u.locator('.request')).to_have_count(1)
        go(v,'?p=links')
        assert 'Viền xanh' not in v.content()
        go(a,'admin/?p=links')
        a.get_by_text('Nhập tay',exact=True).first.click()
        assert a.locator('[name=source]').input_value()==''
        source='https://detail.1688.com/offer/991861.html'
        fields=dict(title='Túi lá',source=source+'?spm=mobile',shop='Mây',price='1,25',tags='dango186',
                    origin='Hàng Châu',moq='3',freight='2',description='Vải thô')
        for k,value in fields.items():a.locator('#product-editor [name='+k+']').fill(value)
        a.uncheck('[name=active]')
        a.get_by_role('button',name='Lưu sản phẩm',exact=True).click()
        u.reload()
        assert 'Túi lá' not in u.content()
        go(a,'admin/?p=links')
        a.get_by_text('Tiếp tục nháp',exact=True).click()
        expect(a.locator('[name=source]')).to_have_value(source)
        expect(a.locator('[name=tags]')).to_have_value('dango186')
        a.check('[name=active]')
        a.check('[name=reviewed]')
        a.get_by_role('button',name='Lưu sản phẩm',exact=True).click()
        u.reload()
        expect(u.locator('#quote-1 .quoted')).to_have_count(1)
        print('PASS guest keyword, duplicate BG, privacy, manual 1688 draft, review, publish, keyword linked')
        for term in ['dango186','https://m.detail.1688.com/offer/991861.html?x=1','may']:
            go(u,'?p=quotes&keyword='+quote(term))
            expect(u.locator('.offer')).to_have_count(1)
        go(u,'?group=1688&sort=asc')
        expect(u.locator('.catalog .product')).to_have_count(1)
        go(u,'?group=taobao')
        expect(u.locator('.catalog .product')).to_have_count(0)
        print('PASS tag, mobile equivalent, supplier, platform filters')
        path='?p=detail&id=1'
        go(u,path)
        version=u.locator('[name=offer_version]').first.input_value()
        u.fill('[name=contact]','LienHeNoiBo')
        u.fill('[name=zalo_model]','Xanh ngọc')
        tap(u,'Gửi liên hệ cho shop')
        expect(u.locator('main')).to_contain_text('Zalo mô phỏng')
        go(v,'?p=chat')
        assert 'LienHeNoiBo' not in v.content()
        go(u,'?p=links')
        expect(u.locator('.request')).to_have_count(2)
        z=meta('link:2')
        assert z['zalo_snapshot']['fen']==125 and z['qty']==3 and z['model']=='Xanh ngọc'
        assert post(u,path,action='zalo',id='1',contact='LienHeNoiBo',zalo_model='Xanh ngọc',zalo_qty='3').status==303
        u.reload()
        expect(u.locator('.request')).to_have_count(2)
        print('PASS simulated Zalo BG owner, price snapshot, MOQ, duplicate, no cross-account chat')
        go(u,path)
        u.fill('[name=line_note]','Gói riêng')
        tap(u,'Đặt ngay')
        expect(u.locator('.cart-info')).to_contain_text('Gói riêng')
        fields.update(action='save',id='1',price='1.50',reviewed='on',active='on')
        assert post(a,'admin/?p=products',**fields).status==303
        assert 'thay đổi' in post(u,path,action='add',id='1',qty='3',variant='',offer_version=version).text()
        u.reload()
        order=dict(action='checkout',plan='full',name='An',phone='0000000000',address='Nhà A',
                   confirm_order=u.locator('[name=confirm_order]').get_attribute('value'),quote=u.locator('[name=quote]').input_value())
        assert 'Báo giá đã thay đổi' in post(u,'?p=cart',**order).text()
        assert meta('link:2')['zalo_snapshot']['fen']==125
        print('PASS manual edit invalidates old form and reloaded stale cart while preserving Zalo snapshot')
        go(v,path)
        v.fill("[name=line_note]","Bọc kín")
        tap(v,'Đặt ngay')
        v.select_option('[name=plan]','full')
        for field in ['name','phone','address']:v.fill('[name='+field+']',order[field])
        tap(v,'Chốt đơn')
        code=v.locator('.order h2 a').first.inner_text()
        go(a,'admin/?p=orders&code='+code)
        for op,amount in [('deposit',8270),('full',16539)]:
            revision=a.locator('[name=revision]').first.input_value()
            assert post(a,'admin/?p=orders',action='manage',op=op,id='1',revision=revision).status==303
            a.reload()
            m=meta('order:'+code)
            assert m['paid']==0 and m['payment_mode']=='simulation' and m['simulated_paid']==amount,m
            assert next(iter(m['preferences'].values()))['note']=='Bọc kín'
        v.reload()
        expect(v.locator('.order')).to_contain_text('Thanh toán mô phỏng')
        v.screenshot(path=out/'simulation-390.png',full_page=True)
        go(a,'admin/?p=inventory')
        expect(a.locator('#audit')).to_be_visible()
        print('PASS 3 x (5250 + 263) = 16539, simulated 8270 -> 16539, paid stays zero, inventory')
    finally:
        srv.terminate()
        srv.wait()
