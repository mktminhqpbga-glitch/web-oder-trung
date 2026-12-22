# MooZ — Banner & Chủ đề AI

Giao diện Khách và Admin vẫn nằm trong **duy nhất `backend/public/index.html`**. Các banner đang hoạt động được lấy từ API; khi trống/lỗi, cửa hàng giữ Hero MooZ đã nhúng sẵn, không chặn danh mục hoặc giỏ hàng.

## Quản lý trong Admin

Mở **Admin → Banner & Chủ đề AI**. Mỗi banner có tiêu đề (60 ký tự), nhãn (40), mô tả (160), nút bấm (32), vị trí Hero/dải quảng cáo, thứ tự, trạng thái nháp/hiện/ẩn, hành động, thời gian hiệu lực, màu nền, cách đặt ảnh/điểm đặt ảnh và công tắc cho phép tự đổi ảnh. Các nút lên/xuống cập nhật thứ tự trong một transaction. Sửa/xóa dùng `expected_version` để tránh mất chỉnh sửa khi có người khác hoặc AI vừa cập nhật.

Ảnh nhập qua URL HTTPS được tải có giới hạn, kiểm tra và lưu thành WebP riêng. Đường dẫn `/media/banners/<sha256>.webp` của ảnh đã có cũng dùng lại được. Không đưa HTML, chữ Hán hoặc ký tự điều khiển vào copy banner. Liên kết chỉ mở sản phẩm/danh mục, tự dán link, hướng dẫn hoặc các mục nội bộ cho phép; không nhận `javascript:`, website ngoài hay đường dẫn Admin/API.

Bấm **Tạo chủ đề banner mới**, nhập tên/phong cách, vị trí/tỷ lệ và 1–4 ảnh. POST chỉ xếp hàng, trả 202; worker sinh/kiểm tra ảnh sau đó. Admin tự làm mới trạng thái mỗi 2,5 giây, giữ nguyên form đang mở. Sau khi có ảnh, chọn **Dùng ảnh này**, chỉnh cài đặt và xác nhận đã xem ảnh/chữ/bố cục trước khi áp dụng vào banner mới hoặc banner hiện có. Mã áp dụng chống trùng, gửi lại đúng mã/nội dung trả banner đã tạo.

Mặc định ảnh mới **chờ duyệt**. Chưa cấu hình gateway sẽ có ảnh dự phòng lấy từ minh họa hiện có và ghi rõ `fallback_used`, `AI_IMAGE_NOT_CONFIGURED`; không coi đó là ảnh AI mới, không tự xuất bản.

## Tự đổi ảnh có kiểm soát

Chỉ áp dụng tự động khi đồng thời đủ các điều kiện:

- Banner đích đang active và đã bật `allow_auto_update`; tác vụ cũng bật `auto_apply`.
- Vị trí/tỷ lệ đúng, ảnh giải mã được, không phải ảnh dự phòng và không có cắt khung lớn cần duyệt.
- Vision/OCR trả kết quả đọc được, không phát hiện chữ/số/logo (`image_text_status: clear`). `contains_text` và `needs_review` đều giữ bộ ảnh chờ duyệt.
- Banner đích vẫn tồn tại, cùng version đã chụp khi tạo tác vụ, vẫn active/cho phép tự đổi, hành động đích vẫn được bật.

Tự động chỉ thay **ảnh và metadata kiểm tra**, không đổi tiêu đề, mô tả, nút, link, thứ tự, lịch hoặc trạng thái của banner. Nếu Admin sửa/ẩn/xóa/tắt tự đổi trong lúc AI chạy, tác vụ giữ kết quả để duyệt thay vì ghi đè. Banner trỏ tới tự dán link sẽ không hiện khi công tắc shop tắt; banner danh mục bị tắt cũng bị bỏ khỏi danh sách công khai.

