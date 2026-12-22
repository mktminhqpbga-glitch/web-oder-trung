# Kiểm thử cấu trúc và luồng

Lượt này tiếp tục trên workspace đang có, giữ các thay đổi của các đợt trước. Chỉ sửa backend và bổ sung kiểm thử/tài liệu; không sửa `backend/public/index.html`, schema, seed hoặc crawler.

## Lỗi tái hiện và sửa

| Điểm phát hiện | Cách xử lý và kiểm tra |
| --- | --- |
| Import `src/app.js` tự mở cổng, chạy cleanup chat và đăng ký shutdown handler | Export `app` và `startServer()`, chỉ khởi động khi chạy file trực tiếp. Test tiến trình riêng kiểm tra import kết thúc bình thường, không tạo interval hay thêm signal handler. `npm start`, tiến trình API test và graceful shutdown tiếp tục hoạt động. |
| `PUT /api/admin/shop-info` với `[]`, `{}` hoặc khóa lạ trả 200 và xóa liên hệ | Kiểm tra dạng đối tượng, phải có trường hợp lệ, từ chối khóa lạ trước khi lưu. Memory/PG xác minh trả 400 và toàn bộ liên hệ giữ nguyên sau từng lần gửi sai. Muốn xóa có chủ ý vẫn có thể gửi các trường chuỗi rỗng. |
| PATCH danh mục rỗng/sai dạng hoặc `is_active: null` âm thầm được chấp nhận | Chỉ nhận `name`, `is_active`; boolean phải đúng kiểu, slug không đổi qua PATCH. Kiểm tra phản hồi 400 và bản ghi không bị đổi; cập nhật hợp lệ vẫn ẩn được danh mục khỏi API công khai. |
| Retry tin chat đã gửi trước lúc liên kết tài khoản trả 409 nhầm vì sender vẫn là khách hoặc conversation ID đã gộp | Cho phép replay đúng mã/nội dung trong hội thoại thuộc tài khoản hiện tại, giữ dấu người gửi ban đầu và không thêm tin. Kiểm tra cả đăng ký nhận hội thoại khách lẫn gộp vào tài khoản đã có hội thoại. Tin khác nội dung, phiên khác hoặc tin mới từ form hội thoại cũ tiếp tục bị chặn. |

Các lỗi liên hệ/chat và import đã được ghi nhận bằng test thất bại trước khi sửa. Không thay đổi quyền xác thực hay thời hạn phiên để giải quyết việc replay.

## Kết quả xác minh

**65/65 tests/subtests đạt, 0 lỗi, 0 bỏ qua.** Node.js 24.22.3, PostgreSQL **16.16**, Chromium headless ở **1280px và 390px**. Số 65 bao gồm test cha/subtest theo báo cáo Node; 71 cặp endpoint/phương thức được kiểm tra bên trong một test cấu trúc riêng.

| Nhóm | Kết quả |
| --- | --- |
| Cấu trúc và cú pháp | 66 file JS trong src/test/scripts qua `node --check`; Python crawler qua kiểm tra cú pháp chỉ đọc. Frontend vẫn chỉ có `backend/public/index.html`. |
| Liên kết UI → API | Đọc `API_BASE` và `endpoints` tập trung từ HTML, gửi 71 cặp đường dẫn/phương thức tới API thử. Không có endpoint chưa mount hoặc lỗi 500. Dùng Admin hợp lệ để tránh 403 che mất lỗi route; logout thử bằng phiên khác. Route giả làm đối chứng trả đúng 404. Đây là kiểm tra nối route; các test luồng riêng kiểm tra nghiệp vụ. |
| Schema/seed | Chạy schema và seed lặp hai lần trên cả ba DB mới, `ON_ERROR_STOP=1`: đều thành công. |
| Admin và danh mục | Nhập/lọc/ẩn/bật, công tắc link khách, quyền link riêng và chặn đặt hàng đã ẩn tiếp tục đạt. Payload liên hệ/danh mục sai bị chặn, không mất dữ liệu. |
| Giỏ → nhận hàng → chốt đơn | Giá server, snapshot, copy SĐT sang Zalo, giỏ có món bị tắt/ẩn, chống chốt trùng và quyền phiên/tài khoản đạt. |
| Thanh toán và đối soát | Hai công tắc, đặt cọc, 12 giờ, hủy/tạo lại, báo chuyển chưa tăng tiền thực thu, Admin xác nhận, tranh chấp ví và chống trùng/vượt mức đạt. |
| Chat và tài khoản | Gửi/nhận, Admin trả lời, phân trang, hạn 1 giờ từ tin đầu, gộp trước hạn trong transaction, replay sau gộp, logout/thu hồi phiên và cookie mua hàng 30 ngày đạt. |
| QR → bảo hành → trả/hoàn | Checklist đúng đơn, bảo hành 360 giờ giữ mốc khi kích hoạt lại, giới hạn số lượng lỗi, tạo trả đồng thời, hoàn về ví gốc/chặn hoàn trùng/vượt và hạn mức hoàn trên UI đạt. |
| Hồi quy khác | Phân biệt OCR thấy chữ Hán với ảnh chưa đọc được, bản nháp và lỗi `MAX_RETRIES_EXCEEDED`, báo phí/acceptance, timeline, SQL constraints, production/readiness tiếp tục đạt. |

