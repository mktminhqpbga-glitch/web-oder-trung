# Phát triển toàn diện — kết quả ngày 15/12/2026

Đã triển khai theo [kế hoạch rà soát ban đầu](development-plan-2026-12-15.md): kiểm tra hiện trạng → bổ sung nghiệp vụ/database/API → nối vào đúng một file giao diện → kiểm thử và tài liệu. Điểm xuất phát là commit `4ac5e9d` trên `main`.

## Những phần đã hoàn thiện

**Tài khoản thực tế.** Khách đăng ký/đăng nhập bằng email và mật khẩu băm scrypt có salt riêng. Đăng ký chỉ tạo customer, ví 0 VND. Giới hạn thử xác thực theo IP/email và IP được lưu ở cùng store PostgreSQL/memory. Logout thu hồi phiên tài khoản hiện tại trên server và đổi sang cookie khách mới; bản sao cookie cũ không còn quyền. Đăng ký/đăng nhập gộp giỏ, quyền link, chat còn hạn, hồ sơ và đơn khách theo cookie trong transaction. Lỗi gộp thì hoàn tác toàn bộ. Luồng ID/token server cũ tiếp tục hoạt động trong phần nâng cao.

**Chi phí vận hành.** Admin lập báo phí có cân nặng kg, nội địa CNY, đơn giá vận chuyển VND/kg, phí khác và lý do. Một báo phí chờ cho mỗi đơn, reference idempotent, báo đã xử lý không sửa lại. Chủ đơn phải đồng ý trước khi tổng tiền tăng; Admin không được xác nhận thay khách. Tỷ giá dùng snapshot của đơn. Không tăng tổng khi có lượt chuyển khoản đang mở hoặc đơn đã giao/hủy/hoàn. Phí được cộng nguyên tử với trạng thái thanh toán và sự kiện; đơn đã trả đủ trở về partial đúng phần phí thêm. Giá hàng/phí dịch vụ ban đầu không đổi. Hoàn theo dòng hàng giới hạn trên giá trị gốc, không tự hoàn phí vận chuyển phát sinh.

**Lịch sử và vận hành.** Sự kiện được ghi cùng transaction cho tạo đơn, báo chuyển khoản, thực thu, giao hàng, báo phí, kiểm hàng, bảo hành, trả và hoàn tiền. Các thao tác lặp không tạo lại sự kiện thu/hoàn/bảo hành. Admin có bảng việc cần xử lý và số đếm chuyển khoản chờ, trả hàng, báo lỗi QR, báo phí, hội thoại còn lưu và lượt chuyển quá hạn. API reconciliation cũ kiểm thêm sổ phí đã chấp nhận, không tự điều chỉnh tiền.

**Giao diện cửa hàng.** Giữ giao diện trong duy nhất `backend/public/index.html`, giữ API_BASE/endpoints ở đầu script ứng dụng. Thẻ sản phẩm hiển thị giá VND gồm phí dịch vụ, ghi rõ vận chuyển báo sau; giỏ có ảnh, tổng minh bạch, bước nhận hàng và nút tiếp tục trên mobile. Các trường người nhận bắt buộc được kiểm ngay trong form; địa chỉ nhiều dòng được chuẩn hóa trước khi lưu. Tài khoản không còn bắt khách dùng ID/token. Chat vẫn gửi ngay bằng cookie với cảnh báo hết hạn 1 giờ và lời mời đăng ký nhẹ nhàng.

Đơn khách có phân tách giá gốc/phí thêm, báo phí để chấp nhận, timeline, tải trạng thái, QR kiểm hàng và bảo hành. Admin có báo phí, đối chiếu sổ tiền và bảng việc. Website kiểm tra cập nhật mỗi 15 giây và báo có thay đổi để tải lại, giữ form đang nhập. Chat tiếp tục 5 giây/lượt. Countdown dùng giờ server. Menu/khối nhập link, sản phẩm/danh mục, bản nháp, đối soát, trả/hoàn, cấu hình, Cách thức & Cam kết và liên hệ được giữ.

**Vận hành.** Schema ghi revision `20261215`; `/health` trả 503 nếu DB cũ/chưa áp dụng đủ revision. Production yêu cầu DB, secret cookie ổn định ít nhất 32 ký tự và cookie Secure qua HTTPS. Origin khác host bị từ chối ở thao tác API. Có cấu hình số hop proxy tin cậy, graceful shutdown và script đặt mật khẩu tài khoản Admin đã có qua stdin. Workflow GitHub Actions chuẩn bị PostgreSQL 16, ba DB thử riêng và Chromium để chạy hồi quy; kết quả bên dưới là lượt chạy thực tế trên Cloud.

## Kiểm thử và dữ liệu

