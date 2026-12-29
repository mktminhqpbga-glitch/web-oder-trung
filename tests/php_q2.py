"""Q2: single BG checkout integrity with an isolated PHP store."""
import html as markup
import re, secrets, socket, subprocess, sys, tempfile, time, zipfile
from pathlib import Path
from urllib.request import build_opener, HTTPCookieProcessor
from urllib.parse import urlencode

def request(session, path='', **fields):
    data=urlencode(fields).encode() if fields else None
    with session.open(base+path,data,timeout=30) as response:
        return response.read().decode()

def token(html):
    return re.search(r'name="csrf"\s+value="([^"]+)"',html)[1]

with tempfile.TemporaryDirectory() as tmp:
    d=Path(tmp)
    old=zipfile.ZipFile(sys.argv[1])
    old.extractall(d)
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        addr='127.0.0.1:'+str(sock.getsockname()[1])
    base='http://'+addr+'/'

    server=subprocess.Popen(['php8.4','-d','session.save_path='+tmp,'-S',addr],cwd=d,stderr=subprocess.DEVNULL)
    try:
        a,u,v=[build_opener(HTTPCookieProcessor()) for _ in range(3)]
        time.sleep(.6)
        html=request(a)
        (d/re.search(r'<code>(owner-[a-f0-9]+.txt)</code>',html)[1]).touch()
        login=dict(login='admin186',password=secrets.token_hex(16))
        html=request(a,'install/',action='install',csrf=token(html),**login)
        csrf=token(request(a,'admin/',action='login',csrf=token(html),**login))
        guest=token(request(u,'?p=links'))
        def value(page,name):
            return re.search('name="'+name+'"\\s+value="([^"]+)"',page)[1]
        source='https://detail.1688.com/offer/810001.html'
        product='admin/?p=products'
        def visible(html):
            return ' '.join(markup.unescape(re.sub('<[^>]+>',' ',html)).split())
        request(a,product,action='save',id=0,source=source,price='1',title='Túi số 1',
                    active='on',reviewed='on',variants='Xanh,Đen',csrf=csrf)
        failures=[]
        def verify(condition, label):
            print('PASS' if condition else 'FAIL',label)
            if not condition:failures.append(label)
        request(u,'?p=links',action='link',url=source,csrf=guest)
        path='admin/?p=links&q=BG-1'
        rev=value(request(a,path),'revision')
        request(a,path,action='confirm_bg_fees',csrf=csrf,revision=rev,request=1,
                shop_fee=1000,china=2000,local_fee=3000)
        detail='?p=detail&id=1&bg=1'
        add=dict(action='add',csrf=guest,id=1,variant='Xanh',qty=1,buy_now=1)
        request(u,detail,**add)
        cart=request(u,'?p=cart')
        verify('Giỏ hàng đang trống' in cart,'missing BG on detail must not silently drop confirmed fees')
        if 'name="key"' in cart:request(u,'?p=cart',csrf=guest,action='remove',key=value(cart,'key'))
        for n,plan in enumerate(['deposit','later','full']):
            for variant in ('Xanh','Đen'):
                cart=request(u,detail,bg=1,**dict(add,variant=variant))
            assert '13.350' in cart and 'Xanh' in cart and 'Đen' in cart
            summary=visible(cart)
            for field in ('Xanh × 1 · 3.675 ₫ BG-1','Đen × 1 · 3.675 ₫ BG-1','Phí dịch vụ 5% 350 ₫','Phí shop riêng 1.000 ₫','Ship Trung → Việt 2.000 ₫','Ship kho → khách 3.000 ₫','Tổng cộng 13.350 ₫'):
                assert summary.count(field)==1,field
            if n==0: print(summary[summary.index('Túi số'):summary.index('Thông tin nhận hàng')])
            fields=dict(action='checkout',csrf=guest,plan=plan,name='An',phone='0000000000',address='HN',
                        quote=value(cart,'quote'),confirm_order=value(cart,'confirm_order'))
            if n==0:
                key=value(cart,'key')
                request(u,'?p=cart',csrf=guest,action='remove',key=key)
                # Rebuild the same line order, quantity and amount.
                last=value(request(u,'?p=cart'),'key')
                request(u,'?p=cart',csrf=guest,action='remove',key=last)
                for variant in ('Xanh','Đen'):
                    cart=request(u,detail,bg=1,**dict(add,variant=variant))
                res=request(u,'?p=cart',**fields)
                verify('class="order"' not in res,'old submit cannot order a removed and rebuilt identical cart')
                if 'class="order"' in res:orders=res
                else:
                    fields.update(quote=value(cart,'quote'),confirm_order=value(cart,'confirm_order'))
                    orders=request(u,'?p=cart',**fields)
            else:orders=request(u,'?p=cart',**fields)
            assert '13.350' in orders and 'Thực thu' in orders
            code=re.search(r'MZ[A-F0-9]{16}',orders)[0]
            text=markup.unescape(re.sub('<[^>]+>','',request(u,'?p=orders&code='+code))).replace('\xa0',' ')
            first,remain=[('6.675','6.675'),('0','13.350'),('13.350','0')][n]
            assert f'Đợt đầu dự kiến {first} ₫ Còn lại khi nhận {remain} ₫' in summary
            assert 'Đợt đầu '+first+' ₫' in text and 'Còn lại theo phương thức đã chọn '+remain+' ₫' in text
            assert 'Thực thu 0 ₫' in text
            print('PASS',plan,'cart=13.350',text[text.index('Đợt đầu '):text.index('Thực thu 0 ₫')+12])
            assert 'Đơn đã gửi' in request(u,'?p=cart',**fields)
            assert code not in request(v,'?p=orders&code='+code)
            assert request(u,'?p=orders').count('<article class="order"')==n+1
            assert '?p=orders&amp;code='+code in request(u,'?p=chat')
        path='admin/?p=orders&code='+code
        update=dict(action='manage',op='confirm_shipping',id=3,china=3000,local_fee=3000,csrf=csrf,revision=value(request(a,path),'revision'))
        request(a,path,**update)
        unchanged='13.350' in request(u,'?p=orders&code='+code)
        verify(unchanged,'confirmed shipping cannot be edited without reason')
        if unchanged:
            request(a,path,**update,memo='Doi tuyen Q2')
            log=request(a,'admin/?p=inventory&history='+code)
            assert 'Doi tuyen Q2' in log and '14.350' in request(u,'?p=orders&code='+code)
            assert '2000 / 3000 / 0' in log and 'Ship 3000 + 3000' in log
            assert 'Doi tuyen Q2' not in request(u,'?p=chat')
            assert 'Đơn đã thay đổi' in request(a,path,**update,memo='Doi tuyen Q2')
            assert request(u,'?p=chat').count('Đã xác nhận phí vận chuyển')==1
            assert code not in request(v,'?p=chat')
            print('PASS one audited correction, private memo, full due 14350')
        cart=request(u,detail,bg=1,**add)
        path='admin/?p=links&q=BG-1'
        request(a,path,action='reject_bg',memo='Hết hàng',request=1,csrf=csrf,revision=value(request(a,path),'revision'))
        request(u,'?p=cart',action='quantity',csrf=guest,key=value(cart,'key'),quantity=2)
        verify('× 2' not in visible(request(u,'?p=cart')),'cannot edit rejected BG as a public line')
        if not failures:assert 'Ngừng bán' in request(u,'?p=cart')
        assert not failures,failures
    finally:
        server.terminate()
        server.wait()
