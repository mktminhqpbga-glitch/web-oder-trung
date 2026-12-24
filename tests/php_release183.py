import tempfile,zipfile,subprocess,secrets,socket
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import sys
out=Path(sys.argv[2])
out.mkdir(parents=True,exist_ok=True)
import base64, io, re
catalog=Path('backend/public/index.html').read_text()
images=[base64.b64decode(x) for x in re.findall(r"'https://[^']+':'data:image/webp;base64,([^']+)'",catalog)]
assert len(set(images))==4
labels=['Túi vải quai dài','Cốc gốm','Tai nghe không dây','Túi đeo vai']
def check_ui(page):
    text=page.evaluate("""()=>[document.body.innerText,...Array.from(document.querySelectorAll('[placeholder],[alt],[title]'),e=>[e.title,e.alt,e.placeholder].join(' '))].join(' ')""")
    if "/admin/" in page.url and page.locator('.internal-tag').count():
        expect(page.locator('.admin-product').filter(has_text="TEST/Balo").locator('.internal-tag')).to_have_text('Nội bộ · TEST')
        assert text.count('TEST')==2
    else:
        assert not re.search(r'(?<![\w-])(?:TEST|Balo)(?![\w-])',text,re.I),page.url
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth && getComputedStyle(document.body).backgroundColor===(document.body.classList.contains('store')?'rgb(245, 245, 245)':'rgb(255, 255, 255)')")
def upload(i):
    return dict(name=f'photo{i}.webp',mimeType='image/webp',buffer=images[i])
def submit(page,path,**fields):
    fields['csrf']=page.locator('[name=csrf]').first.input_value()
    return page.request.post(url+path,multipart=fields,max_redirects=0)
def verify(page,admin=False):
    for i in range(16):
        photo=page.locator(f'img[alt="Ảnh BG-{i+1}"]')
        assert photo.count()==1
        photo.evaluate("async e=>{e.loading='eager';await e.decode()}")
        assert photo.evaluate("e=>e.naturalWidth>0&&e.getBoundingClientRect().width>0")
        assert base64.b64decode(photo.get_attribute('src').split(',')[1])==images[i%4]
    assert page.locator('.quoted').count()==0
    if not admin:assert '1688.com' not in page.inner_text('main')
    for width in (390,1366):
        page.set_viewport_size(dict(width=width,height=844))
        check_ui(page)
        role='admin' if admin else 'buyer'
        page.locator('#quote-16').screenshot(path=out/f'bg16-{role}-{width}.png')
        page.screenshot(path=out/f'quotes-{role}-{width}.png',full_page=True)
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    d=Path(tmp)
    zipfile.ZipFile(io.BytesIO(subprocess.check_output(['git','show','0e85e7b:MooZ-InfinityFree.zip']))).extractall(d)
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
            p.fill('[name=login]','quantri')
            p.fill('[name=password]',password)
            p.get_by_role('button',name=btn,exact=True).click()
        a=p
        u=b.new_page(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)
        a.goto(url+'admin/?p=products')
        for i,title in enumerate(labels):
            res=submit(a,'admin/?p=products',action='save',id='0',price='3',source=f'https://detail.1688.com/offer/{88300+i}.html',title=title,reviewed='on',active='on',product_file=upload(i))
            assert res.status==303
        assert submit(a,'admin/?p=products',action='save',id='0',price='3',title='TEST/Balo',active='on',product_file=upload(0)).status==303
        # Legacy records for four items, three mobile tracking links per item.
        u.goto(url+'?p=links')
        for i in range(16):
            link=f'https://m.1688.com/offer/{88300+i%4}.html?spm={i}' if i<12 else f'https://item.taobao.com/item.htm?id={9000+i}'
            assert submit(u,'?p=links',action='link',url=link).status==303
        u.reload()
        expect(u.locator('.request')).to_have_count(16)
        assert not u.locator('.request img').count()
        print('PASS 1.8.2 reproduced 0/16 pending images')
        with zipfile.ZipFile(sys.argv[1]) as z:
            assert all(not k.endswith(('.sql','.sqlite','.json','.jpg','.png')) for k in z.namelist())
            for key in ('schema.php','sqlite-schema.php','json-store.php'):
                assert not re.search(rb'\b(?:TEST|Balo)\b',z.read(key),re.I)
            z.extractall(d)
        u.reload()
        expect(u.locator('.quote-photo')).to_have_count(12)
        print('PASS 12/16 via unambiguous mobile offer IDs after upgrade')
        a.goto(url+'admin/?p=inventory')
        check_ui(a)
        expect(a.locator('#audit')).to_contain_text('12 / 16')
        a.locator('.batch summary').click()
        shot_name=out/'batch-390.png'
        a.set_viewport_size(dict(width=390,height=844))
        check_ui(a)
        a.locator('.batch').screenshot(path=shot_name)
        revision=a.locator('[name=rev_16]').input_value()
        bad=submit(a,'admin/?p=inventory',action='fill_images',rev_16=revision,bg_16=upload(0),rev_15='obsolete',bg_15=upload(1))
        assert 'đã thay đổi' in bad.text()
        for i in range(12,16):a.locator(f'[name=bg_{i+1}]').set_input_files(upload(i%4))
        with a.expect_navigation():a.locator('.batch button').click()
        expect(a.locator('#audit')).to_contain_text('16 / 16')
        expect(a.locator('.audit-grid>div').nth(1)).to_contain_text('4 / 4')
        expect(a.locator('#audit')).to_contain_text('Rà soát tên và ảnh · 1 sản phẩm')
        expect(u.locator('#quote-16 img')).to_have_count(1,timeout=22000)
        print('PASS 4/4 submitted by reference, pending customer tab updated without reload')
        stale=submit(a,'admin/?p=inventory',action='fill_images',rev_16=revision,bg_16=upload(0))
        assert 'đã thay đổi' in stale.text()
        verify(u)
        a.goto(url+'admin/?p=links')
        verify(a,True)
        print('PASS 16/16 buyer and 16/16 Admin, including BG-16, exact decoded bytes, no price grants')
        for path in ('','?p=detail&id=1','?p=cart','?p=orders','?p=quotes'):
            u.goto(url+path)
            check_ui(u)
        for tab in ('products','orders','ai','content','logo','banners','inventory'):
            a.goto(url+'admin/?p='+tab)
            check_ui(a)
        u.goto(url)
        expect(u.locator('.catalog .product')).to_have_count(4)
        for width in (390,1366):
            for page,selector,title in [(u,'.catalog','cards'),(a,'#audit','inventory')]:
                page.set_viewport_size(dict(width=width,height=844))
                check_ui(page)
                page.locator(selector).screenshot(path=out/f'{title}-{width}.png')
        print('PASS stale upload rejected, failed batch rolled back, demo excluded and four catalog cards retained')
        a.goto(url+'admin/?p=products&id=5')
        expect(a.locator('[name=title]')).to_have_value('')
        check_ui(a)
        for title in ('TEST','TEST/Balo','Balo TEST'):
            res=submit(a,'admin/?p=products',action='save',id='0',price='3',title=title,active='on')
            assert 'nhập tên sản phẩm thật' in res.text()
        print('PASS release seed scan, visible text/attributes and sample publishing guard')
    finally:srv.terminate();srv.wait()
