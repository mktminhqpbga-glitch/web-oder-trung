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
document.querySelectorAll('.quick').forEach(trigger => {
    const dialog = trigger.nextElementSibling;
    if (!dialog.showModal) return;
    trigger.hidden = false;
    trigger.onclick = () => dialog.showModal();
    dialog.querySelector('button').onclick = () => dialog.close();
});
document.querySelectorAll('.store form').forEach(form => {
    if (form.elements.namedItem('action')?.value !== 'add') return;
    const notice = document.createElement('p');
    notice.setAttribute('role', 'status');
    notice.hidden = true;
    form.append(notice);
    let timer;
    form.onsubmit = async event => {
        event.preventDefault();
        const submit = form.querySelector('button');
        if (submit.disabled) return;
        submit.disabled = true;
        clearTimeout(timer);
        try {
            const response = await fetch(window.location.href, {
                method: 'POST', body: new FormData(form), headers: {Accept: 'application/json'}
            });
            const {count} = await response.json();
            document.querySelector('.bag b').textContent = count;
            notice.textContent = 'Đã thêm vào giỏ hàng.';
            timer = setTimeout(() => notice.hidden = true, 3000);
        } catch {
            notice.textContent = 'Chưa xác nhận được. Kiểm tra giỏ hàng và số lượng trước khi thử lại.';
        } finally {
            notice.hidden = false;
            submit.disabled = false;
        }
    };
});
const menu = document.querySelector('.toggle');
if (menu) {
    menu.hidden = false;
    menu.onclick = () => menu.setAttribute('aria-expanded', menu.getAttribute('aria-expanded') !== 'true');
}

// Handle both cached failures and images still loading at DOMContentLoaded.
document.querySelectorAll('main img').forEach(image => {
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
