# MooZ PHP 1.8.8 · Báo giá 1688 nhập tay và đơn mô phỏng

Bản nền là [1.8.7, 702d61e](https://github.com/mktminhqpbga-glitch/web-oder-trung/commit/702d61e) với lọc banner trùng và xử lý ảnh tải chậm, kế thừa giao diện [1.8.6, 99a7b8a](https://github.com/mktminhqpbga-glitch/web-oder-trung/commit/99a7b8a), sau [1.8.5, 6bb24c7](https://github.com/mktminhqpbga-glitch/web-oder-trung/commit/6bb24c7c67108885d587328de3d37d5a161c2018), kế thừa giao diện 1.8.4 tại 40db086. Mã tham chiếu là [mooz-test, 0ce8aaa](https://github.com/mktminhqpbga-glitch/mooz-test/tree/0ce8aaa834116960b36262a34bf487dfbd2f4eac), nhất là [đặc tả pilot](https://github.com/mktminhqpbga-glitch/mooz-test/blob/0ce8aaa834116960b36262a34bf487dfbd2f4eac/docs/quote-pilot.md), quote.php, admin/quotes.php, app/quotes.php, app/quote-profile.php và app/quote-ui.php.

Cột hosting dưới đây chỉ gói PHP trong Git. Proxy trả 403 khi mở mooz.gt.tc. Không xác minh được phiên bản đang cài, dữ liệu thật của 16 BG, đơn MZF68922F4E806129C, thiết bị vật lý, Safari hoặc MySQL trên máy chủ. Không có tin Zalo, thanh toán, giao hàng hay tạo đơn thực tế. Đã đọc mã và chạy hàm tính giá tham chiếu, chưa chạy toàn bộ ứng dụng bán lẻ mooz-test. [Vị trí mã tham chiếu](reference.txt) và [nhật ký chạy gói PHP](results.txt) là hai loại bằng chứng riêng.

[Đối chiếu giao diện của bản nền](../../mooz-ui-186.md) liệt kê 50 tệp PHP gốc, 20 tệp Admin, 22 khối Admin và 39 khóa view. php_reference186 kiểm tra độ phủ tên, không xác nhận hoạt động của từng trang. Bản này bổ sung phần từ khóa, mô phỏng, lịch sử và thẻ mà tài liệu 1.8.6 ghi là thiếu. Những khoảng cách của hệ bán lẻ được ghi riêng bên dưới.

## Bảy phản hồi từ hosting 1.8.5

Kiểm tra cục bộ bằng tests/php_host188.py trên ZIP. [Chi tiết từng BG](bg.tsv) · [Ảnh khách](auto-bg16-buyer-390.png) · [Ảnh Admin](auto-bg16-admin-390.png)

| Mục | Thao tác và trạng thái | Kết quả trên dữ liệu tái hiện |
|---|---|---|
| 1. Ảnh | Cài ZIP từ 6bb24c7, nhập 4 sản phẩm công khai với 4 WebP của repo, gửi 16 URL theo 4 dạng. Giải nén bản mới, giữ nguyên config và JSON mã hóa. | 0/16 → 16/16 gồm BG-16. So byte gốc với cả hai vai trò. Mã cũ bỏ sót m.detail, dấu / cuối và offerId ở offer_detail. Không tự cấp giá. Thiếu mã, nguồn chưa duyệt hoặc chưa có ảnh thì để trống. Hai bản ghi dùng cùng ảnh vẫn ghép được. Hai ảnh khác nhau cùng mã bị giữ lại để Admin đối chiếu. |
| 2. Shop chờ dịch | Admin sửa sản phẩm báo riêng, nhập shop_vi và origin_vi. | Khách thấy Núi Xanh và Hàng Châu thay cho trạng thái chờ. Khách khác không đọc được. Dịch thủ công. |
| 3. Chờ ship | Admin xác nhận phí bằng manage, op confirm_shipping, revision, china và local_fee. | 7.350 + 12.000 + 8.000 = 27.350 ₫, cọc 13.675 ₫. Chặn gửi lặp và phiên cũ. Đổi chặng đầu về 0 còn 15.350 ₫. shipping_confirmed độc lập với bước vận chuyển. freight_cny 2,50 là tham khảo. |
| 4. Tra mã | Khách mở ?p=links&q=BG-16 hoặc ?p=quotes&keyword=BG-16. bg_codes theo đơn. | Chỉ chủ yêu cầu thấy đúng một kết quả. BG-1 không khớp BG-16. |
| 5. Lịch sử | Admin → Kiểm kê → #operations, lịch sử xuất bản theo mục. Thay mã bằng 1.8.5 rồi nâng lại. | Lưu và đọc lại sau khi quay lại bản mới. Tối đa 100 thao tác quản trị có ghi nhật ký, 30 lần mỗi mục, 10 thay đổi trạng thái ảnh mỗi BG khi chạy scan_images. Không dựng lại sự kiện chưa từng lưu. |
| 6. Banner | Xuất bản A, B trên bản cũ rồi C trên bản mới. Chọn mode restore_banner với snapshot và rev, sau đó undo. | Khôi phục A rồi về C, đúng byte ảnh, một ảnh bìa. Giữ tối đa 5 bộ banner khác nhau. Không thể cứu tệp đã bị xóa trước nâng cấp. |
| 7. Kiểm kê | Mở Admin → Kiểm kê → #flow-checks, đối chiếu ảnh và xem lịch sử theo mã. | Đếm 7 liên kết, kiểm tra nghiệp vụ qua biểu mẫu HTTP. Chưa bấm từng liên kết trên máy thật. Khách bị chặn. |

Ghép ảnh theo mã cùng sàn khi đọc. Admin chạy đối chiếu để ghi nhật ký. Đó là nguyên nhân đã tái hiện, chưa xác định được nguyên nhân của từng bản ghi thật. 16 URL không phải 16 ảnh độc lập. Trường hợp khác ở php_release183 có 12 nguồn khớp và cần Admin cấp thêm 4 ảnh.

## Bảng đối chiếu luồng đặt hàng

Các số trong cột bằng chứng trỏ tới script trong tests/. Chữ “mã” chỉ phần đã đọc mà chưa kiểm thử hành vi riêng.

| Chức năng trong mooz-test | Hosting đến 1.8.7 | Hosting 1.8.8 và bằng chứng |
|---|---|---|
| Khách xem danh mục, thẻ và chi tiết | Có ảnh, giá, chọn mẫu và mua nhanh | Giữ nguyên. php_ui184 kiểm tra thẻ, ảnh và chi tiết 390/1366 px. |
| Tìm và lọc hàng | Có tên, sàn, mới nhất và thứ tự giá | php_pilot186 kiểm tra nhóm 1688 và Taobao. php_boundaries186 kiểm tra giá tăng và giảm, 32 hàng trả về 30 kết quả. php_ui184 kiểm tra lọc hàng nội bộ. Bộ lọc theo bộ sưu tập thuộc hệ bán lẻ. |
| Thương hiệu, banner, thông báo, chính sách, liên hệ và chân trang | Đã có theo từng mục, lịch sử 20 thao tác | Tăng lịch sử mỗi mục lên 30. php_sections175 kiểm tra bốn nhật ký tách biệt và hoàn tác thông báo mà vẫn giữ logo. php_boundaries186 kiểm tra 32 lần xuất bản còn 30 mục qua HTTP. |
| Xem trước rồi xuất bản, hoàn tác | Nháp trên máy chủ theo từng mục và phiên bản, không bắt buộc bước xem trước như pilot | Giữ quy trình xuất bản trực tiếp để tương thích biểu mẫu cũ. php_release172 kiểm tra khách không thấy nháp. Cấu hình giá vẫn phải xem trước. Không tách bản nháp theo từng biên tập viên. |
| Tìm từ khóa, shop, tags | 20 kết quả, thẻ lẫn trong mô tả | 30 kết quả khi tìm, thêm trường tags. Không nhập gì thì xem danh mục ở trang chủ. php_pilot186 kiểm tra không dấu, thẻ riêng và tên shop. |
| Dán link, nhận diện nguồn | Có link HTTPS 1688, Taobao, Tmall, nhận diện một số URL mobile | Bổ sung m.detail.1688.com, giữ tìm theo mã hàng cùng sàn. Không suy ra giá riêng từ ảnh hoặc tham số theo dõi. Không nhận HTTP cũ vì yêu cầu HTTPS. php_pilot186, php_release183. |
| Tra cứu ngoài sàn | Pilot có liên kết mở sàn ngoài | Khách tìm trong danh mục đã duyệt. Giữ kín URL nguồn theo quy tắc của hosting, Admin đối chiếu nguồn thủ công. Không có crawler, extension hoặc API 1688. |
| Không tìm thấy, gửi yêu cầu | Chỉ nhận URL | Tìm từ khóa rồi gửi kèm số lượng, mẫu, ghi chú. Trả BG ngay, người gửi lại cùng nội dung nhận mã cũ. Giữ mã số BG của hosting. php_pilot186. |
| Yêu cầu của khách chưa đăng nhập | Theo phiên | Hai phiên riêng, giữ phiên để xem lại. Không chuyển quyền khi đăng nhập. php_pilot186. |
| Xử lý yêu cầu bằng tay | Có form nguồn, giá, shop, nơi gửi, MOQ, phí tham khảo, ảnh, phân công và hạn | Thêm giá có dấu phẩy, thẻ và liên kết bản nháp với BG từ khóa. php_pilot186 thao tác Nhập tay → lưu nháp → tiếp tục → xác nhận → đăng. |
| Duyệt và báo riêng | Hàng công khai hoặc báo riêng có hạn | Khách không thấy nháp. Liên kết BG từ khóa với sản phẩm được duyệt. Báo lại loại bỏ quyền mua theo giá riêng cũ. php_flow185, php_pilot186. |
| Ngăn giá cũ | Khi chốt đã kiểm tra giá giỏ, nhưng tải lại giỏ có thể thay giá | Form có phiên bản khi thêm hoặc chọn Zalo. Giỏ mới giữ phiên bản lúc thêm, kể cả sau tải lại. Khi thay giá phải bỏ món cũ. php_pilot186. |
| Ảnh BG và ảnh riêng | Có phân quyền theo BG, lấy từ hàng công khai khi mã khớp duy nhất | php_release183 tái hiện 0/16 từ 1.8.2, khôi phục 12/16, bổ sung đúng 4 tệp, đối chiếu byte ảnh 16/16 cả khách và Admin. [BG-16 khách](bg16-buyer-390.png) · [Admin](bg16-admin-390.png). Không cam kết khôi phục ảnh chưa có nguồn. |
| Kiểm kê | Đếm ảnh và URL, bổ sung theo mã | Loại hàng nội bộ khỏi số hàng đang bán. php_release183 kiểm tra lô lỗi được hoàn tác, từ chối ảnh cũ và cập nhật tab đang mở. Kiểm kê ảnh không tương đương tồn kho vật lý. |
| Zalo giả lập | Ghi tin nhắn nội bộ đơn giản | Tạo BG và tin nội bộ cùng giao dịch, giữ sản phẩm, giá, số lượng, mẫu và ghi chú. Gửi lặp không nhân đôi. php_pilot186 đọc dữ liệu sau sửa giá và kiểm tra người khác không thấy liên hệ. Không gọi Zalo. |
| Giỏ, MOQ, sửa và bỏ | MOQ mỗi phân loại, tối đa 999 và 50 dòng | Giữ 50 dòng thay vì 40 để không làm hỏng giỏ cũ. Mẫu và ghi chú khác nhau tách dòng, lưu lựa chọn riêng trong đơn. php_flow185 kiểm tra MOQ 3 và đổi 3 → 4 → 3. php_pilot186 kiểm tra ghi chú. |
| Cách tính | Tính gộp quy đổi và phí trước khi làm tròn | Làm tròn tiền VND mỗi món, làm tròn phí từng món rồi nhân số lượng. Hai khoản ship cộng một lần, mặc định 0. Ship nội địa nguồn chỉ tham khảo. Cọc làm tròn lên. php_totals188 đối chiếu trực tiếp 144 tổ hợp với qTotals của mooz-test. Không sửa cấu hình hay tính lại đơn lịch sử. |
| Cọc hoặc trả đủ | Có thêm trả sau | php_flow185 kiểm tra 3 × 1 CNY, tiền hàng 10.500 ₫, phí 525 ₫, tổng 11.025 ₫, cọc 5.513 ₫, còn 5.512 ₫, trả sau 0 ₫ hoặc đủ 11.025 ₫. [Giỏ](checkout-390.png). |
| Ghi nhận mô phỏng | Cùng trường paid với thao tác của shop | Tách simulated_paid. Pilot tự ghi cọc hoặc đủ lúc tạo. Hosting giữ bước xác nhận của Admin và ban đầu bằng 0. php_pilot186 kiểm tra 3 × 1,50 CNY, 5.250 + 263 mỗi món. Tổng 16.539 ₫. Mô phỏng 8.270 → 16.539, paid luôn 0. [Đơn mô phỏng](simulation-390.png). |
| Chốt đơn và tra mã | Đơn MZ, chống gửi lặp | Giữ mã MZ thay cho TEST, không tạo đơn trong hệ khác. php_flow185 kiểm tra đổi phương thức không tạo POST, chốt từng cách và gửi lại vẫn đúng ba đơn. [Đơn](orders-390.png). |
| Trạng thái pilot Đã đặt → Đã xác nhận → Đang giao → Đã giao | Sáu bước chi tiết | Giữ Đã đặt → Xác nhận đơn hoặc cọc → Shop đã đặt → Hàng về kho → Đang giao → Đã giao. php_flow185 kiểm tra cả hai vai trò ở từng bước, hết nút tiến khi giao xong. |
| Admin xử lý đơn | Sửa phí, lùi bước, ghi chú, liên hệ, hủy, từ chối, phục hồi | php_flow185 kiểm tra sửa phí, từ chối lệnh dùng phiên bản cũ, cọc, hủy, khôi phục, từ chối, khôi phục, đủ và ghi chú riêng. Lùi bước hiện có trong mã, chưa thử riêng. [Admin](manage-390.png). |
| Phân quyền | Khách, khách có tài khoản, Admin | php_flow185 kiểm tra hai tài khoản gửi cùng link, từ chối chi tiết và mua riêng sai chủ, tra mã đơn, chat, ghi chú và truy cập Admin. php_upgrade185 kiểm tra khách và thiếu CSRF không cập nhật được. php_boundaries186 kiểm tra khách không ghi sản phẩm, không gắn BG của người khác vào món công khai. Không chia thêm nhóm nhân viên. |
| Chặn TEST và ảnh mẫu | Chặn tên nội bộ và banner mẫu | php_ui184 thử thêm trực tiếp bốn hàng nội bộ và gửi lại giỏ cũ. php_flow185 chặn banner đánh số. php_supplier chặn nguồn ảnh mẫu phổ biến. Chưa thể xác thực nội dung mọi tệp ảnh do người bán tải. Thiếu ảnh thì báo thiếu. |
| Mobile | Có giao diện thích ứng | Chromium cảm ứng 390 × 844, php_release171 mở menu, tìm kiếm, đặt ngay, trả đủ, mở chi tiết. php_flow185 chạm cả ba phương thức. php_ui184 kiểm tra nhiều màn hình 390 và 1366. |
| Cập nhật | Updater riêng của hosting | php_upgrade185 giải nén trên bản 1.8.5 có đơn và link. So từng byte JSON và cấu hình. Thử cài và quay lại bằng feed cục bộ. 1.8.9 trong log là phiên bản thử, không phát hành. |

## Những phần không đồng nhất với hệ bán lẻ

Mã mẫu tách đơn thử trong qBucket khỏi đơn bán lẻ. Các mục dưới đối chiếu mã nguồn, không phải kết quả chạy đầu cuối. Chức năng còn thiếu vẫn là khoảng cách giữa hai hệ. Không đưa giao dịch giả lập vào vận hành thật.

| Nhóm và đường dẫn mooz-test | Hosting đến 1.8.7 → 1.8.8 | Lý do và giới hạn |
|---|---|---|
| Giỏ thật cart.php, checkout.php và giỏ riêng quote.php | Một giỏ, một chuỗi mã MZ, thêm dấu mô phỏng | Giữ hợp đồng giỏ và tra đơn. Không tự chuyển dữ liệu hoặc tạo đơn thứ hai. Không tách bảng đơn thử. Tổng giá trị đơn trong Admin không phải doanh thu đã thu. |
| Tồn kho theo biến thể, sản phẩm theo mẫu, tồn combo, quà, mixer trong app/product-templates và mixmatch.php | Mẫu chọn và MOQ cấp sản phẩm, chưa có định mức kho hay trừ kho | Báo giá nhập tay chỉ có giá một mức. Không suy diễn hàng sẵn hoặc trừ tồn từ đơn mô phỏng. |
| categories.php, collections.php, wishlist.php, claim-social-voucher.php, bundle-summary.php | Lọc theo sàn và tìm thẻ. Chưa có danh sách yêu thích, bộ sưu tập độc lập, voucher hoặc combo | Cần mô hình phân loại, dữ liệu ưu đãi và điểm nối giao diện. Không đưa giảm giá bán lẻ vào công thức 5%. |
| Trang chủ, theme, app/home-layout.php, theme-style.php, admin/views/theme-upload.php | Banner, sắp thứ tự, logo, nội dung theo mục. Không có trình bố cục toàn trang hay tải chủ đề | Thuộc phần trình bày do Codex giao diện phụ trách. |
| about.php, blog.php, article.php, faq.php, policies.php, warranty.php, terms.php, contact.php và các trang chính sách | Chân trang, thông báo, liên hệ, chính sách và chat. Chưa có CMS bài viết, trang riêng từng chính sách | Không sao chép nội dung chính sách hoặc thông tin liên hệ của shop khác. Cần người bán duyệt dữ liệu và giao diện trang mới. |
| Tài khoản, quên mật khẩu, đăng ký, theo dõi sau mua | Đăng nhập, đăng ký, địa chỉ, mã phục hồi, theo dõi theo chủ sở hữu | Không tự động ghép phiên ẩn danh vào tài khoản hoặc mở tra cứu bằng mã đơn cho người lạ. Không nối email thật. |
| Tách quyền settings, products, orders, orders_delete, admin/login-2fa.php, admin/reset-password.php | Phân cách Admin và khách, giới hạn thử đăng nhập. Chưa có tài khoản nhân viên theo quyền hoặc 2FA | Dữ liệu hiện tại dùng hai vai trò. Cần quy trình cấp và phục hồi thiết bị, tránh khóa Admin khi nhập vai trò mới. Không coi bảo vệ bằng mật khẩu là 2FA. |
| Giỏ bỏ dở, khách tiềm năng, quảng cáo, bảng size và thuộc tính | Chưa ghi nhận giỏ bỏ dở hay xây kho thuộc tính, chỉ có mẫu và mô tả | Không dùng lịch sử phiên khách để lập hồ sơ tiếp thị. Bảng size và thuộc tính cần dữ liệu hàng đã xác minh. |
| chat-api.php, admin/notifications.php, khách hàng và biểu đồ dashboard | Chat riêng và phản hồi, phân công, thống kê theo trạng thái và tìm đơn. Thiếu CRM, thông báo đẩy, doanh thu ngày và phân tích hành vi | Không gộp liên hệ mô phỏng thành hồ sơ khách thật hoặc tính doanh thu từ đơn thử. |
| admin/bulk-order-edit.php, batch-print.php, order-trash.php, order-product-picker.php | Thao tác từng đơn, lịch sử, hủy, phục hồi, in và xuất TXT. Chưa có sửa hàng loạt, thùng rác hay sửa sản phẩm trong đơn | Tránh sửa hàng loạt hoặc thay ảnh chụp giá đơn đã chốt trong luồng thử. Cần kiểm soát phiên bản từng dòng và giao diện chọn lô. |
| app/order-workflow.php, packing-labels.php, order-print-qr.php | Kiểm kê ảnh, không có quét kiểm kiện, tem kho hoặc xác nhận in hàng loạt | QR hiện chỉ đối chiếu mã và số tiền. Không tạo nhãn kiện cho đơn mô phỏng. |
| app/external-orders.php, admin/views/inpost.php, app/shipping-reconciliation.php | Hai chặng ship cấu hình và phí nguồn tham khảo. Chưa có nhập CSV đối soát hoặc đồng bộ vận đơn | Thiếu mã vận đơn thật và bản kê nhà vận chuyển. Không dùng trạng thái thử làm bằng chứng giao hàng. |
| feedback.php, review-helpful-api.php, exchange-photo.php, app/postpurchase.php, exchanges.php | Chat hỗ trợ, hủy hoặc từ chối. Chưa có khảo sát, đánh giá, ảnh đổi hàng, duyệt đổi size và luồng hàng trả | Các bước gắn đơn bán lẻ thực và lịch gửi. Không tự tạo yêu cầu đổi hàng, hoàn cọc hoặc lệnh giao trả ngoài hệ. |
| Thanh toán thật, ví, hoàn tiền | Không có trong pilot, không nối trên hosting | Mọi thao tác mới là mô phỏng. Giữ nguyên giá trị paid của đơn cũ và chặn trộn khoản cũ đã thu với mô phỏng. |
| app/product_importer.php, admin/import-catalog.php, repair-wookids-images.php | Nhập từng sản phẩm bằng tay, tải ảnh theo BG. Không chạy trình nhập trang khác hoặc sửa ảnh theo bộ dữ liệu Wookids | Không áp dụng mã nhập bán lẻ cho 1688. Không tự lấy dữ liệu hoặc gắn ảnh không rõ nguồn. |
| AI ảnh, mô tả, báo cáo, trợ lý, ai-read-api.php | Có cấu hình AI và chức năng hỗ trợ hiện có, chưa có toàn bộ bộ công cụ bán lẻ | Không cấp quyền đọc toàn kho hoặc gửi dữ liệu cá nhân cho dịch vụ ngoài. Chưa xác minh dịch vụ thật. |
| app/telegram.php, telegram-app-webhook.php, meta/admin, sync.php, poscake.php, sheets.php | Chưa nối Telegram, Meta, POS hoặc Sheets | Không xuất dữ liệu hay gửi thông báo ngoài shop trong chế độ giả lập. |
| app/backup_manager.php, backup-automation.php, order-retention.php, maintenance-lock.php | Cập nhật mã và quay lại. Thiếu lịch sao lưu, phục hồi DB tự động và dọn đơn theo tuổi | Quay lại mã không thay thế sao lưu dữ liệu. Cần vùng lưu độc lập, lịch chạy, thời hạn lưu và thử phục hồi riêng. Không xóa đơn tự động. |
| app/observability.php, client-health.php, analytics-event.php, admin/js-error.php, app-center.php và app-vault.php | Kiểm kê nội bộ và nhật ký một số chức năng. Chưa có trung tâm ứng dụng, kho tích hợp, thu thập lỗi hay telemetry tương đương | Không gửi dữ liệu trình duyệt hoặc lưu khóa hệ khác nếu chưa có đích nhận được duyệt. |
| robots.php, sitemap.php, manifest.php, sw.js, workflow/ Canvas Studio | Chưa có đầy đủ SEO, PWA, trình Canvas và hàng đợi sáng tạo nội dung | Đây là chức năng website và ứng dụng độc lập. Không đưa bộ nhớ đệm trang riêng tư, ảnh, prompt và dự án mẫu vào luồng đơn. |

## Hợp đồng cho Codex giao diện

Không đổi tên hàm, tên trạng thái, API, tuyến GET hay action POST cũ. Không sửa CSS, JS hoặc bố cục. Biểu mẫu có thêm trường, dữ liệu trả về có thêm nhãn mô phỏng. Không có thay đổi schema. Các khóa mới nằm trong mz_meta hoặc phiên.

- Trên ?p=quotes, khi tìm từ khóa, action link nhận thêm query. URL nhập rõ ràng được ưu tiên. BG từ khóa dùng đường dẫn nội bộ lưu trong mz_links.url, query giữ văn bản gốc. Không biến từ khóa thành URL nhà cung cấp. Admin đi từ BG, nhập source HTTPS ở sản phẩm. draft_id gắn bản nháp, public_id và public_source gắn kết quả duyệt, offer_source lưu nguồn của báo riêng.
- Form save nhận tags và giá thập phân dấu phẩy hoặc chấm. Giữ request, reviewed, active, send_offer, hours. Không đổi ý nghĩa price và fen.
- Form add và zalo gửi offer_version. Biểu mẫu cũ chưa có trường này vẫn được kiểm tra quyền và giá phía máy chủ. Dòng giỏ giữ bốn vị trí đầu, bổ sung phiên bản và lựa chọn. line_model, line_note lưu ở preferences của đơn, không làm thay đổi tên hàng. Giỏ cũ trước nâng cấp không có dấu phiên bản lúc thêm.
- Action zalo giữ contact, thêm zalo_qty, zalo_model, zalo_note. contact_mode là simulation. zalo_snapshot lưu thông tin lúc chọn, không chuyển tới dịch vụ ngoài. Không yêu cầu số Zalo thật.
- payment_method giữ deposit, later, full. payment_mode là simulation trên đơn mới. simulated_paid chỉ là số mô phỏng. Không dùng số này để đối soát thật. bill.qty là tổng số lượng. paid không tăng khi nhấn nút mô phỏng. Đơn lịch sử không tự gắn lại nhãn đã xác minh.
- Các điểm nối trong views.php, helpers.php, modules/forms.php và modules/editor.php chỉ phục vụ trường dữ liệu, thông báo mô phỏng và hiển thị lựa chọn. Logic lưu, tính, quyền và ảnh nằm trong actions.php, app.php, modules/domain.php, modules/operations.php, modules/supplier.php, modules/admin-tools.php.

## Tái hiện

Dùng PHP 8.4 với PDO SQLite, curl, Python Playwright và Chromium tại /usr/bin/chromium. Chạy từ thư mục gốc có lịch sử Git. Mỗi bộ tạo shop JSON tạm riêng với dữ liệu giả. Hai test 171 và 172 tắt polling trang chủ để tải lại thủ công, 175 kiểm tra tự cập nhật sau hoàn tác.

```sh
python tests/php_reference186.py /duong-dan/mooz-test
python tests/php_totals188.py /duong-dan/mooz-test
python tests/compare_mooz.py /duong-dan/mooz-test
php8.4 tests/php_supplier.php
for t in php_host188 php_banner187 php_pilot186 php_boundaries186 php_flow185 php_release183 php_ui184 php_upgrade185 php_sections175 php_release171 php_release172
do
    python tests/$t.py MooZ-InfinityFree.zip /tmp/$t || exit 1
done
```

## Bằng chứng mobile

- [Giỏ và chọn cách trả](checkout-390.png), [theo dõi đơn](orders-390.png), [Admin xử lý đơn](manage-390.png), [mô phỏng](simulation-390.png).
- [BG-16 phía khách](bg16-buyer-390.png) và [BG-16 phía Admin](bg16-admin-390.png) trong ca bổ sung 4 ảnh. Ca ghép tự động có ảnh riêng ở bảng bảy mục.
- [Nhật ký banner trên trang Admin](admin-duplicate-390.png). Lần tích hợp đầu, tiêu đề dài trong nút khôi phục làm mép nút vượt 660 px trên khung 390 px. Tách nội dung phiên bản khỏi tên nút, giữ nguyên shop.css và verify.js của 702d61e.
