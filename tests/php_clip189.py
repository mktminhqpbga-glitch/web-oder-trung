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
        import re
        for i,name in enumerate(['Bút bi','Kẹp cáp','Túi vải']):
            assert post(a,'admin/?p=products',action='save',id='0',title=name,price='0.75' if i==1 else '9',
                        source=f'https://detail.1688.com/offer/{899900+i}.html',active='on',reviewed='on',variants='Đen,Trắng',
                        shop='工厂',origin='杭州',description='Chờ shop xác nhận · Nội bộ · Zalo mô phỏng').status==303
        def clean(page):
            content=page.locator('body').text_content().replace('Thanh toán mô phỏng · Không chuyển tiền thật.','').replace('Zalo mô phỏng · Tin nhắn chỉ lưu tại shop.','').replace('Mô phỏng · Chỉ gửi vào hộp thư của shop.','')
            assert not re.search('chờ shop|thử nghiệm|dữ liệu gốc|mô phỏng|nội bộ|1688.com|899901|[一-鿿]|shop nguồn|ship nội địa',content,re.I),content[:300]
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        for w in [390,1366]:
            for op in ['cart','buy','zalo']:
                page=b.new_page(viewport=dict(width=w,height=844),is_mobile=w==390,has_touch=True)
                go(page,'?p=detail&id=2')
                clean(page)
                form=page.locator('form:has([name=qty])')
                assert form.count()==1 and form.locator('[name=id]').input_value()=='2'
                assert page.locator('[name=zalo_qty],[name=zalo_note],[name=zalo_model]').count()==0
                for field in ['qty','variant','line_model','line_note']:assert page.locator('[name='+field+']').count()==1
                page.select_option('[name=variant]','Trắng')
                page.fill('[name=qty]','3')
                page.fill('[name=line_model]','Bản nhỏ')
                note='Gói riêng '+str(w)
                page.fill('[name=line_note]',note)
                for action in ['add','zalo']:
                    denied=post(page,'?p=detail&id=2',action=action,id='1',variant='Đen',qty='3')
                    assert 'Sản phẩm đã thay đổi' in denied.text()
                if op=='cart':
                    assert '2.756' in page.locator('.detail').inner_text()
                    page.screenshot(path=out/f'detail-{w}.png',full_page=True)
                    page.get_by_role('button',name='Thêm giỏ',exact=True).tap()
                    expect(page.locator('.bag b')).to_have_text('3')
                    go(page,'?p=cart')
                else:tap(page,'Mua ngay' if op=='buy' else 'Lưu yêu cầu Zalo')
                clean(page)
                result=page.locator('main article p') if op=='zalo' else page.locator('.cart-info')
                assert result.count()==1
                text=result.inner_text()
                for item in ['Kẹp cáp','Trắng','Bản nhỏ',note,'2.756','× 3','8.268']:assert text.count(item)==1,(item,text)
                assert 'Bút bi' not in text and 'Túi vải' not in text
                page.screenshot(path=out/f'{op}-{w}.png',full_page=True)
                if op=='zalo':
                    row=meta('link:'+('1' if w==390 else '2'))
                    assert row['contact_mode']=='simulation' and row['variant']=='Trắng'
                    assert int(row['zalo_snapshot']['id'])==2 and row['zalo_snapshot']['unit']==2756
                    go(a,'admin/?p=inventory')
                    assert 'Zalo mô phỏng · BG-' in a.locator('#operations').text_content()
                    go(page,'?p=cart')
                    assert page.locator('.cart-info').count()==0
                else:
                    for key,val in dict(name='An',phone='0000000000',address='Hà Nội').items():page.fill('[name='+key+']',val)
                    tap(page,'Chốt đơn')
                    expect(page.locator('.order-line')).to_have_count(1)
                    for item in ['Kẹp cáp','Trắng','Bản nhỏ',note,'8.268']:assert page.locator('.order-line').inner_text().count(item)==1
                print('PASS',w,op,'#2 Kẹp cáp Trắng Bản nhỏ, note once, 2756 × 3 = 8268, no internal notes')
                page.close()
    finally:
        srv.terminate()
        srv.wait()
