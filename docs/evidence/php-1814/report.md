# MooZ PHP 1.8.14 · Kiểm tra giao diện

[Bảng đối chiếu](../../mooz-ui-186.md) · [Kết quả](results.txt) · [Chỉ số trình duyệt](metrics.json)

[Quy chuẩn mới](../../mooz-design.md) · [Truy cập hosting](hosting.txt) · [Chỉ số 72 màn hình](metrics.json)

## Nghiệm thu theo luồng

Ảnh chụp Chromium cục bộ, không phải hosting. 39/39 lượt cuối đạt. 144 ca đối chiếu tính tiền. 72 ảnh kiểm tra tự động 1920/390px không ghi nhận lỗi theo các chỉ số trong metrics.json. 275 tệp PNG gồm cả ảnh chi tiết vùng và các trạng thái. Phần xem nhanh bên dưới cắt từ ảnh chụp, các liên kết mở bản đầy đủ.

![Trang chủ và sản phẩm](store.jpg)
![Quản lý đơn và giỏ](admin.jpg)

| Luồng | Kết quả cục bộ | Desktop | 390px | Hosting |
|---|---|---|---|---|
| 1. Danh mục, mẫu, MOQ | Đạt | [Ảnh](flow-product-1366.png) | [Ảnh](flow-product-390.png) | CONNECT 403 |
| 2. Yêu cầu và kết quả BG | Đạt phần gửi và xác nhận, thiếu từ chối BG riêng | [Ảnh](flow-offer-1366.png) | [Ảnh](flow-offer-390.png) | CONNECT 403 |
| 3. Giỏ và đổi phân loại | Đạt | [Ảnh](flow-variant-1366.png) | [Ảnh](flow-variant-390.png) | CONNECT 403 |
| 4. Ba phương thức | Đạt | [Ảnh](flow-pay-deposit-1366.png) | [Ảnh](flow-pay-deposit-390.png) | CONNECT 403 |
| 5. Trạng thái đơn | Đạt | [Ảnh](flow-tracking-6-1366.png) | [Ảnh](flow-tracking-6-390.png) | CONNECT 403 |
| 6. Lịch sử và bộ lọc | Đạt | [Ảnh](audit-1366.png) | [Ảnh](audit-390.png) | CONNECT 403 |
| 7. Banner và BG | Đạt trên tệp kiểm thử | [Ảnh](rendered-1366.png) | [Ảnh](rendered-390.png) | CONNECT 403 |
| Khách vãng lai | Đạt | [Ảnh](flow-receipt-full-1366.png) | [Ảnh](flow-receipt-full-390.png) | CONNECT 403 |
| Đóng đơn | Đạt | [Ảnh](flow-closing-6-1366.png) | [Ảnh](flow-closing-6-390.png) | CONNECT 403 |
| Nhập 1688 | Nhập tay đã kiểm tra, tiện ích chưa truy cập được | [Ảnh](flow-source-1366.png) | [Ảnh](flow-source-390.png) | CONNECT 403 |

Tích hợp luồng [1.8.13](../php-1813/report.md) tại b62ea0c. Xem [ảnh ví dụ báo giá](examples-390.png), [nhật ký](audit-390.png) và [16 dấu vân tay ảnh riêng](distinct.tsv). Cả hai ví dụ trên màn trống đều ghi “Ví dụ”, không tự tạo báo giá hay số tiền.

Khách không đăng nhập chọn mẫu, sửa số lượng, đổi mẫu hai chiều, xóa, dán link, nhận mã BG, xem báo giá và tạo ba đơn riêng ở mỗi độ rộng. Tổng 147.000 ₫. Trả sau 0 + 147.000, cọc 73.500 + 73.500, trả hết 147.000 + 0. Đã thu thực tế 0. Sau xác nhận vận chuyển và sửa phí, tổng lần lượt 150.000 và 151.000. Ảnh sending dừng điều hướng trong trình duyệt kiểm thử sau sự kiện gửi, sau đó tải lại và gửi thật đến PHP cục bộ. Có 6 bước xử lý, hủy, khôi phục, từ chối đơn và thông báo nội bộ. Chưa có thao tác từ chối báo giá riêng.

Không có sản phẩm nhập bằng tiện ích trong gói. [Lỗi tại nguồn](../php-1813/sources.txt). Ảnh source là biểu mẫu nhập tay và liên kết trong ca kiểm thử, không xác nhận sản phẩm thật trên 1688. Mọi đường dẫn thử hosting bị chặn tại CONNECT, kể cả khi chạy Chromium 390 và desktop. Không gửi POST thật. Không suy ra phiên bản hoặc tình trạng ứng dụng từ lỗi này.

