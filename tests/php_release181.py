"""Upgrade real ZIPs in a disposable shop. CDN test interception is removed before upload evidence."""
import base64, io, os, re, secrets, socket, subprocess, sys, tempfile, zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

out=Path(sys.argv[2])
out.mkdir(parents=True,exist_ok=True)
ref=Path(sys.argv[3])/'workflow/assets'
catalog=Path('backend/public/index.html').read_text()
images=[base64.b64decode(data) for data in re.findall(r"'https://[^']+':'data:image/webp;base64,([^']+)'",catalog)]
images.extend((ref/name).read_bytes() for name in ['fashion.jpg','portrait.jpg','character.webp'])
assert len(set(images))==7
sources=[f'https://detail.1688.com/offer/88181{i}.html' for i in range(7)]

def old_release(commit):
    data=subprocess.check_output(['git','show',commit+':MooZ-InfinityFree.zip'])
    zipfile.ZipFile(io.BytesIO(data)).extractall(d)

def post(page,path,**fields):
    fields['csrf']=page.locator('[name=csrf]').first.input_value()
    return page.request.post(url+path,form=fields,max_redirects=0)

def shot(page,title,region=None):
    for width in (1366,390):
        page.set_viewport_size({'width':width,'height':844})
        page.evaluate('document.fonts.ready')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(title,width)
        if title=='shop':
            cards=page.locator('.catalog .product')
            assert cards.count()==6
            name=cards.first.locator('h3')
            original=name.inner_text()
            name.evaluate("e=>e.textContent='Tên rất dài với nhiều dấu tiếng Việt '.repeat(10)")
            positions=cards.evaluate_all("""nodes=>nodes.map(n=>{
                const rect=s=>n.querySelector(s).getBoundingClientRect()
                const img=rect('img'), btn=rect('.quick')
                return [img.width,img.height,img.y,rect('b').y,btn.y,btn.width,btn.height,n.offsetHeight]
            })""")
            name.evaluate('(e,v)=>e.textContent=v',original)
            row=[v for v in positions if abs(v[2]-positions[0][2])<1]
            assert len(row)==(2 if width==390 else 5),positions
            assert all(abs(v[0]-v[1])<1 and min(v[5:7])>=44 for v in positions),positions
            assert all(abs(v[k]-row[0][k])<1 for v in row for k in (3,4,7)),row
            assert page.locator('.cover').evaluate('e=>e.complete && e.naturalWidth>0')
            page.locator('.catalog').screenshot(path=out/f'cards-{width}.png',scale='css')
        if title=='cart':
            assert page.locator('[name=confirm_order]').evaluate("""b=>
                b.getBoundingClientRect().top>=b.form.querySelector('select').getBoundingClientRect().bottom &&
                getComputedStyle(b).position==='static'""")
        opts=dict(path=out/f'{title}-{width}.png',scale='css')
        if region is None:page.screenshot(full_page=True,**opts)
        else:region.screenshot(**opts)
    print('PASS layout and screenshots',title,390,1366)

def decoded(page,selector,count):
    nodes=page.locator(selector)
    expect(nodes).to_have_count(count)
    nodes.evaluate_all("""async nodes=>Promise.all(nodes.map(async img=>{
        img.loading='eager'; await img.decode();
        if(!img.naturalWidth||!img.getBoundingClientRect().width) throw Error('empty image');
    }))""")

