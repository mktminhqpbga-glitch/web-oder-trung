# MooZ PHP 1.8.21 · Kiểm tra giao diện

[Bảng đối chiếu](../../mooz-ui-186.md) · [Kết quả](results.txt) · [Chỉ số trình duyệt](metrics.json)

[Quy chuẩn mới](../../mooz-design.md) · [Truy cập hosting](hosting.txt) · [Chỉ số 180 lượt đo](metrics.json)

![Trang chủ và trang chi tiết](store.jpg)

![Báo giá, ảnh chữ và giỏ trên mobile](quote.jpg)

![Admin và giỏ](admin.jpg)

![Xem trước, lịch sử sửa phí và thông báo](admin-order.jpg)

Các bản ghép trên chỉ dùng để xem nhanh. Mở từng liên kết bên dưới để xem ảnh chụp đầy đủ, gồm ảnh toàn trang và ảnh riêng của từng khối.

## Phạm vi và kiểm chứng

[Chạy lại D1 trên ZIP tích hợp](D1.txt) bằng tập lệnh kiểm tra tạm thời, ngoài ma trận chính. Đã tái hiện BG-16 thiếu ảnh cục bộ khi xóa ảnh sản phẩm sau khi đặt trên 1.8.18. Bản mới cho quản trị viên xem lại ảnh còn trong đơn cùng chủ và khôi phục riêng BG. [Sau khi bấm khôi phục](bg-recovered-390.png). Tệp màu trong ca kiểm thử dùng để đối chiếu byte, không phải hình thật của Kẹp cáp. Không thể khôi phục nếu chưa từng có ảnh phù hợp. Đây là một nguyên nhân có thể xảy ra, chưa xác định nguyên nhân trên hosting.

Trong phiên quản trị sau khi cập nhật, mở Ảnh BG → Kiểm tra ảnh hiển thị → Tải kết quả kiểm tra BG. Chỉ có ảnh nhúng đã giải mã mới được tính vào số ảnh nhúng khác nhau. Cặp trùng cần kiểm tra cả hai dòng. [Trường hợp trùng ảnh](duplicates-390.png). Các ảnh ngoài chưa được đối chiếu byte. Tệp mooz-bg.json ghi phiên bản, tên miền, thời gian, độ rộng, mã BG, mã HTTP trang chi tiết, kết quả, kích thước và SHA-256 khi trình duyệt hỗ trợ. Không xuất nội dung ảnh, URL nguồn, cookie, khóa hay thông tin khách. Kết quả Admin không xác nhận quyền đọc của chủ BG.

Trang chủ hẹp [320px](home-320.png), [360px](home-360.png), [430px](home-430.png). Kiểm tra thêm [320px](entry-account-320.png), [360px](entry-account-360.png), [430px](entry-account-430.png).

[SHA-256 ZIP](archive.sha256) · [SHA-256 từng tệp](files.sha256) · [Q2](../../Q2-flow.md)

Bản tích hợp 7cb79f7 gồm giao diện e5846ca và Q2 c8a21ca. Đã kiểm tra sửa phí đã xác nhận phải có lý do, số tiền đợt đầu được cập nhật, không thu tiền thật. Mã chốt giỏ cũ bị từ chối kể cả khi tạo lại giỏ giống ban đầu. Hai nguồn ảnh đơn mâu thuẫn không được dùng để khôi phục BG. Dữ liệu minh họa và dịch vụ cập nhật thử chạy ở máy cục bộ.

Kiểm tra ZIP bằng PHP 8.4, Chromium và 144 ca đối chiếu tiền. Có 36 trạng thái ở 320, 360, 390, 430 và 1920px, tổng 180 lượt. Ảnh chi tiết theo luồng ở 1366 và 390px. Dữ liệu thử nằm trong kho tạm. [Hướng dẫn cập nhật và quay lui](../../infinity.md).

- Ảnh phụ tải lỗi không làm mất bố cục của bìa. Khi chuyển ảnh sau lỗi, nhãn đi theo đúng ảnh đã duyệt. Khi tất cả ảnh lỗi, dùng bố cục không ảnh.
- Đổi phí trong Admin sẽ hiển thị giá trị cũ và mới, kể cả khi nhập 0. Đây là bản xem trước, không lưu và không tính lại giá. Tách nút từ chối khỏi biểu mẫu chỉnh phí.
- Liên kết lịch sử mở bảng thao tác và cho phép xóa bộ lọc mà vẫn ở đúng bảng. Kiểm tra khung tìm kiếm hẹp, tách hai nút báo giá và chat thành hàng đều nhau.
- Lệnh thử từ gốc repo với đường dẫn tham chiếu đã chuẩn bị `python tests/php_acceptance.py /tmp/moozref /tmp/dfinal --jobs 4`. Truy cập hosting chỉ đọc bằng `python tests/php_live_routes.py` và tùy chọn `--http`. Xem kết quả từng bộ ở results.txt.

