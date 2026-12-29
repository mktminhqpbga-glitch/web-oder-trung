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
        import json,re
        def meta(key):
            import json
            code="""define('MOOZ_ROOT',getcwd());define('MOOZ_CONFIG',true);
            function check($ok,$msg=''){if(!$ok)throw new Exception($msg);}
            require 'json-store.php';
            $db=(new MoozSnapshot(require 'config.php',false))->open(false);
            $q=$db->prepare('SELECT body FROM mz_meta WHERE k=?');
            $q->execute([$argv[1]]);echo $q->fetchColumn();"""
            return json.loads(subprocess.check_output(['php8.4','-r',code,key],cwd=d))
        import base64
        def snap(page,name):
            for w in [1366,390]:
                page.set_viewport_size(dict(width=w,height=844))
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),name
                page.screenshot(path=out/f'{name}-{w}.png',full_page=True)
        def file(data):
            return dict(name='sample.webp',mimeType='image/webp',buffer=data)
        raw=Path('backend/public/index.html').read_text()
        pics=[base64.b64decode(x) for x in re.findall(r"'https://[^']+':'data:image/webp;base64,([^']+)'",raw)]
        # A transport-only fixture. No catalog identity or external product is inferred.
        fixture=b.new_page()
        fixture.set_content('<div style="width:max-content;font:36px serif">产品说明 · 尺寸</div>')
        chinese=fixture.locator('div').screenshot()
        fixture.close()
        link='https://detail.1688.com/offer/891001.html'
        path='admin/?p=links'
        go(u,'?p=links')
        go(v,'?p=links')
        for x in [u,v]:
            assert post(x,'?p=links',action='link',url=link,qty=3).status==303
        go(a,'admin/?p=products&request=1')
        data=dict(action='save',id='0',request='1',title='Túi đựng',price='0.75',source=link,
                  variants='Xanh,Đen',shop='Mây',origin='Hà Nội',moq='2',send_offer='1',hours='24',reviewed='on',
                  csrf=a.locator('[name=csrf]').first.input_value(),cover_position='center',cover_file=file(pics[0]),
                  product_file=file(pics[1]),gallery_1=file(pics[2]),gallery_2=file(pics[2]),gallery_3=dict(name='size.png',mimeType='image/png',buffer=chinese),gallery_4=file(pics[0]))
        assert a.request.post(a.url,multipart=data,max_redirects=0).status==303
        go(a,'admin/?p=products&id=1')
        a.locator('details:has([name=gallery_1])').evaluate('el=>el.open=true')
        snap(a,'manual')
        assert meta('gallery:1').keys()=={'1','3'}
        def revision(n):
            go(a,path+'&q=BG-'+str(n))
            return a.locator('form:has([value=reject_bg]) [name=revision]').input_value()
        rev=revision(1)
        fees=dict(action='confirm_bg_fees',request=1,revision=rev,shop_fee=1000,china=2000,local_fee=3000)
        assert post(v,'?p=links',**fees).status!=303
        assert post(a,path,**dict(fees,china=-1)).status!=303
        assert post(a,path,**fees).status==303
        assert post(a,path,**fees).status!=303
        fees.update(revision=revision(1),shop_fee=1100)
        assert post(a,path,**fees).status!=303
        assert post(a,path,**fees,memo='PhiNoiBo').status==303
        revision(1)
        a.locator('details:has([value=confirm_bg_fees])').first.evaluate('e=>e.open=true')
        snap(a,'fees')
        edit=a.locator('form:has([value=confirm_bg_fees])').first
        draft=edit.locator('.fee-draft')
        expect(draft).to_be_hidden()
        edit.locator('[name=china]').fill('4000')
        expect(draft).to_contain_text('2.000 ₫ → 4.000 ₫')
        edit.locator('[name=shop_fee]').fill('0')
        expect(draft).to_contain_text('1.100 ₫ → 0 ₫')
        snap(a,'fee-draft')
        edit.locator('[name=china]').fill('2000')
        edit.locator('[name=shop_fee]').fill('1100')
        expect(draft).to_be_hidden()
        print('PASS fee draft displays zero, old and new values without saving')
        go(u,'?p=quotes&q=BG-1')
        expect(u.locator('#quote-1')).to_contain_text('14.368')
        assert 'PhiNoiBo' not in u.content()
        snap(u,'quote')
        go(v,'?p=quotes&q=BG-1')
        assert not v.locator('#quote-1').count()
        detail='?p=detail&id=1&bg=1'
        go(v,detail)
        assert not v.locator('.zoom-photo').count()
        go(u,detail)
        assert u.locator('[name=qty]').input_value()=='3'
        refs=u.locator('.zoom-photo img').evaluate_all('imgs=>imgs.map(i=>i.src)')
        assert [base64.b64decode(x.split(',')[1]) for x in refs]==[pics[0],pics[2],chinese]
        for img in u.locator('.zoom-photo img').all():
            img.scroll_into_view_if_needed()
            img.evaluate('el=>el.decode()')
        u.locator('[data-gallery="3"]').tap()
        expect(u.locator('.photo-dialog img')).to_have_attribute('src',refs[-1])
        for width in (1366,390):
            u.set_viewport_size(dict(width=width,height=844))
            assert u.locator('.photo-dialog img').evaluate('i=>i.naturalWidth>0 && getComputedStyle(i).objectFit==="contain" && i.clientWidth<=innerWidth')
            u.get_by_role('button',name='Phóng lớn').click()
            assert u.locator('.photo-frame').evaluate('f=>f.scrollWidth>f.clientWidth')
            u.get_by_role('button',name='Vừa khung').click()
            box=u.locator('.photo-dialog img').bounding_box()
            x,y=box['x']+box['width']*.7,box['y']+box['height']/2
            if width==390:
                dev=u.context.new_cdp_session(u)
                for event,pt in [('touchStart',x),('touchMove',x-100),('touchEnd',None)]:
                    dev.send('Input.dispatchTouchEvent',dict(type=event,touchPoints=[dict(x=pt,y=y)] if pt else []))
                dev.detach()
            else:
                u.mouse.move(x,y);u.mouse.down();u.mouse.move(x-100,y,steps=5);u.mouse.up()
            expect(u.locator('.photo-dialog img')).to_have_attribute('src',refs[0])
            u.get_by_role('button',name='Ảnh trước').click()
            expect(u.locator('.photo-dialog img')).to_have_attribute('src',refs[-1])
            u.locator('.photo-dialog img').evaluate('el=>el.decode()')
            u.screenshot(path=out/f'characters-{width}.png')
        u.get_by_role('button',name='Đóng ảnh').tap()
        import io
        with zipfile.ZipFile(io.BytesIO(subprocess.check_output(['git','show','4254a7c:MooZ-InfinityFree.zip']))) as old:
            old.extractall(d)
        go(u,detail)
        assert u.locator('.zoom-photo img').first.get_attribute('src')==refs[0]
        zipfile.ZipFile(sys.argv[1]).extractall(d)
        go(u,detail)
        assert u.locator('.zoom-photo img').evaluate_all('imgs=>imgs.map(i=>i.src)')==refs
        print('PASS Chinese text image bytes and zoom, approved order, gallery survives 1.8.16 rollback/re-upgrade')
        snap(u,'gallery')
        # Simulate a decoder failure after first paint. Preserve the real, remaining photos.
        for width in (1366,390):
            u.set_viewport_size(dict(width=width,height=844))
            go(u,detail)
            images=u.locator('.zoom-photo img')
            images.nth(1).evaluate("i=>i.src='data:image/png;base64,AA=='")
            expect(images).to_have_count(2)
            assert not u.locator('.detail.no-photo').count()
            assert images.first.get_attribute('src')==refs[0]
            u.locator('.zoom-photo').first.click()
            u.get_by_role('button',name='Ảnh sau').click()
            dialog=u.locator('.photo-dialog img')
            expect(dialog).to_have_attribute('alt','Ảnh chi tiết 3')
            assert dialog.get_attribute('src')==refs[2]
            u.get_by_role('button',name='Đóng ảnh').click()
            images.first.evaluate("i=>i.src='data:image/png;base64,AA=='")
            expect(images).to_have_count(1)
            assert images.first.get_attribute('src')==refs[2]
            assert u.evaluate('document.documentElement.scrollWidth<=innerWidth')
            images.first.evaluate("i=>i.src='data:image/png;base64,AA=='")
            expect(u.locator('.detail.no-photo')).to_have_count(1)
            print('PASS partial gallery failures retain approved photos and labels',width)

        # Break just the cover reference in the disposable encrypted store, leaving the private original intact.
        cover=meta('cover:1')
        write_cover="""define('MOOZ_ROOT',getcwd());define('MOOZ_CONFIG',true);
        function check($ok,$msg=''){if(!$ok)throw new Exception($msg);}
        require 'json-store.php';
        $store=new MoozSnapshot(require 'config.php',true);
        $db=$store->open(false);
        $db->prepare("UPDATE mz_meta SET body=? WHERE k='cover:1'")->execute([$argv[1]]);
        $store->save($db);"""
        subprocess.check_call(['php8.4','-r',write_cover,json.dumps(dict(cover,src='pic:'+'0'*64))],cwd=d)
        for pagepath in (detail,'?p=links&q=BG-1'):
            go(u,pagepath)
            assert base64.b64encode(pics[1]).decode() not in u.content()
        subprocess.check_call(['php8.4','-r',write_cover,json.dumps(cover)],cwd=d)
        go(u,detail)
        assert u.locator('.zoom-photo img').evaluate_all('imgs=>imgs.map(i=>i.src)')==refs
        print('PASS missing approved cover never exposes hidden original, repair restores gallery')
        print('PASS isolated BG, fee revision/negative/reason, 3 x 2756 + 6100, cover and two distinct uploaded gallery slots')
        for variant in ['Xanh','Đen']:
            assert post(u,detail,action='add',id=1,bg=1,variant=variant,qty=3).status==303
        go(u,'?p=cart')
        expect(u.locator('.receipt')).to_contain_text('22.636')
        u.select_option('[name=plan]','full')
        breakdown=u.locator('[data-plan=full]')
        expect(breakdown).to_contain_text('22.636')
        expect(breakdown).to_contain_text('Còn lại khi nhận 0')
        stale=u.locator('form:has([name=plan])').evaluate('f=>Object.fromEntries(new FormData(f,f.querySelector("[name=confirm_order]")))')
        stale.update(plan='full',name='An',phone='0000000000',address='HN')
        for change in [2100,1100]:
            edit=dict(fees,revision=revision(1),shop_fee=change,memo='Kiểm tra phiên bản')
            assert post(a,path,**edit).status==303
            result=u.request.post(url+'?p=cart',form=stale,max_redirects=0)
            assert result.status!=303 and 'Giỏ hoặc giá đã thay đổi' in result.text()
        go(u,'?p=orders')
        assert u.locator('.order').count()==0
        go(u,'?p=cart')
        u.select_option('[name=plan]','full')
        expect(u.locator('.receipt')).to_contain_text('22.636')
        print('PASS stale checkout denied after fee change and after return to original amount, new cart accepts once')
        snap(u,'full')
        for k,val in dict(name='An',phone='0000000000',address='HN').items():u.fill('[name='+k+']',val)
        u.get_by_role('button',name='Chốt đơn').click()
        code=u.locator('.order h2 a').first.inner_text()
        record=meta('order:'+code)
        assert record['paid']==0 and record['shipping_confirmed'] and record['bill']['shop_fee']==1100
        for x,prefix in [(u,''),(a,'admin/')]:
            go(x,prefix+'?p=orders&code='+code)
            text=x.locator('.order').inner_text()
            assert '22.636' in text and 'Thực thu 0' in text and 'Còn lại' in text
            snap(x,'owner' if x==u else 'admin')
        go(u,'?p=chat')
        assert 'Còn lại theo kế hoạch 0' in u.locator('main').inner_text()
        go(a,'admin/?p=orders&code='+code)
        args=dict(action='manage',id=1,op='edit',china=4000,local_fee=3000,adjustment=0,memo='Đổi tuyến')
        args['revision']=a.locator('[name=revision]').first.input_value()
        assert post(a,'admin/?p=orders',**args).status==303
        go(u,'?p=orders&code='+code)
        assert 'Đợt đầu 24.636' in u.locator('.order').inner_text()
        assert 'Còn lại theo phương thức đã chọn 0' in u.locator('.order').inner_text()
        go(a,'admin/?p=inventory&history='+code)
        log=a.locator('#operations').inner_text()
        assert 'Đổi tuyến' in log and 'Thực thu 0' in log and '24.636' in log
        print('PASS Admin shipping correction keeps shop fee once and updates full due, private reason in audit')
        print('PASS one fee per BG across two variants, full due 22636, paid=0, order and Admin')
        go(u,detail)
        assert post(u,detail,action='add',id=1,bg=1,variant='Xanh',qty=3).status==303
        go(u,'?p=cart')
        payload=u.locator('form:has([name=plan])').evaluate('f=>Object.fromEntries(new FormData(f,f.querySelector("[name=confirm_order]")))')
        reject=dict(action='reject_bg',request=1,revision=revision(1),memo='RiengTu')
        assert post(a,path,**dict(reject,memo='')).status!=303
        assert post(a,path,**reject).status==303
        assert post(a,path,**reject).status!=303
        refused=u.request.post(url+'?p=cart',form=dict(payload,name='An',phone='0000000000',address='HN'),max_redirects=0)
        assert refused.status!=303 and 'không còn bán' in refused.text()
        go(u,'?p=links&q=BG-1')
        expect(u.locator('#quote-1')).to_contain_text('Đã từ chối')
        assert 'RiengTu' not in u.content() and not u.locator('#quote-1 [value=add]').count()
        snap(u,'rejected')
        go(u,detail)
        assert not u.locator('.zoom-photo').count()
        go(u,'?p=orders')
        expect(u.locator('.order')).to_have_count(1)
        go(v,'?p=links')
        assert 'Đã từ chối' not in v.content()
        go(u,'?p=chat')
        assert u.locator('main').inner_text().count('BG-1 · Đã từ chối')==1
        go(a,'admin/?p=inventory&history=BG-1')
        journal=a.locator('#operations').inner_text()
        assert journal.count('Từ chối BG-1')==1 and 'PhiNoiBo' in journal
        snap(a,'journal')
        print('PASS private reject, reason, old cart blocked, no other buyer change, existing order retained, notification and audit once')
        # Drive the actual Admin controls at 390px and exercise a fresh request after refusal.
        for page in [a,u,v]:page.set_viewport_size(dict(width=390,height=844))
        go(u,'?p=links')
        assert post(u,'?p=links',action='link',url=link,qty=3).status==303
        go(u,'?p=quotes&q=BG-3')
        expect(u.locator('#quote-3')).to_contain_text('Chờ báo giá')
        go(a,'admin/?p=products&request=3')
        data['request']='3'
        assert a.request.post(a.url,multipart=data,max_redirects=0).status==303
        go(a,path+'&q=BG-3')
        def controls():
            block=a.locator('details:has([value=confirm_bg_fees])').last
            block.locator('summary').first.click()
            return block
        block=controls()
        form=block.locator('form:has([value=confirm_bg_fees])')
        for k,val in dict(shop_fee=100,china=1000,local_fee=2000).items():
            form.locator('[name='+k+']').fill(str(val))
        with a.expect_navigation():form.locator('button').click()
        expect(a.locator('#quote-3')).to_contain_text('11.368')
        go(u,'?p=links&q=BG-3')
        expect(u.locator('#quote-3')).to_contain_text('11.368')
        go(a,path+'&q=BG-3')
        form=controls().locator('form:has([value=reject_bg])')
        form.locator('[name=memo]').fill('Hết mẫu')
        with a.expect_navigation():form.locator('button').click()
        expect(a.locator('#quote-3')).to_contain_text('Đã từ chối')
        go(u,'?p=links&q=BG-3')
        expect(u.locator('#quote-3')).to_contain_text('Đã từ chối')
        print('PASS 390 Admin form clicks confirm and reject, repeat customer gets fresh BG-3')
    finally:
        srv.terminate()
        srv.wait()