Prompt yêu cầu nền/minh họa sạch, không chữ/logo/watermark. Chữ quảng cáo là HTML riêng. OCR là một lớp hỗ trợ; duyệt thủ công vẫn là mặc định và luôn có sẵn.

## Cấu hình ảnh, gateway và lưu trữ

```dotenv
# Không bắt buộc nếu đã có MOOZ_UPDATE_STATE_DIR bền vững:
BANNER_MEDIA_DIR=/var/lib/mooz-media/banners
BANNER_IMAGE_ALLOWED_HOSTS=alicdn.com
AI_IMAGE_API_URL=https://GATEWAY_CUA_BAN/v1/images/generations
AI_IMAGE_API_KEY=
AI_IMAGE_MODEL=gpt-image-1

# Dùng cấu hình AI chat/vision hiện có để kiểm tra chữ trong ảnh:
AI_API_URL=https://GATEWAY_CUA_BAN/v1/chat/completions
AI_API_KEY=
AI_MODEL=MODEL_CO_VISION
```

`AI_IMAGE_API_KEY` có thể dùng lại `AI_API_KEY` khi để trống. URL sinh ảnh là endpoint đầy đủ, nhận JSON OpenAI-compatible `model`, `prompt`, `n`, `size` và trả `data[].b64_json` hoặc URL ảnh. Mỗi job gọi sinh bộ ảnh một lần/attempt. Header khóa chỉ gửi từ backend tới gateway cấu hình; không trả khóa về trình duyệt.

Khung cuối: **Hero 1536×1024 (3:2)**, **promo 1536×384 (4:1)**. Gateway được yêu cầu ảnh landscape 1536×1024 tương thích GPT Image; promo được căn giữa/cắt về 4:1 và gắn cờ `crop_applied` để duyệt thủ công. Prompt đặt chủ thể trong vùng giữa an toàn. Ảnh ngoài nhập tay phải có tỷ lệ gần đúng khung (sai lệch tối đa 4%); không tự sửa một ảnh nhập tay sai tỷ lệ thành banner active.

Ảnh lưu ngoài repo: ưu tiên `BANNER_MEDIA_DIR`, tiếp theo `MOOZ_UPDATE_STATE_DIR/banner-media`; môi trường phát triển chưa có cả hai dùng thư mục tạm hệ điều hành. Production cần một trong hai đường dẫn bền vững. User chạy backend cần quyền ghi; thư mục tạo với 0700, file với 0600. Git cập nhật không ghi đè/xóa kho ảnh. Sao lưu kho ảnh cùng DB khi cần phục hồi toàn máy; pg_dump không chứa file ảnh. Nhiều replica cần kho media dùng chung hoặc định tuyến ảnh nhất quán.

Database chỉ lưu URL/metadata, không lưu binary/base64. Tên file là checksum SHA-256, chỉ phục vụ WebP cùng `nosniff` và cache immutable. Xóa banner không xóa vật lý ảnh vì ảnh có thể được banner/tác vụ khác dùng; việc dọn file không còn tham chiếu cần thực hiện có kiểm soát.

URL ngoài chỉ HTTPS, không credentials/port lạ/chuyển hướng; hostname phải thuộc allowlist (mỗi miền cho phép chính nó và subdomain). DNS/IP nội bộ, loopback, link-local và địa chỉ đặc biệt bị chặn; kết nối được ghim vào IP đã kiểm tra. Nếu gateway trả URL từ CDN khác, thêm miền CDN đó vào allowlist; ưu tiên base64 từ gateway.

Sharp giải mã raster thật, chặn ảnh hỏng/quá nhỏ/quá 8 MB/quá 16 megapixel, ảnh động hoặc định dạng không hỗ trợ; xuất WebP loại metadata. Ảnh trong kho được xác minh checksum/kích thước/giải mã trước khi bật hoặc áp dụng. Giữ `sharp` và các optional package native khi cài production; `npm ci --omit=dev --ignore-scripts` tương thích bộ phụ thuộc hiện tại.

