"""Exercise the real installer and update pointer with a disposable local release mirror."""
import base64,hashlib,io,json,secrets,socket,subprocess,sys,tempfile,zipfile
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright,expect

out=Path(sys.argv[2])
out.mkdir(parents=True,exist_ok=True)
assets=Path(sys.argv[3])/'workflow/assets'
files=[assets/'fashion.jpg',assets/'portrait.jpg',assets/'character.webp']
originals=[f.read_bytes() for f in files]
refs=['img:'+hashlib.sha256(x).hexdigest() for x in originals]
assert len(set(refs))==3
feed=Path('hosting/php-release.json').read_bytes()
with zipfile.ZipFile(sys.argv[1]) as z:
    for name,item in json.loads(feed)['files'].items():
        assert z.read(name)==base64.b64decode(item['data'])

class Mirror(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(feed if self.path.startswith('/feed?') else b'{}')

with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    d=Path(tmp)
    old=subprocess.check_output(['git','show','c91c7a4:MooZ-InfinityFree.zip'])
    zipfile.ZipFile(io.BytesIO(old)).extractall(d)
    http=ThreadingHTTPServer(('127.0.0.1',0),Mirror)
    Thread(target=http.serve_forever,daemon=True).start()
    mirror='http://127.0.0.1:'+str(http.server_port)+'/feed'
    # Only redirect network access in the old temporary installation. New payload is unmodified.
    f=d/'updater.php'
    f.write_text(f.read_text().replace('https://raw.githubusercontent.com/mktminhqpbga-glitch/web-oder-trung/main/hosting/php-release.json',mirror).replace('https://api.github.com/repos/mktminhqpbga-glitch/web-oder-trung',mirror))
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
        def meta(key):
            import json
            code="""define('MOOZ_ROOT',getcwd());define('MOOZ_CONFIG',true);
            function check($ok,$msg=''){if(!$ok)throw new Exception($msg);}
            require 'json-store.php';
            $db=(new MoozSnapshot(require 'config.php',false))->open(false);
            $q=$db->prepare('SELECT body FROM mz_meta WHERE k=?');
            $q->execute([$argv[1]]);echo $q->fetchColumn();"""
            return json.loads(subprocess.check_output(['php8.4','-r',code,key],cwd=d))
        p.set_default_timeout(8000)
        shop=b.new_page(has_touch=True)
        def click(name):
            with p.expect_navigation():p.get_by_role('button',name=name,exact=True).first.click()
        def shot(page,key):
            for w in [1366,390]:
                page.set_viewport_size({'width':w,'height':844})
                page.evaluate('scrollTo(0,0)')
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                page.screenshot(path=out/f'{key}-{w}.png',full_page=True)
        def upload(legacy=False):
            p.goto(url+'admin/?p=banners')
            for index,file in enumerate(files,1):
                row=p.locator(f'[data-slide="{index}"]')
                keep=row.locator('.keep-original')
                if legacy:keep.check()
                expect(keep).to_be_checked()
                row.locator('.toggle-line input').check()
                row.locator('[name$="[headline]"]').fill(['Phong cách mỗi ngày','Bộ sưu tập thời trang','Góc sáng tạo'][index-1])
                row.locator('input[type=file]').set_input_files(file)
                expect(row.locator('.image-status')).to_contain_text('Ảnh gốc')
                row.locator('.sample img').evaluate('i=>i.decode()')
            if not legacy:shot(p,'upload')
            click('Lưu nháp')
            p.reload()
            assert [x['photo'] for x in meta('storefront')['banners']['draft']['slides']]==refs
            click('Xuất bản')
        def verify(stage):
            state=meta('storefront')
            assert [r['photo'] for r in state['published']['slides']]==refs
            for ref,src in zip(refs,originals):
                assert base64.b64decode(meta(ref)['src'].split(',')[1])==src
            p.goto(url+'admin/?p=banners')
            p.reload()
            shop.goto(url)
            for page,sel in [(p,'.sample img'),(shop,'.cover,.secondary-cover')]:
                imgs=page.locator(sel)
                expect(imgs).to_have_count(3)
                for index,src in enumerate(originals):
                    img=imgs.nth(index)
                    img.evaluate('i=>i.decode()')
                    assert base64.b64decode(img.get_attribute('src').split(',')[1])==src
                    expect(img).to_be_visible()
                if stage=='cache':
                    shot(page,'saved' if page==p else 'rendered')
                    assert imgs.evaluate_all("els=>els.every(i=>getComputedStyle(i).objectFit==='contain')")
            print('PASS',stage,'3/3 published refs, stored bytes, decoded admin and customer images match originals')
        def switch(rollback=False):
            p.goto(url+'admin/updates/')
            if rollback:
                p.get_by_role('button',name='Quay lại bản trước',exact=True).click()
                click('Xác nhận')
            else:click('Cập nhật từ GitHub')
            expected='1.8.18' if rollback else '1.8.20'
            expect(p.locator('[role=status]')).to_contain_text('sang '+expected)
            folder=json.loads((d/'mz-release.json').read_text())['active']
            assert (d/folder/'version.txt').read_text().strip()==expected
        upload(True)
        verify('legacy')
        switch()
        verify('upgrade')
        upload()
        verify('reload')
        switch(True)
        verify('rollback')
        switch()
        verify('re-upgrade')
        for page in [shop,p]:
            client=page.context.new_cdp_session(page)
            client.send('Network.clearBrowserCache')
            client.send('Network.setCacheDisabled',{'cacheDisabled':True})
        verify('cache')
        # Let the idle storefront complete its revision-driven navigation.
        # Manually reloading concurrently can abort either navigation in Chromium.
        def await_banner(data):
            expected=base64.b64encode(data).decode()
            shop.bring_to_front()
            image=shop.locator('.cover,.secondary-cover').nth(1)
            shop.wait_for_function('''encoded => {
                const banner=document.querySelectorAll('.cover,.secondary-cover')[1];
                return banner && banner.src.endsWith(','+encoded);
            }''',arg=expected,timeout=20000)
            image.evaluate('el=>el.decode()')
        # A genuine fourth file changes one banner while the two siblings stay intact.
        replacement=d/'hero.webp'
        row=p.locator('[data-slide="2"]')
        row.locator('input[type=file]').set_input_files(replacement)
        expect(row.locator('.image-status')).to_contain_text('Ảnh gốc')
        row.locator('[name$="[headline]"]').fill('Bộ sưu tập mới')
        shot(p,'replacement')
        click('Xuất bản')
        await_banner(replacement.read_bytes())
        imgs=shop.locator('.cover,.secondary-cover')
        expect(imgs).to_have_count(3)
        for i,img in enumerate(imgs.all()):
            img.evaluate('e=>e.decode()')
            assert base64.b64decode(img.get_attribute('src').split(',')[1])==[originals[0],replacement.read_bytes(),originals[2]][i]
        shot(shop,'changed')
        original=p.locator('#journal form').filter(has_text=refs[1][4:14]).first
        expect(original).to_be_visible()
        shot(p,'archive')
        with p.expect_navigation():original.locator('[value=restore_banner]').click()
        await_banner(originals[1])
        verify('history')
        shot(shop,'restored')
        click('Quay lại bản trước')
        await_banner(replacement.read_bytes())
        assert base64.b64decode(imgs.nth(1).get_attribute('src').split(',')[1])==replacement.read_bytes()
        print('PASS replaced one file, restored exact three originals and undid restore')
        print('SHA-256',*refs)
    finally:
        srv.terminate()
        srv.wait()
        http.shutdown()
