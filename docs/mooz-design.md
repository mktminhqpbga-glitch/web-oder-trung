# MooZ · Hồ sơ thiết kế giao diện

**Mẫu chủ dự án chọn** · [Refero 4fa67bd1-f01d-454a-b522-4a0359ff9815](https://styles.refero.design/style/4fa67bd1-f01d-454a-b522-4a0359ff9815)

**Trạng thái** · Chờ đối chiếu trực quan. Kết nối đến Refero bị chặn trước khi nhận nội dung. Các ảnh và thông số bên dưới ghi nhận MooZ PHP 1.6.0. Chưa xác nhận màu, font hay bố cục của Refero.

## Khi bắt đầu một tính năng

1. Đọc mẫu gốc và kiểm tra bản tham chiếu đã lưu trong hồ sơ này. Nếu có thay đổi từ chủ dự án, ghi rõ phạm vi áp dụng.
2. Xác định vai trò, thao tác chính và thành phần có thể dùng lại. Giữ cùng cách trình bày cho cùng một thao tác trên các màn hình.
3. Khi đọc được mẫu, lưu bằng chứng được phép sử dụng cùng đường dẫn nguồn. Ghi màu nền, chữ, viền, nút, kiểu chữ hỗ trợ tiếng Việt, khoảng cách, bán kính góc, bóng, kích thước ảnh và cách thu gọn trên điện thoại vào bảng dưới. Phân biệt giá trị đo được và giá trị ước lượng.
4. Áp dụng các thông số dùng chung trong [shop.css](../infinity/shop.css). Đối chiếu [bố cục](../infinity/views.php), [thẻ sản phẩm](../infinity/helpers.php) và [tương tác](../infinity/verify.js). Tránh tạo bộ màu và kiểu nút riêng cho từng tính năng.
5. Nếu chưa xem được mẫu, giữ quy ước hiện hành cho phần cần bảo trì và ghi rõ phần chưa xác minh. Chỉ đánh dấu khớp Refero sau khi so sánh ảnh thật.

## Quy ước MooZ

| Thành phần | Mốc PHP 1.6.0 | Refero |
|---|---|---|
| Logo và chữ | Chỉ ghi MooZ. Arial, sans-serif, thân bài 16px, giãn dòng 1.55 | Chờ đối chiếu |
| Khách | Nền trắng, chữ #201e1d, nút #111, nền ảnh bìa #f3e9dd | Chờ đối chiếu |
| Quản trị | Nền #f5f6f8, chữ #222832, điểm nhấn #c34219 | Chờ đối chiếu |
| Hình khối | Nút 5px, thẻ quản trị 8px, banner 12px | Chờ đối chiếu |
| Bố cục | Menu bên 220px, thu gọn ở 1040px, giao diện nhỏ ở 760px | Chờ đối chiếu |

### Trang khách

- Giữ ô dán link mua hộ dễ tìm. Hiện rõ tỷ giá áp dụng, phí dịch vụ và hỗ trợ kiểm hàng trong ba khung có viền. Đọc số tiền từ cấu hình cửa hàng.
- Bấm thẻ để mở chi tiết. Nút + mở chọn nhanh. Thêm giỏ giữ nguyên vị trí, cập nhật số lượng và báo kết quả. Đóng hộp thoại bằng bàn phím được.
- Khi thanh toán, phân biệt tổng đơn, tiền cần trả và số còn lại. Chỉ hiển thị phương thức đang bật. Dùng lời của shop, không dẫn khách đến khu quản trị.

### Kênh người bán

- Ưu tiên đơn cần xác nhận, link chờ báo giá và hàng về kho. Thẻ thống kê mở đúng danh sách đã lọc. Phân biệt giá trị đơn và tiền đã thu.
- Giữ tìm kiếm, trạng thái, hành động kế tiếp dễ thấy. Mỗi trạng thái có chữ đi kèm màu. Kiểm tra quyền trên máy chủ.
- Tham khảo cách tổ chức công việc của mooz-test và Shopee. Giữ nhận diện MooZ trên cả hai khu vực.

## Ảnh làm mốc và kiểm tra trước khi phát hành

| Vai trò | Máy tính | Điện thoại |
|---|---|---|
| Khách | [Trang chủ](evidence/shop-desktop.png) | [Trang chủ](evidence/php-mobile.png) |
| Người bán | [Đơn hàng](evidence/php-admin.png) | [Đơn hàng](evidence/seller-phone.png) |

Các liên kết trên theo ảnh kiểm thử trong repo. [Ảnh cố định tại bản 1.6.0](https://github.com/mktminhqpbga-glitch/web-oder-trung/tree/1035f7eca8367e78333ba951e19522d20d6ad7dd/docs/evidence) dùng để so sánh khi cập nhật.

- [ ] Chụp màn hình thay đổi ở 390px và 1366px với dữ liệu thử. Kiểm tra tên dài, dấu tiếng Việt, giá lớn, ảnh thiếu, danh sách trống và lỗi nhập liệu.
- [ ] Không tràn ngang toàn trang. Nút vẫn đọc được khi rê chuột, nhận tiêu điểm hoặc bị vô hiệu hóa. Không che thao tác chính khi mở bàn phím điện thoại.
- [ ] Kiểm tra tìm hàng, thêm giỏ, chốt đơn thử, lọc đơn và phân quyền. Chạy thử theo [hướng dẫn PHP](infinity.md) và lưu log. Không gửi đơn hay thanh toán thật.
- [ ] Ghi lại khác biệt với mẫu, lý do điều chỉnh và liên kết ảnh trước/sau trong lần sửa giao diện.
