(() => {
    const status = document.getElementById('guard-status');
    if (!status) return;
    const retry = document.getElementById('retry-guard');
    const token = document.querySelector('[name=guard_token]');
    const submit = document.getElementById('install-submit');

    async function probe(name) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);
        try {
            const res = await fetch(status.dataset.path + name + '?v=' + Date.now(), {
                cache:'no-store', redirect:'manual', signal:controller.signal
            });
            if (res.type === 'opaqueredirect') throw Error('Hosting chuyển hướng trang báo lỗi.');
            if (name !== 'control.txt') {
                if (res.status !== 403) throw Error('File thử trả HTTP ' + res.status + ' thay vì 403.');
                return;
            }
            if (res.status !== 200) throw Error('File đối chứng bị chặn (HTTP ' + res.status + ').');
            const marker = (await res.text()).trim();
            if (!/^mooz-[a-f0-9]{32}$/.test(marker)) throw Error('Nội dung file đối chứng không hợp lệ.');
            return marker;
        } finally {
            clearTimeout(timer);
        }
    }

    async function verify() {
        retry.hidden = true;
        submit.disabled = true;
        token.value = '';
        status.textContent = 'Đang kiểm tra bảo vệ thư mục. Anh có thể nhập tài khoản ngay.';
        try {
            const marker = await probe('control.txt');
            await Promise.all(['check.txt','check.sqlite','check.sqlite-journal'].map(probe));
            token.value = marker;
            submit.disabled = false;
            status.textContent = 'Đã xác minh bảo vệ thư mục. Hãy tạo quản trị viên.';
        } catch (error) {
            const reason = error instanceof TypeError || error.name === 'AbortError'
                ? 'Không nhận được phản hồi. Kiểm tra kết nối rồi thử lại.' : error.message;
            status.textContent = reason + ' Chưa tạo database. Nút cài đặt tạm khóa để bảo vệ dữ liệu.';
            retry.hidden = false;
        }
    }
    retry.addEventListener('click', verify);
    verify();
})();

// Shared asset in the fixed update manifest. The product page also works without JS.
const plan = document.querySelector('select[name=plan]');
if (plan) {
    const showCost = () => document.querySelectorAll('[data-plan]').forEach(row => {
        row.hidden = row.dataset.plan !== plan.value;
    });
    plan.onchange = showCost;
    showCost();
}

async function timedRequest(url, options, read, timeout) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
        const response = await fetch(url, {...options, cache:'no-store', signal:controller.signal});
        if (!response.ok) throw Error('HTTP ' + response.status);
        return await read(response);
    } finally {
        clearTimeout(timer);
    }
}

const counter = document.querySelector('.bag b');
async function syncCart() {
    const html = await timedRequest('/?p=cart', {}, r => r.text(), 3500);
    const template = document.createElement('template');
    template.innerHTML = html;
    const count = template.content.querySelector('.bag b')?.textContent;
    if (!/^\d+$/.test(count)) throw Error('Invalid cart');
    counter.textContent = count;
    return Number(count);
}

window.addEventListener('pageshow', event => {
    if (event.persisted && counter) {
        document.querySelectorAll('.store form:has([value="add"]) button').forEach(b => b.disabled = false);
        syncCart().catch(() => {});
    }
});

function bindProducts(root) {
root.querySelectorAll('.quick').forEach(trigger => {
    const dialog = trigger.nextElementSibling;
    if (!dialog.showModal) return;
    trigger.hidden = false;
    trigger.onclick = () => dialog.showModal();
    dialog.querySelector('button').onclick = () => dialog.close();
});
root.querySelectorAll('.store form').forEach(form => {
    if (form.elements.namedItem('action')?.value !== 'add') return;
    const notice = document.createElement('p');
    notice.setAttribute('role', 'status');
    notice.hidden = true;
    notice.className = 'cart-toast';
    const qty=form.elements.qty;
    qty.oninvalid=()=>qty.setCustomValidity(qty.validity.rangeUnderflow?'MOQ tối thiểu '+qty.min+' sản phẩm mỗi phân loại.':'');
    qty.oninput=()=>qty.setCustomValidity('');
    const dialog = form.closest('dialog');
    (dialog || document.body).append(notice);
    let timer;
    form.onsubmit = async event => {
        if (['buy_now','zalo_action'].includes(event.submitter?.name)) return;
        event.preventDefault();
        const submit = form.querySelector('button');
        if (submit.disabled) return;
        submit.disabled = true;
        clearTimeout(timer);
        notice.textContent = 'Đang thêm vào giỏ…';
        notice.hidden = false;
        try {
            const body = new FormData(form);
            body.set('response', 'json');
            const expected = Number(counter.textContent) + Number(body.get('qty'));
            try {
                const {count,error} = await timedRequest(location.href, {
                    method:'POST', body, headers:{Accept:'application/json'}
                }, r => r.json(), 6500);
                if(error){
                    notice.textContent=error;
                    timer=setTimeout(()=>notice.hidden=true,6500);
                    return;
                }
                if (!Number.isSafeInteger(count) || count < 1) throw Error('Invalid count');
                counter.textContent = count;
            } catch {
                // Never retry a POST when a host replaces or drops its response.
                if (await syncCart() !== expected) throw Error('Unconfirmed');
            }
            notice.textContent = 'Đã thêm vào giỏ hàng.';
            timer = setTimeout(() => notice.hidden = true, 3500);
        } catch {
            notice.textContent = 'Chưa xác nhận được. Hãy kiểm tra giỏ trước khi thử lại.';
            timer = setTimeout(() => notice.hidden = true, 6000);
        } finally {
            submit.disabled = false;
        }
    };
});
}
bindProducts(document);
const menu = document.querySelector('.toggle');
if (menu) {
    menu.hidden = false;
    menu.onclick = () => menu.setAttribute('aria-expanded', menu.getAttribute('aria-expanded') !== 'true');
}

