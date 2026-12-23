import sys
import tempfile,zipfile,subprocess,secrets,socket
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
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
        p.goto(url+'admin/?p=content')
        p.fill('[name=announcement]','Published 174')
        p.fill('[name=warehouse]','Warehouse 174')
        p.locator('[value=publish]').click()
        p.fill('[name=announcement]','Draft 174')
        p.locator('[value=draft]').click()
        p.goto(url+'admin/?p=banners')
        p.locator('[value=publish]').click()
        zipfile.ZipFile(sys.argv[2]).extractall(d)
        for tab,label,count in [('content','Nội dung',2),('banners','Banner',1)]:
            p.goto(url+'admin/?p='+tab)
            logs=p.locator('#journal p').all_text_contents()
            assert len(logs)==count and all(row.endswith(' · '+label) for row in logs),logs
        p.goto(url+'admin/?p=announcement')
        expect(p.locator('[name=announcement]')).to_have_value('Draft 174')
        p.locator('[value=undo]').click()
        q=b.new_page()
        q.goto(url)
        expect(q.locator('body')).not_to_contain_text('Published 174')
        expect(q.locator('body')).to_contain_text('Warehouse 174')
        print('PASS 174 -> 175 split legacy history 2 content + 1 banner, draft preserved, undo isolated')
    finally:srv.terminate();srv.wait()
