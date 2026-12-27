"""Extra browser journeys using the disposable harness in php_journeys.py --bg."""
import base64

def exercise(admin,b,photos,save,visit,snap,submit,expect):
    # Two files from the existing catalog, only in this isolated gallery test.
    visit(admin,'admin/?p=products')
    save('Bộ ảnh danh mục','20',photos[0],gallery_1=dict(name='approved.webp',mimeType='image/webp',buffer=photos[1]),gallery_2=dict(name='again.webp',mimeType='image/webp',buffer=photos[1]))
    save('Ảnh đơn','20',photos[0],product_file=dict(name='original.webp',mimeType='image/webp',buffer=photos[0]))
    for w in (1366,390):
        u=b.new_page(viewport=dict(width=w,height=844),has_touch=True,is_mobile=w==390)
        admin.set_viewport_size(dict(width=w,height=900))
        visit(admin,'admin/?p=products&id=1')
        file=admin.locator('input[name=gallery_3]')
        admin.get_by_text('Ảnh chi tiết đã duyệt',exact=True).click()
        file.set_input_files(dict(name='detail.webp',mimeType='image/webp',buffer=photos[2]))
        expect(admin.locator('.gallery-review:visible img')).to_be_visible()
        snap(admin,'approved-preview')
        visit(u,'?p=detail&id=1')
        expect(u.locator('.zoom-photo')).to_have_count(2)
        snap(u,'approved-cover')
        u.locator('.zoom-photo').first.tap()
        img=u.locator('.photo-frame img')
        def check_photo(data):
            expect(img).to_be_visible()
            assert base64.b64decode(img.get_attribute('src').split(',')[1])==data
            assert img.evaluate("e=>e.naturalWidth>0&&getComputedStyle(e).objectFit==='contain'")
        check_photo(photos[0])
        u.get_by_role('button',name='Ảnh sau',exact=True).tap()
        check_photo(photos[1])
        # Wait for the native tap flash to end before measuring the modal.
        u.wait_for_timeout(350)
        assert u.locator('.photo-dialog button').evaluate_all('bs=>bs.every(b=>b.offsetHeight>=44&&b.scrollWidth<=b.clientWidth+1)')
        snap(u,'detail-photo')
        u.keyboard.press('ArrowLeft')
        check_photo(photos[0])
        u.keyboard.press('ArrowRight')
        check_photo(photos[1])
        u.get_by_role('button',name='Phóng lớn',exact=True).tap()
        assert img.evaluate('e=>e.clientWidth>e.parentNode.clientWidth')
        u.get_by_role('button',name='Ảnh trước',exact=True).tap()
        check_photo(photos[0])
        visit(u,'?p=detail&id=2')
        u.locator('.zoom-photo').first.tap()
        expect(u.get_by_role('button',name='Ảnh sau',exact=True)).to_have_count(0)
        print('PASS',w,'cover, secondary bytes, zoom, deduplication',flush=True)
        u.close()
    # Exercise the actual controls on two fresh anonymous sessions. No supplier traffic.
    for index,w in enumerate((390,1366)):
        admin.set_viewport_size(dict(width=w,height=900))
        u=b.new_page(viewport=dict(width=w,height=844),has_touch=True,is_mobile=w==390)
        u.set_default_timeout(9000)
        def request_bg(n):
            visit(u,'?p=links')
            link=f'https://detail.1688.com/offer/{981200+n}.html'
            u.fill('#request-entry [name=url]',link)
            u.fill('#request-entry [name=qty]','2')
            submit(u,'#request-entry button')
            visit(u,'?p=links')
            expect(u.locator(f'#quote-{n}')).to_be_visible()
            visit(admin,'admin/?p=links&q=BG-'+str(n))
            return link
        def admin_action(action,reason):
            control=admin.locator('[value='+action+']').first
            form=control.locator('xpath=ancestor::form[1]')
            form.locator('xpath=ancestor::details[1]/summary').click()
            if action=='confirm_bg_fees':
                for name,amount in dict(shop_fee=3000,china=10000,local_fee=5000).items():
                    form.locator(f'[name={name}]').fill(str(amount))
            form.locator('[name=memo]').fill(reason)
            snap(admin,action)
            button=control if control.evaluate('e=>e.tagName==="BUTTON"') else form.locator('button').first
            button.click()
            if admin.locator('dialog[open]').count():
                admin.get_by_role('button',name='Xác nhận',exact=True).click()
            admin.wait_for_load_state()
        n=1+index*2
        link=request_bg(n)
        admin_action('reject_bg','Không đủ hàng theo yêu cầu')
        visit(u,'?p=links&q=BG-'+str(n))
        expect(u.locator('.request')).to_contain_text('từ chối',ignore_case=True)
        expect(u.locator('.request [name=buy_now]')).to_have_count(0)
        expect(u.locator('.request')).not_to_contain_text('Không đủ hàng')
        snap(u,'bg-declined')
        n+=1
        link=request_bg(n)
        visit(admin,'admin/?p=products&request='+str(n))
        save('Túi vải đặt riêng','20',photos[0],request=str(n),source=link,shop='Mây',origin='Quảng Châu',
             moq='2',variants='Ngắn,Dài',hours='24',send_offer='1',freight='2.50 CNY')
        visit(admin,'admin/?p=links&q=BG-'+str(n))
        admin_action('confirm_bg_fees','Đối chiếu phí hai chặng')
        visit(u,'?p=links&q=BG-'+str(n))
        expect(u.locator('.request')).to_contain_text('165.000')
        expect(u.locator('.quote-estimate dd')).to_have_text(['140.000 ₫','7.000 ₫','3.000 ₫','10.000 ₫','5.000 ₫','165.000 ₫'])
        expect(u.locator('.request')).not_to_contain_text('Đối chiếu phí hai chặng')
        snap(u,'bg-charges')
        expect(u.locator('.request .price-note')).to_contain_text('Đơn giá mỗi sản phẩm')
        expect(u.locator('.request')).not_to_contain_text('Cọc dự kiến')
        snap(u,'bg-result','.request')
        submit(u,'.request [name=buy_now]')
        expect(u.locator('.checkout')).to_contain_text('165.000')
        snap(u,'bg-checkout')
        u.select_option('[name=plan]','full')
        for k,v in dict(name='An',phone='0000000000',address='Hà Nội').items():u.fill('[name='+k+']',v)
        submit(u,'[name=confirm_order]')
        expect(u.locator('.order').first).to_contain_text('165.000')
        expect(u.locator('.actual-paid strong').first).to_have_text('0 ₫')
        expect(u.locator('.payment-label').first).to_have_text('Trả đủ 100%')
        expect(u.locator('.order').first).to_contain_text('Đợt đầu 165.000 ₫')
        expect(u.locator('.order').first).to_contain_text('Còn lại theo phương thức đã chọn 0 ₫')
        snap(u,'bg-receipt')
        print('PASS',w,'separate BG rejection, fees 147000+3000+10000+5000, full plan paid zero',flush=True)
        u.close()
