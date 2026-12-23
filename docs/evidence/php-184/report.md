# MooZ PHP 1.8.4 · Kiểm chứng giao diện

Gói InfinityFree có SHA-256 `ee1e996dada31f445cde6b3af42c0155d4d2e81748c1f5c7cf62c4497a1a4bd0`. [Thiết kế](../../mooz-design.md) · [Kết quả](results.txt) · [Chỉ số theo màn hình](metrics.json) · [Kịch bản nâng cấp giao diện](../../../tests/php_ui184.py)

Chạy PHP cục bộ với trình duyệt tự động, dữ liệu tách riêng và ảnh có sẵn trong repo. Mỗi cặp ảnh ghi lại cùng một màn hình. Ảnh toàn trang có thể dài hơn cửa sổ trình duyệt. Chưa kiểm tra trên điện thoại vật lý, hosting hoặc AI thật.

- Nâng cấp từ b936b0d với 8 sản phẩm. Khách thấy 4/4 thẻ thường với ảnh tải được và 0/4 thẻ nội bộ. Admin thấy 4 nhãn nội bộ. Kiểm tra cả tìm kiếm, danh mục, mở trực tiếp và giỏ cũ. Phần hiển thị không cấp hoặc thu hồi quyền API.
- Kịch bản php_release183 độc lập bắt đầu với 0/16, ghép được 12/16 theo mã nguồn, bổ sung 4 ảnh theo mã tham chiếu. Sau đó cả hai vai trò hiển thị 16/16, gồm BG-16. Cơ chế ghép ảnh giữ nguyên. Cần kiểm tra lại bằng dữ liệu hosting và nhật ký do phần luồng cung cấp.
- php_visual đo 36 màn hình ở mỗi chiều rộng 390 và 1920px. Các chỉ số tràn, ảnh lỗi, nút nhỏ, nội dung bị cắt và chữ quá nhỏ đều bằng 0 theo ngưỡng của bài kiểm tra. Kiểm tra nút và liên kết theo 19 tuyến không bao phủ mọi thao tác có thể xảy ra.

| Màn hình | Desktop | Điện thoại mô phỏng |
|---|---|---|
| Trang chủ và banner | [1366px](shop-1366.png) | [390px](shop-390.png) |
| Thẻ sản phẩm | [1366px](cards-1366.png) | [390px](cards-390.png) |
| Chi tiết | [1366px](detail-1366.png) | [390px](detail-390.png) |
| Báo giá | [1366px](quote-1366.png) | [390px](quote-390.png) |
| BG-16 khách | [1366px](bg16-buyer-1366.png) | [390px](bg16-buyer-390.png) |
| Giỏ và chốt đơn | [1366px](cart-1366.png) | [390px](cart-390.png) |
| Giỏ từ bản cũ | [1366px](old-cart-1366.png) | [390px](old-cart-390.png) |
| Đơn hàng | [1366px](order-1366.png) | [390px](order-390.png) |
| Quản lý đơn | [1366px](admin-orders-1366.png) | [390px](admin-orders-390.png) |
| Sản phẩm | [1366px](admin-products-1366.png) | [390px](admin-products-390.png) |
| Danh sách nội bộ | [1366px](admin-list-1366.png) | [390px](admin-list-390.png) |
| BG-16 Admin | [1366px](bg16-admin-1366.png) | [390px](bg16-admin-390.png) |
| Kiểm kê | [1366px](admin-inventory-1366.png) | [390px](admin-inventory-390.png) |
| Cấu hình AI | [1366px](admin-ai-1366.png) | [390px](admin-ai-390.png) |
| Nội dung | [1366px](admin-content-1366.png) | [390px](admin-content-390.png) |
| Banner | [1366px](admin-banners-1366.png) | [390px](admin-banners-390.png) |
| Cài đặt logo | [1366px](admin-logo-1366.png) | [390px](admin-logo-390.png) |
| Logo | [1366px](logo-1366.png) | [390px](logo-390.png) |
| Xem trước | [1366px](preview-1366.png) | [390px](preview-390.png) |
| Lịch sử và khôi phục | [1366px](history-1366.png) | [390px](history-390.png) |
