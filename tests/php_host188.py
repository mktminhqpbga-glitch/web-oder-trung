"""Upgrade an actual 1.8.5 JSON shop, without inserting database rows or synthetic image URLs."""
import base64, io, hashlib, html as markup
from urllib.request import Request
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
    old=zipfile.ZipFile(io.BytesIO(subprocess.check_output(["git","show","6bb24c7:MooZ-InfinityFree.zip"])))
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
        out=Path(sys.argv[2])
        out.mkdir(parents=True,exist_ok=True)
        images=[base64.b64decode(x) for x in re.findall(r"'https://[^']+':'data:image/webp;base64,([^']+)'",Path('backend/public/index.html').read_text())]
        labels=['Túi vải quai dài','Cốc gốm','Tai nghe không dây','Túi đeo vai']
        assert len(set(images))==4
        def upload(path,fields,files):
            boundary=secrets.token_hex(16)
            body=b''
            for k,value in dict(fields,csrf=csrf).items():
                body+=f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{value}\r\n'.encode()
            for k,data in files.items():
                body+=f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"; filename="catalog.webp"\r\nContent-Type: image/webp\r\n\r\n'.encode()+data+b'\r\n'
            body+=f'--{boundary}--\r\n'.encode()
            req=Request(base+path,data=body,headers={'Content-Type':'multipart/form-data; boundary='+boundary})
            with a.open(req,timeout=60) as response:return response.read().decode()
        def value(page,name):
            return re.search('name="'+name+'"\\s+value="([^"]+)"',page)[1]
        def publish(rev,i):
            data=dict(action='content',mode='publish',rev=rev)
            for j in (1,2,3):data[f'slides[{j}][headline]']=f'Mùa {i+1} vị trí {j}'
            data['slides[1][enabled]']='on'
            return upload('admin/?p=banners',data,{'banner_1':images[i]})
        def cover(i):
            public=request(u)
            image=base64.b64encode(images[i]).decode()
            assert f'Mùa {i+1} vị trí 1' in public and re.search(r'class="cover(?: loading)?"[^>]+base64,'+re.escape(image),public)
            assert len(re.findall(r'class="cover(?: loading)?"',public))==1
        def inspect(page,ids):
            for n in ids:
                img=re.search(fr'<img [^>]*alt="Ảnh BG-{n}"[^>]*>',page)
                assert img,n
                payload=base64.b64decode(re.search('base64,([^"]+)',img[0])[1])
                assert payload==images[(n-1)%4],n
        source=lambda i:f'https://detail.1688.com/offer/{780000+i}.html'
        for i,title in enumerate(labels):
            data=dict(action='save',id=0,price=1,title=title,source=source(i),active='on',reviewed='on',shop='青山店',origin='杭州')
            upload('admin/?p=products',data,{'product_file':images[i]})
        publish(0,0)
        publish(1,1)
        cover(1)
        urls=[]
        for i in range(16):
            num=780000+i%4
            url=[f'https://m.detail.1688.com/offer/{num}.html?spm={i}',
                 f'https://m.1688.com/offer/offer_detail.htm?offerId={num}&spm={i}',
                 f'https://detail.1688.com/offer/{num}.html/?spm={i}',
                 f'https://m.1688.com/offer/offer_detail.html?spm={i}&offerId={num}'][i//4]
            urls.append(url)
            request(u,'?p=links',action='link',csrf=guest,url=url)
        before=request(u,'?p=links')
        assert before.count('id="quote-')==16 and 'alt="Ảnh BG-' not in before
        assert '0 / 16' in request(a,'admin/?p=inventory')
        data=next(x for x in d.glob('mz-json-*.php') if 'lock' not in x.name)
        files=[d/'config.php',data]
        snapshot=[x.read_bytes() for x in files]
        print('PASS 1.8.5 real JSON installer, 4 catalog photos, 16 mobile URLs, buyer/Admin 0/16')
        new=zipfile.ZipFile(sys.argv[1])
        new.extractall(d)
        assert snapshot==[x.read_bytes() for x in files]
        buyer=request(u,'?p=links')
        admin=request(a,'admin/?p=links')
        inspect(buyer,range(1,17))
        inspect(admin,range(1,17))
        assert 'class="pill quoted"' not in buyer
        inventory=request(a,'admin/?p=inventory',action='scan_images',csrf=csrf)
        assert '16 / 16' in inventory and 'Ghép theo 1688:780003' in inventory
        assert inventory.count('Ghép theo 1688:')>=32
        with (out/'bg.tsv').open('w') as f:
            print('BG','URL','Sản phẩm','SHA256 ảnh gốc = khách = Admin','1.8.5','1.8.21',sep='\t',file=f)
            for i,url in enumerate(urls):
                print(i+1,url,labels[i%4],hashlib.sha256(images[i%4]).hexdigest(),0,1,sep='\t',file=f)
        print('PASS 1.8.21 automatic 16/16 byte-identical for both roles including BG-16, 16 scan logs, no re-upload, no price grants')
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
            for who,session,path in [('buyer',u,'?p=links&q=BG-16'),('admin',a,'admin/?p=links')]:
                ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
                jar=next(h.cookiejar for h in session.handlers if isinstance(h,HTTPCookieProcessor))
                ctx.add_cookies([dict(name=c.name,value=c.value,url=base) for c in jar])
                mobile=ctx.new_page()
                mobile.goto(base+path,timeout=90000)
                photo=mobile.locator('img[alt="Ảnh BG-16"]').first
                photo.scroll_into_view_if_needed()
                assert photo.is_visible() and photo.evaluate('async el=>{await el.decode();return el.naturalWidth>0}')
                mobile.screenshot(path=out/f'auto-bg16-{who}-390.png')
                ctx.close()
            browser.close()
        print('PASS automatic BG-16 decoded on touch Chromium 390x844 for owner and Admin')
        for path in ['?p=links&q=BG-16','?p=quotes&keyword=BG-16']:
            page=request(u,path)
            assert page.count('id="quote-')==1 and 'id="quote-16"' in page
            assert 'id="quote-' not in request(v,path)
        assert request(u,'?p=links&q=BG-1').count('id="quote-')==1
        assert 'id="operations"' not in request(v,'admin/?p=inventory')
        print('PASS exact BG lookup both paths, no cross-owner link, guest denied inventory')
        other=token(request(v,'?p=links'))
        for link in ['https://m.1688.com/share/unknown','https://m.1688.com/offer/890000.html']:
            request(v,'?p=links',action='link',csrf=other,url=link)
        assert 'alt="Ảnh BG-' not in request(v,'?p=links')
        check=request(a,'admin/?p=inventory')
        assert 'Thiếu mã tham chiếu' in check and 'Chưa có nguồn đã duyệt' in check
        upload('admin/?p=products',dict(action='save',id=0,title='Hàng chưa chụp',source=source(110000),active='on',reviewed='on',price=2),{})
        assert 'Sản phẩm chưa có ảnh' in request(a,'admin/?p=inventory')
        print('PASS missing reference, absent approved source and missing image remain empty')
        fields=dict(action='save',id=0,title='Túi đeo vai',source=urls[15],reviewed='on',price=1,request=16,
                    send_offer=1,hours=24,shop='青山店',origin='杭州')
        upload('admin/?p=products',fields,{'product_file':images[3]})
        private='?p=links&q=BG-16'
        assert 'chờ shop dịch' not in request(u,private)
        fields.update(id=6,shop_vi='Núi Xanh',origin_vi='Hàng Châu')
        for k in ['send_offer','hours','request']:del fields[k]
        request(a,'admin/?p=products&id=6',csrf=csrf,**fields)
        page=request(u,private)
        assert 'Núi Xanh' in page and 'Hàng Châu' in page and 'chờ shop dịch' not in page
        assert 'Núi Xanh' not in request(v,'?p=detail&id=6')
        photo='admin/?p=photo&request=16'
        request(a,photo,action='request_image',request=16,csrf=csrf,freight_cny='2.50',revision=value(request(a,photo),'revision'))
        assert '2,50 CNY' in request(u,private)
        print('PASS pending translation -> reviewed shop and origin, owner only, source freight confirmed as reference')
        cart=request(u,'?p=detail&id=6&bg=16',csrf=guest,action='add',id=6,bg=16,qty=2,variant='',buy_now=1)
        assert 'BG-16' in cart and '7.350' in cart
        orders=request(u,'?p=cart',csrf=guest,action='checkout',plan='deposit',name='An',phone='0000000000',address='Nhà A',
                       quote=value(cart,'quote'),confirm_order=value(cart,'confirm_order'))
        assert 'BG-16' in orders and 'Phí vận chuyển chờ xác nhận' in orders
        path='admin/?p=orders'
        rev=value(request(a,path),'revision')
        confirm=dict(action='manage',op='confirm_shipping',id=1,china=12000,local_fee=8000,csrf=csrf,revision=rev)
        updated=request(a,path,**confirm)
        for page in [updated,request(u,'?p=orders')]:
            for word in ['27.350','13.675','Đã xác nhận phí vận chuyển','BG-16','Đã đặt']:assert word in page,word
        assert 'Đơn đã thay đổi' in request(a,path,**confirm)
        confirm['revision']=value(updated,'revision')
        assert 'Phí vận chuyển đã xác nhận' in request(a,path,**confirm)
        confirm['china']=0
        assert 'Cần ghi lý do' in request(a,path,**confirm)
        assert '27.350' in request(u,'?p=orders')
        confirm['memo']='Đổi tuyến giao hàng'
        assert '15.350' in request(a,path,**confirm)
        assert '15.350' in request(u,'?p=orders') and 'BG-16' not in request(v,'?p=orders')
        print('PASS order BG-16, 7350 + 12000 + 8000 = 27350, due 13675, stale/duplicate denied, correction 15350, both roles')
        banner='admin/?p=banners'
        published=publish(2,2)
        cover(2)
        assert 'Khôi phục banner' in published
        restore=re.search(r'name="snapshot" value="([^"]+)"><p>Mùa 1[^<]*</p><button[^>]+>Khôi phục banner',published)
        assert restore
        request(a,banner,action='content',mode='restore_banner',rev=3,snapshot=restore[1],csrf=csrf)
        cover(0)
        request(a,banner,action='content',mode='undo',rev=4,csrf=csrf)
        cover(2)
        assert 'Khôi phục banner' in request(a,banner)
        assert 'Xác nhận phí vận chuyển' in request(a,'admin/?p=inventory')
        saved=[x.read_bytes() for x in files]
        old.extractall(d)
        cover(2)
        assert 'Khôi phục banner' in request(a,banner)
        new.extractall(d)
        assert saved==[x.read_bytes() for x in files]
        assert 'Xác nhận phí vận chuyển' in request(a,'admin/?p=inventory')
        logs=request(a,'admin/?p=inventory').split('id="operations"')[1].split('</details>')[0]
        assert 'Khôi phục banner · Banner #4' in logs and 'admin186' in logs and 'giờ Việt Nam' in logs
        assert 'admin186' not in request(u)
        print('PASS legacy banner A -> B, publish C, restore A, undo C, one cover, admin logs persist through 1.8.5 rollback/re-upgrade')
        assert request(a,'admin/?p=inventory').split('id="flow-checks"')[1].split('</details>')[0].count('<a ')==7
        print('PASS seven inventory actions linked')
        duplicate=dict(action='save',id=0,title='Túi quai dài',source=source(0),active='on',reviewed='on',price=1)
        upload('admin/?p=products',duplicate,{'product_file':images[0]})
        inspect(request(u,'?p=links&q=BG-1'),[1])
        upload('admin/?p=products',dict(duplicate,title='Túi màu khác'),{'product_file':images[3]})
        assert 'alt="Ảnh BG-1"' not in request(u,'?p=links&q=BG-1')
        assert 'Nhiều ảnh khác nhau' in request(a,'admin/?p=inventory')
        print('PASS duplicate identical photo retained, conflicting photos withheld for Admin review')
    finally:
        server.terminate()
        server.wait()
