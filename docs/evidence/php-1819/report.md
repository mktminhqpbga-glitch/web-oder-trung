# MooZ 1.8.19 · Luồng khách và Quản trị

Bản PHP 4800901, sau 1.8.18 tại 08e8193. SHA-256 của ZIP là `beb69b0992b1296684298ef3a9082fc8dc794dd131c52f101b40835e6e7f6214`. Giữ nguyên kiểu hiển thị, không thay CSS/JS. Đinh tăng phiên bản khi tích hợp tiếp.

## Kiểm tra trực tiếp trong phiên của chủ shop

Ngày 29/12/2026 chủ shop xác nhận trang thật chạy 1.8.18, BG-16 thiếu ảnh ở danh sách và trang chi tiết. Chưa có quyền đọc kho thật để xác định vì sao. Cụm “Shop chưa có ảnh” trong 1.8.18 xuất hiện ở yêu cầu chờ khi không tìm ra ảnh riêng dùng được hay ảnh công khai ghép được. Điều đó chưa chứng minh ảnh gốc đã bị xóa.

Trong kho tạm, gỡ ảnh sản phẩm sau khi đặt hàng làm BG-16 mất ảnh trong khi ảnh chụp lúc đặt vẫn còn. Bản 1.8.19 cho Admin đối chiếu và xác nhận dùng lại tệp đó. Không tự động gán theo thứ tự, tên hay mã đơn do trình duyệt gửi. Chỉ dùng liên kết dòng hàng rõ ràng và cùng chủ, kiểm tra SHA-256 và định dạng tệp nhúng. Bỏ qua BG từ chối và yêu cầu liên hệ. Nhiều tệp khác nhau thì không cho khôi phục. Không cấp giá. Không nhân bản dữ liệu ảnh.

1. Sau nâng cấp và sao lưu, vào Tài khoản → Kiểm kê ảnh BG → Đối chiếu ảnh, dịch và ship theo mã BG. Xem trạng thái từng mã, cảnh báo trùng và kiểm tra ảnh hiển thị.
2. Vào Ảnh và ship nguồn của BG-16. Đọc lý do, so ảnh với mẫu. Chỉ bấm Khôi phục ảnh từ đơn nếu đúng. Nếu không có tệp khớp, cần ảnh gốc đã xác nhận hoặc khôi phục kho ảnh từ bản sao lưu phù hợp.
3. Mở lại danh sách và chi tiết bằng phiên khách sở hữu BG, kiểm tra trong Quản trị, thử khách khác. Kiểm tra riêng đơn MZF68922F4E806129C. Chưa xác định đơn này liên quan đến BG-16 hay không.
4. Không chia sẻ khóa, cookie, địa chỉ hoặc nội dung đơn. Chỉ cần trạng thái đối chiếu, số ảnh hiển thị và số tệp khác nhau để khoanh vùng bước tiếp.

## Bằng chứng cục bộ trên dữ liệu thử

| Luồng | Desktop | Cảm ứng 390px |
|---|---|---|
| Tài khoản quản trị | [Lối vào](account-1366.png) | [Lối vào](account-390.png) |
| Khôi phục ảnh đã lưu trong đơn | [Xem trước](repair-1366.png) | [Xem trước](repair-390.png) · [Lưu](saved-390.png) |
| 16 mã, [hash](auto.tsv) | [Khách](legacy-buyer-1366.png) · [Admin](legacy-admin-1366.png) | [Khách](legacy-buyer-390.png) · [Admin](legacy-admin-390.png) |
| Ảnh chữ Trung | [Chi tiết](characters-1366.png) | [Chi tiết](characters-390.png) |
| Phí, lịch sử | [Admin](journal-1366.png) | [Admin](journal-390.png) |
| Thanh toán mô phỏng | [Đo giao diện](metrics.json) | [Cọc](pay-deposit-390.png) · [Trả sau](pay-later-390.png) · [Trả đủ](pay-full-390.png) |
| Đơn hàng | [Kiểm thử MariaDB cục bộ](maria.log) | [Khách](orders-390.png) · [Thông báo](notification-390.png) · [Admin](closing-history-390.png) |

## Kết nối đợt này

[50 đường dẫn HTTP và HTTPS](extended.txt), [thử ngoài sandbox](outside.txt), [Chromium Cloud](chrome.txt), [ảnh lỗi BG-16](cloud-bg16-1366.png), [ảnh lỗi đơn](cloud-order-390.png). HTTPS từ Cloud gặp CONNECT 403 trước TLS, HTTP bị Envoy trả 403. Chrome máy chủ shop không kết nối với công cụ điều khiển (Tunnel-client has not been seen for 300 seconds). Chưa POST lên hosting, chưa xác nhận bản nâng cấp, quyền đọc, dữ liệu MySQL, dung lượng hoặc ảnh thật. Chưa thử điện thoại vật lý và Safari.

## Kiểm tra theo luồng

- [Sản phẩm 1366px](product-1366.png) · [390px](product-390.png) · [Giỏ sau chỉnh sửa](edited-390.png)
- [Xác nhận shop](shop-confirm-390.png) · [Trả đủ 1366px](pay-full-1366.png) · [Cọc](pay-deposit-1366.png) · [Trả sau](pay-later-1366.png)
- [Khách bước 6](tracking-6-390.png) · [Admin bước 6](closing-6-390.png) · [Khách desktop](tracking-6-1366.png) · [Admin desktop](closing-6-1366.png)
- [Nhật ký đường truyền sau push](final.txt) · [Chromium sau push](chrome-final.txt)
- [Phí báo giá](bg-charges-390.png) · [Từ chối riêng một BG](bg-declined-390.png) · [Phí desktop](bg-charges-1366.png) · [Từ chối desktop](bg-declined-1366.png)

[Kết quả 46 cấu hình](results.txt). Đợt đầu 41/43. Hai lượt thử lại đạt khi sửa cách chạy PHP để tôn trọng -n và cấp thư mục phiên riêng cho máy chủ tạm của php_release180. Ba ca bổ sung đạt gồm khôi phục BG, chặn khi có hai ảnh khác nhau và giỏ hỗn hợp. Không thay đổi ZIP giữa các lượt. 144 ca công thức và 72 lượt kiểm tra màn hình nằm trong bộ trên. Thử khôi phục với MariaDB cục bộ riêng. Không tính thử đường truyền là ứng dụng đạt.
