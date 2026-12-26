"""Run against a local mock release service. Never deploy to a real hosting account."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from zipfile import ZipFile
from playwright.sync_api import expect
import json,base64,hashlib,fcntl

def exercise_updates(admin,user,d,base,data,output=None):
    root=Path(__file__).resolve().parents[1]
    endpoint=base+'admin/updates/'
    package=json.loads((root/'hosting/php-release.json').read_text())
    upstream='https://raw.githubusercontent.com/mktminhqpbga-glitch/web-oder-trung/main/hosting/php-release.json'
    assert package['version']=='1.8.14'
    with ZipFile(root/'MooZ-InfinityFree.zip') as archive:
        for name,item in package['files'].items():
            assert archive.read(name)==base64.b64decode(item['data'])
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):pass
        def do_GET(self):
            raw=json.dumps(package).encode()
            if '/git/ref/' in self.path:
                response=json.dumps({'object':{'sha':'a'*40}}).encode()
            elif '/contents/' in self.path:
                assert self.path.endswith('?ref='+'a'*40)
                digest=hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()
                response=json.dumps({'encoding':'base64','sha':digest,'content':base64.b64encode(raw).decode()}).encode()
            else:
                response=stale
            self.send_response(status)
            self.end_headers()
            self.wfile.write(response)
    server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        def put(name,raw):
            package['files'][name]={'data':base64.b64encode(raw).decode(),'sha256':hashlib.sha256(raw).hexdigest()}
        def button(name):
            admin.get_by_role('button',name=name,exact=True).click()
        def message(part):
            expect(admin.locator('[role=status]')).to_contain_text(part)
        def unchanged():
            assert not (d/'mz-release.json').exists()
            assert not list(d.glob('mz-code-*'))
        stale=json.dumps(package).encode()
        status=503
        url='http://127.0.0.1:'+str(server.server_port)+'/feed'
        # Only change the feed URL inside the disposable test installation.
        updater=d/'updater.php'
        custom=updater.read_text().replace(upstream,url).replace('https://api.github.com/repos/mktminhqpbga-glitch/web-oder-trung',url)
        updater.write_text(custom)
        put('updater.php',custom.encode())
        admin.goto(endpoint)
        admin.screenshot(path=(output or root/'docs/evidence')/'php-updates.png',full_page=True)
        before=[p.read_bytes() for p in [data,d/'config.php']]
        assert admin.request.post(endpoint,form={'action':'release','operation':'install'}).status==403
        user.goto(endpoint)
        csrf=user.locator('[name=csrf]').first.input_value()
        user.request.post(endpoint,form={'action':'release','current':'1.8.14','operation':'install','csrf':csrf})
        unchanged()
        install='Cập nhật từ GitHub'
        button(install);message('Hosting không tải');unchanged()
        status=200
        button(install);message('Không có bản mới');unchanged()
        expect(admin.locator('[value=install]')).to_have_count(0)
        admin.reload()
        expect(admin.locator('.latest')).to_have_text('Đã mới nhất')
        package['version']='1.8.15'
        put('version.txt',b'1.8.15\n')
        button('Kiểm tra phiên bản');message('Đã có bản 1.8.15')
        expect(admin.locator('[value=install]')).to_be_enabled()
        package['files']['app.php']['sha256']='0'*64
        button(install);message('SHA-256');unchanged()
        put('app.php',(d/'app.php').read_bytes())
        put('../config.php',b'test')
        button(install);message('SHA-256');unchanged()
        del package['files']['../config.php']
        with (d/'mz-release.lock').open('a') as lock:
            fcntl.flock(lock,fcntl.LOCK_EX)
            button(install);message('lượt cập nhật khác');unchanged()
        print('Blocked missing CSRF, guest, HTTP 503, same version, invalid SHA, extra path and concurrent lock')
        button('Kiểm tra phiên bản');message('Đã có bản 1.8.15');unchanged()
        message('main @ aaaaaaaaaaaa')
        print('Outdated raw branch ignored, API version pinned to head commit, content digest checked')
        history=admin.locator('#history')
        expect(history).to_contain_text('Thất bại')
        assert not user.request.get(base+'mz-update-history.php').body()
        def stale(c):
            folder=d/('mz-code-'+c*32)
            folder.mkdir()
            (folder/'app.php').write_bytes(b'old')
            return folder
        old=stale('a')
        keep=stale('b')
        (keep/'config.php').write_bytes(b'keep')
        tmp=d/('mz-release-'+'a'*20+'.tmp')
        tmp.write_bytes(b'tmp')
        button('Bật dọn tự động')
        button(install);message('Đã chuyển từ 1.8.14 sang 1.8.15')
        expect(admin.locator('.latest')).to_have_text('Đã mới nhất')
        expect(admin.locator('[value=install]')).to_have_count(0)
        print('Latest after check, reload and install, new version unlocks install OK')
        target=json.loads((d/'mz-release.json').read_text())['active']
        assert (d/target/'version.txt').read_text().strip()=='1.8.15'
        assert before==[p.read_bytes() for p in [data,d/'config.php']]
        assert not old.exists() and not tmp.exists() and (keep/'config.php').exists()
        expect(history).to_contain_text('1.8.14 → 1.8.15')
        button('Tắt dọn tự động')
        admin.goto(base+'admin/')
        expect(admin.locator('body')).to_contain_text('Túi vải Đen × 2')
        user.goto(base)
        assert user.locator('img').first.evaluate('i=>i.naturalWidth>0')
        expect(user.locator('[data-version]')).to_have_attribute('data-version',package['version'])
        expect(admin.locator('[data-version]')).to_have_attribute('data-version',package['version'])
        assert target in user.locator('link[rel=stylesheet]').get_attribute('href')
        admin.goto(endpoint)
        button('Quay lại bản trước');message('Đã chuyển từ 1.8.15 sang 1.8.14')
        assert before==[p.read_bytes() for p in [data,d/'config.php']]
        user.reload()
        current=(d/'version.txt').read_text().strip()
        expect(user.locator('[data-version]')).to_have_attribute('data-version',current)
        expect(admin.locator('[data-version]')).to_have_attribute('data-version',current)
        print('PASS Admin and customer active version after mirror update and rollback',package['version'],'->',current)
        old=stale('c')
        button('Dọn dẹp ngay');message('Đã giải phóng 3 byte')
        assert not old.exists() and (d/target/'app.php').exists() and (keep/'app.php').exists()
        expect(history.locator('p')).to_have_count(4)
        expect(history.locator('p').first).to_contain_text('Quay lại · 1.8.15 → 1.8.14')
        assert before==[p.read_bytes() for p in [data,d/'config.php']]
        admin.screenshot(path=(output or root/'docs/evidence')/'php-updates.png',full_page=True)
        print('4 private history rows, failures, install, rollback, auto and manual cleanup, unknown files and backup retained OK')
        print('Fixture check, install, storefront assets, existing order, rollback OK. Config and JSON byte-identical.')
    finally:
        server.shutdown()
        server.server_close()
