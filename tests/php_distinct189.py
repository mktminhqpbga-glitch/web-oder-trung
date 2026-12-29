"""16 isolated image fixtures, private order repair and confirmation on a 1.8.8 store."""
import atexit, getpass, os, base64, io, hashlib, html as markup
from urllib.request import Request
from pathlib import Path
from urllib.request import build_opener, HTTPCookieProcessor
from urllib.parse import urlencode
from urllib.error import HTTPError
import re, secrets, socket, subprocess, sys, tempfile, time, zipfile

def request(session, path='', **fields):
    data=urlencode(fields).encode() if fields else None
    with session.open(base+path,data,timeout=30) as response:
        return response.read().decode()

def token(html):
    return re.search(r'name="csrf"\s+value="([^"]+)"',html)[1]

with tempfile.TemporaryDirectory() as tmp:
    d=Path(tmp)
    latest = "--from-1818" in sys.argv or "--from-1816" in sys.argv or "--from-1814" in sys.argv or "--from-1810" in sys.argv or "--from-1812" in sys.argv
    baseline = "c91c7a4" if "--from-1818" in sys.argv else "4254a7c" if "--from-1816" in sys.argv else "3fde549" if "--from-1814" in sys.argv else "c1ff496" if "--from-1812" in sys.argv else "fe440fa" if latest else "641b383"
    if "--restore-bg" in sys.argv:baseline="08e8193"
    old=zipfile.ZipFile(io.BytesIO(subprocess.check_output(["git","show",baseline+":MooZ-InfinityFree.zip"])))
    old.extractall(d)
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        addr='127.0.0.1:'+str(sock.getsockname()[1])
    base='http://'+addr+'/'
    opts=[]
    mysql='--mariadb' in sys.argv
    if mysql:
        socket_path=os.environ['MOOZ_TEST_SOCKET']
        assert Path(socket_path).is_socket() and '--auto' not in sys.argv
        db='mooz_fixture_'+secrets.token_hex(6)
        def sql(stmt):
            return subprocess.check_output(['mariadb','--no-defaults','-S',socket_path,'-N','-e',stmt],text=True).strip()
        print('Local MariaDB',sql('SELECT version()'))
        sql('CREATE DATABASE '+db+' CHARACTER SET utf8mb4')
        atexit.register(sql,'DROP DATABASE '+db)
        opts=['-d','pdo_mysql.default_socket='+socket_path]
        if os.getenv('MOOZ_TEST_EXT'):
            for ext in ['mysqlnd','pdo_mysql']:opts+=['-d','extension='+os.environ['MOOZ_TEST_EXT']+'/'+ext+'.so']
    server=subprocess.Popen(['php8.4',*opts,'-d','session.save_path='+tmp,'-S',addr],cwd=d,stderr=subprocess.DEVNULL)
    try:
        a,u,v=[build_opener(HTTPCookieProcessor()) for _ in range(3)]
        time.sleep(.6)
        html=request(a)
        (d/re.search(r'<code>(owner-[a-f0-9]+.txt)</code>',html)[1]).touch()
        login=dict(login='admin186',password=secrets.token_hex(16))
        fields=dict(host='localhost',database=db,user=getpass.getuser()) if mysql else {}
        html=request(a,'install/?db=mysql' if mysql else 'install/',action='install',csrf=token(html),**login,**fields)
        if mysql:assert sql('SELECT COUNT(*) FROM '+db+'.mz_users')=='1'
        csrf=token(request(a,'admin/',action='login',csrf=token(html),**login))
        guest=token(request(u,'?p=links'))
        out=Path(sys.argv[2])
        out.mkdir(parents=True,exist_ok=True)
        def upload(path,fields,files):
            boundary=secrets.token_hex(16)
            body=b''
            for k,value in dict(fields,csrf=csrf).items():
                body+=f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{value}\r\n'.encode()
            for k,data in files.items():
                body+=f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"; filename="catalog.webp"\r\nContent-Type: image/webp\r\n\r\n'.encode()+data+b'\r\n'
            body+=f'--{boundary}--\r\n'.encode()
            req=Request(base+path,data=body,headers={'Content-Type':'multipart/form-data; boundary='+boundary})
            with a.open(req,timeout=60) as response:return response.read().decode()
        def value(page,name):
            return re.search('name="'+name+'"\\s+value="([^"]+)"',page)[1]
        from PIL import Image
        def fixture(i):
            # Distinct pixel patterns for storage integrity only. No fixtures in the ZIP.
            f=io.BytesIO()
            img=Image.new('RGB',(80,60),(11*i,90,110))
            for x in range(i):
                img.putpixel((x,30),(255,255,255))
            img.save(f,format='WEBP',lossless=True)
            return f.getvalue()
        pics={i:fixture(i) for i in range(1,17)}
        assert len(set(pics.values()))==16
        source=lambda i:f'https://detail.1688.com/offer/{810000+i}.html'
        inventory='admin/?p=inventory'
        product='admin/?p=products'
        if '--mixed' in sys.argv:
            with zipfile.ZipFile(sys.argv[1]) as z:z.extractall(d)
            # Two BG with identical fee values still have independent charges.
            for i in [1,2,3]:
                request(a,product,action='save',id=0,source=source(i),price='1',title=f'Túi số {i}',
                        active='on',reviewed='on',variants='Xanh,Đen',csrf=csrf)
            for n,plan in enumerate(['deposit','later','full']):
                if n==0:
                    for i in [1,2]:
                        request(u,'?p=links',action='link',url=source(i),csrf=guest)
                        path='admin/?p=links&q=BG-'+str(i)
                        rev=value(request(a,path),'revision')
                        request(a,path,action='confirm_bg_fees',csrf=csrf,revision=rev,request=i,
                                shop_fee=1000,china=2000,local_fee=3000)
                for i,variant in [(1,'Xanh'),(1,'Đen'),(2,'Đen'),(3,'Xanh')]:
                    cart=request(u,'?p=detail&id='+str(i),action='add',csrf=guest,id=i,
                                 variant=variant,qty=1,buy_now=1,**({'bg':i} if i<3 else {}))
                assert '26.700' in cart and '13.350' in cart,plan
                fields=dict(action='checkout',csrf=guest,plan=plan,name='An',phone='0000000000',address='HN',
                            quote=value(cart,'quote'),confirm_order=value(cart,'confirm_order'))
                orders=request(u,'?p=cart',**fields)
                assert '26.700' in orders and 'Thực thu' in orders
                code=re.search(r'MZ[A-F0-9]{16}',orders)[0]
                text=markup.unescape(re.sub('<[^>]+>','',request(u,'?p=orders&code='+code))).replace('\xa0',' ')
                first,remain=[('13.350','13.350'),('0','26.700'),('26.700','0')][n]
                assert 'Đợt đầu '+first+' ₫' in text and 'Còn lại theo phương thức đã chọn '+remain+' ₫' in text
                assert 'Thực thu 0 ₫' in text
                assert 'Đơn đã gửi' in request(u,'?p=cart',**fields)
                assert request(u,'?p=orders').count('<article class="order"')==n+1
                assert code not in request(v,'?p=orders&code='+code)
                print('PASS two BG each with equal fees, 4 lines incl. unquoted, 26700',plan,first,remain,'paid=0, replay and privacy')
            sys.exit(0)
        if '--auto' in sys.argv:
            def capture(phase,count):
                if '--capture' not in sys.argv:return
                from playwright.sync_api import sync_playwright
                with sync_playwright() as pw:
                    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
                    for width in (390,1366):
                        for role,session,prefix in [('admin',a,'admin/'),('customer',u,'')]:
                            if role=='customer' and not count:continue
                            ctx=browser.new_context(viewport=dict(width=width,height=844),has_touch=True,is_mobile=width==390)
                            jar=next(h.cookiejar for h in session.handlers if isinstance(h,HTTPCookieProcessor))
                            ctx.add_cookies([dict(name=c.name,value=c.value,url=base) for c in jar])
                            page=ctx.new_page()
                            if role=='admin':
                                page.goto(base+inventory)
                                section=page.locator('#bg-status')
                                section.locator('summary').click()
                                assert f'không trùng · {count} / 16' in section.inner_text()
                                section.evaluate('el=>el.scrollIntoView()')
                                page.screenshot(path=out/f'{phase}-{width}.png')
                            if count:
                                page.goto(base+prefix+'?p=links&q=BG-16')
                                photo=page.locator('img[alt="Ảnh BG-16"]').first
                                photo.scroll_into_view_if_needed()
                                photo.evaluate('img=>img.decode()')
                                assert base64.b64decode(photo.get_attribute('src').split(',')[1])==pics[16]
                                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                                page.screenshot(path=out/f'bg16-{role}-{width}.png',full_page=True)
                            ctx.close()
                    browser.close()
                print('PASS screenshots',phase,'390 touch and desktop 1366')
            for i in reversed(pics):
                fields=dict(action='save',id=0,source=source(i),price='1',title=f'Mẫu số {i}',active='on',reviewed='on')
                upload(product,fields,{'product_file':pics[i]})
            for i in pics:
                mobile=f'https://m.1688.com/offer/offer_detail.htm?offerId={810000+i}'
                if '--legacy-links' in sys.argv:
                    mobile=(f'https://m.1688.com/offer/{810000+i}.htm' if i%2 else
                            f'https://m.1688.com/offer/offer_detail.html?spm=shop&amp;offerId={810000+i}')
                request(u,'?p=links',action='link',url=mobile,csrf=guest)
            if '--legacy-links' in sys.argv:
                assert 'không trùng · 0 / 16' in request(a,inventory)
                print('PASS reproduced 0/16 on 1.8.16 mobile .htm and HTML-escaped query separators')
                capture('before',0)
            files=[d/'config.php',next(x for x in d.glob('mz-json-*.php') if 'lock' not in x.name)]
            snapshot=[x.read_bytes() for x in files]
            with zipfile.ZipFile(sys.argv[1]) as z:z.extractall(d)
            assert snapshot==[x.read_bytes() for x in files]
            inv=request(a,inventory,action='scan_images',csrf=csrf)
            assert 'không trùng · 16 / 16' in inv
            if '--legacy-links' in sys.argv:
                assert 'Lưu liên kết 16' in inv
                assert 'Lưu liên kết 0' in request(a,inventory,action='scan_images',csrf=csrf)
                for phase in ['upgrade','rollback','re-upgrade']:
                    if phase=='rollback':old.extractall(d)
                    if phase=='re-upgrade':
                        with zipfile.ZipFile(sys.argv[1]) as z:z.extractall(d)
                    assert 'không trùng · 16 / 16' in request(a,inventory)
                    for i,img in pics.items():
                        path=f'?p=links&q=BG-{i:02d}'
                        for who,prefix in [(u,''),(a,'admin/')]:
                            html=request(who,prefix+path)
                            assert base64.b64encode(img).decode() in html and 'class="pill quoted"' not in html
                        assert 'id="quote-' not in request(v,path)
                    print('PASS',phase,'16/16 distinct including BG-16, 32 exact reads, 16 denials, no price grant')
                capture('after',16)
            with (out/'auto.tsv').open('w') as f:
                print('BG','offer','SHA256','customer','admin',sep='\t',file=f)
                for i,img in pics.items():
                    for who,prefix in [(u,''),(a,'admin/')]:
                        page=request(who,prefix+f'?p=links&q=BG-{i:02d}')
                        actual=re.search('src="data:image/webp;base64,([^"]+)"',page)
                        assert actual and base64.b64decode(actual[1])==img,i
                    assert 'id="quote-' not in request(v,f'?p=links&q=BG-{i:02d}')
                    print(f'BG-{i:02d}',810000+i,hashlib.sha256(img).hexdigest(),'match','match',sep='\t',file=f)
            if '--legacy-links' in sys.argv:
                from playwright.sync_api import sync_playwright
                with sync_playwright() as pw:
                    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
                    for who,prefix,role in [(u,'','buyer'),(a,'admin/','admin')]:
                        jar=next(h.cookiejar for h in who.handlers if isinstance(h,HTTPCookieProcessor))
                        for width in (1366,390):
                            page=browser.new_page(viewport=dict(width=width,height=844),has_touch=width==390)
                            page.context.add_cookies([dict(name=c.name,value=c.value,url=base) for c in jar])
                            for code,original in pics.items():
                                page.goto(base+prefix+f'?p=links&q=BG-{code:02d}')
                                img=page.locator(f'img[alt="Ảnh BG-{code}"]').first
                                img.scroll_into_view_if_needed(timeout=5000)
                                img.evaluate('i=>i.decode()')
                                assert base64.b64decode(img.get_attribute('src').split(',')[1])==original
                                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                                if code==16:page.screenshot(path=out/f'legacy-{role}-{width}.png',full_page=True)
                            page.context.close()
                            print('PASS decoded 16 exact legacy images',role,width)
                    browser.close()
            print('PASS auto 16/16 distinct local sources, reverse catalog order, mobile offerId, config and JSON unchanged at extraction')
            sys.exit(0)
        for i in pics:
            request(u,'?p=links',action='link',url=source(i),csrf=guest)
        data=dict(action='save',id=0,source=source(16),title='Kẹp cáp',price='0.75',active='on',reviewed='on',shop='店铺',origin='杭州')
        restore='--restore-bg' in sys.argv
        if restore:upload(product,data,{'product_file':pics[16]})
        else:request(a,product,csrf=csrf,**data)
        cart=request(u,'?p=detail&id=1&bg=16',action='add',id=1,qty=3,variant='',bg=16,buy_now=1,csrf=guest)
        orders=request(u,'?p=cart',action='checkout',csrf=guest,plan='deposit',name='An',phone='0000000000',address='HN',
                       quote=value(cart,'quote'),confirm_order=value(cart,'confirm_order'))
        if restore:
            encoded=base64.b64encode(pics[16]).decode()
            assert encoded in orders
            if '--conflict' in sys.argv:
                upload(product,dict(data,id=1),{'product_file':pics[15]})
                cart=request(u,'?p=detail&id=1&bg=16',action='add',id=1,qty=3,variant='',bg=16,buy_now=1,csrf=guest)
                second=request(u,'?p=cart',action='checkout',csrf=guest,plan='later',name='An',phone='0000000000',
                               address='HN',quote=value(cart,'quote'),confirm_order=value(cart,'confirm_order'))
                assert base64.b64encode(pics[15]).decode() in second and encoded in second
            request(a,product,csrf=csrf,**dict(data,id=1,remove_photo='on'))
            if '--missing-conflict' in sys.argv:
                # Only the disposable JSON fixture. Keep both order references, lose one blob.
                assert '--conflict' in sys.argv and not mysql
                lose_blob="""define('MOOZ_ROOT',getcwd());define('MOOZ_CONFIG',true);
                function check($ok,$msg=''){if(!$ok)throw new Exception($msg);}
                require 'json-store.php';
                $store=new MoozSnapshot(require 'config.php',true);
                $db=$store->open(false);
                $stmt=$db->prepare('DELETE FROM mz_meta WHERE k=?');
                $stmt->execute([$argv[1]]);
                check($stmt->rowCount()===1);
                $store->save($db);"""
                subprocess.check_call(['php8.4','-r',lose_blob,'pic:'+hashlib.sha256(pics[15]).hexdigest()],cwd=d)
            path='admin/?p=photo&request=16'
            detail='?p=links&q=BG-16'
            assert encoded not in request(u,detail) and encoded in request(u,'?p=orders')
            assert 'Kiểm kê ảnh BG' not in request(a,'?p=account')
            print('PASS 1.8.18 missing BG-16 after catalog image removal, order retains original')
            new=zipfile.ZipFile(sys.argv[1]);new.extractall(d)
            html=request(a,path)
            if '--conflict' in sys.argv:
                assert 'Có nhiều ảnh trong đơn' in html and 'restore_order_image' not in html
                assert encoded not in request(u,detail)
                print('PASS conflicting snapshots on two orders for BG-16 blocked')
                sys.exit(0)
            assert encoded in html and 'restore_order_image' in html,html[-500:]
            request(v,'?p=login',action='register',login='buyer19',password=secrets.token_hex(16),csrf=token(request(v,'?p=login')))
            profile=request(v,'?p=account')
            assert 'buyer19' in profile and 'href="/admin/' not in profile
            request(v,'?p=links',action='link',url=source(16),csrf=token(profile))
            assert 'restore_order_image' not in request(a,'admin/?p=photo&request=15')
            assert 'restore_order_image' not in request(v,path)
            fields=dict(csrf=csrf,action='request_image',request=16,revision=value(html,'revision'),restore_order_image=value(html,'restore_order_image'))
            request(a,path,**dict(fields,restore_order_image='x'))
            assert encoded not in request(u,detail)
            from playwright.sync_api import sync_playwright
            with sync_playwright() as pw:
                browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
                for width in (1366,390):
                    page=browser.new_page(viewport=dict(width=width,height=844),is_mobile=width==390,has_touch=True)
                    jar=next(h.cookiejar for h in a.handlers if isinstance(h,HTTPCookieProcessor))
                    page.context.add_cookies([dict(name=c.name,value=c.value,url=base) for c in jar])
                    page.goto(base+'?p=account')
                    link=page.locator('main a[href="/admin/"]')
                    assert link.is_visible() and link.bounding_box()['y']<800
                    page.screenshot(path=out/f'account-{width}.png')
                    page.goto(base+path)
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                    button=page.locator('button',has_text='Khôi phục ảnh từ đơn')
                    button.scroll_into_view_if_needed()
                    page.screenshot(path=out/f'repair-{width}.png',full_page=True)
                    if width==390:
                        button.tap()
                        page.wait_for_selector('text=Đã khôi phục ảnh BG-16')
                        page.screenshot(path=out/'saved-390.png',full_page=True)
                    page.context.close()
                browser.close()
            request(a,path,**fields)
            assert 'restore_order_image' not in request(a,path)
            assert request(a,inventory).count('Khôi phục ảnh từ đơn BG-16')==1
            for z in (new,old,new):
                z.extractall(d)
                for who,prefix in [(a,'admin/'),(u,'')]:assert encoded in request(who,prefix+detail)
                assert encoded in request(u,'?p=quotes') and encoded not in request(v,detail)
                assert encoded not in request(v,'?p=quotes')
            print('PASS Admin entry, 390 tap, unique restore, invalid and replay guarded, one audit, owner and Admin after downgrade and upgrade')
            sys.exit(0)
        assert '8.268' in orders and 'alt="Ảnh món hàng"' not in orders
        assert '0 / 16' in request(a,inventory)
        new=zipfile.ZipFile(sys.argv[1])
        new.extractall(d)
        inv=request(a,inventory)
        assert 'Lưu sản phẩm' in inv and '0 / 16' in inv
        assert 'BG-16' in inv and 'Sản phẩm chưa có ảnh' in inv
        if '--repair-order' in sys.argv:
            upload(product,dict(data,id=1),{'product_file':pics[16]})
            for who,prefix in [(u,''),(a,'admin/')]:
                assert base64.b64encode(pics[16]).decode() in request(who,prefix+'?p=orders')
            assert base64.b64encode(pics[16]).decode() not in request(v,'?p=orders')
            print('PASS BG-16 missing order snapshot recovered from exact original product key for owner and Admin, denied to other')
            sys.exit(0)
        if mysql:
            assert 'Kho JSON đã lưu' not in inv
            assert sql("SELECT ENGINE FROM information_schema.tables WHERE table_schema='"+db+"' AND table_name='mz_orders'")=='InnoDB'
            print('PASS InnoDB order table, JSON capacity not applicable')
        else:
            assert 'Kho JSON đã lưu' in inv
            # Three individually valid PNGs exceed the total encrypted JSON ceiling.
            import random
            rng=random.Random(189)
            big={}
            for i in range(1,4):
                buf=io.BytesIO()
                Image.frombytes('RGB',(275,275),rng.randbytes(275*275*3)).save(buf,format='PNG')
                big[f'bg_{i}']=buf.getvalue()
            dbfile=next(x for x in d.glob('mz-json-*.php') if 'lock' not in x.name)
            saved=dbfile.read_bytes()
            rejected=upload(inventory,dict(action='fill_images',**{f'rev_{i}':value(inv,f'rev_{i}') for i in range(1,4)}),big)
            assert 'Kho thử gần 1 MB' in rejected and 'không trùng · 0 / 16' in rejected
            assert dbfile.read_bytes()==saved and 'Bổ sung ảnh BG-1' not in request(a,inventory)
            print('PASS over-capacity batch rollback in response, journal and byte-identical storage')
        revs={f'rev_{i}':value(inv,f'rev_{i}') for i in pics}
        result=upload(inventory,dict(action='fill_images',**revs),{f'bg_{i}':pics[i] for i in reversed(pics)})
        assert 'không trùng · 16 / 16' in result
        print("PASS", baseline, '0/16 -> 16 distinct reverse-order uploads, old Admin event preserved')
        def scan():
            return request(a,inventory,action='scan_images',csrf=csrf)
        assert 'Đối chiếu ảnh BG · 16 / 16' in scan()
        path='admin/?p=photo&request=16'
        def change(img):
            upload(path,dict(action='request_image',request=16,revision=value(request(a,path),'revision')),{'product_file':img})
        change(pics[1])
        inv=scan()
        assert 'Trùng ảnh' in inv and 'không trùng · 14 / 16' in inv
        change(pics[16])
        assert 'không trùng · 16 / 16' in scan()
        print('PASS duplicate BG-1/BG-16 flagged, 14 unique, corrected to 16 distinct')
        edit=product+'&id=1'
        pending=request(a,edit)
        assert 'Cần tên shop' in pending
        def confirm(rev):
            return request(a,edit,action='confirm_shop',id=1,csrf=csrf,revision=rev)
        stale=value(pending,'revision')
        assert 'Cần tên shop' in confirm(stale)
        request(a,edit,csrf=csrf,**dict(data,id=1,shop_vi='Mây',origin_vi='Hàng Châu'))
        assert 'Nguồn đã thay đổi' in confirm(stale)
        ready=request(a,edit)
        assert 'Shop chờ xác nhận' in ready
        rev=value(ready,'revision')
        assert 'Đã xác nhận shop' in confirm(rev)
        assert 'Shop đã xác nhận' in confirm(rev)
        assert request(u,'?p=chat').count('Đã xác nhận shop')==1
        assert 'Đã xác nhận shop' not in request(v,'?p=chat')
        print('PASS invalid, stale, pending, confirm_shop, repeat refused, one owner notification')
        manage='admin/?p=orders'
        def act(op,**args):
            return request(a,manage,action='manage',id=1,csrf=csrf,revision=value(request(a,manage),'revision'),op=op,**args)
        act('confirm_shipping',china=-1,local_fee=1)
        assert 'Phí vận chuyển chờ xác nhận' in request(u,'?p=orders')
        act('confirm_shipping',china=12000,local_fee=8000)
        assert 'Phí vận chuyển đã xác nhận' in act('confirm_shipping',china=12000,local_fee=8000)
        act('deposit')
        assert request(u,'?p=chat').count('Đã xác nhận phí vận chuyển')==1
        assert 'Đã xác nhận phí vận chuyển' not in request(v,'?p=chat')
        print('PASS invalid and repeated freight rejected, one notification, simulated deposit')
        if mysql:
            import json
            stored=json.loads(sql("SELECT body FROM "+db+".mz_meta WHERE k LIKE 'order:%' LIMIT 1"))
            assert stored['paid']==0 and stored['simulated_paid']==14134
            print('PASS InnoDB paid=0, simulated_paid=14134')
        old.extractall(d)
        assert '28.268' in request(u,'?p=orders')
        new.extractall(d)
        assert 'Đã xác nhận shop' in request(u,'?p=links&q=BG-16')
        for who,prefix in [(a,'admin/'),(u,'')]:
            order=request(who,prefix+'?p=orders')
            assert 'Đã xác nhận phí vận chuyển' in order and '28.268' in order
            assert base64.b64encode(pics[16]).decode() in order
        assert 'Kẹp cáp' not in request(v,'?p=orders')
        print("PASS", baseline, 'rollback/re-upgrade, repaired previously empty order snapshot BG-16, both roles')
        def history(term):
            page=request(a,inventory+'&'+urlencode({'history':term}))
            return page.split('id="operations"')[1].split('</details>')[0].split('</form>')[-1]
        # Only the newer baseline journals the first checkout.
        assert history("").count("Tạo đơn") == int(latest)
        if '--closing' in sys.argv:
            code=re.search(r'MZ[A-F0-9]{16}',orders)[0]
            def apply_checked(op,**args):
                before=history(code).count('<p>')
                act(op,**args)
                events=history(code)
                assert events.count('<p>')==before+1,op
                assert 'admin186' in events.split('</p>')[0] and 'giờ Việt Nam' in events.split('</p>')[0]
            apply_checked('edit',china=13000,local_fee=9000,adjustment=1,memo='PhiNoiBo')
            public=request(u,'?p=orders&code='+code)
            assert '30.269' in public and '15.135' in public and 'PhiNoiBo' not in public
            for op in ['cancel','restore','reject','restore','full','next','back','next','next','next','next','next']:
                apply_checked(op)
            assert 'Đã giao' in request(u,'?p=orders&code='+code)
            assert 'PhiNoiBo' not in request(u,'?p=chat')
            assert code not in request(v,'?p=chat')
            assert '<article class="order"' not in request(v,'?p=orders&code='+code)
            before=history(code)
            act('next')
            assert history(code)==before
            print('PASS guest BG-16 through Admin closing: 30269 due 15135, 13 audited changes, back and final stage guard')
        cart=request(u,'?p=detail&id=1',action='add',id=1,qty=1,variant='',buy_now=1,csrf=guest)
        request(u,'?p=cart',action='checkout',csrf=guest,plan='later',name='An',phone='0000000000',address='HN',
                quote=value(cart,'quote'),confirm_order=value(cart,'confirm_order'))
        rows=history('')
        for label in ['Tạo đơn','Bổ sung ảnh BG-16','Tải ảnh BG-16','Đối chiếu ảnh BG','Xác nhận shop #1','Xác nhận phí vận chuyển','Ghi nhận cọc · mô phỏng']:
            assert label in rows,label
        filtered=history('Xác nhận shop #1')
        assert 'admin186' in filtered and 'giờ Việt Nam' in filtered and 'Tạo đơn' not in filtered
        assert filtered.count('Xác nhận shop #1')==1
        print('PASS filtered journal, actor, server timestamp, 7 action categories, no duplicate confirmation')
        with (out/'distinct.tsv').open('w') as f:
            print('BG','offer','SHA256','customer','admin','other',sep='\t',file=f)
            for i,img in pics.items():
                path=f'?p=links&q=BG-{i:02d}'
                for who,prefix in [(u,''),(a,'admin/')]:
                    page=request(who,prefix+path)
                    assert page.count('id="quote-')==1,(i,prefix)
                    payloads=re.findall('src="data:image/webp;base64,([^"]+)"',page)
                    assert payloads and all(base64.b64decode(x)==img for x in payloads),(i,prefix)
                assert 'id="quote-' not in request(v,path)
                print(f'BG-{i:02d}',810000+i,hashlib.sha256(img).hexdigest(),'match','match','denied',sep='\t',file=f)
        print('PASS 16/16 distinct SHA256 BG-01..BG-16 after rollback, 32 exact image reads, 16 denials')
        if not latest and not mysql and '--auto' not in sys.argv:
            from playwright.sync_api import sync_playwright,expect
            with sync_playwright() as pw:
                browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
                page=browser.new_page()
                jar=next(h.cookiejar for h in a.handlers if isinstance(h,HTTPCookieProcessor))
                page.context.add_cookies([dict(name=c.name,value=c.value,url=base) for c in jar])
                for width in (1366,390):
                    page.set_viewport_size(dict(width=width,height=844))
                    page.goto(base+'admin/?p=inventory')
                    panel=page.locator('#bg-status')
                    panel.locator('summary').first.click()
                    panel.get_by_text('Kiểm tra ảnh hiển thị',exact=True).click()
                    expect(panel.locator('output').first).to_contain_text('Mở được 16/16 · Ảnh nhúng khác nhau 16',timeout=30000)
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                    for i,img in pics.items():
                        src=panel.locator(f'img[alt="BG-{i}"]').get_attribute('src')
                        assert base64.b64decode(src.split(',')[1])==img
                    panel.screenshot(path=out/f'open-{width}.png')
                    import json
                    def export_report():
                        with page.expect_download() as event:
                            panel.get_by_text('Tải kết quả kiểm tra BG').click()
                        raw=event.value.path().read_text()
                        assert not any(x in raw for x in ['data:image','csrf','admin186','http://','https://'])
                        data=json.loads(raw)
                        assert data['width']==width and data['version']==Path('infinity/version.txt').read_text().strip()
                        return data
                    data=export_report()
                    assert len(data['rows'])==16
                    for r in data['rows']:
                        assert r['sha256']==hashlib.sha256(pics[int(r['code'][3:])]).hexdigest()
                    (out/f'check-{width}.json').write_text(json.dumps(data,ensure_ascii=False,indent=2))
                duplicate='data:image/webp;base64,'+base64.b64encode(pics[15]).decode()
                page.route('**/admin/?p=links&q=BG-16',lambda r:r.fulfill(content_type='text/html',body=f'<img alt="Ảnh BG-16" src="{duplicate}">'))
                panel.get_by_text('Kiểm tra ảnh hiển thị',exact=True).click()
                expect(panel.locator('output').first).to_contain_text('Mở được 16/16 · Ảnh nhúng khác nhau 15 · Cần kiểm tra 2',timeout=30000)
                assert sum(r['status'].startswith('Trùng ') for r in export_report()['rows'])==2
                panel.screenshot(path=out/'duplicates-390.png')
                print('PASS 32 SHA256 export checks, duplicate pair flagged in both rows, no image or session in download')
                # Simulate transport and decoding faults in this private browser only.
                page.route('**/admin/?p=links&q=BG-16',lambda r:r.fulfill(status=403,body=''))
                page.route('**/admin/?p=links&q=BG-15',lambda r:r.fulfill(content_type='text/html',body='<img alt="Ảnh BG-15" src="data:image/webp;base64,AA==">'))
                page.route('**/admin/?p=links&q=BG-14',lambda r:r.fulfill(content_type='text/html',body='<img alt="Ảnh BG-13" src="data:image/webp;base64,AA==">'))
                panel.get_by_text('Kiểm tra ảnh hiển thị',exact=True).click()
                expect(panel.locator('output').first).to_contain_text('Mở được 13/16 · Ảnh nhúng khác nhau 13 · Cần kiểm tra 3',timeout=30000)
                for reason in ('HTTP 403','Không đọc được ảnh gốc','Không có ảnh trong thẻ BG-14'):
                    expect(panel).to_contain_text(reason)
                assert panel.locator('.bg-readout img').count()==13
                for number in (14,15,16):
                    fix=panel.get_by_text(f'Kiểm tra nguồn BG-{number}',exact=True)
                    assert fix.get_attribute('href')==base+f'admin/?p=photo&request={number}'
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                panel.screenshot(path=out/'faults-390.png')
                print('PASS isolated 403, corrupt bytes and missing exact BG, no alternate photo')
                browser.close()
                print('PASS browser inventory, 16 decoded originals per width')
    finally:
        server.terminate()
        server.wait()
