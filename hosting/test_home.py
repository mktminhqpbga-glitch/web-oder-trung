from playwright.sync_api import sync_playwright,expect
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from pathlib import Path
import sys
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
with TemporaryDirectory() as d, sync_playwright() as p:
    with ZipFile(sys.argv[1]) as z:
        assert set(z.namelist())=={'index.html','mooz-hero.webp','mooz.css','mooz.js'}
        z.extractall(d)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=d))
    Thread(target=server.serve_forever,daemon=True).start()
    url='http://127.0.0.1:'+str(server.server_port)
    browser=p.chromium.launch(executable_path='/usr/bin/chromium')
    for w in (390,1366):
        page=browser.new_page(viewport={'width':w,'height':850})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        assert page.goto(url).status==200
        expect(page.locator('#availability')).to_contain_text('Tạm ngưng')
        assert page.url==url+'/'
        assert page.locator('#public-home img').evaluate('img=>img.naturalWidth>0')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.screenshot(path=f'../MooZ-{w}.png',full_page=True)
        page.locator('#public-home .btn.primary').click()
        assert page.url.endswith('#huong-dan')
        assert not errors,errors
        print(w,'GET / 200, image loaded, no overflow, guide OK, orders unavailable when API missing')
    if len(sys.argv)>2:
        page=browser.new_page()
        page.route('**/api/**',lambda r:r.fulfill(response=r.fetch(url='http://127.0.0.1:3000'+r.request.url[len(url):])))
        page.goto(url)
        expect(page.locator('.product-card')).to_have_count(4)
        expect(page.locator('#public-home')).to_have_count(0)
        print('GET / with local demo API via Playwright proxy: 4 products OK')
    browser.close()
    server.shutdown()