## Hàng đợi, giới hạn và lỗi

`banner_topics` giữ trạng thái `queued → processing → ready/applied`, hoặc `retry_queued → processing → failed`. Mỗi chủ đề tối đa **2 lần thử**, không cho client tăng/reset giới hạn. Lần lỗi đầu chờ khoảng 30 giây; có nút thử lại ngay khi còn lượt. Hết lượt có `last_error_code: BANNER_MAX_ATTEMPTS_EXCEEDED` và lý do. Đây là giới hạn riêng của banner, không đổi cơ chế `MAX_RETRIES_EXCEEDED` của localization.

Tối đa 4 ảnh/chủ đề, 10 tác vụ đang chờ/chạy, 20 chủ đề trong 24 giờ và 100 banner. Tạo chủ đề có `request_id` chống gửi lặp. Worker claim bằng khóa transaction và lease token 5 phút, tăng attempt lúc claim. Sau restart, job lease hết hạn được lấy lại trong giới hạn; kết quả worker cũ khác token bị bỏ. Không giữ DB transaction khi gọi AI/tải/giải mã ảnh. Shutdown dừng nhận job và hủy request gateway trước khi đóng pool.

Các lý do giữ chờ duyệt gồm `IMAGE_NEEDS_MANUAL_REVIEW`, `BANNER_CHANGED_OR_AUTO_DISABLED`, `ACTION_DISABLED`. Ảnh không thể OCR không được gán nhầm thành đã thấy chữ. Lỗi tải ảnh trên trình duyệt chuyển sang minh họa nhúng; nếu cả minh họa cũng lỗi thì ẩn ảnh, giữ màu nền và copy HTML. Khung khóa tỷ lệ/overflow, giới hạn dòng, responsive; không để icon ảnh gãy hoặc ảnh làm tràn bố cục.

## API và ví dụ

Các API Admin dùng cookie Admin đã xác thực như các chức năng khác.

| API | Công dụng |
| --- | --- |
| `GET /api/banners?placement=hero` | Banner active còn hiệu lực; vị trí tùy chọn `hero`/`promo_strip`; thứ tự ổn định, tối đa 3 Hero và 6 promo, có `fallback_used`. |
| `GET/POST /api/admin/banners` | Xem danh sách/khung/cấu hình gateway hoặc tạo banner; mặc định draft. |
| `PATCH/DELETE /api/admin/banners/:id` | Lưu cài đặt/ẩn/bật/xóa, cần `expected_version`; bật cần ảnh đã kiểm tra và duyệt. |
| `POST /api/admin/banners/reorder` | `{items:[{id,expected_version,sort_order}]}`, nguyên tử, không mất một phần khi có xung đột. |
| `GET/POST /api/admin/banner-topics` | Danh sách phân trang `offset`/tạo tác vụ (202); tối đa 50 mục/trang. |
| `GET /api/admin/banner-topics/:id` | Trạng thái, số lần thử, cờ fallback/OCR/crop, bộ ảnh và lịch sử áp dụng. |
| `POST /api/admin/banner-topics/:id/retry` | Thử lại khi còn lượt; không reset attempt. |
| `POST /api/admin/banner-topics/:id/apply` | Áp dụng ảnh đã chọn vào banner mới/đích, duyệt rõ ràng và chống trùng. |
| `GET /media/banners/:sha256.webp` | Đọc raster đã chuẩn hóa; không phục vụ đường dẫn tùy ý. |