Node.js 24.22.3, PostgreSQL **16.16**, Chromium headless. Lượt đầy đủ đạt **53 tests/subtests, 0 lỗi, 0 bỏ qua** với đủ DB và browser. Bộ kiểm thử dùng API thực của ứng dụng và HTTP fixture cho crawler/AI; không gửi tiền hoặc gọi ngân hàng thực.

| Nhóm kiểm thử | Kết quả |
| --- | --- |
| Danh mục, link Admin/khách, ẩn sản phẩm, công tắc, quyền cookie/user | Đạt cả memory và PostgreSQL; gồm công tắc thay đổi lúc crawler đang chạy và món đã có trong giỏ. |
| Chốt trùng, giá từ server, snapshot giá/tỷ giá/người nhận, copy Zalo | Đạt; chỉ một đơn từ cùng giỏ, không lấy giá do client tự khai, thông tin đã chốt không đổi theo sửa hồ sơ sau đó. |
| Chuyển khoản 12 giờ, hủy/tạo lại, báo đã chuyển, đối soát thực thu | Đạt; báo chuyển không cộng tiền; đúng mốc 12 giờ bị hết hạn; báo trước hạn giữ pending để Admin đối soát. |
| Mã thanh toán lặp/vượt, tranh số dư ví, hoàn trùng/vượt/về ví gốc | Đạt; giữ khóa đơn/ví và reference idempotent. |
| QR lỗi → trả → hoàn, bảo hành 360 giờ và kích hoạt lại | Đạt; đúng dòng/mục lỗi, đúng lượng, không đổi mốc bảo hành. |
| Chat 1 giờ từ tin đầu, không gia hạn, purge, Admin trả lời, gộp account | Đạt; cookie mua hàng vẫn 30 ngày. |
| Đăng ký, email chuẩn hóa, hash mật khẩu, chống tăng quyền | Đạt; không trả hash/mật khẩu, không đăng ký trùng hoặc tự tạo Admin. |
| Logout và cookie bị sao chép; đăng nhập trên cookie mới | Đạt; cookie cũ không đọc được đơn/account, lịch sử/quyền của account được giữ. |
| Gộp đăng nhập bị lỗi | Đạt; chat, quyền link, giỏ và đơn được rollback cùng nhau; không cấp cookie đăng nhập dở. |
| Báo phí lặp/khác nội dung, khách khác phiên, xác nhận đồng thời | Đạt; một bản báo phí và một lần tăng tổng; chặn thao tác chéo phiên. |
| Phí và QR đang mở | Đạt; tổng và QR không đổi, phải hủy/đối soát lượt đang mở trước khi xác nhận phí. |
| Đua xác nhận phí với xác nhận tiền | Đạt; cuối cùng giữ đúng thực thu, còn thiếu đúng phần phí; chấp nhận nhiều báo phí cộng đúng sổ. |
| Hoàn theo giá gốc khi có phí vận chuyển | Đạt; chặn hoàn vượt phần gốc của dòng hàng, reconciliation vẫn khớp thu/hoàn/phí. |
| Lịch sử và hàng việc Admin | Đạt; sự kiện/thu–hoàn không nhân đôi; hàng việc giảm khi xử lý, thông tin đọc đúng chủ/Admin. |
| Ràng buộc SQL, readiness và production config | Đạt; chặn NaN, sai snapshot/owner/FK; thiếu revision trả 503; production thiếu cấu hình bị chặn sớm. |
| Bootstrap mật khẩu Admin qua stdin | Đạt trên PostgreSQL; đăng nhập bằng mật khẩu mới, không lộ mật khẩu ra output. |
| Vòng lặp Việt hóa và giới hạn >2 lần | Đạt bộ commerce hiện có, gồm `MAX_RETRIES_EXCEEDED` ở attempt 3 và thử lại riêng bản failed. |
| Trình duyệt 1280px và 390px | Đạt: chọn hàng → giỏ → nhận hàng/copy Zalo → chốt → tạo account từ chat → Admin báo phí → khách đồng ý → QR/chờ xác nhận → Admin thực thu → giao hàng → báo lỗi QR → trả hàng. Không có lỗi JavaScript hoặc tràn ngang. |

Đã thử nâng cấp **từ schema/seed của `4ac5e9d`**, rồi nạp schema/seed mới hai lần. Số dư ví và mọi snapshot tiền/trạng thái đơn cũ giữ nguyên. Seed mới thêm báo phí chờ ở đơn mẫu, không cộng vào tổng nếu chưa chấp nhận. Các test cố tình tạo lệch ledger được phục hồi sau khi xác minh API phát hiện sai lệch.

Đối chiếu SQL cuối lượt trên ba DB kiểm thử, tổng cộng **17 đơn**, không có lệch tổng CNY, tổng VND, tiền thực thu, tiền hoàn hoặc tổng phí accepted.