// Handle both cached failures and images still loading at DOMContentLoaded.
function bindImages(root) {
root.querySelectorAll('main img:not([data-bound-photo])').forEach(image => {
    image.dataset.boundPhoto='1';
    if (image.matches('.cover') && image.complete) image.classList.remove('loading');
    if (!image.complete && image.matches('.cover,.showcase img')) {
        image.classList.add('loading');
        image.addEventListener('load', () => image.classList.remove('loading'), {once:true});
    }
    const fallback = () => {
        if (!image.isConnected || image.id==="item-preview" || image.id==="cover-preview" || image.closest(".studio")) return;
        if(image.dataset.fallback){const src=image.dataset.fallback;delete image.dataset.fallback;image.src=src;return;}
        if (image.matches('.secondary-cover')) {
            const strip=image.closest('.banner-strip');
            image.closest('.card').remove();
            if (!strip.childElementCount) strip.remove();
            return;
        }
        if (image.matches('.cover')) {
            const note=document.createElement('div');
            note.className='cover banner-unavailable';
            note.textContent='Không tải được ảnh bìa';
            note.setAttribute('aria-live','polite');
            image.parentElement.replaceChildren(note);
            return;
        }
        const tile = image.closest('.showcase a');
        if (tile) {
            const row = tile.parentElement;
            tile.remove();
            if (!row.childElementCount) row.remove();
            return;
        }
        if(image.closest('.detail .zoom-photo')){
            const detail=image.closest('.detail');
            const item=image.closest('.zoom-photo');
            item.remove();
            detail.classList.toggle('no-photo',!detail.querySelector('.zoom-photo img'));
            return;
        }
        const note = document.createElement('div');
        note.className = 'placeholder missing';
        note.textContent = document.body.classList.contains('seller')
            ? 'Không tải được ảnh. Kiểm tra URL, quyền truy cập hoặc tải tệp mới.'
            : 'Ảnh chưa khả dụng';
        (image.closest('.zoom-photo') || image).replaceWith(note);
    };
    image.addEventListener('error', fallback);
    if (image.complete && !image.naturalWidth) fallback();
});
}
bindImages(document);

// Reconcile only waiting rows. Preserve open dialogs, scroll and unsent form fields.
if (document.querySelector('.store .request .waiting')) {
    let busy = false;
    let timer;
    async function refreshQuotes() {
        if (busy || document.hidden) return;
        if (!document.querySelector('.request .waiting')) {
            clearInterval(timer);
            return;
        }
        busy = true;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);
        try {
            const response = await fetch(location.href, {cache:'no-store', signal:controller.signal});
            if (!response.ok || response.redirected) return;
            const page = new DOMParser().parseFromString(await response.text(), 'text/html');
            for (const waiting of document.querySelectorAll('.request .waiting')) {
                const row = waiting.closest('.request');
                const updated = page.getElementById(row.id);
                if (!updated?.querySelector('.product')) {
                    const photo=updated?.querySelector('.quote-photo');
                    if(photo && row.querySelector('.quote-photo')?.getAttribute('src')!==photo.getAttribute('src')){
                        row.querySelector('.no-quote-image,.quote-photo,.missing')?.replaceWith(photo);
                        bindImages(row);
                    }
                    continue;
                }
                row.replaceChildren(...updated.childNodes);
                bindProducts(row);
                bindImages(row);
            }
        } catch {
            // The visible refresh link is a normal GET, including on older browsers.
        } finally {
            clearTimeout(timeout);
            busy = false;
        }
    }
    timer = setInterval(refreshQuotes, 8000);
    document.addEventListener('visibilitychange', refreshQuotes);
    window.addEventListener('pageshow', event => { if (event.persisted) refreshQuotes(); });
}

