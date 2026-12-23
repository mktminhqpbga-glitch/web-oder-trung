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
        u=b.new_page()
        v=b.new_page()
        a.set_viewport_size(dict(width=390,height=844))
        for tab,label in [('content','Nội dung'),('banners','Banner'),('logo','Logo'),('announcement','Thông báo')]:
            a.goto(url+'admin/?p='+tab)
            expect(a.locator('#journal')).to_contain_text('Chưa có lịch sử')
            if tab=='logo':
                a.locator('#logo-file').set_input_files(d/'hero.webp')
                expect(a.locator('#logo-preview')).to_be_visible()
            if tab=='announcement':a.fill('[name=announcement]','Thông báo thử 175')
            a.locator('[value=publish]').click()
            expect(a.locator('#journal')).to_contain_text('test_admin')
            assert a.evaluate('document.documentElement.scrollWidth<=innerWidth')
            a.screenshot(path=out/f'{tab}-390.png',full_page=True)
        u.goto(url)
        expect(u.locator('body')).to_contain_text('Thông báo thử 175')
        expect(u.locator('.brand-img').last).to_be_visible()
        for tab,label in [('content','Nội dung'),('banners','Banner'),('logo','Logo'),('announcement','Thông báo')]:
            a.goto(url+'admin/?p='+tab)
            logs=a.locator('#journal > p').all_text_contents()
            assert len(logs)==1 and logs[0].endswith(' · '+label),logs
            expect(a.locator('.revision')).to_contain_text(logs[0])
        a.locator('[value=undo]').click()
        u.bring_to_front()  # The idle storefront polls publication revisions.
        expect(u.locator('body')).not_to_contain_text('Thông báo thử 175',timeout=25000)
        expect(u.locator('.brand-img').last).to_be_visible()
        print('PASS 4 isolated journals and revision summaries, announcement undo retains logo')
    finally:srv.terminate();srv.wait()
