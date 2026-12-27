# MooZ PHP 1.8.15 · Báo giá và chốt đơn

Mã PHP và ZIP tại 4e56462, trên bản 1.8.14 của giao diện và hai commit hợp đồng 1b90122, c203a20. [Hợp đồng](../../bg-contract.md) · [Kết quả](results.txt) · [Hosting trên trình duyệt](hosting-chromium.txt) · [HTTP và HTTPS](hosting.txt).

Ma trận cuối đạt 22/22 lượt tích hợp (19 tập lệnh và 3 cấu hình bổ sung), 144/144 ca tiền, không lỗi hoặc bỏ qua. CRC và 13/13 tệp cập nhật khớp SHA-256. 56 ảnh PNG đã kiểm tra kích thước. Bản thử ban đầu gây lệch chuỗi lọc banner, đã giữ nguyên tiền tố sự kiện. Bài php_release170 từng hết thời gian khi chờ điều hướng, tăng giới hạn từ 3,5 lên 30 giây và chạy lại. Kết quả không bao gồm hosting bị chặn.

| Phần | Kết quả trên ZIP | Desktop | 390px |
|---|---|---|---|
| 1. Báo giá | Dán link, BG riêng, dịch shop, xác nhận phí, từ chối kèm lý do nội bộ. Từ chối thu hồi ưu đãi và chặn chốt giỏ cũ, không hủy đơn đã chốt. | [Phí](fees-1366.png) · [Kết quả](quote-1366.png) · [Từ chối](rejected-1366.png) | [Phí](fees-390.png) · [Kết quả](quote-390.png) · [Từ chối](rejected-390.png) |
| 2. Ảnh | Bìa trước, sau đó các vị trí đã duyệt từ 1 đến 4. Không đưa ảnh nguồn bị che trở lại. Chống trùng theo SHA-256 của tệp. | [Nhập tay](manual-1366.png) · [Chi tiết](gallery-1366.png) | [Nhập tay](manual-390.png) · [Chi tiết](gallery-390.png) |
| 3. Lịch sử và xem trước | Ghi người, giờ, đối tượng, lý do chỉnh phí, số bước từ 1 đến 6 và ảnh thay đổi. Ba tệp banner giữ nguyên qua cập nhật, hoàn tác, nâng lại. | [Lịch sử](journal-1366.png) · [Xem trước](replacement-1366.png) · [Khôi phục](restored-1366.png) | [Lịch sử](journal-390.png) · [Xem trước](replacement-390.png) · [Khôi phục](restored-390.png) |
| 4. Trả đủ | Đợt đầu bằng tổng, còn lại theo kế hoạch 0đ. Thực thu bằng 0đ cả sau ghi nhận mô phỏng. | [Chốt](full-1366.png) · [Khách](owner-1366.png) · [Admin](admin-1366.png) | [Chốt](full-390.png) · [Khách](owner-390.png) · [Admin](admin-390.png) |
| 5. Trình duyệt | Chromium desktop và 390px, không có xác nhận từ điện thoại vật lý hoặc Safari | [Cọc](pay-deposit-1366.png) · [Trả sau](pay-later-1366.png) · [Đủ](pay-full-1366.png) | [Cọc](pay-deposit-390.png) · [Trả sau](pay-later-390.png) · [Đủ](pay-full-390.png) |
| 6. Khách và Admin | Sáu trạng thái, chặn truy cập chéo, sửa phí, hủy, mở lại, từ chối đơn, lùi và tiến lại, MOQ, giá cũ, chống gửi lại | [Giao hàng](tracking-6-1366.png) · [Admin](closing-6-1366.png) | [Giao hàng](tracking-6-390.png) · [Admin](closing-6-390.png) |
| 7. Trắng xám | Giữ CSS của 1.8.14. Kiểm tra màu và trạng thái trống, lỗi | [Trống](empty-1366.png) · [Lỗi](link-error-1366.png) | [Trống](empty-390.png) · [Lỗi](link-error-390.png) |
| 8. Hosting | Chưa xác minh trực tiếp bất kỳ dòng nào trên mooz.gt.tc. Không có phiên PHP hoặc biểu mẫu để gửi POST. | [Lần đầu](hosting-first.txt) | [Hai kích thước](hosting-chromium.txt) |