// Only an explicit click on the named checkout submitter can commit.
if (plan) {
    plan.form.addEventListener('keydown', e => {
        if (e.key === 'Enter' && e.target.name !== 'confirm_order') e.preventDefault();
    });
    plan.form.addEventListener('submit', e => {
        if (e.submitter?.name !== 'confirm_order' || plan.form.dataset.sent) e.preventDefault();
        else plan.form.dataset.sent = 'yes';
    });
}
window.addEventListener('pageshow', event => {
    if (event.persisted && document.querySelector('.order,.request,.checkout,.ops,.seller,main form [value=message]')) location.reload();
});
document.addEventListener('submit', event => {
    const form = event.target;
    const button = event.submitter;
    const action = form.elements.namedItem('action')?.value;
    if (!button || !['advance','manage','forget','remove','release'].includes(action)) return;
    if (action === 'release' && !['rollback','clean'].includes(button.value)) return;
    if (form.dataset.approved) { delete form.dataset.approved; return; }
    event.preventDefault();
    const modal = document.createElement('dialog');
    const title = document.createElement('h2');
    title.textContent = (form.querySelector('select[name=op]')?.selectedOptions[0].textContent || button.textContent) + '?';
    const help = document.createElement('p');
    help.textContent = ({
        remove:'Món này sẽ bị bỏ khỏi giỏ. Bạn có thể thêm lại từ trang sản phẩm.',
        forget:'Địa chỉ sẽ bị xóa khỏi sổ. Đơn đã tạo không thay đổi.',
        advance:'Khách sẽ thấy bước giao hàng mới. Khoản đã thu không thay đổi.',
        manage:'Thao tác được lưu trong lịch sử. Gửi chat sẽ chuyển nội dung ghi chú cho khách. Hủy đơn không tự hoàn tiền.',
        release:'Thao tác sẽ thay đổi các bản mã nguồn lưu trên hosting.'
    })[action] || 'Thay nội dung công khai bằng phiên bản trước và bỏ bản nháp hiện tại.';
    const cancel = document.createElement('button'), ok = document.createElement('button');
    cancel.textContent='Giữ nguyên'; ok.textContent='Xác nhận';
    cancel.onclick=()=>modal.close();
    ok.onclick=()=>{modal.close();form.dataset.approved='1';form.requestSubmit(button);};
    modal.onclose=()=>modal.remove();
    modal.append(title,help,cancel,' ',ok);
    document.body.append(modal);modal.showModal();
});
document.querySelectorAll('.print').forEach(button=>button.onclick=()=>{
    document.querySelectorAll('.order').forEach(el=>el.classList.toggle('omit',el!==button.closest('.order')));
    window.print();
});
document.querySelectorAll('.export').forEach(button=>button.onclick=()=>{
    const order=button.closest('.order');
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([order.innerText],{type:'text/plain;charset=utf-8'}));
    link.download=order.id+'.txt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
});
document.querySelectorAll('.device').forEach(row=>{
    const sample=row.parentElement.querySelector('.sample');
    row.querySelector('.narrow').onclick=()=>sample.classList.add('compact');
    row.querySelector('.wide').onclick=()=>sample.classList.remove('compact');
});
document.querySelectorAll('[data-copy]').forEach(node=>{
    const field=document.querySelector('.studio [name="'+node.dataset.copy+'"]');
    field.oninput=()=>node.textContent=field.value;
});
let draggedSlide;
function updateSlideButtons(){
    document.querySelectorAll('.slide').forEach(slide=>{
        slide.querySelector('.up').disabled=!slide.previousElementSibling;
        slide.querySelector('.down').disabled=!slide.nextElementSibling;
    });
}
document.querySelectorAll('.slide').forEach(slide=>{
    const get=s=>slide.querySelector(s);
    const field=k=>get('[name$="['+k+']"]');
    const image=get('.sample img'), note=get('.image-status'), link=get('.sample a');
    const file=get('[type=file]'), zoom=get('[type=range]');
    const move=before=>{
        const neighbour=before?slide.previousElementSibling:slide.nextElementSibling;
        if(neighbour)before?neighbour.before(slide):neighbour.after(slide);
        updateSlideButtons();
        note.textContent='Đã đổi thứ tự. Lưu nháp hoặc xuất bản để giữ thay đổi.';
    };
    get('.up').onclick=()=>move(true);get('.down').onclick=()=>move(false);
    get('.drag').onclick=()=>move(!!slide.previousElementSibling);
    get('.drag').ondragstart=e=>{draggedSlide=slide;e.dataTransfer.setData('text/plain',slide.dataset.slide);};
    slide.ondragover=e=>e.preventDefault();
    slide.ondrop=e=>{
        e.preventDefault();
        if(!draggedSlide || draggedSlide===slide)return;
        if(draggedSlide.compareDocumentPosition(slide)&Node.DOCUMENT_POSITION_FOLLOWING)slide.after(draggedSlide);
        else slide.before(draggedSlide);
        updateSlideButtons();
        note.textContent='Đã đổi thứ tự. Lưu nháp hoặc xuất bản để giữ thay đổi.';
    };
    slide.ondragend=()=>draggedSlide=null;
    image.onload=()=>{image.hidden=false;};
    image.onerror=()=>{
        image.hidden=true;
        note.textContent='Không tải được ảnh. Kiểm tra URL hoặc tải tệp khác. Banner phụ bị lỗi sẽ ẩn.';
    };
    if(image.complete&&!image.naturalWidth)image.onerror();
    field('headline').oninput=e=>get('.sample strong').textContent=e.target.value;
    field('description').oninput=e=>get('.sample p').textContent=e.target.value;
    field('cta').oninput=e=>{link.textContent=e.target.value;link.hidden=!link.textContent;};
    field('target').oninput=e=>{
        try{const u=new URL(e.target.value,location.origin);link.href=u.protocol==='https:'||u.origin===location.origin?u.href:'#';}
        catch{link.href='#';}
    };
    field('photo').oninput=()=>{
        file.value='';file.setCustomValidity('');field('keep').value='';field('upload').value='';get('.crop').hidden=true;
        const url=field('photo').value.trim();
        image.src=url.startsWith('https://')?url:image.dataset.default;
        note.textContent=url?'Ảnh từ URL':'Ảnh mặc định chỉ dùng cho bìa chính. Banner phụ cần ảnh riêng.';
    };
    get('.clear-image').onclick=()=>{field('photo').value='';field('photo').oninput();};
    const original=get('.keep-original');
    original.parentElement.hidden=false;
    original.onchange=()=>file.onchange();
    get('.pick-photo').hidden=false;
    get('.pick-photo').onclick=()=>file.click();
    file.form.addEventListener('formdata',e=>{
        if(field('upload').value)e.formData.delete(file.name);
    });
    file.onchange=async()=>{
        if(!file.files.length)return;
        field('upload').value='';
        if(original.checked){
            const chosen=file.files[0];
            get('.crop').hidden=true;
            if(chosen.size>350000){
                note.textContent='Ảnh vượt 350 KB. Bỏ chọn giữ ảnh gốc để nén.';
                file.setCustomValidity(note.textContent);return;
            }
            file.setCustomValidity('');
            image.src=URL.createObjectURL(chosen);
            note.textContent='Ảnh gốc · '+chosen.size+' byte';
            return;
        }
        file.setCustomValidity('Chờ xử lý ảnh.');
        try{
            const chosen=file.files[0];
            const bitmap=await createImageBitmap(chosen);
            if(chosen!==file.files[0]||original.checked)return;
            const canvas=document.createElement('canvas');
            canvas.width=1000;canvas.height=500;
            const crop=()=>{
                const scale=Math.max(1000/bitmap.width,500/bitmap.height)*Number(zoom.value);
                const w=1000/scale,h=500/scale;
                canvas.getContext('2d').drawImage(bitmap,(bitmap.width-w)/2,(bitmap.height-h)/2,w,h,0,0,1000,500);
                const data=canvas.toDataURL('image/webp',.72);
                if(data.length>86000||!data.startsWith('data:image/webp'))throw Error();
                image.src=data;field('upload').value=data;field('photo').value='';
                get('.upload-draft').hidden=false;note.textContent='Ảnh đã cắt · 1000 × 500';file.setCustomValidity('');
            };
            get('.crop').hidden=false;zoom.value=1;
            zoom.oninput=()=>{try{crop();}catch{file.setCustomValidity('Chọn ảnh nhỏ hơn.');}};
            crop();
        }catch{
            field('upload').value='';
            get('.crop').hidden=true;
            if(file.files[0]?.size<=350000){
                image.src=URL.createObjectURL(file.files[0]);
                file.setCustomValidity('');note.textContent='Dùng tệp gốc, không cắt ảnh.';
            }else{note.textContent='Chọn ảnh dưới 350 KB hoặc dùng URL HTTPS.';file.setCustomValidity(note.textContent);}
        }
    };
});
const logoFile=document.querySelector('#logo-file');
if(logoFile){
    const form=logoFile.form, preview=document.querySelector('#logo-preview');
    const show=src=>{
        preview.hidden=!src;
        if(src)preview.src=src;
        else preview.removeAttribute('src');
    };
    form.elements.logo.oninput=e=>{
        logoFile.value='';logoFile.setCustomValidity('');
        form.elements.keep_logo.value=form.elements.logo_upload.value='';
        show(e.target.value.startsWith('https://')?e.target.value:'');
    };
    document.querySelector('#reset-logo').onclick=()=>{
        form.elements.logo.value='';form.elements.logo.dispatchEvent(new Event('input'));
    };
    logoFile.onchange=async()=>{
        const file=logoFile.files[0];
        if(!file)return;
        logoFile.setCustomValidity('Chờ xử lý logo.');
        try{
            const bitmap=await createImageBitmap(file);
            if(logoFile.files[0]!==file)return;
            const canvas=document.createElement('canvas');
            const scale=Math.min(1,480/bitmap.width,240/bitmap.height);
            canvas.width=Math.max(1,Math.round(bitmap.width*scale));
            canvas.height=Math.max(1,Math.round(bitmap.height*scale));
            canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
            bitmap.close();
            const data=canvas.toDataURL('image/webp',.85);
            if(!data.startsWith('data:image/webp')||data.length>86000)throw Error();
            form.elements.logo_upload.value=data;form.elements.logo.value='';
            show(data);logoFile.setCustomValidity('');
        }catch{logoFile.setCustomValidity('Chọn logo PNG, JPEG hoặc WebP nhỏ hơn.');logoFile.reportValidity();}
    };
}
const productFile=document.querySelector('input[name=product_file]');
if(productFile){
    const preview=document.querySelector('#item-preview');
    const url=productFile.form.elements.photo;
    const refreshPreview=()=>{
        const file=productFile.files[0];
        productFile.setCustomValidity(file?.size>350000?'Ảnh tối đa 350 KB.':'');
        const src=file?URL.createObjectURL(file):(url?.value.startsWith('https://')?url.value:'');
        preview.hidden=!src;
        if(src)preview.src=src;
    };
    productFile.onchange=refreshPreview;
    if(url)url.oninput=refreshPreview;
}

