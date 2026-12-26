# MooZ 1.8.13 · Luồng khách và Admin

Bản nền trắng xám c1ff496 (1.8.12), mã PHP và ZIP ac7cd0e. [Kết quả từng bài](results.txt) · [Kiểm kê P0](../../mooz-test-compare.md) · [Lỗi đường truyền](hosting.txt). Ảnh thành công đều từ Chromium thử nghiệm trên gói PHP cục bộ. Các trang bị chặn có ảnh lỗi riêng. Không có giao dịch hoặc dữ liệu khách thật trong bài thử.
Ma trận cuối đạt 22/22 lượt tích hợp (18 tập lệnh và 4 cấu hình bổ sung), 144/144 ca tính tiền, 0 lỗi, 0 bỏ qua. CRC và 13/13 tệp cập nhật khớp SHA-256. Các ca bị chặn trên Internet không tính vào số này. Lần thử giữa quá trình đã phát hiện việc chặn sửa phí sau xác nhận gây lỗi tương thích. Bản cuối giữ thao tác sửa phí và kiểm tra lại bằng php_host188.


| Luồng | Kiểm tra trên gói | Desktop | 390px | Đường dẫn hosting bị chặn |
|---|---|---|---|---|
| Tìm sản phẩm | Lọc nguồn, tìm tên, chi tiết, ảnh đúng byte, MOQ và chặn TEST | [Trang chủ](home-1366.png) · [Chi tiết](detail-1366.png) | [Trang chủ](home-390.png) · [Chi tiết](detail-390.png) | /, ?p=shop, ?q=Kẹp, ?group=1688, ?p=detail&id=2 |
| Báo giá | Dán link, Admin nhập tay, dịch và xác nhận, trả kết quả theo chủ BG | [Báo giá](quote-1366.png) · [Admin](admin-links-1366.png) | [Báo giá](quote-390.png) · [Admin](admin-links-390.png) | ?p=quotes, ?p=links, admin/?p=links |
| Giỏ | Hai dòng 4 và 3 gộp thành 7, ghi chú một lần, 19.292đ. Chặn sai mẫu, dưới MOQ, vượt 999, giá cũ và sửa dòng từ tab cũ | [Gộp](merged-1366.png) | [Gộp](merged-390.png) | ?p=cart |
| Ba lựa chọn | 144 ca tính tiền. Cọc, trả sau, trả đủ là ba lựa chọn trên cùng biểu mẫu chốt | [Chốt](checkout-1920.png) | [Chốt](checkout-390.png) | ?p=cart, ?p=orders |
| Tạo và tra đơn | Gửi lại không tạo đơn thứ hai, 6 trạng thái, tách tài khoản và phiên | [Đơn](orders-1920.png) | [Đơn](orders-390.png) | ?p=orders, ?p=orders&code=MZF68922F4E806129C |
| Quản trị | Xác nhận shop và ship, chỉnh phí, từ chối, hủy và mở lại. Giới hạn JSON 950.000 byte, giao dịch vượt mức không đổi dữ liệu | [Xử lý](manage-1920.png) | [Xử lý](manage-390.png) | admin/, admin/?p=products, admin/?p=orders, admin/?p=inventory |
| Banner và BG | Tải ba tệp gốc từ tài sản mooz-test, so khớp byte, xuất bản, cập nhật, rollback, khôi phục và hoàn tác. [16 ảnh BG riêng biệt](distinct.tsv), [tự ghép](auto.tsv), [MariaDB](mariadb.tsv) | [Tải](upload-1366.png) · [Khách](rendered-1366.png) | [Tải](upload-390.png) · [Khách](rendered-390.png) · [BG-16](auto-bg16-buyer-390.png) | admin/?p=banners, admin/updates/, ?p=quotes&q=BG-16 |
| Khách chưa đăng nhập | Mỗi kích thước chạy ba lần từ tìm hàng đến tra đơn. Kẹp cáp × 4 = 11.024đ. paid và simulated_paid ban đầu bằng 0 | [Cọc](guest-deposit-1366.png) · [Sau](guest-later-1366.png) · [Đủ](guest-full-1366.png) | [Cọc](guest-deposit-390.png) · [Sau](guest-later-390.png) · [Đủ](guest-full-390.png) | /, ?p=cart, ?p=orders |
| Admin chốt đơn | Ca tài khoản có 12 sự kiện Admin và 9 thông báo trạng thái. Ca khách BG-16 có 13 thay đổi tiếp sau xác nhận ship và cọc, gồm lùi và tiến lại | [Lịch sử](closing-history-1920.png) · [Chat](notifications-1920.png) | [Lịch sử](closing-history-390.png) · [Chat](notifications-390.png) | admin/?p=orders, ?p=chat |
| Cài tiện ích và nhập thật | Bị chặn trước khi xem danh sách. Không cài, không nhập thủ công từ dữ liệu chưa xác minh | [Chrome Web Store](store-1366.png) · [1688](source-1366.png) | [Chrome Web Store](store-390.png) · [1688](source-390.png) | [Lỗi nguồn](sources.txt), admin/?p=products, ?group=1688 |

## Hợp đồng và tái hiện

Giữ action quantity. Hai trường tùy chọn variant và line_version phục vụ chọn mẫu và kiểm tra phiên bản dòng. Mã BG, mẫu bổ sung và ghi chú thuộc khóa dòng. Không gộp các yêu cầu khác nhau. Không thay đổi CSS. Shop và ship là xác nhận mô phỏng. Zalo chỉ lưu tại shop. Giữ 3.500 / 5% / 50% / 0. Admin vẫn có thể sửa số phí đã xác nhận. Lần gửi trùng hoặc revision cũ bị từ chối. Không gửi ghi chú nội bộ trong thông báo đổi trạng thái.

Chạy từ gốc repo với PHP 8.4, Chromium, Playwright và bản tham chiếu mooz-test 0ce8aaa. Mỗi bài php_*.log trong kết quả tương ứng lệnh python tests/TÊN_BÀI.py MooZ-InfinityFree.zip THƯ_MỤC_ẢNH ĐƯỜNG_DẪN_MOOZ_TEST. Bốn trường hợp bổ sung dùng php_distinct189.py với --auto, --from-1812, --from-1812 --closing và --mariadb (socket MariaDB cục bộ). Dữ liệu BG kiểm thử là ảnh phân biệt bằng SHA-256, không phải ảnh lấy từ đơn thật. Ba banner dùng fashion.jpg, portrait.jpg và character.webp trong workflow/assets của bản tham chiếu.

## Giới hạn xác minh trực tiếp

[Chromium](hosting-chromium.txt) và [HTTP/HTTPS](hosting.txt) không vào được website. GET không tải được biểu mẫu nên không gửi POST, không xác nhận thanh toán hoặc tải ảnh lên máy chủ thật. 403 xảy ra tại proxy trước TLS. Chưa có bằng chứng về phiên bản đang chạy, MySQL, dung lượng, BG hoặc đơn thật. Cần đường mạng truy cập được hosting và phiên Admin được phép thử trên dữ liệu riêng. Chưa thử Safari hoặc điện thoại vật lý.

[Repo](../php-188/report.md) không chỉ định tiện ích nhập 1688. Chrome Web Store, www.1688.com, m.1688.com và detail.1688.com đều không tải được. Không có bằng chứng về yêu cầu đăng nhập, quyền, gói trả phí hoặc CAPTCHA. Cần truy cập được danh mục chính thức và trang nguồn để xác minh tên, nhà phát hành, giá, MOQ, biến thể, hình ảnh và URL. Không mua, không nhập thông tin thanh toán, không đặt hàng nhà cung cấp.