```bash
# BASE và ADMIN_JAR dùng như hướng dẫn tài khoản trong README.
curl -fsS -b "$ADMIN_JAR" "$BASE/api/admin/banner-topics" \
  -H 'Content-Type: application/json' \
  -d '{"name":"Bộ sưu tập mùa hè","style":"Nền kem, ảnh sản phẩm sạch không chữ","placement":"hero","aspect_ratio":"3:2","image_count":2}'

# Lấy id từ phản hồi trên; polling không giữ request sinh ảnh mở.
curl -fsS -b "$ADMIN_JAR" "$BASE/api/admin/banner-topics/$topic_id"

# request_id dùng lại khi gửi lại cùng thao tác; đổi mã cho thao tác mới.
curl -fsS -b "$ADMIN_JAR" "$BASE/api/admin/banner-topics/$topic_id/apply" \
  -H 'Content-Type: application/json' \
  -d '{"request_id":"c2743900-8e3c-4ca6-80aa-03c2e7e3567c","image_index":0,"reviewed":true,"settings":{"title":"Khám phá mùa hè cùng MooZ","placement":"hero","action_type":"guide","status":"active"}}'

curl -fsS "$BASE/api/banners"
```

Chạy `database/schema.sql` khi cài mới; nâng cấp có `database/migrations/20261217_001_banners.sql` (tương thích bộ cập nhật MooZ). Seed thêm hai banner **draft không ảnh**, không xuất bản hay kích hoạt API AI có tính phí khi nạp seed.

## Kết quả kiểm thử

**118/118 tests/subtests đạt, 0 lỗi, 0 bỏ qua** trên Node.js 24.22.3, bộ nhớ tạm, PostgreSQL **16.16** và Chromium **1280px/390px**. Bốn DB thử độc lập đều nạp schema + seed hai lần thành công. Đối chiếu đủ **85 cặp endpoint/phương thức**; 83 file JS và hai script nội tuyến qua kiểm tra cú pháp.

| Nhóm | Xác minh |
| --- | --- |
| Cài đặt từng banner | Role Admin, draft mặc định, duyệt ảnh, giới hạn copy/khung, URL/link an toàn, lịch hết hạn, filter vị trí, sửa/xóa version, reorder nguyên tử. Payload null/prototype-name bị từ chối thay vì gây lỗi 500. |
| Sinh/duyệt/áp dụng | POST trả 202 khi gateway còn giữ request; giỏ vẫn đọc được. Variant đúng ảnh, áp dụng/replay không nhân đôi banner, request key khác dữ liệu bị chặn. |
| Auto-update | Chỉ ảnh thật của fixture, đọc được và sạch chữ, không crop lớn mới thay ảnh. Copy/link giữ nguyên; Admin chỉnh/tắt auto giữa lúc chạy thì job giữ ảnh để duyệt. |
| Chữ và ảnh lỗi | `contains_text` khác `needs_review`; cả hai đều không auto-publish. Ảnh hỏng, file vector, sai tỷ lệ, ảnh quá nhỏ hoặc đường dẫn/IP không an toàn bị chặn. Promo crop gắn cờ và giữ chờ duyệt; link khách theo đúng công tắc shop. |
| Retry/queue | Ảnh sai thử tối đa hai lần rồi failed + BANNER_MAX_ATTEMPTS_EXCEEDED; stale lease bị bỏ, không claim lần ba. Nhiều request tạo đồng thời vẫn giữ tối đa 10 tác vụ chờ/chạy. |
| Trình duyệt | Tạo chủ đề, sửa copy/duyệt, Hero nhiều mục và promo, link danh mục/guide, lọc lại Tất cả, ẩn/xóa. Cố ý chặn mọi ảnh media xác minh fallback không làm đổi chiều cao Hero hay tràn ngang; chặn API banner vẫn xem sản phẩm bình thường. |
| Lõi cũ | Toàn bộ bộ kiểm thử giỏ/đơn/thu tiền/ví/đối soát, tài khoản/chat, QR/bảo hành/trả/hoàn, localization retry và updater tiếp tục đạt. |