// Only refresh an idle storefront. Never interrupt a form, open dialog or checkout.
const home=document.querySelector('.discover[data-revision]');
if(home){
    let edited=false,busy=false;
    document.addEventListener('input',()=>{edited=true;});
    const idle=()=>!document.hidden&&!edited&&!document.querySelector('dialog[open],input:focus,textarea:focus,select:focus');
    const refresh=async()=>{
        if(busy||!idle())return;
        busy=true;
        try{
            const response=await fetch('/?public_revision=1',{cache:'no-store'});
            if(!response.ok)return;
            const data=await response.json();
            if(Number.isInteger(data.revision)&&data.revision>Number(home.dataset.revision)&&idle())location.reload();
        }catch{/* Keep the current page when offline. */}
        finally{busy=false;}
    };
    document.addEventListener('visibilitychange',refresh);
    setInterval(refresh,2500);
}
const publishConfig=document.querySelector('.config-preview [value=publish]');
if(publishConfig){
    document.querySelector('button[value=preview]').form.addEventListener('input',()=>{
        publishConfig.disabled=true;
        publishConfig.textContent='Xem trước lại để xuất bản';
    });
}

const editor=document.querySelector('.cover-editor');
if(editor){
    const fields=editor.closest('form').elements;
    const preview=editor.querySelector('#cover-preview');
    const original=document.querySelector('#item-preview');
    const saved=preview.dataset.custom?preview.getAttribute("src"):null;
    const savedUrl=fields.cover_url.value;
    const status=editor.querySelector('[role=status]');
    let uploaded='';
    function renderCover(){
        const reset=fields.reset_cover.checked;
        const chosen=uploaded||fields.cover_url.value.trim()||(!savedUrl&&saved?.startsWith('data:')?saved:'');
        const src=(!reset&&chosen)||(!original.hidden&&original.src);
        preview.hidden=!src;
        if(src&&preview.getAttribute('src')!==src)preview.src=src;
        preview.parentElement.className='tile-media crop-'+(reset?'center':fields.cover_position.value);
        editor.querySelector('.tile-caption').textContent=reset?'':fields.cover_vi.value;
    }
    fields.cover_file.onchange=()=>{
        if(uploaded)URL.revokeObjectURL(uploaded);
        const file=fields.cover_file.files[0];
        fields.cover_file.setCustomValidity(file?.size>350000?'Ảnh tối đa 350 KB.':'');
        uploaded=file?URL.createObjectURL(file):'';
        renderCover();
    };
    editor.addEventListener('input',renderCover);
    new MutationObserver(renderCover).observe(original,{attributes:true,attributeFilter:['src','hidden']});
    preview.onerror=()=>status.textContent='Không tải được ảnh bìa. Hãy kiểm tra ảnh.';
    // Preserve supplier text for translation and unrelated edits without showing it in the form.
    const originals=new Map();
    const productForm=editor.closest('form');
    for(const name of ['title','description','variants','cover_vi','shop','origin','moq']){
        const input=fields[name];
        if(!input||!/[\p{Script=Han}]/u.test(input.value))continue;
        originals.set(name,input.value);
        input.value='';
        input.placeholder='Cần dịch · bỏ trống để giữ nguyên';
        input.required=false;
        input.addEventListener('input',()=>originals.delete(name),{once:true});
    }
    productForm.addEventListener('formdata',event=>{
        for(const [name,value] of originals)event.formData.set(name,value);
    });
    const controls=editor.querySelectorAll('[data-ai]');
    const caption=editor.querySelector('#cover-zh');
    async function prepareImage(data){
        if(preview.hidden||!preview.src)throw Error('Hãy chọn ảnh sản phẩm hoặc ảnh bìa trước.');
        try{
            const response=await fetch(preview.src,{credentials:'omit',signal:AbortSignal.timeout(15000)});
            if(!response.ok)throw Error();
            data.set('image',await response.blob(),'product');
        }catch{throw Error('Không đọc được ảnh. Hãy tải tệp trực tiếp thay cho URL.');}
    }
    async function applyImage(src){
        const image=new Image();
        image.src=src;
        await image.decode();
        const canvas=document.createElement('canvas');
        canvas.width=image.width;canvas.height=image.height;
        canvas.getContext('2d').drawImage(image,0,0);
        for(const quality of [.9,.75,.55,.4]){
            const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));
            if(!blob||blob.size>350000)continue;
            const files=new DataTransfer();
            files.items.add(new File([blob],'mooz.webp',{type:blob.type}));
            fields.cover_file.files=files.files;
            fields.cover_url.value='';
            fields.reset_cover.checked=false;
            fields.cover_file.dispatchEvent(new Event('change'));
            return;
        }
        throw Error('Không thể nén bìa xuống 350 KB. Hãy thử ảnh khác.');
    }
    controls.forEach(button=>button.onclick=async()=>{
        const mode=button.dataset.ai;
        const data=new FormData();
        data.set('csrf',fields.csrf.value);
        data.set('action','ai');
        data.set('mode',mode);
        const terms=new Map([['收纳盒','Hộp đựng đồ'],['透明收纳盒','Hộp đựng trong suốt'],['防水','Chống nước'],['纯棉','Cotton nguyên chất'],['大容量','Dung tích lớn']]);
        const local=mode==='translate'&&terms.get(caption.value.trim());
        const form=editor.closest('form');
        const locked=[...form.querySelectorAll('input,textarea,select,button')].filter(x=>!x.disabled);
        locked.forEach(x=>x.disabled=true);
        status.textContent='Đang xử lý với AI…';
        try{
            if(mode==='translate'){
                for(const field of ['title','description','variants'])data.set(field,originals.get(field)??fields[field].value);
                data.set('caption',caption.value);
            }else await prepareImage(data);
            const res=await fetch('/admin/?p=products',{method:'POST',body:data,signal:AbortSignal.timeout(110000)});
            if(res.status===403)throw Error('Phiên đã hết hạn. Hãy đăng nhập lại.');
            if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Kiểm tra phiên đăng nhập và giới hạn tải lên.');
            const result=await res.json();
            if(!res.ok)throw Error(result.error||'AI không phản hồi.');
            if(mode==='translate'){
                for(const field of ['title','description','variants']){
                    originals.delete(field);
                    fields[field].value=result[field];
                }
                if(result.caption)originals.delete('cover_vi');
                caption.value='';
                if(result.caption)fields.cover_vi.value=result.caption;
                renderCover();
            }else await applyImage(result.image);
            status.textContent='Đã có gợi ý. Hãy kiểm tra và lưu sản phẩm để áp dụng.';
        }catch(error){
            if(local){originals.delete('cover_vi');fields.cover_vi.value=local;renderCover();}
            status.textContent=(local?'Chỉ dịch chú thích bằng từ điển. ':'')+
                (error.name==='TimeoutError'?'AI quá thời gian chờ.':error.message);
        }finally{locked.forEach(x=>x.disabled=false);}
    });

}

