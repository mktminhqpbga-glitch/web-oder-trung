"""Exercise the packaged PHP endpoint. The provider is replaced only in a temporary copy."""
import base64, json, os, secrets, socket, subprocess, sys, tempfile, zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect

out = Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
calls = []

class Provider(BaseHTTPRequestHandler):
    def do_GET(self):
        assert self.headers['Authorization']=='Bearer '+test_key
        provider.models.append(self.path)
        self.send_response(200)
        self.end_headers()
        self.wfile.write(json.dumps({'id':self.path.split('/')[-1]}).encode())

    def do_POST(self):
        payload = self.rfile.read(int(self.headers['Content-Length']))
        calls.append((self.path, payload))
        if provider.deny:
            self.send_error(401)
            return
        if self.path == '/images/edits':
            result = {'data': [{'b64_json': base64.b64encode(png).decode()}]}
        else:
            result = {'choices': [{'message': {'content': json.dumps(dict(
                title='Áo xanh', description='Vải mềm', variants='Đen,Đỏ', caption='Chống nước'))}}]}
        self.send_response(200)
        self.end_headers()
        self.wfile.write(json.dumps(result).encode())

with tempfile.TemporaryDirectory() as tmp, tempfile.TemporaryDirectory() as sessions, sync_playwright() as pw:
    d = Path(tmp)
    zipfile.ZipFile(sys.argv[1]).extractall(d)
    provider = ThreadingHTTPServer(('127.0.0.1', 0), Provider)
    provider.deny = False
    Thread(target=provider.serve_forever, daemon=True).start()
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        addr = '127.0.0.1:'+str(s.getsockname()[1])
    url = 'http://'+addr+'/'
    env = os.environ.copy()
    env.pop('OPENAI_API_KEY', None)
    server = subprocess.Popen(['php8.4','-d','extension=curl','-d','session.save_path='+sessions,'-S',addr],cwd=d,env=env,stderr=subprocess.DEVNULL)
    try:
        browser = pw.chromium.launch(executable_path='/usr/bin/chromium')
        def mobile():
            page = browser.new_context(viewport={'width':390,'height':844},is_mobile=True,
                                    device_scale_factor=2,has_touch=True).new_page()
            page.set_default_timeout(8000)
            return page
        a,u = mobile(),mobile()
        errors = []
        for page in (a,u):
            page.on('pageerror',lambda e: errors.append(str(e)))
        a.goto(url)
        (d/a.locator('code').inner_text()).touch()
        password = secrets.token_hex(16)
        for label in ['Cài đặt MooZ','Đăng nhập']:
            a.fill('[name=login]','test_admin')
            a.fill('[name=password]',password)
            with a.expect_navigation():a.get_by_role('button',name=label,exact=True).tap()
        endpoint = url+'admin/?p=products'
        a.goto(endpoint)
        for k,v in dict(title='防水 Áo detail.1688.com',description='防水 Vải',variants='黑,红',
                        source='https://detail.1688.com/offer/99180.html',price='1').items():
            a.fill('[name='+k+']',v)
        a.check('[name=reviewed]')
        with a.expect_navigation():a.get_by_role('button',name='Lưu sản phẩm').tap()
        expect(a.locator('main')).to_contain_text('Thiếu ảnh')
        for route in ('','?p=detail&id=1','?p=quotes&keyword=Áo'):
            u.goto(url+route)
            expect(u.locator('main')).to_contain_text('Áo')
            html=u.locator('main').inner_html()
            assert not any(x in html for x in ['防水','黑','红','1688.com'])
        print('PASS legacy title, SKU, description, DOM attributes and URL privacy')
        a.goto(endpoint+'&id=1')
        for field in ('title','description','variants'):
            assert a.locator('[name='+field+']').input_value()==''
        a.fill('#cover-zh','防水')
        status=a.locator('.cover-editor [role=status]')
        a.locator('#cover-translate').tap()
        expect(status).to_contain_text('OPENAI_API_KEY')
        expect(a.locator('[name=cover_vi]')).to_have_value('Chống nước')
        a.locator('[data-ai=erase]').tap()
        expect(status).to_contain_text('chọn ảnh')
        a.locator('[name=product_file]').set_input_files(d/'hero.webp')
        a.locator('[data-ai=erase]').tap()
        expect(status).to_contain_text('OPENAI_API_KEY')
        assert a.request.post(endpoint,form={'action':'ai'}).status==403
        assert not calls
        print('PASS missing key, missing image, dictionary fallback and CSRF')
        helpers=d/'helpers.php'
        helpers.write_text(helpers.read_text()
            .replace('https://api.openai.com/v1/',f'http://127.0.0.1:{provider.server_port}/'))
        config=a.context.new_page()
        config.goto(url+'admin/?p=ai')
        test_key=secrets.token_hex(24)
        provider.models=[]
        config.fill('[name=api_key]',test_key)
        config.fill('[name=text_model]','text-test')
        config.fill('[name=image_model]','image-test')
        config.get_by_role('button',name='Lưu cấu hình AI').click()
        config.get_by_role('button',name='Kiểm tra kết nối').click()
        expect(config.locator('main')).to_contain_text('Kết nối thành công')
        assert provider.models==['/models/text-test','/models/image-test']
        print('PASS simulated model probe using encrypted key, no live provider')
        png=a.locator('#item-preview').screenshot()
        a.locator('#cover-translate').tap()
        expect(status).to_contain_text('Đã có gợi ý')
        for k,v in [('title','Áo xanh'),('description','Vải mềm'),('variants','Đen,Đỏ')]:
            expect(a.locator('[name='+k+']')).to_have_value(v)
        assert calls[0][0]=='/chat/completions'
        assert json.loads(calls[0][1])['model']=='text-test'
        source=json.loads(json.loads(calls[0][1])['messages'][1]['content'])
        assert source['variants']=='黑,红' and '防水' in source['title']
        for mode,phrase in [('remake',b'Recreate'),('localize',b'Vietnamese'),('erase',b'Remove')]:
            a.locator('[data-ai='+mode+']').tap()
            expect(status).to_contain_text('Đã có gợi ý')
            assert b'image-test' in calls[-1][1]
            assert calls[-1][0]=='/images/edits' and phrase in calls[-1][1] and b'name="image"' in calls[-1][1]
        assert len(calls)==4
        a.locator('.cover-editor').screenshot(path=out/'ai-390.png',scale='css')
        provider.deny=True
        a.locator('[data-ai=erase]').tap()
        expect(status).to_contain_text('Kiểm tra khóa')
        assert a.locator('[data-ai=erase]').is_enabled()
        assert a.locator('[name=cover_file]').evaluate('input=>input.files.length===1')
        a.check('[name=reviewed]')
        with a.expect_navigation():a.get_by_role('button',name='Lưu sản phẩm').tap()
        u.goto(url)
        expect(u.locator('.card')).to_contain_text('Áo xanh')
        assert u.locator('.card img').evaluate('i=>i.naturalWidth>0')
        u.locator('.catalog .card').first.tap()
        u.locator('.zoom-photo').tap()
        expect(u.locator('.photo-dialog img')).to_be_visible()
        u.get_by_role('button',name='Đóng ảnh').tap()
        expect(u.locator('.photo-dialog')).to_have_count(0)
        print('PASS PHP mock translation + 3 multipart edits, WebP persisted')
        for page,base,tabs in [(a,'admin/','orders links products chat settings ai banners content announcement logo inventory'),
                               (u,'','shop cart links quotes orders chat login detail&id=1')]:
            links=set()
            for tab in tabs.split():
                page.goto(url+base+'?p='+tab)
                assert page.evaluate('document.documentElement.scrollWidth<=390'),tab
                assert not page.locator('a[href=""],a[href="#"],a:not([href])').count(),tab
                links.update(page.locator('a[href]').evaluate_all('nodes=>nodes.map(n=>n.href.split("#")[0])'))
                for button in page.locator('button:visible').all():
                    assert button.evaluate('b=>!!(b.innerText.trim()||b.getAttribute("aria-label")||b.title)'),tab
                    assert button.evaluate('b=>b.type==="button"?!!b.onclick:!!b.form'),(tab,button.inner_text())
                if tab=='banners':
                    for slide in page.locator('.slide').all():
                        assert slide.locator('.sample img').evaluate('img=>img.naturalWidth>0')
                    first=page.locator('.slide').first
                    expect(first.locator('.up')).to_be_disabled()
                    first.locator('.drag').tap()
                    expect(first).to_have_attribute('data-slide','2')
                print(base+tab,page.locator('button:visible').count(),'visible buttons')
            local_links=[target for target in links if target.startswith(url)]
            for target in local_links:
                response=page.request.get(target)
                assert response.ok,(target,response.status)
            print('PASS',base or 'shop',len(local_links),'internal link targets')
        assert not errors, errors
        print('PASS 19 routes width, button names, forms, links and page errors')
    finally:
        server.terminate()
        server.wait()
        provider.shutdown()