- Tái hiện 0/16 trên 1.8.16 với link .htm và tham số chứa &amp;amp;. Sau cập nhật, chạy đối chiếu và kiểm tra từng mã BG khi nâng cấp, quay lui và nâng lại. [Mã và hash ảnh](auto.tsv). Ảnh màu 80×60 là tệp kiểm thử phân biệt từng mã, không phải ảnh bán hàng. Phép thử [lỗi đọc ở 390px](faults-390.png) chủ động tạo một lỗi 403, một ảnh hỏng và một thẻ sai mã, chỉ 13/16 được tính là mở thành công.
- Hai phân loại cùng mã, mỗi loại 3 × 2.756 ₫. Tổng 22.636 ₫ gồm 1.100 ₫ phí shop, 2.000 ₫ ship Trung → Việt, 3.000 ₫ giao khách. Sau sửa tuyến 4.000 ₫, Trả đủ 24.636 ₫, còn 0 ₫, thực thu 0 ₫. Xem [lịch sử](flow-journal-390.png).
- BG đã xác nhận cho 2 sản phẩm có tiền hàng 140.000 ₫, dịch vụ 7.000 ₫, phí shop 3.000 ₫, ship 10.000 ₫ và giao khách 5.000 ₫. Tổng 165.000 ₫ từ báo giá đến đơn. Thực thu 0 ₫. Một mã khác bị từ chối, không lộ lý do cho khách, không có nút mua. Có kiểm tra riêng hai phân loại không nhân đôi phí, không cho người khác đọc và không nhận lại giỏ cũ sau khi từ chối.
- Kho 16 BG kiểm tra [ảnh theo SHA-256](distinct.tsv) và quyền đọc. Không có dữ liệu hosting thật. Tình huống nhiều ảnh dùng hai tệp danh mục để kiểm tra thứ tự truyền ảnh, không đại diện cho sản phẩm Kẹp cáp. Ảnh chữ Trung là mẫu kiểm tra trình duyệt, không phải ảnh chủ shop. Chỉ tính hiển thị và phóng to, không khẳng định dịch chữ hay nhận diện tự động.
- Theo lần xác nhận trước đây của chủ shop, bản 1.8.18 hoạt động ở trang chủ, báo giá và đơn trên desktop. BG-16 thiếu ảnh và khó tìm đường vào Admin. Riêng từ Cloud, HTTP trả 403 và HTTPS CONNECT 403. Chromium 1366 và 390px gặp lỗi đường hầm HTTPS. Thử ngoài sandbox vẫn gặp Envoy 403. Không kiểm tra được phiên bản triển khai, đăng nhập, ảnh gốc hay yêu cầu ghi trên hosting. Cần môi trường được phép truy cập và phiên Admin được chủ shop cấp.

| Tình huống | Desktop | 390px |
|---|---|---|
| Xem trước phí | [1366px](flow-fee-draft-1366.png) | [390px](flow-fee-draft-390.png) |
| Lọc lịch sử | [1366px](flow-history-filter-1366.png) | [390px](flow-history-filter-390.png) |
| Khôi phục ảnh từ đơn | [1366px](flow-repair-1366.png) | [390px](flow-repair-390.png) |
| Khách thường không có thanh Admin | [1366px](flow-customer-account-1366.png) | [390px](flow-customer-account-390.png) |
| Lối vào Admin từ tài khoản | [1366px](flow-entry-account-1366.png) | [390px](flow-entry-account-390.png) |
| Lối vào Admin từ cửa hàng | [1366px](flow-entry-home-1366.png) | [390px](flow-entry-home-390.png) |
| Báo cáo kiểm kê cục bộ | [JSON](check-1366.json) | [JSON](check-390.json) |
| Mở 16 ảnh trong Kiểm kê | [1366px](flow-open-1366.png) | [390px](flow-open-390.png) |
| BG-16 sau nâng lại · khách | [1366px](flow-legacy-buyer-1366.png) | [390px](flow-legacy-buyer-390.png) |
| BG-16 sau nâng lại · Admin | [1366px](flow-legacy-admin-1366.png) | [390px](flow-legacy-admin-390.png) |
| Phí BG | [Khách](flow-bg-result-1366.png) | [Khách](flow-bg-result-390.png) |
| Admin xác nhận | [Admin](flow-confirm_bg_fees-1366.png) | [Admin](flow-confirm_bg_fees-390.png) |
| BG từ chối | [Khách](flow-bg-declined-1366.png) | [Khách](flow-bg-declined-390.png) |
| Ảnh chứa chữ | [Ảnh thứ ba](flow-characters-1366.png) | [Ảnh thứ ba](flow-characters-390.png) |
| Thực thu | [Đơn BG](flow-bg-receipt-1366.png) | [Đơn BG](flow-bg-receipt-390.png) |
| Lịch sử | [Kiểm kê](flow-journal-1366.png) | [Kiểm kê](flow-journal-390.png) |