Giao diện trắng, xám, đen. Kiểm tra màu tính toán trên phần tử đang hiển thị, bao gồm chữ, nền, viền trên, bóng, nét và tô SVG. Không tính pixel ảnh. Kiểm tra chiều rộng trang, ảnh giải mã, kích thước nút và chữ, tràn điều khiển. Không thay thế đánh giá thủ công trên thiết bị thật.

Liên kết Sản phẩm ở menu, chân trang và banner cũ trỏ về danh mục. php_header kiểm tra phản hồi cho liên kết đầu và cuối trang trên 7 tuyến ở 2 độ rộng. php_banner187 kiểm tra cả đích danh mục sau khi xuất bản. Chưa tái hiện nguyên nhân 404 trên máy chủ thật.

Bản PHP cục bộ, Chromium tự động. Dữ liệu kiểm thử nằm trong thư mục tạm, ảnh danh mục lấy từ repo. Không phải ảnh của hosting, điện thoại vật lý hoặc kết quả gọi AI thật. Ảnh giỏ cũ và nhãn TEST mô tả trường hợp nâng cấp. Trên bộ 8 sản phẩm, 4 thẻ thường có ảnh vuông tải được, 4 mục nội bộ chỉ hiện trong Admin. Kiểm tra văn bản khách và thuộc tính theo các kịch bản, chưa OCR toàn bộ ảnh.

php_banner187 giữ phản hồi ảnh 1.600 ms ở 1366 và 390px, đo khung ảnh và ô tìm kiếm trước và sau khi tải hoặc gặp lỗi. Cả hai giữ nguyên tọa độ và kích thước. Dùng ảnh WebP sẵn có trong repo với mạng kiểm thử có kiểm soát. php_release171, php_release172 và php_release173 kiểm tra thêm tệp trùng sau khi cắt, tệp trùng ảnh bìa, ba bản gốc riêng và tải tệp không dùng JavaScript. Kiểm tra công khai từ môi trường này bị proxy chặn 403, chưa đọc cấu hình thật của shop.

Ba tệp ảnh kiểm thử từ mooz-test (fashion.jpg, portrait.jpg, character.webp) được tải qua Admin cục bộ. Kiểm tra SHA-256, tham chiếu, ảnh tải được sau nâng cấp 1.8.13 → 1.8.14, tải lại, khôi phục, nâng lại và đổi bộ nhớ đệm. Không có tệp của chủ shop. Kẹp cáp dùng ca tính giá 0,75 CNY và chưa có bìa sạch. Ảnh túi chỉ dùng cho sản phẩm túi để kiểm tra ảnh bìa và phóng to. [Thanh mua sau khi cuộn](cable-scroll-390.png).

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

## Khách vãng lai và xử lý đơn