Trong kiểm thử UI đã phát hiện việc quay lại đúng hash đang mở không tải lại trạng thái. Đã bổ sung nút tải trạng thái cho khách/Admin và thông báo cập nhật mới; kiểm thử thao tác qua chính các nút này.

## Ghi chú triển khai và kế hoạch tiếp theo

1. Sao lưu DB, áp dụng `database/schema.sql` trước backend mới. Không dùng `seed.sql` cho dữ liệu khách thật; seed dành cho phát triển. Schema chạy trong transaction và dừng nếu dữ liệu cũ vi phạm ràng buộc.
2. Cấu hình HTTPS, secret cookie ổn định và đúng proxy hop; tạo vai trò Admin bằng quyền DB, dùng script stdin để cấp mật khẩu. Không có mật khẩu Admin mặc định.
3. Dùng PostgreSQL cho dữ liệu lâu dài/nhiều tiến trình. Memory chỉ là chế độ thử trong một tiến trình. Tác vụ chat hiện chạy trong backend; nhiều replica dùng chung DB vẫn khóa giao dịch.
4. Cấu hình và kiểm chứng nhà cung cấp crawler/API/AI/OCR thực; fallback được giữ để không làm gián đoạn luồng thử. Không coi dữ liệu fallback là dữ liệu sản phẩm đã xác minh.
5. Giai đoạn vận hành tiếp theo: xác minh email/khôi phục mật khẩu tự phục vụ, quản lý thu hồi toàn bộ thiết bị, ledger nạp ví, tích hợp ngân hàng và vận chuyển, thông báo email/SMS/Zalo, sao lưu có phục hồi thử, quan sát lỗi/tải và migration tăng dần khi quy mô lớn. Các dịch vụ này cần thông tin nhà cung cấp và quy trình shop thực tế.

Bản này cung cấp đối soát/hoàn qua thao tác Admin và thông báo trong website. Phí vận chuyển không tự hoàn theo trả dòng hàng; shop phải công bố chính sách áp dụng. API nạp ví và tự động hoàn phí vận chuyển chưa được bổ sung, không nên thay số dư bằng SQL để giả lập nghiệp vụ đó.

## Bản đồ liên kết

| Bảng / cấu trúc | Vai trò |
| --- | --- |
| `users.password_hash`, `revoked_sessions`, `auth_attempts` | Hash tài khoản, thu hồi cookie đăng nhập và cửa sổ giới hạn xác thực. |
| `catalog_categories`, `products`, `customer_link_access` | Danh mục công khai, nguồn admin_catalog/customer_link, trạng thái bật/ẩn, URL ảnh/cảnh báo, quyền link theo chủ. |
| `carts`, `cart_items`, `recipient_profiles` | Giỏ, SKU/số lượng/ghi chú, thông tin nhận hàng theo cookie/account. |
| `orders`, `order_items`, `order_code_seq` | Snapshot gốc, nguồn dòng hàng, mã đơn, trạng thái tiền/giao, QR và bảo hành; thêm `additional_fee_vnd`. |
| `order_charge_quotes` | Các báo phí proposed/accepted/cancelled, snapshot tỷ giá, số kg/đơn giá và reference; một proposed/đơn. |
| `order_events` | Timeline cùng transaction, unique `(order_id,event_key)` chống lặp. |
| `payment_config`, `transfer_intents`, `payments` | Công tắc/mã đơn/ngân hàng/liên hệ; lượt chuyển 12h riêng với sổ tiền thực thu. |
| `order_inspection_reports`, `return_requests`, `refunds` | Báo QR theo phần, lượng lỗi, yêu cầu trả và khoản hoàn gốc. |
| `support_conversations`, `support_messages` | Chat guest 1h/account lâu dài; merge bằng utility hiện có. |
| `localization_drafts` | Hàng đợi Việt hóa giữ nguyên vòng lặp. |
| `app_schema_versions` | Readiness kiểm revision sau khi transaction schema hoàn tất. |

