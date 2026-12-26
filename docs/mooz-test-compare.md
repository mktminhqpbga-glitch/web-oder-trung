# Kiểm kê MooZ PHP 1.8.13 và mooz-test

Đối chiếu mã ở [mooz-test 0ce8aaa](https://github.com/mktminhqpbga-glitch/mooz-test/tree/0ce8aaa834116960b36262a34bf487dfbd2f4eac) với gói PHP InfinityFree trong infinity/. Cột kết quả áp dụng cho gói PHP. “Có” kèm tên kiểm thử là kết quả trên máy thử. Với phần chưa có, đây là rà soát mã nguồn theo nhóm nghiệp vụ, chưa chạy toàn bộ nút của mooz-test.

| Ưu tiên và nghiệp vụ | Bằng chứng mooz-test | Kết quả PHP 1.8.13 và bằng chứng |
|---|---|---|
| P0 · Tách dữ liệu khách, xác nhận đơn | app/quotes.php qAction | Hai phiên độc lập, BG theo link hoặc từ khóa, chống chốt lặp. php_flow185, php_pilot186. |
| P0 · Tách phí, cọc và trả đủ | app/quotes.php qTotals, app/quote-ui.php qBill | Tách tiền hàng và phí làm tròn mỗi món, hai chặng ship, cọc làm tròn lên. Khoản mô phỏng tách riêng. php_pilot186. |
| P0 · Tìm link, tên sản phẩm | app/quotes.php qUrl, qMatch | Tìm tối đa 30 hàng công khai mỗi lượt tìm báo giá. php_release171. |
| P0 · Tìm theo tên shop, tags và link mobile tương đương | app/quotes.php dòng 23–37 | Tên shop, trường tags, mô tả và mã nguồn tương đương trên mobile. php_pilot186. |
| P0 · Shop, nơi gửi, MOQ, ship nội địa | app/quotes.php qSave, app/quote-ui.php qCard | Admin nhập tay, lưu nháp, duyệt, sửa. Không tự lấy 1688. Xác nhận shop theo phiên bản. Ship nguồn chỉ tham khảo. php_distinct189. |
| P0 · Bắt buộc số lượng tối thiểu | app/quote-ui.php dòng 34, app/quotes.php qQuantity | Có · MOQ sản phẩm áp dụng riêng cho từng phân loại khi thêm, sửa giỏ và chốt đơn, tests/php_release181.py |
| P0 · Ảnh và liên hệ báo giá | app/quotes.php qSave, qAction | Ảnh riêng theo BG, Zalo mô phỏng lưu yêu cầu và thông tin tại thời điểm chọn. php_distinct189, php_clip189, php_release183. |
| P0 · Nội dung có lịch sử và hoàn tác | app/quote-profile.php qpChange | 30 thao tác gần nhất mỗi mục, tối đa 5 bộ banner và 100 sự kiện chung có bộ lọc. php_sections175. |
| P1 · Banner, logo và bố cục | app/home-layout.php, admin/views/home-layout-list.php | Có 3 vị trí, logo, xem trước và sắp xếp. Chưa có trình bố cục toàn trang. tests/php_release170.py và php_release171.py |
| P1 · Đơn, thanh toán, ghi chú và lịch sử | app/order-workflow.php workflow_history | Sáu bước, sửa phí, lịch sử riêng, ghi nhận mô phỏng. php_flow185. |
| P1 · Sửa nhiều đơn, in hàng loạt, nhãn | admin/bulk-order-edit.php, batch-print.php, packing-labels.php | Chưa đạt · chỉ in và xuất từng đơn ở modules/forms.php và verify.js |
| P1 · Kiểm hàng, đổi trả, hoàn cọc | app/postpurchase.php postpurchase_exchange_request, app/exchanges.php | Chưa có vòng xét duyệt đầy đủ trong bản PHP. QR thử thanh toán không dùng làm nhãn kiện |
| P1 · Sao lưu tự động, phục hồi dữ liệu | app/backup-automation.php backup_schedule_config | Chưa có · updater.php quay lại mã, vẫn cần sao lưu dữ liệu riêng |
| P1 · Cập nhật từ GitHub | app/github_updater.php | Có · updater.php, tests/php_updates.py |
| P1 · Đăng nhập hai lớp | admin/login-2fa.php | Chưa có · actions.php dùng mật khẩu và giới hạn lần thử |
| P2 · CRM, báo cáo ngày | admin/modules/customers-data.php, app/analytics.php | Chưa đạt · chỉ có thống kê và tìm đơn trong views.php |
| P2 · Đối soát vận chuyển | app/shipping-reconciliation.php | Chưa có · hiện cấu hình hai khoản ship |
| P2 · Nhập catalog, AI ảnh và mô tả | app/product_importer.php, admin/views/ai-product-image.php, app/ai-description.php | Cấu hình AI trong Admin, dịch và sửa bìa · tests/php_release180.py dùng máy chủ thử, chưa xác minh AI thật |
| P2 · Telegram, chủ đề, giám sát | app/telegram.php, app/ui-theme.php, app/observability.php | Chưa có các tích hợp này trong gói PHP |
| P1 · Mobile 390px | assets/storefront/mobile-shell.css | Chạm ở 390 px và hồi quy desktop. php_pilot186, php_ui184. Chưa thử điện thoại vật lý. |

[Bảng đối chiếu chi tiết, phạm vi thương mại và bằng chứng 1.8.8](evidence/php-188/report.md)

## Kiểm chứng lịch sử 1.7.3

Chạy `python3 tests/compare_mooz.py ../mooz-test` để xác định vị trí mã tham chiếu của 20 dòng trên. [Kết quả đối chiếu](evidence/mooz-173.txt). Phép kiểm tra này xác nhận tệp và hàm tại commit đã ghim. Kết quả hành vi ở bản PHP được ghi riêng trong [log thử](evidence/php-173.txt).

- Nội dung và banner được thử trong hai ngữ cảnh trình duyệt. Sau khi shop xuất bản hoặc quay lại, trang chủ khách đang mở kiểm tra phiên bản 10 giây một lần khi rảnh. Có kiểm thử tách nháp giữa hai mục.
- `tests/php_release173.py` so sánh từng byte ảnh gốc với ảnh khách nhận. Kiểm tra riêng cập nhật ảnh sau khi gửi báo giá, khách khác bị chặn, đổi giá làm mất hiệu lực báo cũ. Dữ liệu thử không xác thực nhà cung cấp thực tế.
- Tại thời điểm 1.7.3 còn thiếu so với luồng báo giá mooz-test gồm tìm theo shop và tag, chuẩn hóa link mobile và đặt MOQ khác nhau giữa các SKU. Các mục chưa đạt khác trong bảng vẫn mở.

## Trang quản trị 1.8.3

Vào /admin/?p=inventory để lọc theo mức ưu tiên và mở mã tham chiếu của từng nhóm. Tệp tests/php_release174.py kiểm tra số dòng, quyền truy cập, cấu hình và bổ sung ảnh riêng theo BG.

Bảng có 8 mục P0, 8 mục P1 và 4 mục P2. Dữ liệu hiện tại được đếm riêng trong Admin. Kiểm tra ảnh, tìm kiếm, kiểm kê và lịch sử logo bằng tests/php_release181.py và tests/php_logo182.py.

Bản 1.8.3 chỉ đối chiếu mã hàng trong một số URL di động để tìm ảnh công khai. Quy tắc tìm báo giá và xác nhận giá vẫn riêng. Xem tests/php_release183.py.
