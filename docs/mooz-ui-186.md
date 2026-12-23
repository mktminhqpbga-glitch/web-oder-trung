# Đối chiếu màn hình MooZ PHP 1.8.6

Đọc mã [mooz-test 0ce8aaa](https://github.com/mktminhqpbga-glitch/mooz-test/tree/0ce8aaa834116960b36262a34bf487dfbd2f4eac) và [PHP 1.8.5](https://github.com/mktminhqpbga-glitch/web-oder-trung/tree/6bb24c7/infinity). Cột PHP là gói hosting trong Git, chưa đọc máy chủ đang chạy. [Ảnh và kết quả](evidence/php-186/report.md). [Đối chiếu nghiệp vụ](mooz-test-compare.md).

## Mua hộ · quote.php, app/quote-ui.php và admin/quotes.php

| Khối tham chiếu | PHP 1.8.5 | 1.8.6 và giới hạn |
|---|---|---|
| Điều hướng tìm, yêu cầu, giỏ, đơn | Tách Báo giá và Dán link, có bộ đếm giỏ | Giữ URL, thêm ba bước trên hai trang |
| search · tiêu đề, ảnh bìa, giới thiệu | Banner chỉ ở trang chủ | Thêm banner đang bật và nội dung công khai tại Báo giá |
| search · tỷ giá, phí, cọc, vận chuyển | Rải ở trang chủ và chi tiết | Đưa cả bốn vào Báo giá từ cấu hình |
| Từ khóa, shop, thẻ, URL | Đã tìm được, gợi ý chưa đủ | Ghi rõ cách tìm, hàng do shop duyệt, phí và ship tham khảo |
| Kết quả, thẻ, ảnh, giá, MOQ, nguồn, mẫu | Thẻ và chi tiết có ảnh, giá, phân loại và dữ liệu nguồn khi có | Giữ ảnh, thêm nhắc kiểm tra mẫu. Bỏ qua liên kết mở 1688 của mẫu theo yêu cầu bảo mật nguồn |
| Không khớp, gửi yêu cầu, mã theo dõi | Có trạng thái chờ và biểu mẫu link | Nêu rõ nhập tay. Yêu cầu chỉ bằng từ khóa cần luồng hỗ trợ lưu thay cho URL |
| requests · chi tiết, chờ, đã báo, liên hệ | Có danh sách, BG, ảnh và trạng thái | Nêu rõ Zalo mô phỏng. Không tạo mã gửi Zalo giả |
| cart · cập nhật, bỏ, trống, phí, cọc, trả đủ | Có giỏ và thông tin nhận hàng thật | Cảnh báo trước khi chọn phương thức. Đơn vẫn gửi tới shop, không có cổng thu tiền |
| orders, order · danh sách, trạng thái, số tiền | Có mã, dòng hàng, lịch sử, chi tiết | Ghi thanh toán mô phỏng tại danh sách và chi tiết. Giữ số liệu thực của đơn |
| Chân trang · ba mục mở rộng | Liên hệ và hai đoạn văn | Thêm Đặt hàng, Vận chuyển, Hoàn cọc và chú thích Zalo. ETA và chính sách do shop quản lý, hướng dẫn đặt hàng dùng chữ cố định vì chưa có trường riêng |
| catalog · thêm, sửa, duyệt, ảnh, giá CNY | Có sản phẩm, ảnh, AI, MOQ và nguồn | Hướng dẫn Admin nhập thủ công, tên Việt, ảnh đúng mẫu, nhóm nguồn nội bộ. Không hứa kết nối 1688 |
| requests · xử lý link | Có hàng chờ, ảnh BG, bổ sung dữ liệu, nháp | Thêm chỉ dẫn nhập tay và liên hệ nội bộ. Không đổi ghép ảnh |
| orders · đơn thử | Đơn gửi thật và cập nhật thủ công | Nêu phạm vi mô phỏng ở thanh toán và Zalo. Không gắn nhãn giả lập cho đơn thật |
| profile · công khai, bản nháp, xem trước | Tách nội dung, logo, thông báo và banner | Giữ xem trước desktop/390px theo từng khối. Chưa có iframe xem toàn bộ shop theo bản nháp, cần luồng cấp phiên xem trước |
| profile · lịch sử, áp dụng, quay lại | Nhật ký và khôi phục theo mục | Giữ quy trình xuất bản hiện có. Áp dụng bắt buộc đúng phiên bản preview cần khóa phiên phía server |
| Lỗi, thành công, đang tải, 404 | Thông báo, xác nhận, trạng thái gửi, tải ảnh và trang lỗi | Giữ hành vi hiện có. Không dựng tiến độ hay cam kết tra nguồn tự động |

## Các trang cửa hàng còn lại trong thư mục gốc

| Tệp PHP của mẫu | PHP hosting và quyết định |
|---|---|
| index, products, search, product | Trang chủ, lọc, thẻ vuông, xem nhanh và chi tiết. Giữ lưới responsive, cập nhật diễn giải nhập giá và liên hệ |
| categories, collections | Lọc theo nguồn. Cần dữ liệu cây danh mục và bộ sưu tập để dựng hai trang riêng |
| mixmatch, wishlist | Chưa có quan hệ phối đồ hoặc danh sách yêu thích theo tài khoản |
| cart, checkout, order-success, thank-you, order-tracking | Giỏ kèm chốt, thông báo thành công, danh sách và chi tiết thay trang cảm ơn riêng. Không công khai tra đơn của người khác |
| login, register, logout, account | Đăng nhập, đăng ký mở rộng, đăng xuất, hồ sơ và sổ địa chỉ |
| forgot-password, recovery, reset-password | Dùng mã khôi phục hiện có. Không hứa gửi email |
| contact, about, faq | Nội dung công khai, chat và ba mục hướng dẫn. Chưa có kho trang giới thiệu hoặc FAQ tùy biến |
| policies, policy, shipping-policy, return-policy | Hiển thị thông tin giao hàng và hoàn cọc của shop. Chính sách đổi trả riêng cần văn bản đã duyệt |
| privacy-policy, terms | Chưa có văn bản pháp lý được chủ shop duyệt, không sao chép chính sách của cửa hàng mẫu |
| blog, article | Chưa có nguồn bài viết |
| feedback, warranty, exchange-photo | Chat hỗ trợ, chưa có hồ sơ khảo sát, bảo hành và ảnh đổi hàng |
| claim-social-voucher, review-helpful-api | Thiếu dịch vụ cấp voucher và bình chọn. Không dựng nút không lưu được |
| 404 | Giữ trang không tìm thấy của PHP |
| cart-action-api, cart-api, chat-api, ai-read-api, analytics-event, client-health, robots, sitemap, manifest, theme-style, config và config.sample | Điểm kỹ thuật, tài nguyên hoặc cấu hình. Không phải màn hình khách. Cloudflare Worker riêng chỉ trả dữ liệu kiểm tra |

## Admin mở rộng · admin/index.php và các trang độc lập

| Màn hình hoặc nhóm view của mẫu | PHP hosting và phần cần luồng |
|---|---|
| dashboard, analytics | Thống kê nhanh trên Đơn hàng. Thiếu chuỗi thời gian và báo cáo phân tích |
| orders, order-print-paper, batch-print, bulk-order-edit, packing-labels, order-trash | Quản lý và in từng đơn. Cần thao tác hàng loạt, nhãn và quyền phục hồi trước khi thêm công cụ |
| external-orders, abandoned, leads | Thiếu đơn ngoài sàn, giỏ bỏ dở và dữ liệu khách tiềm năng |
| packing, operations | Có trạng thái kho và phí hai chặng. Thiếu quét mã, đối soát và dữ liệu vận đơn |
| warranty, returns, exchange-request | Chat và chính sách. Cần trạng thái yêu cầu, phê duyệt, ảnh và hoàn tiền |
| customers, roles | Tìm đơn theo khách. Chưa có CRM và mô hình quyền nhiều nhân viên |
| chat, notifications | Chat shop và bộ đếm link. Chưa có hộp thông báo riêng |
| products, attributes, size-guides | Có ảnh, biến thể và mô tả. Thiếu bảng size, thuộc tính cấu trúc |
| categories, collections, mixmatch | Chưa có thực thể và quan hệ để quản lý |
| inpost, import-catalog, repair-wookids-images | Form nhập tay và ảnh theo mã. Không chạy trình nhập, sửa ảnh riêng của kho khác |
| gifts, reviews, promotions, vouchers | Cần quy tắc ưu đãi và dữ liệu đánh giá từ phần luồng |
| blog, ads, seo, pages | Banner và nội dung công khai hiện có. Thiếu CMS bài viết, chiến dịch và chỉ mục SEO |
| home-layout, home-layout-list, navigation, theme, theme-upload | Sắp xếp banner, logo, nội dung. Không có trình menu, theme và bố cục tùy ý |
| media | Ảnh theo sản phẩm, BG, logo và banner. Cần kho media và quyền chọn lại ảnh |
| store, settings | Nội dung, cấu hình, giá và AI. Thêm giới hạn thanh toán. Không có cấu hình tên miền hay kết nối mạng xã hội |
| app-hub, app-center, telegram | Thiếu đăng ký ứng dụng và tích hợp nhắn tin. Không hiển thị trạng thái kết nối giả |
| assist-ai, description-ai, ai-product-image, ai-chat, ai-report | Có cấu hình, gợi ý dịch, ảnh. Chưa có trợ lý hội thoại hoặc báo cáo. Chưa xác minh key thật |
| quality, security, operational-health, security-errors, js-error | Kiểm kê và lịch sử cập nhật. Thiếu dịch vụ giám sát, thống kê lỗi và cảnh báo |
| login, logout, login-2fa, forgot-password, reset-password | Đăng nhập, đăng xuất. Thiếu 2FA và cấp lại quyền Admin qua email |
| updates, updater, backups | Cập nhật và quay lại mã. Không đồng nhất với sao lưu hoặc phục hồi dữ liệu |
| actions, order-workflow-actions, shell-start, shell-end, order-bulk-checkbox, order-bulk-toolbar, order-mark-filter, order-product-picker, dashboard-orders-chart | Bộ xử lý và thành phần thuộc các màn trên. Không mở tuyến mới hoặc thêm lựa chọn cần dữ liệu chưa có |

Phạm vi chỉ gồm trình bày. Các mục thiếu cần dữ liệu, quyền hoặc xử lý máy chủ được giữ ngoài gói thay đổi. Không thêm sản phẩm mẫu vào gói.

## Chi tiết hiển thị và thao tác theo DESIGN.md

| Mẫu chung | Quyết định PHP |
|---|---|
| Tab đầu tiên tới nội dung, trạng thái đang chọn | Thêm lối tắt bàn phím trước logo cho khách và Admin, kiểm tra Tab rồi Enter. Giữ aria-current và hộp chọn hiện hành. Chưa kiểm hết vòng focus trong từng hộp thoại |
| Thẻ 4:5 có yêu thích, viền be, bo 12px | Giữ ảnh vuông, bo tròn và lưới đều của bản khách đã chốt. Chưa có kho yêu thích. Giữ nền trắng, nút đen và chữ lớn |
| Điều khiển 44px, lề nhỏ 12–16px | Giữ kích thước chạm, khoảng cách và kiểm tra tràn ở 390px. Dùng thẻ đơn thay bảng rộng, hướng dẫn mở được khi tắt JavaScript |
| Đổi biến thể trong giỏ, kiểm tồn | Giữ chọn mẫu ở chi tiết và chọn nhanh. Đổi mẫu ngay trong giỏ cần luồng xác minh tồn và giá |
| Lọc, sắp xếp, menu và báo cáo | Dùng liên kết và form hiện có, không tạo dữ liệu biểu đồ. Máy chủ cần tách doanh số hoàn tất, đơn đang chờ và lượt xem để triển khai báo cáo như mẫu |

## Kiểm tra phạm vi tài liệu

Chạy `python tests/php_reference186.py /đường/dẫn/mooz-test`. Đối chiếu tên 50 tệp PHP ở thư mục gốc, 20 tệp Admin, 22 thành phần admin/views và 39 khóa view tìm được trong menu và nhánh điều kiện Admin. Các tập này chồng lấn và có cả API. Kiểm tra tên trong tài liệu không chứng minh chức năng đã được chuyển sang PHP. Bản tham chiếu được đọc từ Git, không có phiên đăng nhập vào trang mẫu đang chạy.