if(logoFile){
    const logo=document.querySelector('#logo-preview');
    const renderBrand=()=>{
        const failed=logo.complete&&!logo.naturalWidth&&!logo.hidden;
        document.querySelector('#wordmark').hidden=!logo.hidden&&!failed;
        document.querySelector('#logo-status').textContent=failed?'Ảnh không tải được. Kiểm tra lại URL.':'';
        if(failed)logo.hidden=true;
    };
    logo.addEventListener('load',renderBrand);
    logo.addEventListener('error',renderBrand);
    new MutationObserver(()=>{if(logo.hidden)document.querySelector('#wordmark').hidden=false;})
        .observe(logo,{attributes:true,attributeFilter:['hidden']});
    renderBrand();
}
const noticePreview=document.querySelector('#notice-preview');
if(noticePreview){
    const form=noticePreview.closest('form');
    form.addEventListener('input',()=>{
        noticePreview.textContent=form.elements.announcement_enabled.checked?
            form.elements.announcement.value.trim()||noticePreview.dataset.default:'Đã tắt thông báo';
    });
}

document.addEventListener('submit',event=>{
    const button=event.submitter;
    if(!button||event.defaultPrevented||event.target.method!=='post')return;
    if(button.hasAttribute('aria-busy')){event.preventDefault();return;}
    button.setAttribute('aria-busy','true');
});
window.addEventListener('pageshow',()=>document.querySelectorAll('button[aria-busy]').forEach(b=>b.removeAttribute('aria-busy')));