Sau test, đọc sổ dữ liệu trong transaction chỉ đọc và đối chiếu bằng `inspectOrderLedger`: **18 đơn** trên commerce (8), integrity (5), operations (5), **0 đơn sai lệch**. Kiểm tra gồm snapshot CNY/VND, phí đã chấp nhận, thực thu, hoàn tiền, giới hạn trả hàng, liên kết lượt chuyển khoản và thời hạn bảo hành. Crawler/AI/OCR dùng HTTP fixture; không gọi ngân hàng hoặc chuyển/hoàn tiền thật.

## Chạy lại

```bash
# Từ thư mục gốc: memory và các test không cần DB/browser.
npm test --prefix backend

# Kiểm tra riêng cấu trúc/đường dẫn API.
node --test backend/test/structure.test.js
```

Để chạy toàn bộ, tạo ba DB thử mới và nạp schema + seed. Đặt `COMMERCE_TEST_DATABASE_URL` và `SUPPORT_CHAT_TEST_DATABASE_URL` cùng DB thứ nhất, `INTEGRITY_TEST_DATABASE_URL` tới DB thứ hai, `OPERATIONS_TEST_DATABASE_URL` tới DB thứ ba. Đặt `BROWSER_EXECUTABLE=/usr/bin/chromium` hoặc đường dẫn Chromium đã cài, rồi chạy `npm test --prefix backend`. Các test dùng tiền/đơn fixture, cần DB mới cho lần chạy đầy đủ tiếp theo. Không đổi `DATABASE_URL` vận hành.

## Bản đồ liên kết

| Thành phần | Luồng và phạm vi lượt này |
| --- | --- |
| `backend/src/app.js` | Lệnh CLI → `startServer()` → Express routes + cleanup chat + shutdown. Import chỉ lấy cây route. Không đổi URL hay cấu trúc JSON API. |
| `backend/src/routes/shop.js` | Session middleware → `requireAdmin` → kiểm tra payload → `withCommerce` → commerceStore/checkoutStore → `payment_config.shop_contact`, `catalog_categories`. Đây là các handler inline, không thêm controller. |
| `backend/src/services/supportChatService.js` | supportChat routes → supportChatController → service → `withCommerce`/khóa chat → supportChatStore → `support_conversations`, `support_messages`. Chỉ sửa xác minh replay của tin đã nhận sau merge hợp lệ. |
| Liên kết tài khoản hiện có | accounts/session routes → accountController/commerceController → accountService/cartService → transaction gộp giỏ, đơn, recipient, quyền link và lịch sử chat. Các service merge và store này không sửa trong lượt này. |
| `backend/test/structure.test.js` mới | Import app trong tiến trình riêng; đọc endpoint từ HTML duy nhất → fixture backend memory → xác minh route/method và đối chứng route không tồn tại. |
| `backend/test/operations.test.js` sửa | Thêm bảo vệ payload cấu hình ở cả memory/PG và replay sau đăng ký nhận lịch sử khách. |
| `backend/test/supportChat.test.js` sửa | Replay tin khách sau khi gộp vào tài khoản đã có lịch sử; không thêm tin, chặn đổi nội dung/phiên khác/tin mới từ form cũ ở cả memory/PG. |
| Các bảng được hồi quy, không đổi schema | `products`, `customer_link_access`, `carts`, `cart_items`, `recipient_profiles`, `orders`, `order_items`, `payments`, `transfer_intents`, `order_inspection_reports`, `return_requests`, `refunds`, `users`, `revoked_sessions`, `auth_attempts`, `order_charge_quotes`, `order_events`, `localization_drafts`, `app_schema_versions`. |

**Giữ nguyên so với đầu lượt, đã kiểm tra checksum:** file frontend duy nhất `backend/public/index.html` và mọi tab/khối bên trong; `crawler-tool/`; `database/schema.sql`, `database/seed.sql`; middleware cookie/phiên; các service AI/draft/store của vòng lặp Việt hóa; transferService và warranty. Không thêm file CSS/JS frontend rời. Các giới hạn 12 giờ / 360 giờ / chat khách 1 giờ / cookie 30 ngày và quá hai lần thử bản nháp tiếp tục giữ nguyên.
