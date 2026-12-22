(() => {
    const status = document.getElementById('guard-status');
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