Gateway sinh ảnh/OCR trong test là HTTP fixture, không gọi nhà cung cấp có tính phí. Sinh ảnh thật cần cấu hình gateway/key; UI không tuyên bố ảnh dự phòng là ảnh AI mới. Bộ banner PostgreSQL chụp và so sánh orders/payments/wallet trước-sau, không có thay đổi nghiệp vụ tiền. Đối chiếu sổ tiền cuối lượt trên cả bốn DB bằng `inspectOrderLedger` trong transaction chỉ đọc: **20 đơn, 0 sai lệch** (8 commerce, 5 integrity, 5 operations, 2 banner fixture).

Chạy `npm test --prefix backend`; đặt `BANNER_TEST_DATABASE_URL` tới DB thử mới riêng ngoài ba DB commerce/integrity/operations và đặt `BROWSER_EXECUTABLE` để không bỏ qua PG/browser. Workflow CI đã tạo DB thứ tư. Không dùng DATABASE_URL vận hành làm DB test.

## Bản đồ liên kết

| Thành phần | Liên kết và thay đổi |
| --- | --- |
| `database/schema.sql`, migration mới, `database/seed.sql` | Hai bảng mới `banner_topics`, `banners`; FK `banners.topic_id` tới chủ đề, ràng buộc status/count/ratio/ảnh active, index hiển thị/queue. Target ID/version là snapshot để chống ghi đè, không chặn xóa banner đích. |
| `services/bannerStore.js`, `commerceStore.js` | Store PostgreSQL và Map bộ nhớ cùng API, khóa advisory và transaction hiện có; thêm hai Map, không đổi cách ghi tiền/đơn/chat. |
| `routes/banners.js` → `controllers/bannerController.js` | Public read, Admin CRUD/topic/apply, session + role hiện có; POST tạo tác vụ trả trước khi sinh ảnh. |
| `services/bannerService.js` | Kiểm tra từng cài đặt/link/lịch, version/idempotency, public projection, claim/finish lease và điều kiện auto-update. |
| `services/bannerGenerationService.js`, `bannerWorker.js` | Gateway/fallback, đọc ảnh/OCR, retry giới hạn; công việc mạng ngoài transaction, claim bền vững và chống kết quả trễ. |
| `services/bannerMedia.js` | URL/IP/stream limit, Sharp decode/ratio/WebP/checksum, kho ảnh ngoài repo. |
| `src/app.js`, `config/env.js`, `.env.example` | Mount API/media; khởi động/dừng worker sau readiness, cấu hình gateway/media; API cũ giữ nguyên. |
| `backend/public/index.html` — endpoints đầu script | Thêm các đường dẫn banner; mọi CSS/JS vẫn nội tuyến. |
| `index.html` — cửa hàng | `customerBannerArea`, `bannerImage`, dots Hero, promo, fallback, link nội bộ/danh mục và làm mới 30 giây khi đang ở cửa hàng. |
| `index.html` — Admin | Tab Banner & Chủ đề AI, từng cài đặt/sắp xếp/xóa, tạo chủ đề, preview/duyệt/apply, polling không làm mất form đang mở. |
| Kiểm thử/CI | `banners.test.js`, `bannerUi.test.js`, helper/structure test và workflow; thêm DB thử riêng `BANNER_TEST_DATABASE_URL`. |

Luồng: **Admin → API/role → service/store → topic queued → worker lease → gateway/fallback → kiểm tra ảnh + OCR → ready → duyệt hoặc auto-update đủ điều kiện → banner active → API Khách → HTML copy + khung ảnh cố định**. Ảnh lỗi/queue lỗi không ghi vào đơn, ví hoặc payment.

**Giữ nguyên:** `crawler-tool/`; service/AI/store vòng lặp `localization_drafts` và `MAX_RETRIES_EXCEEDED`; cookie/tài khoản 30 ngày; chat khách 1 giờ + merge; chuyển khoản 12h + báo đã chuyển/chờ đối soát; kiểm hàng QR, bảo hành 360h, trả/hoàn tiền; `reconciliation`; lõi cập nhật hệ thống. Không thêm file giao diện HTML/CSS/JS rời.