Ảnh và dữ liệu thu từ bản PHP giải nén trong thư mục tạm, mỗi phiên khách dùng kho riêng của trình duyệt. Tại 390px, Chromium dùng thao tác chạm. Không phải ảnh điện thoại vật lý. Không có giao dịch thật. Tỷ giá 3.500 ₫, phí dịch vụ 5%, đặt cọc 50%. Đã thu thực tế 0 ₫ trong các ca mô phỏng.

| Kiểm tra | Desktop | 390px |
|---|---|---|
| Mẫu và giỏ | [Chi tiết](flow-product-1366.png) | [Chi tiết](flow-product-390.png) |
| Báo giá | [Kết quả](flow-offer-1366.png) | [Kết quả](flow-offer-390.png) |
| Xem trước | [Bản sửa](flow-preview-before-1366.png) | [Sau lưu](flow-preview-after-390.png) |
| Thanh toán | [Trả đủ](flow-pay-full-1366.png) | [Trả đủ](flow-pay-full-390.png) |
| Nhật ký | [Phí](flow-ops-edit-1366.png) | [Phí](flow-ops-edit-390.png) |
| Thông báo | [Khách](flow-notification-1366.png) | [Khách](flow-notification-390.png) |
| Banner | [Khôi phục](flow-restored-1366.png) | [Khôi phục](flow-restored-390.png) |

Chạy lại từ gốc repo với PHP 8.4, Chromium, Playwright, Node và lịch sử Git đầy đủ. Dùng python tests/php_acceptance.py /đường/dẫn/mooz-test /tmp/mooz-check để đối chiếu dựa trên ZIP và tệp cập nhật đã tạo. Dùng python tests/php_live_routes.py và thêm --http để kiểm tra đường truyền riêng. Các phép thử AI trong ma trận dùng dịch vụ cục bộ trong môi trường thử.

Giao diện trắng, xám, đen. Kiểm tra màu tính toán trên phần tử đang hiển thị, bao gồm chữ, nền, viền trên, bóng, nét và tô SVG. Không tính pixel ảnh. Kiểm tra chiều rộng trang, ảnh giải mã, kích thước nút và chữ, tràn điều khiển. Không thay thế đánh giá thủ công trên thiết bị thật.

Liên kết Sản phẩm ở menu, chân trang và banner cũ trỏ về danh mục. php_header kiểm tra phản hồi cho liên kết đầu và cuối trang trên 7 tuyến ở 2 độ rộng. php_banner187 kiểm tra cả đích danh mục sau khi xuất bản. Chưa tái hiện nguyên nhân 404 trên máy chủ thật.

Bản PHP cục bộ, Chromium tự động. Dữ liệu kiểm thử nằm trong thư mục tạm, ảnh danh mục lấy từ repo. Không phải ảnh của hosting, điện thoại vật lý hoặc kết quả gọi AI thật. Ảnh giỏ cũ và nhãn TEST mô tả trường hợp nâng cấp. Trên bộ 8 sản phẩm, 4 thẻ thường có ảnh vuông tải được, 4 mục nội bộ chỉ hiện trong Admin. Kiểm tra văn bản khách và thuộc tính theo các kịch bản, chưa OCR toàn bộ ảnh.

