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
        src=Path(sys.argv[3])/'workflow/assets'
        old='--before' in sys.argv
        a.set_default_timeout(10000)
        samples=[
            ('Bộ quà tặng',d/'hero.webp','tmall','16'),
            ('Áo thun màu đen',src/'portrait.jpg','taobao','50'),
            ('Áo khoác dáng dài phối đai phong cách tối giản dành cho mùa thu đông phiên bản thử nghiệm',src/'fashion.jpg','1688','123.45'),
            ('Áo sơ mi kem',src/'character.webp','1688','28'),
        ]
        for i,(name,img,platform,amount) in enumerate(samples,1):
            a.goto(url+'admin/?p=products')
            for k,t in dict(title=name,price=amount,source=f'https://detail.{platform}.com/offer/99175{i}.html').items():a.fill('[name='+k+']',t)
            a.locator('[name=product_file]').set_input_files(img)
            a.check('[name=reviewed]')
            a.get_by_role('button',name='Lưu sản phẩm').click()
            expect(a.locator('main')).to_contain_text(name)
        for w in (1920,390,320):
            page=b.new_page(viewport={'width':w,'height':1080 if w==1920 else 844},is_mobile=w!=1920,has_touch=True)
            page.goto(url+'#shop')
            page.wait_for_timeout(260)
            expect(page.locator('.catalog .card')).to_have_count(4)
            page.locator('.catalog').screenshot(path=out/f'cards-{w}.png')
            page.screenshot(path=out/f'page-{w}.png')
            print(w,page.locator('.catalog .card').first.evaluate("""c=>[c.offsetWidth,c.offsetHeight,c.querySelector('img').offsetHeight,...['h3','b'].map(s=>getComputedStyle(c.querySelector(s)).fontSize)]"""))
            if old:continue
            cards=page.locator('.catalog .card')
            assert cards.locator('.market').all_text_contents()==['1688','1688','Taobao','Tmall']
            assert all('.com' not in s and 'CNY' not in s for s in cards.all_text_contents())
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert cards.evaluate_all("""list=>list.every(c=>{
                const img=c.querySelector('img'), name=c.querySelector('h3'), price=c.querySelector('b');
                const quick=c.parentElement.querySelector('.quick');
                return img.naturalWidth && Math.abs(img.width-img.height)<=1 && getComputedStyle(img).objectFit==='cover'
                && name.clientHeight<=2*parseFloat(getComputedStyle(name).lineHeight)+1
                && c.offsetHeight===list[0].offsetHeight && quick.offsetWidth>=44 && quick.offsetHeight>=44
                && parseFloat(getComputedStyle(price).fontSize)>parseFloat(getComputedStyle(name).fontSize);
            })""")
            page.locator('.catalog .quick').first.tap()
            expect(page.locator('dialog[open]')).to_contain_text('Đã gồm phí 5%')
            page.locator('dialog[open] button').first.click()
            cards.first.click()
            expect(page.locator('main')).to_contain_text('CNY')
            print(w,'PASS square, clamp, badge, overflow, 44px, quick + detail')
        if not old:
            u.goto(url+'#shop')
            tile=u.locator('.catalog .card').last
            orig=tile.locator('img').get_attribute('src')
            for reset in [False,True]:
                a.goto(url+'admin/?p=products&id=1')
                if reset:
                    a.check('[name=reset_cover]')
                else:
                    a.locator('[name=cover_file]').set_input_files(src/'fashion.jpg')
                    a.select_option('[name=cover_position]','top')
                    a.fill('#cover-zh','防水')
                    a.click('#cover-translate')
                    expect(a.locator('[name=cover_vi]')).to_have_value('Chống nước')
                    for w in [1440,390]:
                        a.set_viewport_size(dict(width=w,height=900))
                        assert a.evaluate('document.documentElement.scrollWidth<=innerWidth')
                        a.locator('.cover-editor').screenshot(path=out/f'editor-{w}.png')
                a.check('[name=reviewed]')
                a.get_by_role('button',name='Lưu sản phẩm').click()
                u.reload()
                assert (tile.locator('img').get_attribute('src')==orig)==reset
                if not reset:
                    expect(tile.locator('.tile-caption')).to_have_text('Chống nước')
                    expect(tile.locator('img')).to_have_css('object-position','50% 0%')
                    tile.screenshot(path=out/'published.png')
            print('PASS upload, crop, VI caption, publication, restore original bytes')
            a.goto(url+"admin/?p=products")
            a.fill("[name=title]","Cover only")
            a.fill("[name=price]","1")
            a.fill("[name=source]","https://detail.1688.com/offer/991759.html")
            a.locator("[name=cover_file]").set_input_files(src/"fashion.jpg")
            a.check("[name=reviewed]")
            a.get_by_role("button",name="Lưu sản phẩm").click()
            v.goto(url+'?p=links')
            v.fill('[name=url]','https://detail.1688.com/offer/991759.html')
            v.get_by_role('button',name='Gửi link',exact=True).click()
            expect(v.locator('.request .card img')).to_have_count(1)
            print('PASS quote with linked cover only')
    finally:srv.terminate();srv.wait()
