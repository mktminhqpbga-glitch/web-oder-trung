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
        import os
        admin=p
        admin.goto(url+'admin/?p=products')
        dirty='https://images.invalid/unreviewed.webp'
        def save(name,amount,cover=None,**more):
            data=dict(action='save',id='0',title=name,price=amount,active='on',reviewed='on',
                      csrf=admin.locator('[name=csrf]').first.input_value(),**more)
            if cover:
                data['cover_position']='center'
                data['cover_file']=dict(name='cover.webp',mimeType='image/webp',buffer=cover)
            response=admin.request.post(admin.url,multipart=data,max_redirects=0)
            assert response.status==303,response.status
        def meta(key):
            import json
            code="""define('MOOZ_ROOT',getcwd());define('MOOZ_CONFIG',true);
            function check($ok,$msg=''){if(!$ok)throw new Exception($msg);}
            require 'json-store.php';
            $db=(new MoozSnapshot(require 'config.php',false))->open(false);
            $q=$db->prepare('SELECT body FROM mz_meta WHERE k=?');
            $q->execute([$argv[1]]);echo $q->fetchColumn();"""
            return json.loads(subprocess.check_output(['php8.4','-r',code,key],cwd=d))
        def visit(page,path):
            response=page.goto(url+path)
            assert response.ok,(response.status,path)
        def snap(page,name,region='body'):
            w=page.viewport_size['width']
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(name,w)
            assert not page.locator('img:visible').evaluate_all('imgs=>imgs.some(i=>i.complete&&!i.naturalWidth)'),name
            if page!=admin:
                assert not re.search(r'\bTEST\b|detail\.1688\.com|[一-鿿]|Nội bộ',page.locator('main').inner_text(),re.I),name
            assert page.evaluate("""()=>[...document.querySelectorAll('button,.btn')].filter(b=>b.getClientRects().length).every(b=>b.offsetHeight>=44&&b.offsetWidth>=44&&b.scrollWidth<=b.clientWidth+2)"""),name
            path=out/f'{name}-{w}.png'
            if region=='body':page.screenshot(path=path,full_page=True)
            else:page.locator(region).first.screenshot(path=path)
        def submit(page,sel):
            with page.expect_navigation():page.locator(sel).first.tap()
        def op(kind,**fields):
            box=admin.locator('.ops').first
            if not box.evaluate('d=>d.open'):box.locator('summary').click()
            box.locator('[name=op]').select_option(kind)
            expect(box.locator('.op-note')).not_to_be_empty()
            for field,value in fields.items():box.locator('[name='+field+']').fill(value)
            if kind in ('edit','confirm_shipping','contact','reject','restore'):snap(admin,'ops-'+kind,'.ops')
            box.get_by_role('button',name='Áp dụng thao tác').click()
            with admin.expect_navigation():admin.get_by_role('button',name='Xác nhận',exact=True).click()
            assert admin.locator('.order').count()==1,kind
            expect(admin.locator('main>[role=status]')).to_contain_text('Đã cập nhật')
        if '--bg' in sys.argv:
            from php_bg_ui import exercise
            exercise(admin,b,photos,save,visit,snap,submit,expect)
            sys.exit(0)
        # Isolated catalog example from this repo. Never submit a request to the supplier.
        save('Túi vải quai dài','20',photos[0],source='https://detail.1688.com/offer/78000.html',
             shop='Mây',origin='Quảng Châu',moq='2',variants='Ngắn,Dài')
        for index,w in enumerate((390,1366)):
            admin.set_viewport_size(dict(width=w,height=900))
            u=b.new_page(viewport=dict(width=w,height=844),has_touch=True,is_mobile=w==390)
            u.set_default_timeout(12000)
            visit(u,'')
            u.fill('.finder input[name=q]','tui vai')
            submit(u,'.finder button')
            u.locator('.sources a').filter(has_text='1688').tap()
            expect(u.locator('.catalog .card')).to_have_count(1)
            snap(u,'filtered','.catalog')
            u.locator('.catalog .card').tap()
            u.select_option('[name=variant]','Dài')
            assert u.locator('[name=qty]').get_attribute('min')=='2'
            snap(u,'product')
            u.locator('.zoom-photo').tap()
            expect(u.locator('.photo-dialog')).to_be_visible()
            snap(u,'gallery','.photo-dialog')
            u.get_by_role('button',name='Đóng ảnh').tap()
            u.fill('[name=qty]','1')
            u.locator('.add-bag').tap()
            assert u.locator('[name=qty]').evaluate('x=>x.validity.rangeUnderflow')
            u.fill('[name=qty]','2')
            u.locator('.add-bag').tap()
            expect(u.locator('.bag b')).to_have_text('2')
            u.locator('.bag').tap()
            expect(u.locator('.cart-info')).to_contain_text('Dài')
            u.fill('[name=quantity]','3')
            submit(u,'form:has([value=quantity]) button')
            expect(u.locator('.cart-info')).to_contain_text('× 3')
            snap(u,'edited')
            for choice in ('Ngắn','Dài'):
                u.select_option('.cart-item [name=variant]',choice)
                submit(u,'form:has([value=quantity]) button')
                expect(u.locator('.cart-info')).to_contain_text(choice)
                expect(u.locator('.cart-info')).to_contain_text('× 3')
                if choice=='Ngắn':snap(u,'variant')
            u.locator('form:has([value=remove]) button').tap()
            with u.expect_navigation():u.get_by_role('button',name='Xác nhận',exact=True).tap()
            expect(u.locator('.cart-item')).to_have_count(0)
            snap(u,'empty')
            print('PASS',w,'guest search, filter, gallery, MOQ, add, edit, remove',flush=True)
            visit(u,'?p=links')
            u.fill('[name=url]','https://example.org/')
            submit(u,'#request-entry button')
            expect(u.locator('main>[role=status]')).to_contain_text('HTTPS')
            u.fill('[name=url]','')
            snap(u,'link-error')
            source=f'https://detail.1688.com/offer/{87000+index}.html'
            u.fill('[name=url]',source)
            # Pause after the production submit handler and before browser navigation.
            u.evaluate("document.addEventListener('submit',e=>e.preventDefault(),{once:true})")
            u.locator('#request-entry button').tap()
            expect(u.locator('#request-entry button')).to_have_attribute('aria-busy','true')
            snap(u,'sending','#request-entry')
            u.reload()
            u.fill('[name=url]',source)
            submit(u,'#request-entry button')
            visit(u,'?p=links')
            code=str(index+1)
            expect(u.locator('.request')).to_contain_text('BG-'+code)
            snap(u,'waiting','.request')
            visit(admin,'admin/?p=products&request='+code)
            for key,value in dict(title='Túi vải đặt riêng',price='20',freight='2.50 CNY',moq='2',variants='Ngắn,Dài').items():
                admin.fill('#product-editor [name='+key+']',value)
            admin.locator('.review-sheet summary').click()
            expect(admin.locator('.review-content')).to_contain_text('2.50 CNY')
            snap(admin,'preview-before','.review-sheet')
            save('Túi vải đặt riêng','20',photos[0],request=code,source=source,shop='Mây',origin='Quảng Châu',
                moq='2',variants='Ngắn,Dài',hours='24',send_offer='1',freight='2.50 CNY')
            visit(u,'?p=links&q=BG-0'+code)
            expect(u.locator('.quoted')).to_be_visible()
            amounts=u.locator('.quote-estimate dd')
            expect(amounts).to_have_text(['140.000 ₫','7.000 ₫','0 ₫','0 ₫','0 ₫','147.000 ₫'])
            snap(u,'offer','.request')
            visit(admin,'admin/?p=products&id='+str(index+2))
            expect(admin.locator('.source-panel a')).to_have_attribute('href',source)
            admin.locator('.review-sheet summary').click()
            expect(admin.locator('.review-content')).to_contain_text('Túi vải đặt riêng')
            snap(admin,'preview-after','.review-sheet')
            snap(admin,'source','.source-panel')
            with admin.expect_navigation():admin.get_by_role('button',name='Xác nhận shop',exact=True).click()
            expect(admin.locator('main')).to_contain_text('Đã xác nhận shop')
            snap(admin,'shop-confirm')
            print('PASS',w,'paste error, BG request, private offer, source and shop confirmation',flush=True)
            for mode,now,later in [('later','0','147.000'),('deposit','73.500','73.500'),('full','147.000','0')]:
                visit(u,'?p=detail&id=1')
                submit(u,'[name=buy_now]')
                u.select_option('select[name=plan]',mode)
                selected=u.locator('[data-plan]:visible')
                expect(selected).to_have_count(1)
                expect(selected.locator('div>.money')).to_have_text([now+' ₫',later+' ₫'])
                snap(u,'pay-'+mode)
                for k,v in dict(name='An',phone='0000000000',address='Hà Nội').items():u.fill('[name='+k+']',v)
                submit(u,'[name=confirm_order]')
                order=u.locator('.order h2 a').first.inner_text()
                assert meta('order:'+order)['paid']==0
                expect(u.locator('.actual-paid strong').first).to_have_text('0 ₫')
                snap(u,'receipt-'+mode)
                print('PASS',w,mode,now,later,'paid=0',flush=True)
            path='?p=orders&code='+order
            visit(admin,'admin/'+path)
            form=admin.locator('.ops form:has(select[name=op])').first
            def shipping_hint(required):
                form.locator('select[name=op]').evaluate("s=>{s.value='confirm_shipping';s.dispatchEvent(new Event('change',{bubbles:true}))}")
                assert form.locator('[name=memo]').evaluate('e=>e.required')==required
                if required:expect(form.locator('.op-note')).to_contain_text('bắt buộc ghi lý do')
                form.locator('select[name=op]').evaluate("s=>{s.value='note';s.dispatchEvent(new Event('change',{bubbles:true}))}")
                assert not form.locator('[name=memo]').evaluate('e=>e.required')
            shipping_hint(False)
            op('confirm_shipping',china='2000',local_fee='1000')
            shipping_hint(True)
            print('PASS first shipping and correction memo guidance',w)
            visit(u,path)
            expect(u.locator('.order')).to_contain_text('150.000')
            snap(u,'shipping')
            op('edit',china='3000',local_fee='1000',adjustment='0',memo='Đổi phí chặng đầu')
            visit(u,path)
            for page in (admin,u):expect(page.locator('.order')).to_contain_text('151.000')
            snap(u,'revised')
            op('deposit')
            assert meta('order:'+order)['paid']==0
            snap(admin,'simulated-deposit')
            op('full')
            assert meta('order:'+order)['paid']==0
            expect(admin.locator('.ops .audit-entry').filter(has_text='Đổi phí chặng đầu')).to_have_count(1)
            expect(admin.locator('.ops .audit-entry').first).to_contain_text('Ghi nhận mô phỏng')
            expect(admin.locator('.order')).to_contain_text('Thực thu 0 ₫')
            snap(admin,'simulated-full')
            op('contact',memo='Đã cập nhật phí giao hàng')
            visit(u,'?p=chat')
            expect(u.locator('main')).to_contain_text('Đã cập nhật phí giao hàng')
            expect(u.locator('main article').filter(has_text='Trả đủ 100%').first.locator('.link-action')).to_have_attribute('href',path)
            snap(u,'notification')
            for kind,state in [('cancel','Đã hủy'),('restore','Đã đặt'),('reject','Đã từ chối'),('restore','Đã đặt')]:
                op(kind)
                visit(u,path)
                expect(u.locator('.order h2')).to_contain_text(state)
                snap(u,kind)
            for i in range(6):
                visit(u,path)
                expect(u.locator('.step-hint')).to_contain_text(f'Bước {i+1}/6')
                expect(u.locator('.progress [aria-current=step]')).to_have_count(1)
                snap(u,'tracking-'+str(i+1))
                snap(admin,'closing-'+str(i+1))
                if i<5:
                    admin.locator('form:has([value=advance]) button').click()
                    with admin.expect_navigation():admin.get_by_role('button',name='Xác nhận',exact=True).click()
            assert meta('order:'+order)['paid']==0
            print('PASS',w,'ship, fees, chat notification, cancel/reject/restore and six stages',flush=True)
            u.close()
        for w in (390,1366):
            admin.set_viewport_size(dict(width=w,height=900))
            visit(admin,'admin/?p=products&id=1')
            admin.locator('.review-sheet summary').click()
            expect(admin.locator('.review-content')).to_contain_text('Túi vải quai dài')
            admin.fill('#product-editor [name=title]','Túi vải quai dài · Bản chưa lưu')
            expect(admin.locator('.review-content')).to_contain_text('Bản chưa lưu')
            snap(admin,'product-preview','.review-sheet')
            admin.reload()
            expect(admin.locator('#product-editor [name=title]')).to_have_value('Túi vải quai dài')
            print('PASS',w,'preview without persistence')
    finally:
        srv.terminate()
        srv.wait()
