# Rà soát điểm nối vận hành API và giao diện

Phạm vi: bản workspace hiện tại, gồm các bổ sung tài khoản/báo phí/lịch sử của đợt trước. Giữ nguyên các thay đổi đang có; không quay lùi về mốc 30 test. Lượt này sửa điểm nối trạng thái và phản hồi người dùng, bổ sung một API Admin chỉ đọc; không sửa schema, seed, store ghi tiền hay quy tắc POST hoàn tiền.

## Điểm phát hiện và xử lý

| Điểm lệch | Kết quả sau sửa |
| --- | --- |
| Giỏ ưu tiên product cache nên không biết Admin vừa ẩn món, tắt link khách hoặc đổi giá | Mỗi lần xem/kiểm tra giỏ gọi API sản phẩm hiện hành. Món không khả dụng có lý do và chỉ còn thao tác xóa/kiểm tra lại. Giá mới yêu cầu cập nhật món trước khi cho chốt. Backend vẫn đọc lại giá và quyền ở checkout để chặn thay đổi xảy ra sau lần kiểm tra UI. |
| Khi checkout bị từ chối do trạng thái thay đổi, form cũ vẫn cho thấy món đang hợp lệ | Với 404/409 từ checkout, tải lại giỏ; hồ sơ nhận hàng đã lưu được đọc lại. Lỗi kiểm tra form nhận hàng vẫn giữ form để khách sửa. |
| Form nhận hàng trong đơn trông như sửa được snapshot, nhưng PUT chỉ cập nhật hồ sơ | Thông tin đã chốt của đơn được hiển thị chỉ đọc, kèm liên hệ shop khi cần đổi. Đơn chưa chốt đọc hồ sơ hiện tại và ghi rõ việc lưu không đổi đơn cũ. Nút copy SĐT sang Zalo giữ nguyên trong form trước xác nhận. |
| Đơn 0 VND không có nút chọn phương thức nên chưa chốt thông tin giao hàng | Có nút xác nhận thông tin bằng API thanh toán sau hiện có khi Admin đang bật phương thức; không tạo lượt chuyển khoản 0 VND. |
| Hai phương thức bị tắt nhưng trang đơn không giải thích vì sao thiếu lựa chọn | Có thông báo rõ, giữ đơn và liên kết chat hỗ trợ. API vẫn quyết định phương thức nào được chọn. |
| Countdown đã về 0 nhưng nút báo chuyển và QR cũ vẫn dùng được trên màn hình | Ẩn hướng dẫn/QR cũ, đổi nhãn sang hết hạn, vô hiệu nút báo chuyển và cho tải lại để backend cập nhật trạng thái/tạo lượt mới. Pending verification đã báo đúng hạn không bị xử lý như awaiting đã hết hạn. |
| Màn hoàn tiền liệt kê tổng tiền giao dịch gốc, không trừ các lần hoàn trước | API refund-options tính hạn mức theo dòng trả, thực thu còn lại, tiền còn của từng giao dịch và dung lượng ví gốc. Form điền sẵn giới hạn đúng, bỏ giao dịch đã hoàn hết, yêu cầu xác nhận hoàn ngoài hệ thống cho bank/manual. |

`GET /api/admin/orders/:id/returns/:returnId/refund-options` trả `maximum_amount_vnd`, `options[]` gồm `payment_id`, `method`, `reference_code`, `refundable_amount_vnd`, cùng `blocked_code`/`blocked_reason`. Các mã chặn: `RETURN_NOT_APPROVED`, `RETURN_ALREADY_REFUNDED`, `TRANSFER_OPEN`, `NO_REFUNDABLE_BALANCE`. Return ID được kiểm tra thuộc đúng đơn; khách hoặc tài khoản khác vai trò không đọc được API Admin.