| Route/API → controller | Service/store và kết nối |
| --- | --- |
| `routes/accounts.js` (`/api/auth/register|login|logout`) → `accountController.js` | `accountService.js` → `accountStore.js` + `cartService.mergeCartInTransaction` → `withCommerce`; password băm ngoài giao dịch, gộp bên trong giao dịch. `session.js` kiểm thu hồi và giữ một identity cho mỗi request. |
| `routes/commerce.js` → `commerceController.js` | `cartService.js`, `orderService.js`, `recipientService.js`; session trả thêm tên/email/số dư cho UI. Các cấu trúc phản hồi cũ vẫn dùng được. |
| `routes/products.js` → `productController.js`; `routes/shop.js` | `productService.js`, `catalogStore.js`, `store.js`, `paymentConfigService.js` giữ luồng danh mục/link/công tắc/liên hệ. |
| `routes/operations.js` (`/api/orders/:id/activity`, `/charges/:quoteId`, `/api/admin/operations`, Admin activity/charges) → `operationsController.js` | `operationsService.js` → `operationsStore.js`; khóa đơn trước xác nhận/tăng phí, cùng transaction ghi quote/total/event. |
| `routes/orders.js` / `routes/checkoutPayment.js` → `transferController.js`, `orderController.js` | `transferService.js`, `paymentService.js`, `paymentLedger.js`, `checkoutStore.js`, `vietQr.js`; thêm event vào báo chuyển và thực thu, giữ điều kiện/thời hạn cũ. |
| `routes/afterSales.js` / order subroutes → `afterSalesController.js` | `orderTrackingService.js`, `warranty.js`, `returnService.js`, `afterSalesStore.js`; thêm timeline, giới hạn hoàn trên base_total, giữ QR và 360h. |
| `GET /api/admin/orders/:id/reconciliation` trong `shop.js` | `reconciliationService.js` so sánh dòng hàng, snapshot, thực thu, hoàn và tổng accepted quotes; giữ URL, bổ sung `ADDITIONAL_FEES_MISMATCH`. |
| `routes/supportChat.js` → `supportChatController.js` | `supportChatService.js`, `supportChatStore.js` giữ nguyên; tài khoản mới gọi merge utility hiện có trong transaction. |
| `app.js`, `config/env.js`, `.env.example` | Mount routes, Origin, readiness, shutdown và cấu hình production/proxy; `commerceStore.js` ghép store memory/PG mới. |
| `scripts/set-password.js` | Công cụ vận hành tài khoản đã có, đọc stdin, không tăng quyền hay lộ mật khẩu. |
| `backend/test/`, `.github/workflows/ci.yml` | Thêm operations/deployment/storefront; bộ cũ tiếp tục chạy; CI chuẩn bị PostgreSQL 16 và Chromium. |

Luồng chung: **route → session/controller → service kiểm quyền/nghiệp vụ → withCommerce → store PostgreSQL hoặc memory**. Sự kiện và thay đổi tiền cùng transaction; email/password không được dùng để tự khai `user_id` hay quyền Admin. Reconciliation đọc các sổ dưới khóa đơn và không tự bù tiền.

| Khối trong file giao diện duy nhất | API/liên kết |
| --- | --- |
| Cấu hình đầu script (`API_BASE`, `endpoints`, `api`) | Tập trung đường dẫn, cookie cùng origin, lỗi kết nối và giờ server. |
| `shop`, `linksPage`, `productDialog` | Tìm/lọc, nguồn sản phẩm, ảnh AliCDN/OCR, mẫu mã và giá gồm phí dịch vụ. |
| `cartPage`, `recipientFields`, `forms.checkout` | Ảnh giỏ, số lượng/ghi chú, tổng, form bắt buộc, copy Zalo và chốt đơn. |
| `accountDialog`, `completeSignIn`, auth/logout actions | Đăng ký/đăng nhập/đăng xuất; phần token cũ nằm trong details nâng cao. |
| `orderDetails`, `chargeCards`, `timelinePanel` | Phí đã xác nhận, báo phí chờ, timeline; thanh toán sau/chuyển khoản/1 phần, QR, báo đã chuyển, kiểm hàng/bảo hành/trả. |
| `adminOperationsPage`, `adminOrders`, `chargeForm` | Hàng việc, số đếm, báo phí, thu thực tế, trạng thái đơn và kết quả reconciliation. |
| `adminImport`, `adminProducts`, `adminClaims`, `adminConfig`, `adminSupportChat` | Giữ nhập link/bản nháp, danh mục, trả/hoàn, cấu hình và chat Admin. |
| `guidePage`, `infoPage`, chat panel | Cách thức & Cam kết, hướng dẫn/chính sách/liên hệ, cảnh báo guest 1h và gửi ngay. |
| `pollOrderUpdates`, `tick`, chat polling | Báo cập nhật không xóa form; đồng hồ dùng giờ server; chat chu kỳ riêng. |

**Giữ nguyên:** toàn bộ source `crawler-tool/`; `localizationDraftService.js`, `localizationDraftStore.js`, `localizationAiService.js` (đã đối chiếu checksum); `MAX_RETRIES_EXCEEDED` khi >2 lần; 12 giờ chuyển khoản, 360 giờ bảo hành, chat guest 1 giờ từ tin đầu, cookie mua hàng 30 ngày; đường dẫn API đối soát và API nghiệp vụ hiện có. Không tạo thêm file frontend/CSS/JS ngoài `index.html`.