def save(i,moq='',upload=False,price='0.75'):
    params=dict(action='save',id=str(i+1 if upload else 0),price=price,source=sources[i],
                title=f'Mẫu kiểm thử {i+1}',reviewed='on',moq=moq,cover_position='center',
                description='Vải mềm | Shop nguồn: Sen | Ship nội địa: 2,50 CNY | MOQ: 2 cái' if not upload else 'Vải mềm',
                csrf=a.locator('[name=csrf]').first.input_value())
    if i<6:params['active']='on'
    if upload:
        ext='jpeg' if images[i][:2]==b'\xff\xd8' else 'webp'
        params.update(shop='Sen',freight='2,50 CNY',origin='Kho A')
        params['cover_file' if i%2 else 'product_file']=dict(name='item.'+ext,mimeType='image/'+ext,buffer=images[i])
    else:
        params['cover_url' if i%2 else 'photo']=f'https://cbu01.alicdn.com/catalog/{i}.webp'
    response=a.request.post(url+'admin/?p=products',multipart=params,max_redirects=0)
    assert response.status==303,(i,response.status)

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    d=Path(tmp)
    old_release('8546140')
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        addr='127.0.0.1:'+str(sock.getsockname()[1])
    url='http://'+addr+'/'
    env=os.environ.copy()
    env.pop('OPENAI_API_KEY',None)
    log=out/'php.log'
    with log.open('w') as errors:
        server=subprocess.Popen(['php8.4','-d','extension=curl','-d','session.save_path=/tmp','-S',addr],cwd=d,env=env,stderr=errors)
    try:
        browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
        def mobile():
            p=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2)
            p.set_default_timeout(10000)
            return p
        a,u=mobile(),mobile()
        a.goto(url)
        (d/a.locator('code').inner_text()).touch()
        password=secrets.token_hex(16)
        for label in ['Cài đặt MooZ','Đăng nhập']:
            a.fill('[name=login]','test_admin')
            a.fill('[name=password]',password)
            with a.expect_navigation():a.get_by_role('button',name=label,exact=True).tap()
        for p in (u,a):
            p.route('https://cbu01.alicdn.com/catalog/**',lambda route:route.fulfill(
                body=images[int(route.request.url.split('/')[-1][0])],content_type='image/webp'))
        for i in range(7):save(i)
        old_release('59ba3ec')
        u.goto(url)
        a.goto(url+'admin/?p=products')
        expect(u.locator('.catalog .card img')).to_have_count(0)
        assert a.inner_text('main').count('Thiếu ảnh')==7
        print('PASS reproduced 1.8.0 regression, 0/6 cards and 7 missing in Admin')
        zipfile.ZipFile(sys.argv[1]).extractall(d)
        u.reload()
        a.reload()
        decoded(u,'.catalog .card img',6)
        decoded(a,'.admin-product img',7)
        assert 'Thiếu ảnh' not in a.inner_text('main')
        for i in range(6):
            u.goto(url+'?p=detail&id='+str(i+1))
            decoded(u,'.detail img',1)
            assert not u.locator('[href*="alicdn"],[href*="1688.com"]').count()
        print('PASS upgrade, CDN path with intercepted image responses, 6/6 cards and details, 7/7 Admin')
        a.goto(url+'admin/?p=products&id=1')
        for name,value in [('moq','2'),('shop','Sen'),('description','Vải mềm'),('freight','2,50 CNY')]:
            expect(a.locator('[name='+name+']')).to_have_value(value)
        for p in (a,u):p.unroute_all()
        for i in range(7):save(i,'2',True)
        a.goto(url+'admin/?p=products')
        decoded(a,'.admin-product img',7)
        assert 'Thiếu ảnh' not in a.inner_text('main')
        shot(a,'admin')
        shot(a,'list',a.locator('#product-list'))
        u.goto(url)
        decoded(u,'.catalog .card img',6)
        assert not u.locator('.catalog .placeholder').count()
        shot(u,'shop')
        for i in range(6):
            u.goto(url+'?p=detail&id='+str(i+1))
            decoded(u,'.detail img',1)
            assert base64.b64decode(u.locator('.detail img').get_attribute('src').split(',')[1])==images[i]
        shot(u,'detail')
        print('PASS local uploads without interception, 6/6 cards, 6/6 exact detail files and 7/7 Admin')
        u.goto(url+'?p=links')
        for i in range(15):
            assert post(u,'?p=links',action='link',url=f'https://detail.1688.com/offer/781{i}.html').status==303
        for source in sources[:6]:
            reply=post(u,'?p=links',action='link',url=source)
            assert reply.status==303,(next(d.glob('mz-json-????????????????????????????????????????.php')).stat().st_size,re.findall(r'<p role="status">([^<]+)',reply.text()))
        print('PASS 21 requests with seven uploaded photos, encrypted bytes',next(d.glob('mz-json-'+'?'*40+'.php')).stat().st_size)
        u.reload()
        decoded(u,'.request .card img',6)
        bg=u.locator('#quote-16')
        for label in ['Shop nguồn','Sen','8.750','MOQ tối thiểu']:
            expect(bg).to_contain_text(label)
        assert 'detail.1688.com' not in bg.inner_html()
        assert base64.b64decode(bg.locator('.card img').get_attribute('src').split(',')[1])==images[0]
        shot(u,'quote',bg)
        a.goto(url+'admin/?p=links&q=BG-16')
        decoded(a,'img[alt="Ảnh BG-16"]',1)
        shot(a,'admin-bg16')
        print('PASS six quotes, test BG-16 customer and Admin, supplier name and freight')
        u.goto(url+'?p=quotes')
        expect(u.locator('#quote-16')).to_have_count(1)
        u.fill('[name=keyword]','tai nghe')
        with u.expect_navigation():u.get_by_role('button',name='Tìm báo giá').tap()
        expect(u.locator('.request')).to_have_count(0)
        expect(u.locator('.empty')).to_contain_text('Không tìm thấy sản phẩm phù hợp')
        assert 'BG-16' not in u.inner_text('main')
        shot(u,'empty-search')
        u.goto(url+'?p=quotes&keyword=mau+kiem+thu+2')
        expect(u.locator('.offer')).to_have_count(1)
        expect(u.locator('.offer')).to_contain_text('Mẫu kiểm thử 2')
        expect(u.locator('#quote-16')).to_have_count(0)
        print('PASS tai nghe excludes unrelated BG-16 and positive folded search')
        a.goto(url+'admin/?p=inventory')
        for value in ['7 / 7','6 / 6','6 / 21','Chưa cấu hình khóa','Chưa xác minh']:
            expect(a.locator('#audit')).to_contain_text(value)
        expect(a.locator('#audit details:not(.batch):not(#bg-status):not(#operations) a')).to_have_count(15)
        expect(a.locator('.inventory article')).to_have_count(20)
        shot(a,'inventory',a.locator('#audit'))
        print('PASS inventory 7 products, 6 live, 21 requests, 15 missing, 20 reference entries')
        u.goto(url+'?p=detail&id=1&bg=16')
        qty=u.locator('[name=qty]')
        expect(qty).to_have_value('2')
        qty.fill('1')
        assert not qty.evaluate('n=>n.checkValidity()')
        rejected=post(u,'?p=detail&id=1',action='add',id='1',qty='1',variant='')
        assert 'MOQ tối thiểu 2' in rejected.text()
        qty.fill('2')
        with u.expect_navigation():u.get_by_role('button',name='Mua ngay').tap()
        decoded(u,'.cart-item img',1)
        shot(u,'cart')
        key=u.locator('.cart-item [name=key]').first.input_value()
        assert 'MOQ tối thiểu 2' in post(u,'?p=cart',action='quantity',quantity='1',key=key).text()
        checkout=dict(action='checkout',plan='later',name='TEST',phone='0000000000',address='TEST',
                      quote=u.locator('[name=quote]').input_value(),confirm_order=u.locator('[name=confirm_order]').get_attribute('value'))
        save(0,'3',True)
        assert 'MOQ tối thiểu 3' in post(u,'?p=cart',**checkout).text()
        u.reload()
        expect(u.locator('[name=confirm_order]')).to_be_disabled()
        shot(u,'minimum')
        save(0,'2',True)
        u.reload()
        for field,value in dict(name='An',phone='0000000000',address='Hà Nội').items():
            u.fill('[name='+field+']',value)
        save(0,'2',True,price='1.25')
        with u.expect_navigation():u.get_by_role('button',name='Chốt đơn').tap()
        expect(u.locator('main>[role=status]')).to_contain_text('giá đã thay đổi')
        shot(u,'stale')
        u.goto(url+'?p=cart')
        save(0,'2',True)
        u.reload()
        for field in ('name','phone','address'):u.fill('[name='+field+']',checkout[field])
        with u.expect_navigation():u.get_by_role('button',name='Chốt đơn').tap()
        decoded(u,'.order-line img',1)
        expect(u.locator('.order')).to_contain_text('5.512')
        expect(u.locator('.order')).to_contain_text('Trả sau')
        shot(u,'order')
        a.goto(url+'admin/')
        decoded(a,'.order-line img',1)
        shot(a,'seller-orders')
        print('PASS MOQ on add, quantity, stale checkout and UI, order photos both roles, pay later 5512')
        a.goto(url+'admin/?p=ai')
        expect(a.locator('main')).to_contain_text('Chưa cấu hình khóa')
        with a.expect_navigation():a.get_by_role('button',name='Kiểm tra kết nối').tap()
        expect(a.locator('main')).to_contain_text('Chưa cấu hình AI')
        shot(a,'ai')
        assert not u.goto(url+'admin/?p=ai').request.failure
        expect(u.locator('[name=api_key]')).to_have_count(0)
        secret=secrets.token_hex(32)
        a.fill('[name=api_key]',secret)
        a.fill('[name=text_model]','gpt-4.1')
        a.fill('[name=image_model]','gpt-image-1-mini')
        with a.expect_navigation():a.get_by_role('button',name='Lưu cấu hình AI').tap()
        expect(a.locator('main')).to_contain_text('Đã lưu khóa mã hóa')
        expect(a.locator('[name=api_key]')).to_have_value('')
        assert secret not in a.content() and secret not in log.read_text()
        assert all(secret.encode() not in f.read_bytes() for f in d.rglob('*') if f.is_file())
        assert a.request.get(url+'mz-ai-key.php').body()==b''
        expect(a.locator('[name=text_model]')).to_have_value('gpt-4.1')
        expect(a.locator('[name=image_model]')).to_have_value('gpt-image-1-mini')
        a.check('[name=forget_key]')
        with a.expect_navigation():a.get_by_role('button',name='Lưu cấu hình AI').tap()
        expect(a.locator('main')).to_contain_text('Chưa cấu hình khóa')
        print('PASS local AI configuration, model persistence, key redaction and removal, no live AI call')
    finally:
        server.terminate()
        server.wait()
