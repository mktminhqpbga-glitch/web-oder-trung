# MooZ PHP 1.8.12 · Kiểm tra giao diện

[Bảng đối chiếu](../../mooz-ui-186.md) · [Kết quả](results.txt) · [Desktop](desktop.jpg) · [390px](mobile.jpg) · [Báo giá, giỏ, đơn, kiểm kê](flow.jpg)

**37 bộ kiểm thử đạt, 0 lỗi, 0 bỏ qua ở lần chạy cuối mỗi bộ.** Hai lần chạy trước phát hiện kiểm thử cũ đòi câu “Đặt hàng thành công” và thao tác trước khi cắt ảnh hoàn tất. Đã cập nhật để xác minh thông báo mới “Đã lưu đơn, không thu tiền” và chờ trạng thái đã cắt rồi lưu. Gói PHP có 19 tệp, 13 tệp cập nhật trùng SHA-256 và nội dung. 263 mã hex trung tính, không có gradient. Độ tương phản chữ trắng trên #202020 là 16,29:1.

Kiểm tra 19 tuyến gồm 92 lượt nút hiển thị (tên, biểu mẫu hoặc xử lý bấm), 27 đích Admin và 24 đích khách. Có kiểm thử thao tác cụ thể, chưa thử mọi tổ hợp nút và phân quyền. Tệp test chứa dữ liệu nội bộ chỉ nằm trong môi trường cô lập. Dịch vụ AI trong kiểm thử dùng máy chủ cục bộ.

![Desktop](desktop.jpg)

![Mobile](mobile.jpg)

![Luồng và kiểm kê](flow.jpg)

[Quy chuẩn mới](../../mooz-design.md) · [Truy cập hosting](hosting.txt) · [Chỉ số 72 màn hình](metrics.json)

Tích hợp luồng [1.8.11](../php-1811/report.md) tại f4d6825. Xem [ảnh ví dụ báo giá](examples-390.png), [nhật ký](audit-390.png) và [16 dấu vân tay ảnh riêng](distinct.tsv). Cả hai ví dụ trên màn trống đều ghi “Ví dụ”, không tự tạo báo giá hay số tiền.

Giao diện trắng, xám, đen. Kiểm tra màu tính toán trên phần tử đang hiển thị, bao gồm chữ, nền, viền trên, bóng, nét và tô SVG. Không tính pixel ảnh. Kiểm tra chiều rộng trang, ảnh giải mã, kích thước nút và chữ, tràn điều khiển. Không thay thế đánh giá thủ công trên thiết bị thật.

Liên kết Sản phẩm ở menu, chân trang và banner cũ trỏ về danh mục. php_header kiểm tra phản hồi cho liên kết đầu và cuối trang trên 7 tuyến ở 2 độ rộng. php_banner187 kiểm tra cả đích danh mục sau khi xuất bản. Chưa tái hiện nguyên nhân 404 trên máy chủ thật.

Bản PHP cục bộ, Chromium tự động. Dữ liệu kiểm thử nằm trong thư mục tạm, ảnh danh mục lấy từ repo. Không phải ảnh của hosting, điện thoại vật lý hoặc kết quả gọi AI thật. Ảnh giỏ cũ và nhãn TEST mô tả trường hợp nâng cấp. Trên bộ 8 sản phẩm, 4 thẻ thường có ảnh vuông tải được, 4 mục nội bộ chỉ hiện trong Admin. Kiểm tra văn bản khách và thuộc tính theo các kịch bản, chưa OCR toàn bộ ảnh.

php_banner187 giữ phản hồi ảnh 1.600 ms ở 1366 và 390px, đo khung ảnh và ô tìm kiếm trước và sau khi tải hoặc gặp lỗi. Cả hai giữ nguyên tọa độ và kích thước. Dùng ảnh WebP sẵn có trong repo với mạng kiểm thử có kiểm soát. php_release171, php_release172 và php_release173 kiểm tra thêm tệp trùng sau khi cắt, tệp trùng ảnh bìa, ba bản gốc riêng và tải tệp không dùng JavaScript. Kiểm tra công khai từ môi trường này bị proxy chặn 403, chưa đọc cấu hình thật của shop.

