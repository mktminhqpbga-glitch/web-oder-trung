# MooZ 1.8.17 — kiểm chứng luồng PHP/InfinityFree

Nền giao diện 4254a7c06117 (1.8.16). Gói d58fcef. [Hợp đồng cho Đinh](../../bg-contract.md) · [Kết quả từng lượt](results.txt) · ZIP lịch sử trong commit d58fcef. [Bản tích hợp 1.8.18](../php-1818/report.md) · [Kiểm tra lại luồng trên ZIP 1.8.18](integrated.txt)

SHA-256 `65b13be644d6cb07ae16587f6cebb882aaca62bf24a6d27e9f542b66d6ce7177`. Đối chiếu CRC, version.txt và nội dung, SHA-256 từng tệp của 13 tệp cập nhật. Tất cả ảnh chụp dưới đây là môi trường thử cô lập. Không đưa dữ liệu thử vào cửa hàng.

| Mục | Kiểm chứng trên gói | Desktop | Cảm ứng 390px |
|---|---|---|---|
| 1 | Dán link, xác nhận shop và phí, sửa có lý do, từ chối riêng một BG. Hai mẫu chung BG chỉ tính phí một lần. Tổng 22.636đ, sửa vận chuyển thành 24.636đ. | [Phí](bg-charges-1366.png) · [Chốt](bg-checkout-1366.png) | [Phí](bg-charges-390.png) · [Từ chối](bg-declined-390.png) |
| 2 | 0/16 trên 1.8.16, quét trên 1.8.17 được 16/16. Hạ và nâng lại vẫn 16/16. | [Trước](before-1366.png) · [Sau](after-1366.png) | [BG-16 khách](bg16-customer-390.png) · [Admin](bg16-admin-390.png) |
| 3 | Trả đủ, cọc và trả sau. Tách số phải trả đợt đầu, phần còn lại và thực thu. | [Trả đủ](pay-full-1366.png) | [Cọc](pay-deposit-390.png) · [Trả sau](pay-later-390.png) |
| 4 | Bìa trước, tối đa bốn ảnh đã duyệt. So byte ảnh chữ Trung, phóng to, loại bản trùng. Mất bìa không dùng ảnh nguồn bị ẩn. | [Ảnh](characters-1366.png) | [Ảnh](characters-390.png) |
| 5 | Chromium, khách và Admin, mua hàng và theo dõi đủ sáu bước. | [Khách](tracking-6-1366.png) | [Admin](closing-6-390.png) · [Khách](tracking-6-390.png) |
| 6 | Hosting bị chặn trước khi nhận trang ứng dụng. | [HTTPS](hosting-chromium.txt) | [HTTP](hosting-http.txt) |
| 7 | Không sửa CSS hoặc JS so với 1.8.16. Kiểm tra bằng ảnh, không chứng nhận mọi trình duyệt. | [Lịch sử](journal-1366.png) | [Lịch sử](journal-390.png) |

## Đối chiếu dữ liệu

- php_bg1815 gửi lại phiếu chốt cũ sau khi phí shop đổi 1.100 → 2.100 → 1.100. Cả hai lần bị từ chối vì phiên bản phí thay đổi. Bài thử gửi đúng nút confirm_order để phân biệt lỗi thiếu thao tác với lỗi phí cũ. Phiếu mới chốt một lần. Từ chối BG không xóa đơn đã tạo.
- mixed dùng hai BG cùng mức phí, một BG có hai mẫu và một dòng ngoài BG. 4 × 3.675 + 2 × 6.000 = 26.700đ. Đợt đầu/còn lại là 26.700/0, 13.350/13.350 và 0/26.700. Thực thu bằng 0 cả ba. Giữ 3.500, 5%, 50%, 0. Thanh toán và Zalo mô phỏng. Admin nhập 1688 thủ công.
- capture chạy php_distinct189 với --from-1816 --auto --legacy-links --capture. Trình ghép cũ bỏ qua link .htm và tham số offerId sau dấu &amp;amp; trên link di động. Thử bằng ảnh phân biệt và mã nguồn đảo thứ tự trong dữ liệu JSON. Quét lưu tham chiếu ảnh cục bộ duy nhất, không cấp giá, không nhân bản tệp. Mỗi giai đoạn đối chiếu 32 lần đọc đúng byte và 16 lần chặn khách khác. [Tự ghép](auto.tsv) · [Tải riêng](distinct.tsv) · [MariaDB cục bộ](mariadb.tsv).
- latest thử ảnh trùng BG-01/BG-16, chỉ công nhận 14, sửa lại đủ 16. Vượt giới hạn JSON không thay đổi byte kho hay lịch sử. repair thử đơn mất ảnh BG-16 với khóa dòng chính xác. Kiểm tra cả lịch sử cũ, lọc theo đối tượng, người thực hiện và giờ máy chủ. Không xác nhận nguyên nhân trên kho thật từ ca tái hiện.

## Hosting

[Đầu lượt](hosting-first.txt) · [Chromium đầu lượt](chromium-first.txt) · [Thử lại từng URL](hosting.txt). HTTPS bị proxy từ chối CONNECT 403 trước TLS. HTTP trả 403 từ Envoy. Không có phiên ứng dụng để gửi biểu mẫu, tải ảnh hoặc xác nhận đơn. Tất cả mục trực tuyến bị chặn. Cần đường mạng đến ứng dụng, quyền Admin, hai phiên khách riêng và quyền kiểm tra kho thực tế để xác minh phiên bản, nguồn và byte BG-16, đơn MZF68922F4E806129C, dung lượng, MySQL và ghi/đọc ảnh. Chưa kiểm tra Safari hay điện thoại thật.

## Bản tích hợp 1.8.18

Đinh đã lấy d58fcef vào bản 1.8.18 trên main (c91c7a4). Giữ nguyên gói đó, SHA-256 `2b3f3ea4c31ba13e477e0b008527cf80ae75d9ef5f195e6a20fceeba116c91ac`. [43 cấu hình của bản tích hợp](../php-1818/results.txt) và [các lượt Quang chạy lại](integrated.txt) có trùng phạm vi, không cộng thành số ca độc lập.

| Kiểm tra lại | 1366px | 390px |
|---|---|---|
| Phí và từ chối | [Phí](integrated/bg-charges-1366.png) | [Từ chối](integrated/bg-declined-390.png) |
| Ảnh BG-16 | [Admin](integrated/bg16-admin-1366.png) | [Khách](integrated/bg16-customer-390.png) |
| Trả đủ | [Đơn](integrated/full-1366.png) | [Đơn](integrated/full-390.png) |
| Ảnh chữ Trung | [Chi tiết](integrated/characters-1366.png) | [Chi tiết](integrated/characters-390.png) |
| Lịch sử | [Admin](integrated/journal-1366.png) | [Admin](integrated/journal-390.png) |
