# MooZ 1.8.2 · Kiểm thử giao diện

[Quyết định thiết kế](../../mooz-design.md) · [Kết quả](results.txt) · [Số đo](metrics.json) · [Ảnh trước thay đổi](../php-181/report.md)

Ảnh Chromium trên cài đặt tạm với bảy tệp ảnh từ kho mã và mooz-test. Cặp ảnh 1366px và 390px dùng cùng phiên trình duyệt có cảm ứng để so sánh dữ liệu giống nhau. Ảnh báo giá, thẻ và danh sách chụp theo vùng. Bộ kiểm tra riêng chạy thêm ở 1920px. Không có thông tin đăng nhập thật trong ảnh.

| Màn hình | Desktop | Mobile |
|---|---|---|
| Trang chủ và banner | [1366px](shop-1366.png) | [390px](shop-390.png) |
| Thẻ sản phẩm | [1366px](cards-1366.png) | [390px](cards-390.png) |
| Chi tiết | [1366px](detail-1366.png) | [390px](detail-390.png) |
| Báo giá BG-16 | [1366px](quote-1366.png) | [390px](quote-390.png) |
| Giỏ và chốt đơn | [1366px](cart-1366.png) | [390px](cart-390.png) |
| Đơn của khách | [1366px](order-1366.png) | [390px](order-390.png) |
| Admin sản phẩm | [1366px](admin-1366.png) | [390px](admin-390.png) |
| Admin danh sách | [1366px](list-1366.png) | [390px](list-390.png) |
| Admin BG-16 | [1366px](admin-bg16-1366.png) | [390px](admin-bg16-390.png) |
| Admin đơn hàng | [1366px](seller-orders-1366.png) | [390px](seller-orders-390.png) |
| Admin AI | [1366px](ai-1366.png) | [390px](ai-390.png) |
| Tìm tai nghe | [1366px](empty-search-1366.png) | [390px](empty-search-390.png) |
| Kiểm kê tại chỗ | [1366px](inventory-1366.png) | [390px](inventory-390.png) |
| Xem trước logo | [1366px](preview-1366.png) | [390px](preview-390.png) |
| Logo đã xuất bản | [1366px](logo-1366.png) | [390px](logo-390.png) |
| Sau khôi phục và nhật ký | [1366px](history-1366.png) | [390px](history-390.png) |
| Banner đã đăng | [1920px](banner-1920.png) | [390px](banner-390.png) |
| Trình sửa banner | [1920px](admin-banners-1920.png) | [390px](admin-banners-390.png) |
| Giỏ trống | [1920px](empty-cart-1920.png) | [390px](empty-cart-390.png) |

## Tái kiểm tra

Dùng PHP 8.4, Python Playwright và Chromium. Cần lịch sử Git chứa bản 1.7.6 và 1.8.0, cùng mooz-test tại 0ce8aaa.

```sh
python tests/php_release181.py MooZ-InfinityFree.zip /tmp/shop182 /tmp/moozref
python tests/php_logo182.py MooZ-InfinityFree.zip /tmp/logo182-test
python tests/php_visual.py MooZ-InfinityFree.zip /tmp/visual182
python tests/php_touch.py MooZ-InfinityFree.zip /tmp/touch182
```

Bài nâng cấp tái hiện lỗi nguồn ảnh bằng phản hồi CDN kiểm soát. Sau đó tắt chặn mạng và dùng ảnh tải lên cho bằng chứng. Thay tạm tên đầu tiên bằng chuỗi tiếng Việt dài để đo chiều cao, vị trí giá và nút trong hàng, rồi khôi phục tên trước khi chụp. Kiểm tra nút chốt nằm sau chọn thanh toán và không dính vào màn hình. Đơn Trả sau 5.512₫ chỉ thuộc dữ liệu thử.

Chưa xác nhận trên điện thoại vật lý, InfinityFree, CDN thật, dữ liệu BG-16 của cửa hàng hay dịch vụ OpenAI thật. Chưa kiểm chứng chữ nằm trong từng ảnh của shop. BG-16 là mã báo giá trong luồng PHP, ảnh banner trang chủ riêng do Admin quản lý.

SHA-256 của ZIP là `c5521d61a7560780719e9baa8222576bd0a248c8f6d8c99f8ad2e0b09f0d52a6`.

## Phạm vi kiểm kê

Shop thử có ảnh cho 7/7 sản phẩm, bao gồm 6/6 đang bán, 1/1 banner và 6/21 yêu cầu. Cả 15 yêu cầu không có ảnh dùng để kiểm tra danh sách cần bổ sung. Không đếm URL ngoài như bằng chứng tải thành công. Ảnh banner từ bài kiểm thử bố cục riêng cố ý có sản phẩm thiếu ảnh để kiểm tra trạng thái trống.

Bài lưu logo ban đầu bị chặn ở giới hạn kho JSON thử gần 1 MB khi chạy sau bảy ảnh và 21 yêu cầu. Kiểm tra logo độc lập trên kho mới với cùng gói PHP, giữ nguyên giới hạn và không xóa dữ liệu. Không khẳng định có thể lưu thêm logo khi kho đã đầy.