Đây là hạn mức của một lần hoàn từ một giao dịch gốc, không phải cộng tất cả phương thức thành một khoản. Cơ chế một refund/yêu cầu trả và giới hạn giá trị gốc không gồm phí vận chuyển phát sinh giữ nguyên. API chỉ đọc dưới khóa đơn; không tự hết hạn lượt chuyển, không tạo payment/refund và không giữ chỗ. POST hiện có tiếp tục kiểm tra lại nên snapshot của form không thay thế kiểm soát tiền trên server.

## Kiểm thử

Kết quả: **61 tests/subtests đạt, 0 lỗi, 0 bỏ qua**, Node.js 24.22.3, PostgreSQL **16.16**, Chromium headless ở **1280px và 390px**. Crawler/AI/OCR dùng HTTP fixture; ngân hàng và hoàn ngoài hệ thống dùng xác nhận dữ liệu kiểm thử, không chuyển tiền thật.

Đối chiếu SQL cuối lượt trên ba DB thử, tổng **18 đơn**, không có lệch CNY, VND, tiền thực thu, tiền hoàn hoặc tổng phí đã chấp nhận.

| Luồng | Xác minh |
| --- | --- |
| Danh mục, ngành hàng, Admin ẩn/bật và link khách | API lọc/quyền tiếp tục đạt; UI mới kiểm tra món ẩn, giá thay đổi, link bị tắt dù đã nằm trong giỏ; món công khai vẫn đặt được sau khi bỏ món bị chặn. |
| Ảnh và OCR | Xem trước qua UI phân biệt `contains_chinese` với `needs_review`; không đánh đồng ảnh chưa quét với ảnh đã thấy chữ Hán. |
| Giỏ / nhận hàng | Thêm/sửa/xóa, giá server, copy Zalo, chốt trùng, phản hồi checkout, hồ sơ mới và snapshot đơn cũ giữ đúng. |
| Thanh toán | Hai công tắc, snapshot mã/QR, phần tiền cọc, 12 giờ, hủy/tạo lại, báo đã chuyển chưa tăng thực thu, Admin xác nhận tiền vào và reconciliation đều đạt. |
| Hết hạn trên UI | Fixture mô phỏng awaiting response tới trình duyệt tại mốc hết hạn: QR bị ẩn, nút bị vô hiệu và không có POST report. Bộ deadline memory/PG tiếp tục kiểm tra thời hạn thật trên server. |
| Đơn 0 VND và tắt phương thức | UI có xác nhận hồ sơ khi pay_later bật; không có form chuyển tiền 0; tắt cả hai có thông báo rõ. |
| Chat / tài khoản | Gửi/nhận, khách không ép account, cảnh báo 1 giờ cố định, merge trước hạn, logout/revocation và cookie 30 ngày tiếp tục đạt. |
| QR / bảo hành / trả hàng | Gửi lỗi từ checklist, hạn đúng 360 giờ, kích hoạt lặp giữ mốc, tạo yêu cầu từ mục lỗi và duyệt/hoàn qua UI đạt. |
| Hạn mức hoàn | Memory/PG: chặn đọc sai vai trò/sai return, chưa duyệt hoặc đang có lượt chuyển; loại payment đã hoàn hết; giao dịch còn 5.000 chỉ cho 5.000 và POST 5.001 vẫn bị chặn. |
| Ví gốc và chống trùng | Kiểm tra option wallet, hoàn về ví gốc, hai POST tranh nhau và số tiền vượt mức trong bộ commerce hiện có đều đạt. |
| Lõi khác | Bản nháp retry/fail và `MAX_RETRIES_EXCEEDED`, báo phí, lịch sử, kiểm tra SQL, production/readiness và các ca đua cũ tiếp tục đạt. |

Lệnh chạy là `npm test --prefix backend` với `COMMERCE_TEST_DATABASE_URL`, `SUPPORT_CHAT_TEST_DATABASE_URL`, `INTEGRITY_TEST_DATABASE_URL`, `OPERATIONS_TEST_DATABASE_URL` tới ba DB thử mới và `BROWSER_EXECUTABLE=/usr/bin/chromium`. Hai biến commerce/chat dùng chung DB, hai biến còn lại dùng DB riêng. Không sửa DATABASE_URL vận hành.