php_banner187 giữ phản hồi ảnh 1.600 ms ở 1366 và 390px, đo khung ảnh và ô tìm kiếm trước và sau khi tải hoặc gặp lỗi. Cả hai giữ nguyên tọa độ và kích thước. Dùng ảnh WebP sẵn có trong repo với mạng kiểm thử có kiểm soát. php_release171, php_release172 và php_release173 kiểm tra thêm tệp trùng sau khi cắt, tệp trùng ảnh bìa, ba bản gốc riêng và tải tệp không dùng JavaScript. Kiểm tra công khai từ môi trường này bị proxy chặn 403, chưa đọc cấu hình thật của shop.

Ba tệp ảnh kiểm thử từ mooz-test (fashion.jpg, portrait.jpg, character.webp) được tải qua Admin cục bộ. Kiểm tra SHA-256, tham chiếu, ảnh tải được sau nâng cấp 1.8.20 → 1.8.21, tải lại, khôi phục, nâng lại và đổi bộ nhớ đệm. Không có tệp của chủ shop. Kẹp cáp dùng ca tính giá 0,75 CNY và chưa có bìa sạch. Không gắn ảnh túi hoặc ảnh khác vào Kẹp cáp. [Thanh mua sau khi cuộn](cable-scroll-390.png).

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
| customer-account | [1366](flow-customer-account-1366.png) | [390](flow-customer-account-390.png) |
| customer-home | [1366](flow-customer-home-1366.png) | [390](flow-customer-home-390.png) |
| repair | [1366](flow-repair-1366.png) | [390](flow-repair-390.png) |
| entry-home | [1366](flow-entry-home-1366.png) | [390](flow-entry-home-390.png) |
| entry-account | [1366](flow-entry-account-1366.png) | [390](flow-entry-account-390.png) |
| history-filter | [1366](flow-history-filter-1366.png) | [390](flow-history-filter-390.png) |
| open | [1366](flow-open-1366.png) | [390](flow-open-390.png) |
| legacy-buyer | [1366](flow-legacy-buyer-1366.png) | [390](flow-legacy-buyer-390.png) |
| legacy-admin | [1366](flow-legacy-admin-1366.png) | [390](flow-legacy-admin-390.png) |
| approved-cover | [1366](flow-approved-cover-1366.png) | [390](flow-approved-cover-390.png) |
| approved-preview | [1366](flow-approved-preview-1366.png) | [390](flow-approved-preview-390.png) |
| detail-photo | [1366](flow-detail-photo-1366.png) | [390](flow-detail-photo-390.png) |
| bg-charges | [1366](flow-bg-charges-1366.png) | [390](flow-bg-charges-390.png) |
| bg-result | [1366](flow-bg-result-1366.png) | [390](flow-bg-result-390.png) |
| bg-checkout | [1366](flow-bg-checkout-1366.png) | [390](flow-bg-checkout-390.png) |
| bg-declined | [1366](flow-bg-declined-1366.png) | [390](flow-bg-declined-390.png) |
| bg-receipt | [1366](flow-bg-receipt-1366.png) | [390](flow-bg-receipt-390.png) |
| confirm_bg_fees | [1366](flow-confirm_bg_fees-1366.png) | [390](flow-confirm_bg_fees-390.png) |
| reject_bg | [1366](flow-reject_bg-1366.png) | [390](flow-reject_bg-390.png) |
| characters | [1366](flow-characters-1366.png) | [390](flow-characters-390.png) |
| fees | [1366](flow-fees-1366.png) | [390](flow-fees-390.png) |
| fee-draft | [1366](flow-fee-draft-1366.png) | [390](flow-fee-draft-390.png) |
| journal | [1366](flow-journal-1366.png) | [390](flow-journal-390.png) |
| manual | [1366](flow-manual-1366.png) | [390](flow-manual-390.png) |
| rejected | [1366](flow-rejected-1366.png) | [390](flow-rejected-390.png) |
| full | [1366](flow-full-1366.png) | [390](flow-full-390.png) |
| owner | [1366](flow-owner-1366.png) | [390](flow-owner-390.png) |
| admin | [1366](flow-admin-1366.png) | [390](flow-admin-390.png) |
| filtered | [1366](flow-filtered-1366.png) | [390](flow-filtered-390.png) |
| product | [1366](flow-product-1366.png) | [390](flow-product-390.png) |
| gallery | [1366](flow-gallery-1366.png) | [390](flow-gallery-390.png) |
| preview-before | [1366](flow-preview-before-1366.png) | [390](flow-preview-before-390.png) |
| preview-after | [1366](flow-preview-after-1366.png) | [390](flow-preview-after-390.png) |
| product-preview | [1366](flow-product-preview-1366.png) | [390](flow-product-preview-390.png) |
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
