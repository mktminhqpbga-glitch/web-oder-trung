import io
import tempfile,zipfile,subprocess,secrets,socket
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import sys
out=Path(sys.argv[2])
out.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    d=Path(tmp)
    zipfile.ZipFile(io.BytesIO(subprocess.check_output(["git","show","6bb24c7:MooZ-InfinityFree.zip"]))).extractall(d)
    with socket.socket() as s:
        s.bind(('127.0.0.1',0));addr='127.0.0.1:'+str(s.getsockname()[1])
    srv=subprocess.Popen(['php8.4','-d','extension=curl','-d','session.save_path=/tmp','-S',addr],cwd=d,stderr=subprocess.DEVNULL)
    try:
        b=pw.chromium.launch(executable_path='/usr/bin/chromium')
        p=b.new_page(java_script_enabled=False)
        url='http://'+addr+'/'
        p.goto(url)
        (d/p.locator('code').inner_text()).touch()
        password=secrets.token_hex(16)
        for btn in ['Cài đặt MooZ','Đăng nhập']:
            p.fill('[name=login]','test_admin')
            p.fill('[name=password]',password)
            p.get_by_role('button',name=btn,exact=True).click()
        a=p
        from php_updates import exercise_updates
        u=b.new_page()
        u.goto(url+'?p=links')
        u.fill('[name=url]','https://detail.1688.com/offer/123456.html')
        u.get_by_role('button',name='Gửi link',exact=True).click()
        expect(u.locator('.request')).to_have_count(1)
        a.goto(url+'admin/?p=products')
        fields=dict(csrf=a.locator('[name=csrf]').first.input_value(),action='save',id='0',title='Túi vải',variants='Đen',price='20',active='on')
        assert a.request.post(a.url,form=fields,max_redirects=0).status==303
        u.goto(url+'?p=detail&id=1')
        u.fill('[name=qty]','2')
        u.locator('[name=buy_now]').click()
        for key,value in dict(name='An',address='Nhà A',phone='0000000000').items():u.fill('[name='+key+']',value)
        u.locator('[name=confirm_order]').click()
        expect(u.locator('.order')).to_have_count(1)
        u.goto(url+'?p=links')
        data=next(x for x in d.glob('mz-json-*.php') if 'lock' not in x.name)
        files=[data,d/'config.php']
        before=[x.read_bytes() for x in files]
        zipfile.ZipFile(sys.argv[1]).extractall(d)
        assert before==[x.read_bytes() for x in files]
        a.goto(url+'admin/updates/')
        expect(a.locator('body')).to_contain_text('1.8.14')
        u.reload()
        expect(u.locator('.request')).to_have_count(1)
        print('PASS 1.8.5 -> 1.8.14 config and encrypted JSON byte-identical, customer link retained')
        exercise_updates(a,u,d,url,data,output=out)
    finally:
        srv.terminate()
        srv.wait()