## Bản đồ liên kết

| Bảng / dữ liệu | Route → controller → service/store |
| --- | --- |
| `products`, `catalog_categories`, `customer_link_access`, `payment_config` | API products/shop-info → productController/shop routes → productService/catalogStore/store. UI cart gọi lại API sản phẩm; không thêm bảng/cột. |
| `carts`, `cart_items`, `recipient_profiles`, `orders`, `order_items` | commerce/checkoutPayment/order routes → commerceController/transferController → cartService, recipientService, orderService → commerceStore/checkoutStore. Lượt này chỉ sửa cách UI phản ánh dữ liệu đã có. |
| `transfer_intents`, `payments`, `orders` | order/afterSales/shop routes → transferController/afterSalesController → transferService, paymentService/paymentLedger, reconciliationService → checkoutStore/commerceStore/afterSalesStore. Quy tắc ghi tiền và đối soát giữ nguyên. |
| `order_inspection_reports`, `return_requests`, `refunds`, `users.wallet_balance` | `routes/afterSales.js` thêm GET refund-options → `controllers/afterSalesController.getRefundOptions` → `services/returnService.refundOptions` → các hàm đọc có sẵn trong afterSalesStore/commerceStore. POST refundReturn không đổi. |
| `support_conversations`, `support_messages`, dữ liệu tài khoản | supportChat/account routes, controllers và service/store hiện có; không sửa trong lượt này. |
| `order_charge_quotes`, `order_events`, `localization_drafts` | Các luồng đã có tiếp tục chạy và được kiểm thử; không sửa trong lượt này. |

| Khối trong file UI duy nhất `backend/public/index.html` | Thay đổi |
| --- | --- |
| `endpoints` đầu script | Thêm đúng một đường dẫn refundOptions. |
| `cartPage`, `forms.checkout` | Kiểm tra khả dụng/giá mới, khóa chốt khi cần kiểm tra, tải lại khi checkout từ chối trạng thái cũ. |
| `recipientForm`, `ordersPage`, `forms.recipient` | Phân biệt snapshot chỉ đọc với hồ sơ chưa chốt; đọc thêm GET recipient và phản hồi đúng phạm vi lưu. |
| `orderDetails`, action pay-later | Thông báo khi phương thức bị tắt, xác nhận thông tin đơn 0 VND. |
| `transferCard`, `tick` | Ngừng thao tác với QR awaiting đã quá hạn; có nút tải trạng thái mới. |
| action refund-dialog, `syncRefundForm`, change handler | Hạn mức từ server theo payment được chọn; xác nhận bank/manual bắt buộc, wallet không giả lập hoàn ngoài hệ thống. |
| Test và tài liệu | Mở rộng commerce.test.js, operations.test.js, storefront.test.js; cập nhật ngắn README và báo cáo này. |

Luồng đọc hạn mức: **index.html → GET Admin refund-options → session/role → controller → withCommerce khóa đơn → returnService → các store đọc sổ tiền → form**. Luồng ghi hoàn vẫn **POST refunds → kiểm tra Admin/đơn/return/payment/hạn mức → transaction ghi refund + ví gốc + counters/event → reconciliation**.

**Giữ nguyên trong lượt này:** source `crawler-tool/`; `localizationDraftService.js`, `localizationDraftStore.js`, `localizationAiService.js`; `MAX_RETRIES_EXCEEDED` khi quá hai lần; session/cookie mua hàng 30 ngày; service chat, giá/thu tiền, thời hạn chuyển khoản 12h, warranty 360h; `database/schema.sql`, `database/seed.sql` và các store hiện có. Đã đối chiếu checksum với workspace đầu lượt. Vẫn chỉ một file HTML frontend, không thêm CSS/JS frontend rời và không đổi bố cục tổng thể.
