# Kiểm kê MooZ PHP 1.7.2 và mooz-test

Đối chiếu mã ở [mooz-test 0ce8aaa](https://github.com/mktminhqpbga-glitch/mooz-test/tree/0ce8aaa834116960b36262a34bf487dfbd2f4eac) với gói PHP InfinityFree trong infinity/. Cột kết quả áp dụng cho gói PHP. “Có” kèm tên kiểm thử là kết quả trên máy thử. Với phần chưa có, đây là rà soát mã nguồn theo nhóm nghiệp vụ, chưa chạy toàn bộ nút của mooz-test.

| Ưu tiên và nghiệp vụ | Bằng chứng mooz-test | Kết quả PHP 1.7.2 và bằng chứng |
|---|---|---|
| P0 · Tách dữ liệu khách, xác nhận đơn | app/quotes.php qAction | Có · tests/php_release170.py thử 2 tài khoản, mã đơn, chat, gửi lặp |
| P0 · Tách phí, cọc và trả đủ | app/quotes.php qTotals, app/quote-ui.php qBill | Có · tests/php_release170.py, php_release171.py |
| P0 · Tìm link, tên sản phẩm | app/quotes.php qUrl, qMatch | Có · modules/forms.php quoteSearch, tests/php_release171.py |
| P0 · Tìm theo tên shop, tags và link mobile tương đương | app/quotes.php dòng 23–37 | Chưa đạt đầy đủ · tìm chính theo tiêu đề và URL, helpers.php source |
| P0 · Shop, nơi gửi, MOQ, ship nội địa | app/quotes.php qSave, app/quote-ui.php qCard | Có · nhập tay trong views.php, tests/php_release172.py. Chưa có nguồn lấy tự động từ 1688 ở hai luồng này |
| P0 · Bắt buộc số lượng tối thiểu | app/quote-ui.php dòng 34, app/quotes.php qQuantity | Chưa đạt · MOQ hiện là mô tả tham khảo, cần quy tắc theo từng phân loại |
| P0 · Ảnh và liên hệ báo giá | app/quotes.php qSave, qAction | Có · URL hoặc file, chat Zalo giả lập. tests/php_release170.py và php_release172.py |
| P0 · Nội dung có lịch sử và hoàn tác | app/quote-profile.php qpChange | Có · modules/editor.php. 20 thao tác và một bản quay lại mỗi mục. mooz-test giữ 30 mục. tests/php_release172.py |
| P1 · Banner, logo và bố cục | app/home-layout.php, admin/views/home-layout-list.php | Có 3 vị trí, logo, xem trước và sắp xếp. Chưa có trình bố cục toàn trang. tests/php_release170.py và php_release171.py |
| P1 · Đơn, thanh toán, ghi chú và lịch sử | app/order-workflow.php workflow_history | Có · modules/operations.php, tests/php_release170.py |
| P1 · Sửa nhiều đơn, in hàng loạt, nhãn | admin/bulk-order-edit.php, batch-print.php, packing-labels.php | Chưa đạt · chỉ in và xuất từng đơn ở modules/forms.php và verify.js |
| P1 · Kiểm hàng, đổi trả, hoàn cọc | app/postpurchase.php postpurchase_exchange_request, app/exchanges.php | Chưa có vòng xét duyệt đầy đủ trong bản PHP. QR thử thanh toán không dùng làm nhãn kiện |
| P1 · Sao lưu tự động, phục hồi dữ liệu | app/backup-automation.php backup_schedule_config | Chưa có · updater.php quay lại mã, vẫn cần sao lưu dữ liệu riêng |
| P1 · Cập nhật từ GitHub | app/github_updater.php | Có · updater.php, tests/php_updates.py |
| P1 · Đăng nhập hai lớp | admin/login-2fa.php | Chưa có · actions.php dùng mật khẩu và giới hạn lần thử |
| P2 · CRM, báo cáo ngày | admin/modules/customers-data.php, app/analytics.php | Chưa đạt · chỉ có thống kê và tìm đơn trong views.php |
| P2 · Đối soát vận chuyển | app/shipping-reconciliation.php | Chưa có · hiện cấu hình hai khoản ship |
| P2 · Nhập catalog, AI ảnh và mô tả | app/product_importer.php, admin/views/ai-product-image.php, app/ai-description.php | Chưa có trong PHP · nhập tay, không suy diễn ảnh hay giá |
| P2 · Telegram, chủ đề, giám sát | app/telegram.php, app/ui-theme.php, app/observability.php | Chưa có các tích hợp này trong gói PHP |