Ba tệp ảnh kiểm thử từ mooz-test (fashion.jpg, portrait.jpg, character.webp) được tải qua Admin cục bộ. Kiểm tra SHA-256, tham chiếu, ảnh tải được sau nâng cấp 1.8.11 → 1.8.12, tải lại, khôi phục, nâng lại và đổi bộ nhớ đệm. Không có tệp của chủ shop. Kẹp cáp dùng ca tính giá 0,75 CNY và chưa có bìa sạch. Ảnh túi chỉ dùng cho sản phẩm túi để kiểm tra ảnh bìa và phóng to. [Thanh mua sau khi cuộn](cable-scroll-390.png).

| Màn hình | Desktop | Mobile mô phỏng |
|---|---|---|
| Ví dụ báo giá | [1366px](examples-1366.png) | [390px](examples-390.png) |
| Nhật ký thao tác | [1366px](audit-1366.png) | [390px](audit-390.png) |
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

## Các màn hình bổ sung · kiểm tra trình duyệt

| Trang | Desktop | Mobile |
|---|---|---|
| added | [1920](ui-added-1920.png) | [390](ui-added-390.png) |
| admin-1 | [1920](ui-admin-1-1920.png) | [390](ui-admin-1-390.png) |
| admin-banners | [1920](ui-admin-banners-1920.png) | [390](ui-admin-banners-390.png) |
| admin-chat | [1920](ui-admin-chat-1920.png) | [390](ui-admin-chat-390.png) |
| admin-draft | [1920](ui-admin-draft-1920.png) | [390](ui-admin-draft-390.png) |
| admin-links | [1920](ui-admin-links-1920.png) | [390](ui-admin-links-390.png) |
| admin-login | [1920](ui-admin-login-1920.png) | [390](ui-admin-login-390.png) |
| admin-orders | [1920](ui-admin-orders-1920.png) | [390](ui-admin-orders-390.png) |
| admin-pending-draft | [1920](ui-admin-pending-draft-1920.png) | [390](ui-admin-pending-draft-390.png) |
| admin-products | [1920](ui-admin-products-1920.png) | [390](ui-admin-products-390.png) |
| admin-queue | [1920](ui-admin-queue-1920.png) | [390](ui-admin-queue-390.png) |
| admin-settings | [1920](ui-admin-settings-1920.png) | [390](ui-admin-settings-390.png) |
| admin-updates | [1920](ui-admin-updates-1920.png) | [390](ui-admin-updates-390.png) |
| banner | [1920](ui-banner-1920.png) | [390](ui-banner-390.png) |
| broken-photo | [1920](ui-broken-photo-1920.png) | [390](ui-broken-photo-390.png) |
| cart-no-photo | [1920](ui-cart-no-photo-1920.png) | [390](ui-cart-no-photo-390.png) |
| chat | [1920](ui-chat-1920.png) | [390](ui-chat-390.png) |
| checkout | [1920](ui-checkout-1920.png) | [390](ui-checkout-390.png) |
| detail | [1920](ui-detail-1920.png) | [390](ui-detail-390.png) |
| empty | [1920](ui-empty-1920.png) | [390](ui-empty-390.png) |
| empty-cart | [1920](ui-empty-cart-1920.png) | [390](ui-empty-cart-390.png) |
| filtered | [1920](ui-filtered-1920.png) | [390](ui-filtered-390.png) |
| home | [1920](ui-home-1920.png) | [390](ui-home-390.png) |
| invalid-link | [1920](ui-invalid-link-1920.png) | [390](ui-invalid-link-390.png) |
| invalid-phone | [1920](ui-invalid-phone-1920.png) | [390](ui-invalid-phone-390.png) |
| login | [1920](ui-login-1920.png) | [390](ui-login-390.png) |
| no-photo | [1920](ui-no-photo-1920.png) | [390](ui-no-photo-390.png) |
| orders | [1920](ui-orders-1920.png) | [390](ui-orders-390.png) |
| quick | [1920](ui-quick-1920.png) | [390](ui-quick-390.png) |
| quote-live | [1920](ui-quote-live-1920.png) | [390](ui-quote-live-390.png) |
| quoted | [1920](ui-quoted-1920.png) | [390](ui-quoted-390.png) |
| register | [1920](ui-register-1920.png) | [390](ui-register-390.png) |
| setup | [1920](ui-setup-1920.png) | [390](ui-setup-390.png) |
| unknown-register | [1920](ui-unknown-register-1920.png) | [390](ui-unknown-register-390.png) |
| unknown-support | [1920](ui-unknown-support-1920.png) | [390](ui-unknown-support-390.png) |
| waiting | [1920](ui-waiting-1920.png) | [390](ui-waiting-390.png) |