## Phí và từ chối

Giữ 3.500 VND/CNY, dịch vụ 5%, cọc 50%, thực thu 0. Shop và vận chuyển xác nhận trong shop, không gọi nhà cung cấp. Không tự đổi phí nội địa CNY tham khảo thành khoản thu. Phí riêng là số VND Admin chủ động nhập. Mỗi BG đã xác nhận tính một lần dù có nhiều phân loại. Hai khoản vận chuyển của BG thay phần mặc định. Nếu giỏ còn hàng chưa được xác nhận phí thì phần đó chịu một bộ phí mặc định. Phí đơn chỉnh sau chốt thay hai chặng và giữ phí shop. Đây là quy ước tính cho giỏ hỗn hợp cần chủ shop đối chiếu.

Ví dụ trong dữ liệu thử, 3 × 2.756đ + 1.100đ phí shop + 2.000đ + 3.000đ ship = 14.368đ. Hai mẫu cùng mã có tổng 22.636đ. Đổi chặng đầu thành 4.000đ thì tổng 24.636đ. Trả đủ vẫn có số còn lại bằng 0đ và thực thu 0đ. Lý do nội bộ không được đưa vào tin nhắn khách.

## Phạm vi bằng chứng

[BG-01 đến BG-16](distinct.tsv) · [Ghép theo mã nguồn](auto.tsv) · [MariaDB 11.8.9 cục bộ](mariadb.tsv) · [BG-16 khách](auto-bg16-buyer-390.png) · [BG-16 Admin](auto-bg16-admin-390.png). 16 tệp kiểm thử khác nhau, 32 lượt khớp byte cho chủ và Admin, 16 lần chặn phiên khác. Không suy ra ảnh hoặc trạng thái của đơn thật từ bộ thử. Ảnh ca Kẹp cáp trên [desktop](cable-1366.png) và [390px](cable-390.png). Chưa có ảnh gốc Kẹp cáp được đối chiếu nên ca này để trống ảnh, không thay bằng ảnh khác.

Các ảnh trình duyệt là dữ liệu kiểm thử cô lập. Ca chữ Trung dùng tệp PNG kiểm thử có dòng 产品说明 · 尺寸 để đối chiếu byte và phóng to, không đại diện cho sản phẩm nhập thật. Không OCR hay tự xác minh nội dung ảnh. Admin chọn tệp đã duyệt. Chỉ xác nhận URL ngoài khi trình duyệt giải mã được. Nhập 1688 thủ công. Zalo và thanh toán mô phỏng. Không lưu dữ liệu thử vào gói cài đặt.

Để chạy lại, dùng PHP 8.4, Playwright Chromium, lệnh python tests/php_bg1815.py MooZ-InfinityFree.zip THƯ_MỤC_ẢNH và các bài cùng tên trong kết quả. php_persistence1810 cần thêm tham số thư mục mooz-test tại 0ce8aaa. Các lượt auto, latest và mariadb dùng php_distinct189.py với --auto, --from-1814 --closing và --mariadb. Sao lưu dữ liệu trước khi nâng cấp. Khi quay về 1.8.14 cần tạm dừng nhận đơn vì mã cũ không hiểu trường phí và từ chối mới. Kiểm tra lại sau khi nâng lại.

## Kiểm tra trên máy chủ

33 đường dẫn được thử với cả HTTP và HTTPS. Bài kiểm tra trình duyệt chạy 29 lượt cho mỗi kích thước (25 đường dẫn riêng biệt). HTTPS dừng ở CONNECT 403 trước TLS. HTTP trả 403 từ Envoy. Chromium báo ERR_TUNNEL_CONNECTION_FAILED. Cần mạng có thể vào hosting, phiên Admin và hai phiên khách được phép thử, xác nhận version.txt, loại DB, dung lượng, kết quả quét từng BG, ảnh nguồn và dòng đơn MZF68922F4E806129C. Không có bằng chứng website tự trả lỗi PHP hoặc đã cài 1.8.15.