| Bước | Desktop | Mobile |
|---|---|---|
| filtered | [1366](flow-filtered-1366.png) | [390](flow-filtered-390.png) |
| product | [1366](flow-product-1366.png) | [390](flow-product-390.png) |
| gallery | [1366](flow-gallery-1366.png) | [390](flow-gallery-390.png) |
| edited | [1366](flow-edited-1366.png) | [390](flow-edited-390.png) |
| variant | [1366](flow-variant-1366.png) | [390](flow-variant-390.png) |
| empty | [1366](flow-empty-1366.png) | [390](flow-empty-390.png) |
| link-error | [1366](flow-link-error-1366.png) | [390](flow-link-error-390.png) |
| sending | [1366](flow-sending-1366.png) | [390](flow-sending-390.png) |
| waiting | [1366](flow-waiting-1366.png) | [390](flow-waiting-390.png) |
| offer | [1366](flow-offer-1366.png) | [390](flow-offer-390.png) |
| source | [1366](flow-source-1366.png) | [390](flow-source-390.png) |
| shop-confirm | [1366](flow-shop-confirm-1366.png) | [390](flow-shop-confirm-390.png) |
| pay-later | [1366](flow-pay-later-1366.png) | [390](flow-pay-later-390.png) |
| receipt-later | [1366](flow-receipt-later-1366.png) | [390](flow-receipt-later-390.png) |
| pay-deposit | [1366](flow-pay-deposit-1366.png) | [390](flow-pay-deposit-390.png) |
| receipt-deposit | [1366](flow-receipt-deposit-1366.png) | [390](flow-receipt-deposit-390.png) |
| pay-full | [1366](flow-pay-full-1366.png) | [390](flow-pay-full-390.png) |
| receipt-full | [1366](flow-receipt-full-1366.png) | [390](flow-receipt-full-390.png) |
| ops-confirm_shipping | [1366](flow-ops-confirm_shipping-1366.png) | [390](flow-ops-confirm_shipping-390.png) |
| shipping | [1366](flow-shipping-1366.png) | [390](flow-shipping-390.png) |
| ops-edit | [1366](flow-ops-edit-1366.png) | [390](flow-ops-edit-390.png) |
| revised | [1366](flow-revised-1366.png) | [390](flow-revised-390.png) |
| simulated-deposit | [1366](flow-simulated-deposit-1366.png) | [390](flow-simulated-deposit-390.png) |
| simulated-full | [1366](flow-simulated-full-1366.png) | [390](flow-simulated-full-390.png) |
| ops-contact | [1366](flow-ops-contact-1366.png) | [390](flow-ops-contact-390.png) |
| notification | [1366](flow-notification-1366.png) | [390](flow-notification-390.png) |
| cancel | [1366](flow-cancel-1366.png) | [390](flow-cancel-390.png) |
| ops-restore | [1366](flow-ops-restore-1366.png) | [390](flow-ops-restore-390.png) |
| restore | [1366](flow-restore-1366.png) | [390](flow-restore-390.png) |
| ops-reject | [1366](flow-ops-reject-1366.png) | [390](flow-ops-reject-390.png) |
| reject | [1366](flow-reject-1366.png) | [390](flow-reject-390.png) |
| tracking-1 | [1366](flow-tracking-1-1366.png) | [390](flow-tracking-1-390.png) |
| closing-1 | [1366](flow-closing-1-1366.png) | [390](flow-closing-1-390.png) |
| tracking-2 | [1366](flow-tracking-2-1366.png) | [390](flow-tracking-2-390.png) |
| closing-2 | [1366](flow-closing-2-1366.png) | [390](flow-closing-2-390.png) |
| tracking-3 | [1366](flow-tracking-3-1366.png) | [390](flow-tracking-3-390.png) |
| closing-3 | [1366](flow-closing-3-1366.png) | [390](flow-closing-3-390.png) |
| tracking-4 | [1366](flow-tracking-4-1366.png) | [390](flow-tracking-4-390.png) |
| closing-4 | [1366](flow-closing-4-1366.png) | [390](flow-closing-4-390.png) |
| tracking-5 | [1366](flow-tracking-5-1366.png) | [390](flow-tracking-5-390.png) |
| closing-5 | [1366](flow-closing-5-1366.png) | [390](flow-closing-5-390.png) |
| tracking-6 | [1366](flow-tracking-6-1366.png) | [390](flow-tracking-6-390.png) |
| closing-6 | [1366](flow-closing-6-1366.png) | [390](flow-closing-6-390.png) |
| minimum | [1366](flow-minimum-1366.png) | [390](flow-minimum-390.png) |
| stale | [1366](flow-stale-1366.png) | [390](flow-stale-390.png) |
| quotes-admin | [1366](flow-quotes-admin-1366.png) | [390](flow-quotes-admin-390.png) |
| quotes-buyer | [1366](flow-quotes-buyer-1366.png) | [390](flow-quotes-buyer-390.png) |
| merged | [1366](flow-merged-1366.png) | [390](flow-merged-390.png) |
| guest-full | [1366](flow-guest-full-1366.png) | [390](flow-guest-full-390.png) |
| guest-later | [1366](flow-guest-later-1366.png) | [390](flow-guest-later-390.png) |
| guest-deposit | [1366](flow-guest-deposit-1366.png) | [390](flow-guest-deposit-390.png) |
| replacement | [1366](flow-replacement-1366.png) | [390](flow-replacement-390.png) |
| changed | [1366](flow-changed-1366.png) | [390](flow-changed-390.png) |
| archive | [1366](flow-archive-1366.png) | [390](flow-archive-390.png) |
| restored | [1366](flow-restored-1366.png) | [390](flow-restored-390.png) |

## Phạm vi và các lần chạy lại

So với b62ea0c, giao diện đổi trong infinity/views.php, modules/editor.php, modules/forms.php, shop.css và verify.js. Không chỉnh tác vụ máy chủ. Bộ thử php_journeys.py dùng trình duyệt với kho cục bộ tách riêng. Lượt thử chặn điều hướng ban đầu bị treo, đã dừng và thay bằng kiểm tra trạng thái ngay sau khi gửi rồi thử POST riêng. php_visual đã đổi bộ chọn phương thức thanh toán sau khi giỏ có thêm ô mẫu. php_release173 hết thời gian tải một lần và đạt khi chạy lại. Chỉ tính lần cuối theo cấu hình. Không tính đường truyền thật vào số bài đạt.

Bốn lượt kiểm tra hosting gồm 21, 21, 26 và 26 mục theo luồng, có lặp URL. Tất cả bị chặn trước khi đọc trang. ID 1 là đích thử kết nối, không xác định sản phẩm nhập thật. Muốn nghiệm thu cần môi trường truy cập được hosting, phiên Admin được ủy quyền, ảnh gốc, mã sản phẩm và trang nguồn thật. Không có bằng chứng đặt hàng, thanh toán hay nhận thông báo Zalo bên ngoài.
