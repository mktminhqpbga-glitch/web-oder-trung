import tempfile,zipfile,subprocess,secrets,socket
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import sys
out=Path(sys.argv[2])
out.mkdir(parents=True,exist_ok=True)
def shot(page,title):
    for width in (1366,390):
        page.set_viewport_size(dict(width=width,height=844))
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.screenshot(path=out/f'{title}-{width}.png',full_page=True)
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

        a.set_viewport_size(dict(width=390,height=844))
        a.goto(url+'admin/?p=logo')
        expect(a.locator('.scope')).to_contain_text('Nội bộ')
        expect(a.locator('.scope')).to_contain_text('Công khai')
        a.locator('a[href="#preview"]').click()
        a.locator('#logo-file').set_input_files(d/'hero.webp')
        expect(a.locator('#logo-preview')).to_be_visible()
        shot(a,'preview')
        def mode(value):
            with a.expect_navigation():a.locator('button[value='+value+']').click()
            assert a.locator("#journal").count() and "test_admin" in a.locator("#journal").inner_text(),a.inner_text("main")[:170]
            u.goto(url)
            expect(u.locator('#journal')).to_have_count(0)
        mode('draft')
        expect(u.locator('.brand-img')).to_have_count(0)
        mode('publish')
        expect(u.locator('.brand-img').last).to_be_visible()
        expect(a.locator('.live-brand img')).to_be_visible()
        shot(a,'logo')
        mode('undo')
        expect(u.locator('.brand-img')).to_have_count(0)
        for value in ['Lưu nháp','Xuất bản','Quay lại','test_admin']:
            expect(a.locator('#journal')).to_contain_text(value)
        shot(a,'history')
        print('PASS logo preview, private draft, public image, rollback, private history')
    finally:srv.terminate();srv.wait()
