# MooZ PHP 1.8.10 · Kiểm tra giao diện

[Bảng đối chiếu](../../mooz-ui-186.md) · [Kết quả](results.txt) · [Chỉ số trình duyệt](metrics.json)

Bản PHP cục bộ, Chromium tự động. Dữ liệu kiểm thử nằm trong thư mục tạm, ảnh danh mục lấy từ repo. Không phải ảnh của hosting, điện thoại vật lý hoặc kết quả gọi AI thật. Ảnh giỏ cũ và nhãn TEST mô tả trường hợp nâng cấp. Trên bộ 8 sản phẩm, 4 thẻ thường có ảnh vuông tải được, 4 mục nội bộ chỉ hiện trong Admin. Kiểm tra văn bản khách và thuộc tính theo các kịch bản, chưa OCR toàn bộ ảnh.

php_banner187 giữ phản hồi ảnh 1.600 ms ở 1366 và 390px, đo khung ảnh và ô tìm kiếm trước và sau khi tải hoặc gặp lỗi. Cả hai giữ nguyên tọa độ và kích thước. Dùng ảnh WebP sẵn có trong repo với mạng kiểm thử có kiểm soát. php_release171, php_release172 và php_release173 kiểm tra thêm tệp trùng sau khi cắt, tệp trùng ảnh bìa, ba bản gốc riêng và tải tệp không dùng JavaScript. Kiểm tra công khai từ môi trường này bị proxy chặn 403, chưa đọc cấu hình thật của shop.

Ba tệp ảnh kiểm thử từ mooz-test (fashion.jpg, portrait.jpg, character.webp) được tải qua Admin cục bộ. Kiểm tra SHA-256, tham chiếu, ảnh tải được sau nâng cấp 1.8.9 → 1.8.10, tải lại, khôi phục, nâng lại và đổi bộ nhớ đệm. Không có tệp của chủ shop. Kẹp cáp dùng ca tính giá 0,75 CNY và chưa có bìa sạch. Ảnh túi chỉ dùng cho sản phẩm túi để kiểm tra ảnh bìa và phóng to. [Thanh mua sau khi cuộn](cable-scroll-390.png).

| Màn hình | Desktop | Mobile mô phỏng |
|---|---|---|
| Cửa hàng | [1366px](home-1366.png) | [390px](home-390.png) |
| Lưới | [1366px](listing-1366.png) | [390px](listing-390.png) |
| Tìm kiếm | [1366px](search-1366.png) | [390px](search-390.png) |
| Danh mục | [1366px](category-1366.png) | [390px](category-390.png) |
| Mua hàng có bìa | [1366px](purchase-1366.png) | [390px](purchase-390.png) |
| Kẹp cáp chưa có bìa riêng | [1366px](cable-1366.png) | [390px](cable-390.png) |
| Chọn banner | [1366px](upload-1366.png) | [390px](upload-390.png) |
| Đã lưu | [1366px](saved-1366.png) | [390px](saved-390.png) |
| Banner sau cập nhật | [1366px](rendered-1366.png) | [390px](rendered-390.png) |
| Hero tải chậm | [1366px](slow-1366.png) | [390px](slow-390.png) |
| Hero lỗi | [1366px](failed-1366.png) | [390px](failed-390.png) |
| Hai URL cùng ảnh, giữ một banner phụ | [1366px](unique-1366.png) | [390px](unique-390.png) |
| Hai ảnh phụ riêng | [1366px](distinct-1366.png) | [390px](distinct-390.png) |
| Admin cảnh báo trùng | [1366px](admin-duplicate-1366.png) | [390px](admin-duplicate-390.png) |
| Trang chủ | [1366px](shop-1366.png) | [390px](shop-390.png) |
| Hướng dẫn mở rộng | [1366px](guide-1366.png) | [390px](guide-390.png) |
| Thẻ sản phẩm | [1366px](cards-1366.png) | [390px](cards-390.png) |
| Chi tiết và Zalo | [1366px](detail-1366.png) | [390px](detail-390.png) |
| Báo giá | [1366px](quote-1366.png) | [390px](quote-390.png) |
| Giỏ và thanh toán | [1366px](cart-1366.png) | [390px](cart-390.png) |
| Đơn hàng | [1366px](order-1366.png) | [390px](order-390.png) |
| Giỏ cũ | [1366px](old-cart-1366.png) | [390px](old-cart-390.png) |
| Nhập tay | [1366px](admin-products-1366.png) | [390px](admin-products-390.png) |
| Sản phẩm nội bộ | [1366px](admin-list-1366.png) | [390px](admin-list-390.png) |
| Link khách | [1366px](admin-links-1366.png) | [390px](admin-links-390.png) |
| Quản lý đơn | [1366px](admin-orders-1366.png) | [390px](admin-orders-390.png) |
| Chat nội bộ | [1366px](admin-chat-1366.png) | [390px](admin-chat-390.png) |
| Kiểm kê | [1366px](admin-inventory-1366.png) | [390px](admin-inventory-390.png) |
| Cấu hình | [1366px](admin-settings-1366.png) | [390px](admin-settings-390.png) |
| AI | [1366px](admin-ai-1366.png) | [390px](admin-ai-390.png) |
| Nội dung | [1366px](admin-content-1366.png) | [390px](admin-content-390.png) |
| Banner | [1366px](admin-banners-1366.png) | [390px](admin-banners-390.png) |
| Logo | [1366px](admin-logo-1366.png) | [390px](admin-logo-390.png) |
| Xem trước | [1366px](preview-1366.png) | [390px](preview-390.png) |
| Lịch sử | [1366px](history-1366.png) | [390px](history-390.png) |
| BG-16 Admin | [1366px](bg16-admin-1366.png) | [390px](bg16-admin-390.png) |
| BG-16 khách | [1366px](bg16-buyer-1366.png) | [390px](bg16-buyer-390.png) |
| Đăng nhập | [1920px](login-1920.png) | [390px](login-390.png) |
| Đăng ký | [1920px](register-1920.png) | [390px](register-390.png) |
| Giỏ trống | [1920px](empty-cart-1920.png) | [390px](empty-cart-390.png) |
| Lỗi link | [1920px](invalid-link-1920.png) | [390px](invalid-link-390.png) |
| Đang chờ | [1920px](waiting-1920.png) | [390px](waiting-390.png) |
| Hỗ trợ | [1366px](chat-1366.png) | [390px](chat-390.png) |
| Cập nhật | [1920px](admin-updates-1920.png) | [390px](admin-updates-390.png) |
