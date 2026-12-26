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
        u=b.new_page(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)
        v=b.new_page(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)
        for x in [a,u,v]:x.set_default_timeout(30000)
        from urllib.parse import quote
        def go(page,path):
            page.goto(url+path)
        def post(page,path,**fields):
            fields['csrf']=page.locator('[name=csrf]').first.input_value()
            return page.request.post(url+path,form=fields,max_redirects=0)
        import json,re
        version=(d/'version.txt').read_text().strip()
        assert version==json.loads(Path('hosting/php-release.json').read_text())['version']
        def verify(page):
            expect(page.locator('[data-version]')).to_have_attribute('data-version',version)
            expect(page.locator('[data-version]')).to_contain_text(version)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        for path in ['admin/?p=products','admin/updates/','admin/?p=inventory']:
            go(a,path)
            verify(a)
        print('PASS active version',version,'Admin products, updates, inventory, ZIP, feed')
        for w in (390,1366):
            u.set_viewport_size(dict(width=w,height=844))
            go(u,'?p=quotes')
            verify(u)
            cards=u.locator('#example-quotes')
            expect(cards.locator('article')).to_have_count(2)
            for node in cards.locator('article').all():
                assert 'Ví dụ' in node.inner_text()
                assert node.locator('form,img,button,.money').count()==0
            assert u.locator('.request').count()==0
            assert not re.search(r'mô phỏng|nội bộ|chờ shop|\bTEST\b',u.locator('body').text_content(),re.I)
            u.screenshot(path=out/f'empty-{w}.png',full_page=True)
            cards.locator('a').last.tap()
            assert u.url.endswith('#request-entry')
            with u.expect_navigation():cards.locator('a').first.tap()
            expect(u.locator('[name=query]')).to_have_value('Kẹp cáp')
            go(u,'?p=links')
            assert u.locator('.request').count()==0
            print('PASS',w,'two labeled examples, both actions, no automatic BG or price')
        go(u,'?p=quotes')
        assert post(u,'?p=quotes',action='link',query='Kẹp cáp',qty='3').status==303
        go(u,'?p=quotes')
        expect(u.locator('#example-quotes')).to_have_count(0)
        expect(u.locator('#quote-1')).to_contain_text('BG-1')
        go(v,'?p=quotes&keyword=BG-01')
        assert v.locator('.request,#example-quotes').count()==0
        go(v,'?p=quotes')
        expect(v.locator('#example-quotes article')).to_have_count(2)
        print('PASS own BG replaces examples, second session still empty, exact lookup private')
        path='admin/?p=products'
        go(a,path+'&request=1')
        fields=dict(action='save',id='0',request='1',price='0.75',source='https://detail.1688.com/offer/819211.html',
                    title='Kẹp cáp',shop='Mây',origin='Hà Nội',reviewed='on',send_offer='1',hours='24',
                    submission=a.locator('[name=submission]').input_value())
        assert post(a,path,**fields).status==303
        assert 'Phiếu này đã lưu' in post(a,path,**fields).text()
        go(u,'?p=links&q=BG-01')
        expect(u.locator('#quote-1')).to_contain_text('2.756')
        go(u,'?p=chat')
        assert u.locator('main article').count()==1
        go(v,'?p=chat')
        assert v.locator('main article').count()==0
        def log(term):
            go(a,'admin/?p=inventory&history='+quote(term))
            return a.locator('#operations > p').all_text_contents()
        rows=log('Gửi BG-1')
        assert len(rows)==1 and 'test_admin' in rows[0] and 'giờ Việt Nam' in rows[0] and '#1' in rows[0]
        print('PASS duplicate submit rejected, one quote, one event, one owner notification')
        go(a,path+'&id=1')
        edit=dict(fields,id='1',price='1')
        for k in ['send_offer','request','submission','hours']:del edit[k]
        for _ in range(2):assert post(a,path,**edit).status==303
        assert len(log('Lưu sản phẩm · #1'))==1
        assert len(log('test_admin'))==2
        assert len(log('Khách #'))==1
        go(v,'admin/?p=inventory&history=test_admin')
        assert not v.locator('#operations').count()
        for w in (390,1366):
            a.set_viewport_size(dict(width=w,height=844))
            log('test_admin')
            verify(a)
            a.locator('#operations').scroll_into_view_if_needed()
            a.screenshot(path=out/f'history-{w}.png')
        print('PASS filter by actor/object, no event on no-op edit, no guest Admin history')
    finally:
        srv.terminate()
        srv.wait()