updateSlideButtons();
document.querySelectorAll('.zoom-photo').forEach(link=>{
    link.onclick=event=>{
        event.preventDefault();
        const modal=document.createElement('dialog');
        const close=document.createElement('button');
        close.type='button';
        close.textContent='Đóng ảnh';
        close.onclick=()=>modal.close();
        modal.onclose=()=>modal.remove();
        modal.className='photo-dialog';
        modal.setAttribute('aria-label','Ảnh sản phẩm');
        const controls=document.createElement('div');
        const frame=document.createElement('div');
        frame.className='photo-frame';
        frame.tabIndex=0;
        const photo=link.querySelector('img').cloneNode();
        const status=document.createElement('span');
        status.setAttribute('role','status');
        const control=(label,action)=>{
            const b=document.createElement('button');
            b.type='button';
            b.textContent=label;
            b.onclick=action;
            controls.append(b);
            return b;
        };
        const zoom=control('Phóng lớn',()=>{
            const enlarged=frame.classList.toggle('enlarged');
            zoom.textContent=enlarged?'Vừa khung':'Phóng lớn';
            frame.scrollTo(0,0);
        });
        // Only navigate approved images already rendered in this product.
        const gallery=link.closest('.detail');
        const slides=[...new Map(Array.from(gallery?.querySelectorAll('.zoom-photo img')||[],i=>[i.src,i])).values()];
        photo.loading='eager';
        if(slides.length>1){
            let index=slides.findIndex(i=>i.src===photo.src);
            let start;
            const position=()=>{status.textContent=(index+1)+' / '+slides.length;};
            const move=step=>{
                if(frame.classList.contains('enlarged'))zoom.click();
                index=(index+step+slides.length)%slides.length;
                photo.hidden=false;
                zoom.disabled=false;
                photo.alt=slides[index].alt;
                photo.src=slides[index].src;
                frame.scrollTo(0,0);
                position();
            };
            control('Ảnh trước',()=>move(-1));
            control('Ảnh sau',()=>move(1));
            position();
            modal.addEventListener('keydown',e=>{
                if(frame.classList.contains('enlarged'))return;
                if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
                    e.preventDefault();
                    move(e.key==='ArrowLeft'?-1:1);
                }
            });
            photo.draggable=false;
            frame.addEventListener('pointerdown',e=>{
                start=null;
                if(!e.isPrimary||e.button!==0||frame.classList.contains('enlarged'))return;
                frame.setPointerCapture(e.pointerId);
                start=e;
            });
            frame.addEventListener('pointercancel',()=>{start=null;});
            frame.addEventListener('pointerup',e=>{
                if(!start||start.pointerId!==e.pointerId)return;
                const dx=e.clientX-start.clientX, dy=e.clientY-start.clientY;
                start=null;
                if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*2)move(dx<0?1:-1);
            });
        }
        photo.onerror=()=>{
            photo.hidden=true;
            zoom.disabled=true;
            status.textContent='Ảnh không tải được.';
        };
        frame.append(photo);
        controls.append(close);
        modal.append(controls,status,frame);
        document.body.append(modal);
        modal.showModal();
    };
});

// Describe the existing server action. Never change the selected operation or submitted values.
document.querySelectorAll('.ops select[name="op"]').forEach(select => {
    const note = select.form.querySelector('.op-note');
    if (!note) return;
    const guidance = {
        note: 'Ghi chú chỉ hiện trong lịch sử nội bộ.',
        contact: 'Nội dung ghi chú sẽ gửi vào chat của khách kèm mã đơn. Không gửi qua Zalo.',
        confirm_shipping: 'Kiểm tra phí Trung → Việt và phí giao đến khách. Sau xác nhận, khách thấy tổng tiền mới.',
        edit: 'Nhập lý do bắt buộc vào Ghi chú. Kiểm tra cả hai chặng và khoản điều chỉnh. Tổng đơn và số tiền đợt đầu sẽ được tính lại.',
        cancel: 'Hủy vĩnh viễn và hoàn các mẫu có chứng từ xuất kho. Không tự hoàn tiền.',
        reject: 'Từ chối vĩnh viễn và hoàn các mẫu có chứng từ xuất kho. Ghi chú chỉ dành cho shop.',
        deposit: 'Chỉ ghi nhận cọc mô phỏng. Không thu tiền thật.',
        full: 'Chỉ ghi nhận đủ tiền mô phỏng. Không thu tiền thật.'
    };
    const confirmed=select.closest('.ops').dataset.shippingConfirmed==='1';
    if(confirmed)guidance.confirm_shipping='Phí đã xác nhận. Khi sửa một trong hai chặng, bắt buộc ghi lý do nội bộ. Tổng tiền và đợt đầu sẽ được cập nhật.';
    const showHint = () => {
        note.textContent = guidance[select.value] || select.selectedOptions[0].textContent;
        const memo=select.form.elements.namedItem('memo');
        if(memo)memo.required=select.value==='edit'||(confirmed&&select.value==='confirm_shipping');
    };
    select.addEventListener('change', showHint);
    showHint();
});

// Read the draft only. No submit, no external URL requests, no price recalculation.
document.querySelectorAll('.review-sheet').forEach(sheet=>{
    const form=sheet.closest('form');
    const content=sheet.querySelector('.review-content');
    const render=()=>{
        if(!sheet.open)return;
        const fields=form.elements;
        const list=document.createElement('dl');
        list.className='bill';
        for(const [key,label] of Object.entries({
            title:'Tên',price:'Giá CNY',variants:'Phân loại',moq:'MOQ',shop:'Shop',
            origin:'Nơi gửi',freight:'Ship nội địa tham khảo',hours:'Thời hạn (giờ)',description:'Mô tả'
        })){
            if(!fields[key])continue;
            const term=document.createElement('dt'),value=document.createElement('dd');
            term.textContent=label;
            value.textContent=fields[key].value.trim()||'Chưa nhập';
            list.append(term,value);
        }
        content.replaceChildren(list);
    };
    sheet.addEventListener('toggle',render);
    form.addEventListener('input',render);
    form.addEventListener('change',render);
});

