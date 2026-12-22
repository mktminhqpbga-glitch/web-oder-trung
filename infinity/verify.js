(async () => {
    const status = document.getElementById('guard-status');
    try {
        const probe = async name => {
            const res = await fetch(status.dataset.path + name + '?v=' + Date.now(), {
                cache:'no-store', redirect:'error', signal:AbortSignal.timeout(10000)
            });
            if (res.status !== 403) throw Error();
            const marker = (await res.text()).trim();
            if (!/^mooz-[a-f0-9]{32}$/.test(marker)) throw Error();
            return marker;
        };
        const results = await Promise.all(['check.txt','check.sqlite','check.sqlite-journal'].map(probe));
        if (new Set(results).size !== 1) throw Error();
        document.querySelector('[name=guard_token]').value = results[0];
        document.getElementById('setup-fields').disabled = false;
        status.textContent = 'Đã xác minh bảo vệ thư mục. Hãy tạo quản trị viên.';
    } catch {
        status.textContent = 'Hosting chưa xác nhận chặn tải dữ liệu. Chưa tạo database. Kiểm tra hỗ trợ .htaccess hoặc dùng MySQL.';
    }
})();
