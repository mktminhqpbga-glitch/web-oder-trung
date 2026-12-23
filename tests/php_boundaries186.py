"""Loopback only. Exercise PHP release limits and role boundaries on a disposable shop."""
from pathlib import Path
from urllib.request import build_opener, HTTPCookieProcessor
from urllib.parse import urlencode
from urllib.error import HTTPError
import re, secrets, socket, subprocess, sys, tempfile, time, zipfile

def request(session, path='', **fields):
    data=urlencode(fields).encode() if fields else None
    with session.open(base+path,data,timeout=30) as response:
        return response.read().decode()

def token(html):
    return re.search(r'name="csrf"\s+value="([^"]+)"',html)[1]

with tempfile.TemporaryDirectory() as tmp:
    d=Path(tmp)
    zipfile.ZipFile(sys.argv[1]).extractall(d)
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
        try:
            request(u,'?p=links',action='link',query='Túi')
            raise AssertionError('missing CSRF accepted')
        except HTTPError as error:
            assert error.code==403
        assert 'Cần đăng nhập quản trị' in request(u,'admin/?p=products',csrf=guest,action='save',id=0,title='Cấm',price='1',active='on')
        print('PASS missing CSRF 403 and guest product write denied')
        for n in range(32):
            html=request(a,'admin/?p=announcement',csrf=csrf,action='content',mode='publish',rev=n,
                         announcement_enabled='on',announcement='Thông báo '+str(n))
        journal=html.split('id="journal"')[-1]
        assert '#32 ·' in journal and '#3 ·' in journal and '#2 ·' not in journal
        assert 'Thông báo 31' in request(u)
        request(a,'admin/?p=announcement',csrf=csrf,action='content',mode='undo',rev=32)
        assert 'Thông báo 30' in request(u)
        print('PASS 32 publications retain last 30 journal entries, undo to previous public value')
        for n in range(1,33):
            request(a,'admin/?p=products',csrf=csrf,action='save',id=0,title=f'Khăn {n:02d}',price=n,
                    source=f'https://detail.1688.com/offer/{85000+n}.html',active='on',reviewed='on',tags='lua186')
        html=request(u,'?p=quotes&keyword=lua186')
        assert html.count('class="request offer"')==30
        asc=request(u,'?group=1688&sort=asc').split('class="grid catalog"')[-1]
        desc=request(u,'?group=1688&sort=desc').split('class="grid catalog"')[-1]
        assert asc.index('Khăn 01')<asc.index('Khăn 02') and desc.index('Khăn 32')<desc.index('Khăn 31')
        print('PASS 30 of 32 approved matches, ascending and descending prices')
        request(u,'?p=links',csrf=guest,action='link',query='Món riêng',note='Chỉ khách A')
        request(a,'admin/?p=products',csrf=csrf,action='save',request=1,id=0,title='Món kín',price=3,
                source='https://detail.1688.com/offer/98000.html',send_offer=1,hours=12,reviewed='on')
        assert 'Món kín' in request(u,'?p=links') and 'Món kín' not in request(v,'?p=links')
        other=token(request(v,'?p=links'))
        wrong=request(v,'?p=cart',csrf=other,action='add',id=1,bg=1,qty=1,variant='',response='json')
        assert 'error' in wrong and 'Chỉ khách A' not in wrong
        print('PASS private keyword quote, wrong owner BG cannot attach to public product')
    finally:
        server.terminate()
        server.wait()