// Preview only files the editor selects for the public detail gallery.
document.querySelectorAll('#product-editor input[type=file][name^="gallery_"]').forEach(input=>{
    let pending;
    const box=document.createElement('figure');
    box.className='gallery-review';
    box.hidden=true;
    const photo=new Image();
    photo.alt='Ảnh chi tiết vừa chọn';
    const note=document.createElement('figcaption');
    note.setAttribute('role','status');
    box.append(photo,note);
    input.after(box);
    function clearPreview(){
        if(pending)URL.revokeObjectURL(pending);
        pending=null;
        photo.removeAttribute('src');
        box.hidden=true;
    }
    input.form.addEventListener('reset',clearPreview);
    input.addEventListener('change',()=>{
        clearPreview();
        const file=input.files[0];
        if(!file)return;
        box.hidden=false;
        photo.hidden=true;
        note.textContent='Đang đọc ảnh…';
        pending=URL.createObjectURL(file);
        photo.onload=()=>{
            photo.hidden=false;
            note.textContent=file.name+' · '+photo.naturalWidth+' × '+photo.naturalHeight+' px · Chưa lưu';
        };
        photo.onerror=()=>{
            photo.hidden=true;
            note.textContent='Không đọc được ảnh. Chọn tệp khác.';
        };
        photo.src=pending;
    });
});

// Read the same authorised Admin markup as the BG list. Never try a fallback URL.
(()=>{
    const panel=document.querySelector('#bg-status');
    if(!panel)return;
    const reveal=()=>{
        const target=location.hash==='#operations'?document.getElementById('operations'):
            location.hash==='#bg-status'?panel:null;
        if(!target)return;
        target.open=true;
        target.scrollIntoView({block:'start'});
    };
    reveal();
    window.addEventListener('hashchange',reveal);
    const historyFilter=document.querySelector('#operations input[name=history]');
    if(historyFilter?.value){
        const clear=document.createElement('a');
        clear.href='?p=inventory#operations';
        clear.textContent='Xóa bộ lọc lịch sử';
        clear.className='link-action';
        historyFilter.form.append(clear);
    }
    const links=[...panel.querySelectorAll('p a[href^="?p=links&q=BG-"]')];
    if(!links.length)return;
    const check=document.createElement('button'), summary=document.createElement('output');
    check.type='button';
    check.textContent='Kiểm tra ảnh hiển thị';
    summary.setAttribute('role','status');
    panel.querySelector('summary').after(check,summary);
    const download=document.createElement('button');
    download.type='button';
    download.hidden=true;
    download.textContent='Tải kết quả kiểm tra BG';
    const hint=document.createElement('p');
    hint.textContent='Kiểm tra chỉ mở ảnh. Nếu thiếu ảnh, đối chiếu nguồn rồi kiểm tra lại. Tệp JSON gồm mã BG, trạng thái, thông số ảnh và phiên bản, không chứa ảnh hay thông tin khách.';
    summary.after(download,hint);
    check.onclick=async()=>{
        check.disabled=true;
        download.hidden=true;
        panel.querySelectorAll('.bg-readout').forEach(row=>row.remove());
        const rows=[], seen=new Map();
        const report={host:location.hostname,version:document.querySelector('[data-version]')?.dataset.version,
            checkedAt:new Date().toISOString(),width:innerWidth,rows};
        let loaded=0, distinct=0;
        for(const link of links){
            summary.textContent='Đang mở ảnh '+(rows.length+1)+' / '+links.length;
            const row=document.createElement('span'), controller=new AbortController();
            row.className='bg-readout';
            link.parentNode.append(row);
            const repair=link.parentNode.querySelector('a[href^="?p=photo&request="]');
            const code=link.textContent.trim();
            const label=document.createElement("span");
            const entry={code,status:'Lỗi kết nối'};
            rows.push(entry);
            const timeout=setTimeout(()=>controller.abort(),15000);
            try{
                const res=await fetch(link.href,{mode:'same-origin',cache:'no-store',signal:controller.signal});
                entry.http=res.status;
                if(!res.ok){entry.status='HTTP '+res.status;continue;}
                const doc=document.createElement('template');
                doc.innerHTML=await res.text();
                const src=doc.content.querySelector('img[alt="Ảnh '+code+'"]')?.getAttribute('src');
                if(!src){
                    entry.status=doc.content.querySelector('[name=password]')?'Cần đăng nhập lại':'Không có ảnh trong thẻ '+code;
                    continue;
                }
                const img=new Image();
                img.alt=code;
                img.referrerPolicy='no-referrer';
                entry.status='Không đọc được ảnh gốc';
                img.src=src;
                await Promise.race([img.decode(),new Promise((_,reject)=>controller.signal.onabort=()=>reject())]);
                loaded++;
                row.prepend(img);
                entry.size=img.naturalWidth+' × '+img.naturalHeight;
                const local=src.startsWith('data:image/');
                let key=src;
                if(local && crypto.subtle && src.includes(';base64,')){
                    const bytes=Uint8Array.from(atob(src.split(',')[1]),c=>c.charCodeAt(0));
                    const digest=await crypto.subtle.digest('SHA-256',bytes);
                    key=entry.sha256=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
                }
                entry.status=local?'Ảnh lưu':'Ảnh ngoài, chưa đối chiếu tệp';
                if(seen.has(key)){
                    const first=seen.get(key);
                    entry.status='Trùng '+first.entry.code;
                    if(!first.duplicate){
                        first.entry.status='Trùng '+code;
                        first.label.textContent=first.entry.size+' · '+first.entry.status;
                        first.duplicate=true;
                    }
                }else{
                    if(local)distinct++;
                    seen.set(key,{entry,label});
                }
            }catch{
                if(controller.signal.aborted)entry.status='Quá thời gian tải';
            }finally{
                clearTimeout(timeout);
                label.textContent=(entry.size?entry.size+' · ':'Cần kiểm tra · ')+entry.status;
                row.append(label);
                if(repair && !entry.size){
                    const fix=document.createElement('a');
                    fix.href=repair.href;
                    fix.textContent='Kiểm tra nguồn '+code;
                    fix.className='link-action';
                    row.append(fix);
                }
            }
        }
        const review=rows.filter(item=>item.status!=='Ảnh lưu').length;
        summary.textContent='Mở được '+loaded+'/'+rows.length+' · Ảnh nhúng khác nhau '+distinct+' · Cần kiểm tra '+review;
        download.onclick=()=>{
            const file=new Blob([JSON.stringify(report,null,2)],{type:'application/json'});
            const a=document.createElement('a');
            a.href=URL.createObjectURL(file);
            a.download='mooz-bg.json';
            a.click();
            setTimeout(()=>URL.revokeObjectURL(a.href),30000);
        };
        download.hidden=false;
        check.disabled=false;
    };
})();

