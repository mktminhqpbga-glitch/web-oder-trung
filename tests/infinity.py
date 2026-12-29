"""Disposable local MariaDB under the current OS account. Never connect to hosting."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import getpass,secrets,subprocess,sys,time,socket
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
import os
shots=Path(os.environ.get('MOOZ_SHOTS',root/'docs/evidence'))
sock=sys.argv[1]
guard=sock in ('guard','unsafe')
upgrade=sock=='upgrade'
snapshot=upgrade or sock=='json'
sqlite=guard or snapshot or sock=='sqlite'
db='mztest_'+secrets.token_hex(6)
def sql(query):
    subprocess.run(['mariadb','--no-defaults','-S',sock,'-e',query],check=True)
def fill(p,**kw):
    for k,v in kw.items():p.locator('[name='+k+']').first.fill(v)
def click(p,t):p.get_by_role('button',name=t,exact=True).first.click()
def test(d):
    old_version='1.4.0' if upgrade and (d/'views.php').read_text().find('1.4.0')>=0 else '1.3.0'
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path='/usr/bin/chromium')
        admin=b.new_page(java_script_enabled=not snapshot)
        user=b.new_page(viewport={'width':390,'height':844})
        for page in [user,admin]:page.set_default_timeout(10000)
        admin.goto(url)
        assert admin.url==url+'install/'
        if snapshot:
            expect(admin.locator('main')).to_contain_text('JSON · '+old_version if upgrade else 'JSON · 1.8.21')
            expect(admin.locator('#install-submit')).to_be_enabled()
        elif guard:admin.goto(url+'install/?db=guard')
        elif sqlite:admin.goto(url+'install/?db=sqlite')
        if sqlite:
            assert not admin.locator('[name=host]').count()
        else:admin.goto(url+'install/?db=mysql')
        credentials=dict(login='shop_test',password=secrets.token_hex(16))
        def install():
            if not sqlite:fill(admin,host='localhost',database=db,user=getpass.getuser())
            fill(admin,**credentials)
            click(admin,'Cài đặt MooZ')
        if guard:click(admin,'Kiểm tra bảo vệ thư mục')
        else:install()
        expect(admin.locator('main')).to_contain_text('Chưa tìm thấy file')
        proof=Path(d)/admin.locator('code').inner_text()
        proof.touch()
        if guard:
            if sock=='guard':
                admin.route('**/mz-store-*/control.txt*',lambda r:r.fulfill(status=403,body='Forbidden'))
            click(admin,'Kiểm tra bảo vệ thư mục')
            if sock=='guard':
                expect(admin.locator('#guard-status')).to_contain_text('File đối chứng bị chặn')
                expect(admin.locator('#install-submit')).to_be_disabled()
                assert not list(d.rglob('data-*'))
                print('Blanket 403 including public control: blocked')
                admin.unroute('**/mz-store-*/control.txt*')
                click(admin,'Kiểm tra lại')
            if sock=='unsafe':
                expect(admin.locator('#guard-status')).to_contain_text('Chưa tạo database')
                fill(admin,**credentials)
                click(admin,'Kiểm tra lại')
                expect(admin.locator('#guard-status')).to_contain_text('Chưa tạo database')
                for name,value in credentials.items():
                    expect(admin.locator('[name='+name+']')).to_have_value(value)
                expect(admin.locator('#install-submit')).to_be_disabled()
                print('Both credentials editable on failure and retained across browser-only retry')
                assert not list(d.rglob('data-*')) and not (d/'config.php').exists()
                print('No .htaccess enforcement: installation blocked, no database created')
                return
            expect(admin.locator('#guard-status')).to_contain_text('Đã xác minh')
        if not sqlite:
            secret=secrets.token_hex(16)
            fill(admin,host='localhost',database=db+'_missing',user=getpass.getuser(),dbpass=secret)
            click(admin,'Kiểm tra MySQL')
            expect(admin.locator('main')).to_contain_text('1049')
            expect(admin.locator('[name=database]')).to_have_value(db+'_missing')
            expect(admin.locator('[name=dbpass]')).to_have_value('')
            assert secret not in admin.content()
            fill(admin,database=db,user='mz_'+secrets.token_hex(6),dbpass=secret)
            click(admin,'Kiểm tra MySQL')
            assert any(code in admin.locator('main').inner_text() for code in ('1045','1698'))
            assert secret not in admin.content()
            fill(admin,user=getpass.getuser())
            click(admin,'Kiểm tra MySQL')
            expect(admin.locator('main')).to_contain_text('Kết nối MySQL thành công')
            assert not (Path(d)/'config.php').exists()
            assert not subprocess.check_output(['mariadb','--no-defaults','-S',sock,db,'-e','SHOW TABLES'])
            print('MySQL 1049, login rejection, preserved fields, redacted passwords, successful read-only probe without tables/config OK')
        install()
        assert admin.url==url+'admin/',admin.locator('main').inner_text()
        if guard:
            file=next(d.rglob('data-*.sqlite'))
            for name in (file.name,'check.txt','check.sqlite-journal'):
                assert user.request.get(url+file.parent.name+'/'+name).status==403
            response=user.request.get(url+file.parent.name+'/check.txt')
            assert response.status==403 and 'mooz-' not in response.text()
            assert not (file.parent/'control.txt').exists()
            print('Generic HTTP 403 without custom marker: setup succeeded and public control removed')
            print('Apache open_basedir=htdocs, actual SQLite database, text and journal probe all HTTP 403')
        elif snapshot:
            assert not list(d.rglob('*.sqlite*'))
            data=next(x for x in d.glob('mz-json-*.php') if 'lock' not in x.name)
            assert b'shop_test' not in data.read_bytes()
            assert user.request.get(url+data.name).body()==b''
            assert user.request.get(url+'config.php').body()==b''
            print('JSON default, JS disabled, open_basedir=htdocs, direct requests return no data, no SQLite files OK')
        elif sqlite:
            assert (Path(d).parent/'.mooz-private/mooz.sqlite').is_file()
            assert not list(Path(d).rglob('*.sqlite*'))
            assert b'SQLite format' not in user.request.get(url+'.mooz-private/mooz.sqlite').body()
            print('SQLite without MySQL fields, private database outside document root OK')
        assert not proof.exists()
        admin.goto(url+'install/')
        assert admin.url==url+'admin/'
        print('Setup requires file proof, creates schema, removes proof and locks installer OK')
        user.goto(url+'admin/updates/')
        expect(user.locator('body')).not_to_contain_text('Tải gói PHP')
        assert user.request.post(url+'admin/',form={'action':'save'}).status==403
        if not upgrade:
            expect(admin.locator('#login-help')).to_contain_text('không phải email')
            fill(admin,login='test@example.invalid',password=credentials['password'])
            click(admin,'Đăng nhập')
            expect(admin.locator('[role=status]')).to_contain_text('không phải email')
        fill(admin,**credentials);click(admin,'Đăng nhập')
        if not upgrade:
            for who,route in [(admin,'admin/links/'),(user,'?p=support'),(user,'?p=register')]:
                assert who.goto(url+route).status==404
                expect(who.locator('h1')).to_have_text('Không tìm thấy trang')
            print('Admin login email guidance, HTTP 404 for /admin/links/, register, support OK')
        admin.goto(url+'admin/updates/')
        expect(admin.locator('body')).to_contain_text('Tải gói PHP')
        print('Admin login, protected updates, CSRF 403 OK')
        assert user.goto(url).status==200
        assert user.url==url and user.locator('img').evaluate('i=>i.naturalWidth>0')
        assert user.evaluate('document.documentElement.scrollWidth<=innerWidth')
        if not upgrade:user.screenshot(path=shots/'php-mobile.png',full_page=True)
        user.goto(url+'?p=links')
        fill(user,url='https://detail.1688.com/offer/99003.html')
        click(user,'Gửi link')
        if not upgrade:
            second=b.new_page()
            second.goto(url+'?p=links')
            fill(second,url='https://detail.1688.com/offer/99003.html')
            click(second,'Gửi link')
            expect(second.locator('.request')).to_have_count(1)
            admin.goto(url+'admin/?p=links&pending=1')
            expect(admin.locator('.request')).to_have_count(1)
            expect(admin.locator('.request')).to_contain_text('2 khách')
            admin.goto(url+'admin/')
            expect(admin.locator('.metrics strong').nth(2)).to_have_text('1')
            second.close()
            print('Two guest sessions, one quote queue row, correct count OK')
        admin.goto(url+'admin/?p=links')
        admin.get_by_text('Nhập tay').click()
        fill(admin,title='Túi vải',price='20',variants='Kem,Đen')
        if not upgrade or old_version=='1.4.0':
            click(admin,'Lưu sản phẩm')
            expect(admin.locator('body')).to_contain_text('Hãy xác minh nguồn')
            fill(admin,title='Túi vải',price='20',variants='Kem,Đen')
            admin.locator('[name=reviewed]').check()
            admin.locator('[name=active]').check()
        click(admin,'Lưu sản phẩm')
        user.reload()
        user.locator('.card').click()
        expect(user.locator('h2')).to_contain_text('73.500')
        user.select_option('select','Đen')
        fill(user,qty='2');click(user,'Thêm vào giỏ' if upgrade else 'Thêm giỏ')
        expect(user.locator('body')).to_contain_text('Đã thêm')
        user.goto(url+'?p=cart')
        if not upgrade or old_version=='1.4.0':
            for qty in ['3','2']:
                fill(user,quantity=qty)
                click(user,'Cập nhật số lượng' if upgrade else 'Cập nhật giỏ')
                if qty=='3':expect(user.locator('body')).to_contain_text('220.500')
            print('Unreviewed source listing denied; reviewed listing and cart edit OK')
        expect(user.locator('body')).to_contain_text('147.000')
        admin.goto(url+'admin/?p=settings')
        fill(admin,china='12000',local_fee='8000');click(admin,'Lưu cấu hình' if upgrade else 'Lưu nháp và xem trước')
        if not upgrade:click(admin,'Xuất bản cấu hình')
        fill(user,name='TEST Đặng',phone='0000000000',address='Địa chỉ TEST')
        click(user,'Chốt đơn')
        expect(user.locator('body')).to_contain_text('Giỏ hoặc giá đã thay đổi' if upgrade else 'Báo giá đã thay đổi')
        expect(user.locator('body')).to_contain_text('167.000')
        fill(admin,china='0',local_fee='0');click(admin,'Lưu cấu hình' if upgrade else 'Lưu nháp và xem trước')
        if not upgrade:click(admin,'Xuất bản cấu hình')
        user.goto(url+'?p=cart')
        print('Stale checkout blocked, shipping 12000+8000 once per order OK')
        user.select_option('select[name=plan]','deposit')
        fill(user,name='TEST Đặng',phone='0000000000',address='Địa chỉ TEST')
        click(user,'Chốt đơn')
        expect(user.locator('body')).to_contain_text('73.500')
        admin.goto(url+'admin/')
        expect(admin.locator('body')).to_contain_text('Túi vải Đen × 2')
        if not upgrade:expect(admin.locator('.metrics strong').first).to_contain_text('147.000')
        if not upgrade:
            expect(admin.locator('.order small')).to_contain_text('giờ Việt Nam')
            assert admin.locator('.order small').inner_text()==user.locator('.order small').inner_text()
            print('Customer and admin order VN timestamps match OK')
        if not upgrade:admin.screenshot(path=shots/'php-admin.png',full_page=True)
        click(admin,'Xác nhận đơn hoặc cọc')
        if not upgrade and not snapshot:click(admin,"Xác nhận")
        user.reload()
        expect(user.locator('h2')).to_contain_text('Xác nhận đơn')
        print('GET / 200 mobile, 1688 manual quote, variant, 20 CNY x 2 = 147000, 50% = 73500, order and status OK')
        user.goto(url+'?p=login')
        user.get_by_text('Tạo tài khoản',exact=True).click()
        cust=dict(login='test_buyer',password=secrets.token_hex(16))
        for k,v in cust.items():user.locator('details [name='+k+']').fill(v)
        click(user,'Đăng ký')
        user.goto(url+'?p=orders')
        if upgrade:expect(user.locator("body")).to_contain_text("147.000")
        else:expect(user.locator(".order")).to_have_count(0)
        user.goto(url+'admin/')
        expect(user.locator('body')).to_contain_text('không có quyền')
        user.goto(url+'?p=chat')
        fill(user,body='TEST chat');click(user,'Gửi')
        admin.goto(url+'admin/?p=chat')
        fill(admin,body='TEST reply');click(admin,'Gửi')
        user.reload()
        expect(user.locator('body')).to_contain_text('TEST reply')
        click(user,'Đăng xuất')
        user.goto(url+'?p=orders')
        expect(user.locator('body')).not_to_contain_text('147.000')
        print('Customer signup, owner isolation, role isolation, chat reply, logout OK')
        if not upgrade:
            user.goto(url+'?p=links')
            fill(user,url='https://detail.1688.com/offer/99003.html')
            click(user,'Gửi link')
            expect(user.locator('.request')).to_have_count(1)
            expect(user.locator('.request')).to_contain_text('Đã báo giá')
            user.goto(url+'?p=login')
            fill(user,**cust)
            click(user,'Đăng nhập')
            user.goto(url+'?p=links')
            expect(user.locator('.request')).to_have_count(0)
            click(user,'Đăng xuất')
            for term,count in [('TUI',1),('TÚI',1),('%25',0),('_',0)]:
                user.goto(url+'?q='+term)
                expect(user.locator('.catalog .product')).to_have_count(count)
                admin.goto(url+'admin/?p=products&q='+term)
                expect(admin.locator('body')).to_contain_text(str(count)+' sản phẩm')
            admin.goto(url+'admin/?q=dang')
            expect(admin.locator('.order')).to_have_count(1)
            print('Quote after sign-in, TUI/TÚI, Đặng, %, _ storefront/admin/recipient search OK')
        if not upgrade:
            user.goto(url)
            click(user,'Menu')
            expect(user.locator('#navigation')).to_be_visible()
            click(user,'Menu')
            user.get_by_role('link',name='1688',exact=True).click()
            fill(user,q='Túi')
            click(user,'Tìm')
            expect(user.locator('.product')).to_have_count(1)
            original=user.url
            click(user,'Chọn nhanh Túi vải')
            user.locator('dialog select').select_option('Đen')
            with user.expect_request(lambda r:r.method=='POST') as added:
                click(user,'Thêm vào giỏ')
            assert added.value.url.split('#')[0]==original.split('#')[0]
            expect(user.locator('.bag b')).to_have_text('1')
            assert user.url==original and user.locator('dialog').is_visible()
            click(user,'Đóng')
            user.goto(url+'?p=cart')
            expect(user.locator('body')).to_contain_text('Đen')
            user.goto(url+'?p=orders&q=TEST')
            expect(user.locator('.order')).to_have_count(0)
            admin.goto(url+'admin/?q=0000000000')
            expect(admin.locator('.order')).to_have_count(1)
            admin.goto(url+'admin/?q=NoMatch')
            expect(admin.locator('.order')).to_have_count(0)
            admin.goto(url+'admin/?p=products&status=0')
            expect(admin.locator('body')).to_contain_text('0 sản phẩm')
            admin.goto(url+'admin/?p=links&pending=1')
            expect(admin.locator('body')).to_contain_text('Chưa có link nào')
            admin.goto(url+'admin/')
            admin.set_viewport_size({'width':390,'height':844})
            assert admin.evaluate('document.documentElement.scrollWidth<=innerWidth')
            admin.screenshot(path=shots/'seller-phone.png',full_page=True)
            admin.set_viewport_size({'width':1280,'height':900})
            user.set_viewport_size({'width':1366,'height':900})
            user.goto(url)
            user.screenshot(path=shots/'shop-desktop.png',full_page=True)
            assert user.evaluate("""() => {
                const style = s => getComputedStyle(document.querySelector(s));
                const card = style('.product .card');
                return style('body').backgroundColor === 'rgb(246, 246, 246)'
                    && style('body').fontSize === '16px'
                    && style('.finder button span').backgroundColor === 'rgb(32, 32, 32)'
                    && style('.finder button span').width === '36px'
                    && style('.finder').height === '48px'
                    && style('.finder').borderRadius === '14px'
                    && card.borderRadius === '18px' && card.borderTopWidth === '0px'
                    && style('.product').boxShadow.split('rgba').length === 3
                    && style('.catalog').gridTemplateColumns.split(' ').length === 5
                    && style('.catalog').gap === '12px'
                    && style('.perks').marginTop === '14px' && style('.quote').marginTop === '16px'
                    && document.documentElement.scrollWidth <= innerWidth;
            }""")
            print('Commerce UI, search, product cards and spacing OK')
            print('Menu, marketplace, product search, quick variant add without navigation, cart, owner-scoped orders, phone search, drafts, pending quotes, seller mobile OK')
        if upgrade:
            config=(d/'config.php').read_bytes()
            before=data.read_bytes()
            with ZipFile(root/'MooZ-InfinityFree.zip') as release:
                assert 'config.php' not in release.namelist()
                release.extractall(d)
            assert config==(d/'config.php').read_bytes() and data.read_bytes()==before
            admin.goto(url+'admin/updates/')
            if admin.locator("[name=login]").count():fill(admin,**credentials);click(admin,"Đăng nhập");admin.goto(url+"admin/updates/")
            expect(admin.locator('body')).to_contain_text('1.8.21')
            print(f'Upgrade {old_version} -> 1.8.21: config and encrypted snapshot byte-identical after extraction')
        # Publishing triggers a storefront auto-reload. Avoid racing the explicit
        # fresh navigation below. php_visual covers the already-open tab.
        user.goto('about:blank')
        admin.goto(url+'admin/?p=banners')
        admin.locator('[name="slides[1][headline]"]').fill("Bộ sưu tập MooZ");click(admin,"Xuất bản")
        user.goto(url)
        expect(user.locator('h1')).to_have_text('Bộ sưu tập MooZ')
        admin.goto(url+'admin/?stage=1')
        expect(admin.locator('body')).to_contain_text('Túi vải Đen × 2')
        if not upgrade:expect(admin.locator('.metrics strong').first).to_contain_text('147.000')
        admin.goto(url+'admin/?stage=0')
        expect(admin.locator('body')).to_contain_text('Chưa có đơn hàng')
        admin.goto(url+'admin/?p=chat')
        expect(admin.locator('body')).to_contain_text('TEST reply')
        print('Banner, status filters, retained order and chat OK')
        if upgrade:
            from php_updates import exercise_updates
            exercise_updates(admin,user,d,url,data,output=shots)
        if snapshot:
            assert b'TEST reply' not in data.read_bytes()
            original=data.read_bytes()
            data.write_bytes(original[:-16])
            assert user.request.get(url).status==503
            assert data.read_bytes()==original[:-16]
            data.write_bytes(original)
            assert user.request.get(url).status==200
            print('Truncated JSON rejected without overwriting; restored snapshot opens OK')
        b.close()
with TemporaryDirectory() as temp:
    d=Path(temp)/'htdocs'
    with ZipFile(Path(sys.argv[3]) if upgrade else root/'MooZ-InfinityFree.zip') as z:z.extractall(d)
    with socket.socket() as s:
        s.bind(('127.0.0.1',0));addr='127.0.0.1:'+str(s.getsockname()[1])
    url='http://'+addr+'/'
    if not sqlite:sql('CREATE DATABASE '+db)
    if sock=='guard':
        modules=Path(sys.argv[3])
        conf=Path(temp)/'httpd.conf'
        conf.write_text(f'''ServerRoot "{temp}"
ErrorLog /dev/stderr
PidFile "{temp}/pid"
ServerName localhost
KeepAlive Off
Listen {addr}
LoadModule mpm_prefork_module {modules}/mod_mpm_prefork.so
LoadModule authz_core_module {modules}/mod_authz_core.so
LoadModule dir_module {modules}/mod_dir.so
LoadModule mime_module {modules}/mod_mime.so
TypesConfig /etc/mime.types
LoadModule php_module {modules}/libphp8.4.so
AddType application/javascript .js
AddType text/css .css
AddType image/webp .webp
DocumentRoot "{d}"
<Directory "{d}">
AllowOverride All
Require all granted
php_admin_value open_basedir "{d}"
php_admin_value session.save_path "{temp}"
<FilesMatch "[.]php$">
SetHandler application/x-httpd-php
</FilesMatch>
</Directory>
''')
        p=subprocess.Popen([sys.argv[2],'-X','-f',str(conf)])
    else:p=subprocess.Popen([sys.argv[2],*(['-d','open_basedir='+str(d)] if guard or snapshot else []),'-d','pdo_mysql.default_socket='+sock,'-d','session.save_path=/tmp','-S',addr],cwd=d,stderr=subprocess.DEVNULL)
    try:test(d)
    finally:
        p.terminate();p.wait()
        if not sqlite:sql('DROP DATABASE '+db)
