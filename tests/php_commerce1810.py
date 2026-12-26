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
        import base64,re
        raw=Path('backend/public/index.html').read_text()
        photos=[base64.b64decode(data) for data in re.findall(r"'https://[^']+':'data:image/webp;base64,([^']+)'",raw)]
        import os
        admin=p
        admin.goto(url+'admin/?p=products')
        dirty='https://images.invalid/unreviewed.webp'
        def save(name,amount,cover=None,**more):
            data=dict(action='save',id='0',title=name,price=amount,active='on',reviewed='on',
                      csrf=admin.locator('[name=csrf]').first.input_value(),**more)
            if cover:
                data['cover_position']='center'
                data['cover_file']=dict(name='cover.webp',mimeType='image/webp',buffer=cover)
            response=admin.request.post(admin.url,multipart=data,max_redirects=0)
            assert response.status==303,response.status
        for i,name in enumerate(['Túi vải quai dài','Cốc gốm men mộc','Tai nghe không dây','Túi đeo vai màu đỏ rượu']):
            save(name,str(20+i*5),photos[i],photo=dirty,source=f'https://detail.1688.com/offer/{78000+i}.html')
        u=b.new_page(has_touch=True,viewport={'width':390,'height':844})
        leaked=[]
        u.on('request',lambda req:leaked.append(req.url) if req.url.startswith(dirty) else None)
        def capture(name,full=False):
            w=u.viewport_size['width']
            assert u.evaluate('document.documentElement.scrollWidth<=innerWidth && document.body.scrollWidth<=document.body.clientWidth+1'),name
            assert not re.search(r'[\u4e00-\u9fff]|\btest\b|placeholder|detail\.1688\.com',u.inner_text('body'),re.I)
            assert u.evaluate("""() => [...document.querySelectorAll('button,a.btn,.service-row a,.tabs.sources a')].filter(x=>x.getClientRects().length).every(x=>{
                const r=x.getBoundingClientRect();return r.height>=43.9 && r.width>=43.9 && x.scrollWidth<=x.clientWidth+2})"""),name
            u.screenshot(path=out/f'{name}-{w}.png',full_page=full)
        def detail():
            expect(u.locator('.detail form')).to_have_count(1)
            for field in ['qty','line_model','line_note','buy_now']:
                expect(u.locator(f'.detail [name={field}]')).to_have_count(1)
            expect(u.locator('[name=zalo_qty],[name=zalo_note],[name=zalo_model]')).to_have_count(0)
            assert not re.search('chờ shop|mô phỏng|dữ liệu gốc|nội bộ|xác minh thêm|thử nghiệm',u.inner_text('body').replace('Mô phỏng · Chỉ gửi vào hộp thư của shop.',''),re.I)
            assert u.locator('.price-panel h2 .money').evaluate("e=>parseFloat(getComputedStyle(e).fontSize)>=32 && parseFloat(getComputedStyle(e).fontWeight)>=700")
            if u.viewport_size['width']==390:
                bar=u.locator('.buy-actions')
                assert bar.evaluate("e=>getComputedStyle(e).position==='fixed' && Math.abs(e.getBoundingClientRect().bottom-innerHeight)<1")
                assert u.evaluate("document.body.getBoundingClientRect().bottom<=document.querySelector('.buy-actions').getBoundingClientRect().top+1")
                assert bar.evaluate("""bar=>[...bar.children].every((x,i,l)=>x.scrollWidth<=x.clientWidth+1 && (!i||l[i-1].getBoundingClientRect().right<=x.getBoundingClientRect().left))""")
                assert bar.locator('.money').first.inner_text()==u.locator('.price-panel h2 .money').inner_text()
        for w in [1366,390]:
            u.set_viewport_size(dict(width=w,height=844))
            u.goto(url)
            capture('home',True)
            assert u.evaluate('''()=> {
                const style = sel=>getComputedStyle(document.querySelector(sel))
                return style('header').backgroundColor==='rgb(255, 255, 255)' &&
                    style('.discover').backgroundImage==='none' &&
                    style('.quick').backgroundColor==='rgb(32, 32, 32)' &&
                    !Array.from(document.querySelectorAll('*')).some(x=>getComputedStyle(x).backgroundImage.includes('gradient'))
            }''')
            expect(u.locator('.sources svg')).to_have_count(5)
            u.locator('#shop').scroll_into_view_if_needed()
            u.evaluate("document.querySelector('#shop').scrollIntoView()")
            u.wait_for_timeout(350)
            capture('listing')
            expect(u.locator(".catalog .market")).to_have_text(["1688"]*4)
            assert u.locator(".catalog .market").evaluate_all("xs=>xs.every(x=>x.offsetHeight>0)")
            u.goto(url+'?q=tai+nghe')
            expect(u.locator('.catalog .card')).to_have_count(1)
            capture('search',True)
            u.goto(url+'?group=1688')
            expect(u.locator('.catalog .card')).to_have_count(4)
            capture('category',True)
            u.goto(url+'?p=detail&id=4')
            detail()
            img=u.locator('.zoom-photo img')
            assert base64.b64decode(img.get_attribute('src').split(',')[1])==photos[3]
            assert img.evaluate("i=>i.naturalWidth && getComputedStyle(i).objectFit==='contain' && !i.hasAttribute('data-fallback')")
            capture('purchase',w!=390)
            u.locator('.zoom-photo').tap()
            assert u.locator('.photo-dialog img').get_attribute('src')==img.get_attribute('src')
            u.get_by_role('button',name='Đóng ảnh').tap()
            print('PASS',w,'home, search, category, clean cover and zoom exact bytes, purchase form')
        # Never use a catalog image from a different item for the cable clip.
        file=os.getenv('MOOZ_CABLE_COVER')
        clean=Path(file).read_bytes() if file else None
        save('Kẹp cáp','0.75',clean,shop='青山店',origin='杭州',photo=dirty if clean else '')
        if clean:
            for width in (1366,390):
                u.set_viewport_size(dict(width=width,height=844))
                u.goto(url+'?q=k%E1%BA%B9p+c%C3%A1p')
                card=u.locator('.catalog a[href*="id=5"]')
                assert base64.b64decode(card.locator('img').get_attribute('src').split(',')[1])==clean
                card.screenshot(path=out/f'cable-card-{width}.png')
        # Same prefix, different item. Inspect its URL before any network response.
        save('Kẹp cáp nhỏ','1',photo='https://images.example.org/clip.webp')
        u.route('**/clip.webp',lambda r:r.abort())
        raw=u.request.get(url+'?p=detail&id=6').text()
        assert 'https://images.example.org/clip.webp' in raw
        assert 'https://images.example.org/clip.webp' in u.request.get(url).text()
        for w in [1366,390]:
            u.set_viewport_size(dict(width=w,height=844))
            u.goto(url+'?p=detail&id=5')
            expect(u.locator('h1')).to_have_text('Kẹp cáp')
            expect(u.locator('.price-panel h2')).to_have_text('2.756 ₫')
            detail()
            assert dirty not in u.content()
            if clean:
                assert base64.b64decode(u.locator('.zoom-photo img').get_attribute('src').split(',')[1])==clean
            else:
                expect(u.locator('.detail img,.detail .placeholder')).to_have_count(0)
            capture('cable',w!=390)
            if clean:
                u.locator('.zoom-photo').tap()
                assert base64.b64decode(u.locator('.photo-dialog img').get_attribute('src').split(',')[1])==clean
                capture('cable-gallery')
                u.get_by_role('button',name='Đóng ảnh').tap()
            if w==390:
                u.locator('[name=line_note]').scroll_into_view_if_needed()
                u.evaluate('document.body.scrollTop=10000')
                assert u.evaluate('document.body.scrollTop>0')
                detail()
                capture('cable-scroll')
            print('PASS',w,'Kẹp cáp 2.756 ₫, one field set, no internal notes, image:', 'provided cover' if clean else 'no original supplied, text-only case')
        assert not leaked,leaked
        u.locator('.add-bag').tap()
        expect(u.locator('.bag b')).to_have_text('1')
        with u.expect_navigation():u.locator('[name=buy_now]').tap()
        expect(u.locator('[name=confirm_order]')).to_have_count(1)
        print('PASS add to cart and buy now on touch viewport')
    finally:
        srv.terminate()
        srv.wait()