// Display draft values only. The server remains responsible for totals and validation.
document.querySelectorAll('form input[name="action"][value="confirm_bg_fees"]').forEach(action=>{
    const form=action.form;
    const fields=[['shop_fee','Phí shop riêng'],['china','Trung → Việt'],['local_fee','Kho → khách']];
    if(!form || fields.some(([name])=>!form.elements.namedItem(name)))return;
    const panel=document.createElement('section');
    panel.className='fee-draft';
    panel.setAttribute('aria-live','polite');
    panel.hidden=true;
    form.querySelector('button').before(panel);
    const amount=value=>/^\d+$/.test(value)?Number(value).toLocaleString('vi-VN')+' ₫':'Kiểm tra lại';
    function refresh(){
        const heading=document.createElement('strong');
        heading.textContent='Thay đổi chưa lưu';
        const list=document.createElement('dl');
        for(const [name,label] of fields){
            const field=form.elements.namedItem(name);
            if(field.defaultValue===field.value)continue;
            const term=document.createElement('dt'),value=document.createElement('dd');
            term.textContent=label;
            value.textContent=amount(field.defaultValue)+' → '+amount(field.value);
            list.append(term,value);
        }
        panel.replaceChildren(heading,list);
        panel.hidden=!list.childElementCount;
    }
    form.addEventListener('input',refresh);
    form.addEventListener('reset',()=>requestAnimationFrame(refresh));
    refresh();
});

// Keep the displayed bill tied to the quantities and variants saved on the server.
if (plan) {
    const edits = [...document.querySelectorAll('.cart-edit [name=quantity],.cart-edit [name=variant]')];
    const commit = plan.form.querySelector('[name=confirm_order]');
    const blocked = commit.disabled;
    const hint = document.createElement('p');
    hint.className = 'pending-edit';
    hint.setAttribute('role','status');
    commit.before(hint);
    const checkEdits = () => {
        const dirty = edits.some(field => field.tagName === 'SELECT'
            ? !field.selectedOptions[0]?.defaultSelected
            : field.value !== field.defaultValue);
        commit.disabled = blocked || dirty;
        hint.hidden = !dirty;
        hint.textContent = dirty ? 'Bấm Cập nhật giỏ để tính lại tổng trước khi chốt đơn.' : '';
    };
    edits.forEach(field => field.addEventListener('input',checkEdits));
    checkEdits();
    plan.form.querySelector('[aria-invalid=true]')?.focus();
}

// Each option carries the server's remaining allowance, including other cart lines.
document.querySelectorAll('select[name=variant]').forEach(select => {
    const input = select.form.querySelector('[name=qty],[name=quantity]');
    const status = select.form.querySelector('.stock-status');
    if (!input) return;
    function refreshLimit() {
        const cap = select.selectedOptions[0]?.dataset.cap;
        if (cap === undefined) return;
        input.max = cap;
        input.setCustomValidity('');
        if (status) status.textContent = 'Có thể thêm tối đa ' + cap + ' sau khi trừ số trong giỏ.';
    }
    select.addEventListener('change',refreshLimit);
    input.addEventListener('invalid',()=>{
        if(input.validity.rangeOverflow) input.setCustomValidity('Vượt tồn kho. Tối đa '+input.max+' cho mẫu này.');
    });
    input.addEventListener('input',()=>input.setCustomValidity(''));
    refreshLimit();
});

// Use the server's countdown. Keep edits on screen if a campaign rolls over.
const transitions = [...document.querySelectorAll('[data-sale-seconds]')]
    .map(node=>Number(node.dataset.saleSeconds)).filter(delay=>delay>=0);
if (transitions.length) {
    const deadline = Date.now()+Math.min(...transitions)*1000;
    let edited = false;
    document.addEventListener('input',()=>{edited=true});
    function checkCampaign() {
        const remaining = deadline-Date.now();
        if (remaining>0) return setTimeout(checkCampaign,Math.min(remaining,3600000));
        if (!edited && !document.querySelector('dialog[open]') && !plan) {
            location.reload();
            return;
        }
        const note = document.createElement('p');
        note.className = 'pending-edit';
        note.setAttribute('role','alert');
        note.textContent = 'Lịch Flash Sale đã thay đổi. Kiểm tra lại giá trước khi đặt hàng. ';
        const link = document.createElement('a');
        link.href = location.href;
        link.textContent = 'Cập nhật giá';
        note.append(link);
        (plan?.form || document.querySelector('dialog[open],.purchase,main')).prepend(note);
    }
    checkCampaign();
}
