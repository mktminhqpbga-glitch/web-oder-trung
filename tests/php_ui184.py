"""Visual contract after upgrade. Only disposable accounts and packaged catalog photos."""
import base64, io, re, secrets, socket, subprocess, sys, tempfile, zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

out=Path(sys.argv[2])
out.mkdir(parents=True,exist_ok=True)
catalog=Path('backend/public/index.html').read_text()
images=[base64.b64decode(x) for x in re.findall(r"'https://[^']+':'data:image/webp;base64,([^']+)'",catalog)]
assert len(set(images))==4
names=['Túi vải quai dài','Cốc gốm men mộc','Tai nghe không dây','Túi đeo vai màu đỏ rượu','TEST Túi vải','Áo TEST 172','Test private','Placeholder 4']
def snap(page,name,region=None):
    for w in (1366,390):
        page.set_viewport_size(dict(width=w,height=844))
        page.evaluate('document.fonts.ready')
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth && getComputedStyle(document.body).backgroundColor===(document.body.classList.contains('store')?'rgb(246, 246, 246)':'rgb(255, 255, 255)')"),(name,w)
        if page==u:
            assert not re.search(r'\btest\b|placeholder|detail\.1688\.com|[\u4e00-\u9fff]',page.inner_text('main'),re.I),name
            assert page.locator('header .toggle').is_visible()==(w==390)
        if name=='shop':
            cards=page.locator('.catalog .card')
            expect(cards).to_have_count(4)
            assert cards.evaluate_all("""cards=>cards.every(c=>{
                const img=c.querySelector('img'),title=c.querySelector('h3'),price=c.querySelector('b')
                return img.naturalWidth>0 && Math.abs(img.width-img.height)<2
                    && parseFloat(getComputedStyle(title).fontSize)>=16
                    && parseFloat(getComputedStyle(price).fontSize)>=20
                    && c.offsetHeight===cards[0].offsetHeight
            })""")
        args=dict(path=out/f'{name}-{w}.png',scale='css')
        page.evaluate('window.scrollTo({top:0,behavior:"instant"})')
        if region:page.locator(region).screenshot(**args)
        else:page.screenshot(full_page=True,**args)
    print('PASS',name,'1366 / 390')
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    d=Path(tmp)
    zipfile.ZipFile(io.BytesIO(subprocess.check_output(['git','show','b936b0d:MooZ-InfinityFree.zip']))).extractall(d)
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        addr='127.0.0.1:'+str(sock.getsockname()[1])
    url='http://'+addr+'/'
    server=subprocess.Popen(['php8.4','-d','session.save_path=/tmp','-S',addr],cwd=d,stderr=subprocess.DEVNULL)
    try:
        browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
        a=browser.new_page()
        u=browser.new_page(viewport=dict(width=390,height=844),has_touch=True,is_mobile=True)
        a.goto(url)
        (d/a.locator('code').inner_text()).touch()
        password=secrets.token_hex(16)
        for label in ['Cài đặt MooZ','Đăng nhập']:
            a.fill('[name=login]','quantri')
            a.fill('[name=password]',password)
            with a.expect_navigation():a.get_by_role('button',name=label,exact=True).click()
        a.goto(url+'admin/?p=products')
        for i,title in enumerate(names):
            fields=dict(csrf=a.locator('[name=csrf]').first.input_value(),action='save',title=title,id='0',
                        source=f'https://detail.1688.com/offer/{70100+i}.html',reviewed='on',price=str(20+5*i),active='on')
            if i<4:fields['product_file']=dict(name='item.webp',mimeType='image/webp',buffer=images[i])
            res=a.request.post(a.url,multipart=fields,max_redirects=0)
            assert res.status==303
        u.goto(url)
        expect(u.locator('.catalog .product')).to_have_count(8)
        u.goto(url+'?p=detail&id=5')
        with u.expect_navigation():u.locator('[name=buy_now]').tap()
        expect(u.locator('.cart-item')).to_contain_text('TEST Túi vải')
        old={k:u.locator('[name='+k+']').first.get_attribute('value') for k in ['csrf','quote','confirm_order']}
        zipfile.ZipFile(sys.argv[1]).extractall(d)
        old.update(action='checkout',phone='0000000000',name='An',address='Nhà A',plan='later')
        assert 'không còn bán' in u.request.post(u.url,form=old,max_redirects=0).text()
        for pid in range(5,9):
            res=u.request.post(u.url,form=dict(action='add',id=str(pid),qty='1',variant='',csrf=old['csrf'],response='json'))
            assert 'error' in res.json()
        print('PASS internal products blocked on checkout replay and direct add')
        u.reload()
        expect(u.locator('[name=confirm_order]')).to_have_count(0)
        snap(u,'old-cart')
        u.get_by_role('button',name='Bỏ món').tap()
        with u.expect_navigation():u.get_by_role('button',name='Xác nhận',exact=True).tap()
        for path in ('?group=1688','?q=TEST','?p=quotes&keyword=TEST','?p=detail&id=5'):
            u.goto(url+path)
            assert not re.search(r'\bTEST\b|placeholder 4',u.inner_text('main'),re.I)
            assert not u.locator('main a[href*="detail&id=5"]').count()
        print('PASS category, query, quote search, direct detail and stale cart presentation')
        u.goto(url)
        for browser_page in (u,a):
            browser_page.goto(url+('admin/' if browser_page==a else ''))
            browser_page.keyboard.press('Tab')
            expect(browser_page.locator('.skip-main')).to_be_focused()
            browser_page.keyboard.press('Enter')
            expect(browser_page.locator('main')).to_be_focused()
        u.goto(url)
        snap(u,'shop')
        for item in u.locator('.contact summary').all():
            item.click()
            expect(item.locator('..').locator('p')).to_be_visible()
        expect(u.locator('.contact details[open]')).to_have_count(3)
        snap(u,'guide')
        snap(u,'cards','.catalog')
        u.goto(url+'?p=detail&id=4')
        expect(u.locator('body')).not_to_contain_text('Zalo mô phỏng')
        snap(u,'detail')
        with u.expect_navigation():u.locator('[name=buy_now]').tap()
        expect(u.locator('body')).to_contain_text('Thanh toán mô phỏng')
        expect(u.locator('.checkout [data-plan]:visible')).to_contain_text('Đợt đầu dự kiến')
        snap(u,'cart')
        for field,value in [('name','Khách mua hàng'),('phone','0000000000'),('address','Hà Nội')]:
            u.fill('[name='+field+']',value)
        with u.expect_navigation():u.locator('[name=confirm_order]').tap()
        expect(u.locator('.order-line')).to_contain_text(names[3])
        expect(u.locator('main > [role=status]')).to_contain_text('Đã lưu đơn, không thu tiền')
        expect(u.locator('main > .shop-alert')).to_have_count(0)
        expect(u.locator('main > .service-note')).to_contain_text('Thanh toán mô phỏng')
        expect(u.locator('.order')).to_contain_text('Số tiền dự kiến')
        snap(u,'order')
        u.goto(url+'?p=quotes&keyword=tai+nghe')
        expect(u.locator('.offer')).to_have_count(1)
        expect(u.locator('.quote-path li')).to_have_count(3)
        expect(u.locator('.quote-costs > span')).to_have_count(4)
        for width in (390,1366):
            u.set_viewport_size(dict(width=width,height=844))
            actions=u.locator('.offer>form>button')
            expect(actions).to_have_count(3)
            assert actions.evaluate_all('''buttons=>{
                const [cart,buy,contact]=buttons.map(b=>b.getBoundingClientRect());
                return cart.right+8<=buy.left && contact.top>=buy.bottom+8 &&
                    buttons.every(b=>b.scrollWidth<=b.clientWidth+1 && b.offsetHeight>=44) &&
                    getComputedStyle(buttons[0]).backgroundColor==='rgb(255, 255, 255)' &&
                    getComputedStyle(buttons[1]).backgroundColor==='rgb(32, 32, 32)' &&
                    getComputedStyle(buttons[2]).backgroundColor==='rgb(240, 240, 240)';
            }''')
        snap(u,'quote')
        u.goto(url+'?p=chat')
        snap(u,'chat')
        for tab in ('orders','products','inventory','ai','logo','content','banners','links','settings','chat'):
            a.goto(url+'admin/?p='+tab)
            if tab=='products':
                expect(a.locator('body')).to_contain_text('1688 · Admin nhập thủ công')
                expect(a.locator('.internal-tag')).to_have_count(4)
                snap(a,'admin-list','#product-list')
            snap(a,'admin-'+tab)
    finally:
        server.terminate()
        server.wait()
