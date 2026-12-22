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
    const dialog = form.closest('dialog');
    (dialog || document.body).append(notice);
    let timer;
    form.onsubmit = async event => {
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
                const {count} = await timedRequest(location.href, {
                    method:'POST', body, headers:{Accept:'application/json'}
                }, r => r.json(), 6500);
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
root.querySelectorAll('main img').forEach(image => {
    if (!image.complete && image.matches('.cover,.showcase img')) {
        image.classList.add('loading');
        image.addEventListener('load', () => image.classList.remove('loading'), {once:true});
    }
    const fallback = () => {
        if (!image.isConnected) return;
        if (image.classList.contains('cover') && !image.dataset.retry) {
            image.dataset.retry = '1';
            image.src = new URL('hero.webp', document.querySelector('link[rel=stylesheet]').href).href;
            return;
        }
        const tile = image.closest('.showcase a');
        if (tile) {
            const row = tile.parentElement;
            tile.remove();
            if (!row.childElementCount) row.remove();
            return;
        }
        const note = document.createElement('div');
        note.className = 'placeholder missing';
        note.textContent = 'Ảnh chưa khả dụng';
        (image.closest('.detail > a') || image).replaceWith(note);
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
                if (!updated?.querySelector('.product')) continue;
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
