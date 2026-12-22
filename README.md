# MooZ · Web order Trung Quốc

[Hồ sơ thiết kế MooZ cho các lần phát triển giao diện](docs/mooz-design.md)

**[Bản PHP/MySQL cho InfinityFree — hướng dẫn cài đặt](docs/infinity.md)**


**[Cập nhật từ Admin, tải ZIP và quay lại bản trước trên Render](docs/updates.md)**
MooZ bán hàng trong danh mục và nhận mua hộ theo link 1688, Taobao, Tmall. Repo dùng Node.js 22+, Express 5, JavaScript/HTML/CSS thuần, PostgreSQL hoặc bộ nhớ, Python 3.10+ và FastAPI. Đây là bản trên repo `web-oder-trung`. Các hướng dẫn dưới đây không cần Muse.

## Tài khoản khách và giá theo mẫu

- Mở **Tài khoản → Tạo tài khoản**. Nhập tên 4–32 ký tự và mật khẩu thử riêng 12–128 ký tự. Đăng ký miễn phí, ví khởi tạo 0 ₫. Khách vẫn có thể mua trước khi đăng ký. Chỉ đăng nhập trên phiên có giỏ, đơn và tin nhắn của chính mình vì chúng sẽ được gộp vào tài khoản.
- API khách dùng cookie với `POST /api/account/register`, `/api/account/login` (JSON gồm `login`, `password`) và `/api/account/logout`. Mật khẩu được băm bằng scrypt. Tài khoản mới không có quyền quản trị. Chưa có quy trình khôi phục mật khẩu. Giới hạn thử đăng nhập hiện áp dụng trên từng tiến trình. Với DB cũ, sao lưu và áp dụng `database/schema.sql` trên bản sao trước khi nâng cấp.
- **Admin → Sản phẩm → Chỉnh sửa sản phẩm** cho phép nhập giá CNY và số lượng tối thiểu từng mẫu. Ví dụ thử với giá 20, tối thiểu 2 và các bậc `5:18, 10:15`. Từ 5 món cùng mẫu, mỗi món giá 18 CNY. Từ 10 món, giá còn 15 CNY. Bỏ trống giá mẫu để dùng giá sản phẩm. Shop cần kiểm tra lại giá nguồn trước khi duyệt.

## Chạy thử không cần .env

Trong thư mục gốc, cài hai nhóm phụ thuộc. Dùng Bash trên Linux hoặc macOS.

```bash
npm ci --prefix backend
python3 -m venv .venv
.venv/bin/python -m pip install -r crawler-tool/requirements.txt
```

Terminal 1 chạy crawler **thử nghiệm**, dùng sản phẩm gắn nhãn TEST. Đặt `PRODUCT_DEMO=false` để thử trường hợp nguồn không đọc được. Cả hai lệnh chạy ứng dụng đều dùng cổng nội bộ.

```bash
cd crawler-tool
PRODUCT_API_URL='' PRODUCT_DEMO=true ../.venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 18001
```

Terminal 2 từ thư mục gốc chạy cửa hàng với cơ sở dữ liệu trong bộ nhớ. Tắt bằng Ctrl+C. Khởi động lại sẽ mất dữ liệu thử và phiên đăng nhập.

```bash
npm run demo --prefix backend
```

Mở [MooZ](http://127.0.0.1:4000/) và kiểm tra [health](http://127.0.0.1:4000/health) trả `database: memory`. Giữ nguyên hostname khi đổi trang để dùng đúng cookie.

1. Mở [sản phẩm](http://127.0.0.1:4000/#shop), bấm **+** để mua nhanh hoặc bấm thẻ để xem chi tiết. Thử [dán link](http://127.0.0.1:4000/#links) với `https://detail.1688.com/offer/99003.html`. Chọn mẫu, thêm giỏ, kiểm số lượng, mở [giỏ](http://127.0.0.1:4000/#cart). Nhập tên, điện thoại, địa chỉ giả. Chọn trả đủ hoặc cọc và chốt.
2. Mở [đơn hàng](http://127.0.0.1:4000/#orders). Thử trả sau. Nếu cần ví có sẵn số dư thử, mở phiên khách mới, vào **Tài khoản → Liên kết bằng mã phiên → Mã phiên để cấp token**, gõ `customer MÃ_PHIÊN` vào terminal 2 rồi nhập ID và token vừa in vào cửa sổ tài khoản. Ví mẫu có 500.000 ₫. Token thử hết hạn sau 120 giây.
3. Mở cửa sổ ẩn danh riêng. Lặp lại bước liên kết với `admin MÃ_PHIÊN` của chính cửa sổ đó. Mở [Admin](http://127.0.0.1:4000/admin) để xem đơn, duyệt biên nhận, cập nhật giao hàng, quản lý danh mục, cấu hình và trả lời [chat](http://127.0.0.1:4000/#chat). Không dùng console demo làm dịch vụ đăng nhập thật.
4. **Cấu hình** mặc định bật trả sau và tắt chuyển khoản. Chỉ dùng dữ liệu ngân hàng giả trong DB thử. Không quét bằng app ngân hàng. Khách báo chuyển chỉ tạo trạng thái chờ xác minh. Shop xác nhận bằng mã đối soát. Test trình duyệt bên dưới tự cấu hình dữ liệu giả.
5. **Đơn hàng & Đối soát** → tải nhãn PNG → chuyển trạng thái qua Shop đã đặt, Hàng về kho, Đang giao, Đã giao. Trong cửa sổ khách chọn mã đơn → mở từ QR → gửi báo cáo. Khi thiếu, hỏng hoặc cần đổi, phải có lý do và ảnh JPEG/PNG/WebP ≤ 1 MB mỗi ảnh, cả JSON ≤ 4 MB. Shop xem minh chứng, xét trả và hoàn qua giao dịch gốc. QR chỉ hoạt động từ xa khi có origin công khai và đúng phiên sở hữu đơn.

## Giá và vận chuyển

Các mức **tạm, chưa chốt** là 3.500 ₫/CNY, phí 5%, cọc 50%, hai chặng ship đều 0. Chưa quy định sàn cọc nên giá trị ban đầu là 0. Mỗi chặng chỉ cộng một lần mỗi đơn. Giá thẻ đã gồm dịch vụ. Đơn tính trên tổng CNY, làm tròn riêng phần quy đổi và phí đến đồng, rồi cộng hai phí vận chuyển. Cọc là số lớn hơn giữa tỷ lệ nhân tổng đơn và sàn cọc mua hộ, tối đa bằng tổng đơn. Đơn danh mục không áp dụng sàn.

Shop nhập tay trong **Cấu hình → Giá và vận chuyển**. Nút tham khảo gọi [ExchangeRate-API](https://open.er-api.com/v6/latest/CNY) theo yêu cầu, hiển thị nguồn và thời điểm cập nhật. Kiểm tra ngày trước khi dùng. Hệ thống không tự áp dụng kết quả. Khi shop đổi giá giữa lúc xem và chốt, API trả 409 nếu số tiền khác báo giá đã gửi.

## Nguồn sản phẩm, extension và AI

- FastAPI đọc biến môi trường của tiến trình Python. Để trống `PRODUCT_API_URL` và tắt demo thì link mới chưa có trong DB sẽ báo lỗi, khách không nhận giá giả. **Nhập link & Bản nháp → Link khách gửi** hiển thị 50 link mới nhất. Bấm **Nhập tay**, điền JSON, xếp hàng, xử lý và duyệt. Sau khi đăng, khách dán lại cùng URL.
- Tích hợp nguồn được cấp phép qua `PRODUCT_API_URL` HTTPS và tùy chọn `PRODUCT_API_KEY` Bearer. Adapter gửi POST JSON `{url, platform}`, cần phản hồi có `title_cn`, `title_vi`, `price_cny` dương, `images` (AliCDN), `skus` (mỗi mục có `name`, có thể có `image`), tùy chọn `description_cn`, `description_vi`. Đây là hợp đồng adapter của repo. Cần nhà cung cấp phù hợp. Không có cam kết đọc trực tiếp trang 1688.
- Giải nén [mooz-extension.zip](mooz-extension.zip), mở `chrome://extensions`, bật Developer mode → Load unpacked → chọn thư mục có `manifest.json`. Nguồn ở [mooz-extension](mooz-extension/). Đăng nhập 1688 trên máy của bạn, mở từng trang `detail.1688.com/offer/…html`, cuộn hết để tải ảnh rồi bấm MooZ → Sao chép JSON. Chỉ chép dữ liệu hiển thị, không có kênh gửi tới máy chủ. Kiểm tra giá bậc thang, tối đa 20 ảnh và 100 mẫu. Giá không xác định phải nhập tay.
- Dán JSON vào **Nhập từ extension hoặc nhập tay**. Ví dụ tối thiểu để thử ngoại tuyến:

```json
{"source_url":"https://detail.1688.com/offer/554400.html","title_cn":"帆布购物袋","price_cny":29.9,"description_cn":"加厚帆布，可重复使用。","images":[],"skus":[{"name":"黑色"}],"specs":["20 cm"]}
```

- **Xếp hàng Việt hóa → Chạy xử lý hàng loạt → Chờ duyệt**. Kiểm tra cảnh báo, ảnh, mô tả và thông số rồi duyệt. Với link có sẵn, chọn giữ quyền hiển thị cũ hoặc xác nhận đăng công khai. Nháp lỗi cho phép thử lại. Chưa cấu hình AI thì chỉ có từ điển thử nhỏ. Chữ Hán không dịch được sẽ giữ nháp để xử lý. Chữ dịch trên ảnh hiển thị dưới dạng văn bản, không thay pixel ảnh.
- **Cấu hình → Cài đặt AI** có URL, model, ô khóa che, kiểm tra kết nối và các công tắc. Biến server `AI_ALLOWED_ORIGINS` là danh sách origin HTTPS cho phép, cách nhau bằng dấu phẩy. Thay đổi từ màn hình chỉ lưu trong tiến trình hiện tại. Đổi URL sẽ bỏ khóa cũ. Dùng biến môi trường hoặc kho bí mật cho cấu hình lâu dài. Chỉ bật dịch vụ đã được phép nhận nội dung sản phẩm.

## Kiểm thử và bằng chứng

```bash
npm test --prefix backend
.venv/bin/python -m unittest discover -s crawler-tool -v
.venv/bin/python -m pip install -r tests/requirements.txt
# Bỏ qua lệnh cài trình duyệt nếu đã có chromium trong PATH.
.venv/bin/python -m playwright install chromium
.venv/bin/python tests/browser.py
# PostgreSQL 16, dùng tài khoản thường trên Linux với initdb và pg_ctl trong PATH.
.venv/bin/python tests/postgres.py
```

Script PostgreSQL tạo cluster tạm trên socket Unix riêng, ba DB test, áp schema hai lần, seed từng DB rồi chạy toàn bộ test Node và dọn cluster. Script trình duyệt tự mở Express + FastAPI với dữ liệu giả, chặn truy cập nguồn ngoài trong các trang test, đọc QR bằng ZXing và lưu ảnh vào [docs/evidence](docs/evidence/). Xem [bảng kiểm](docs/mooz-verification.md) về phần đã thử và giới hạn.

## Triển khai sau khi chủ dự án phê duyệt

1. Dựng staging tách biệt, Node.js 22+, Python 3.10+, PostgreSQL 16. Sao lưu trước khi áp `database/schema.sql` bằng `psql` với `ON_ERROR_STOP=1`. Kiểm tra thay đổi constraint và index trên bản sao trước. **Không nạp seed hoặc dùng DB thử trong môi trường thật.**
2. Cấp biến backend từ kho bí mật, gồm `DATABASE_URL`, `SESSION_COOKIE_SECRET`, `ACCOUNT_LINK_SECRET` và nếu có dịch vụ đối soát tin cậy thì thêm `PAYMENT_CONFIRMATION_SECRET`. Dùng khóa độc lập. Cấu hình `NODE_ENV=production`, `SESSION_COOKIE_SECURE=true`, `SHOP_PUBLIC_ORIGIN=https://<tên-miền>` và `CRAWLER_URL` trỏ mạng nội bộ. Cần hệ thống xác thực cấp token sau khi kiểm tra danh tính, tài khoản quản trị riêng và chính sách truy cập.
3. Chạy `npm ci --omit=dev --prefix backend`. Dùng trình quản lý tiến trình chạy FastAPI với `PRODUCT_DEMO=false` và adapter đã kiểm chứng, sau đó `npm start --prefix backend`. Đặt reverse proxy HTTPS trên cùng máy tới `127.0.0.1:4000`, giữ nguyên đường dẫn và cookie, giới hạn upload phù hợp, giới hạn tần suất chat/nhập link. Không công khai cổng crawler. Sao lưu DB, giới hạn truy cập ảnh minh chứng và xác định thời hạn lưu.
4. Kiểm tra `/health` trả `connected`, phân quyền, điều khoản hoàn tiền, danh mục, mức giá, kho và QR trên staging. Chỉ bật phương thức đã có tài khoản nhận tiền và quy trình xác minh được duyệt. Nếu lỗi, quay lại bản ứng dụng tương thích và phục hồi bản sao DB theo kế hoạch đã thử.

## Tham khảo API và cấu hình chạy thủ công

Cần Node.js 22+, Python 3.10+ và, nếu dùng cơ sở dữ liệu, PostgreSQL 13+ cùng công cụ `psql`.

Từ thư mục gốc, chạy `cp .env.example .env`. Để thử nhanh, đặt `DATABASE_URL=` trong `.env`. Chế độ này có sẵn người dùng mẫu và dữ liệu mất khi khởi động lại backend.

### PostgreSQL (tùy chọn)

Tạo cơ sở dữ liệu `web_order_trung` trên PostgreSQL cục bộ hoặc dùng cơ sở dữ liệu Supabase/Neon đã có. Đặt chuỗi kết nối của bạn trong `.env`, giữ nguyên các tham số TLS do nhà cung cấp chỉ định. Từ thư mục gốc, dùng cùng chuỗi kết nối trong terminal của bạn để chạy:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/schema.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/seed.sql
```

`psql` đọc biến đã đặt trong terminal. Backend tự đọc `.env`. Seed tạo khách hàng mẫu, quản trị viên, sản phẩm và đơn hàng trên cơ sở dữ liệu phát triển. Nếu đã dùng schema cũ, chạy lại `schema.sql` trước khi khởi động backend mới. Sản phẩm hiện có nhận ngành hàng mặc định `general`. Nếu từng nhập ảnh trực tiếp bằng SQL, hãy kiểm tra `images_json` chỉ chứa URL HTTP(S) trước khi chạy lại schema.

### Crawler và backend

Terminal 1, từ thư mục gốc:

```bash
cd crawler-tool
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
PRODUCT_API_URL= PRODUCT_DEMO=true .venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 8001
```

Terminal 2, từ thư mục gốc:

```bash
cd backend
npm ci
npm start
```

Nếu cổng `8001` đang được dùng, đổi `--port` của crawler và cập nhật `CRAWLER_URL` trong `.env`. Backend mặc định dùng cổng `4000`. `GET /health` báo chế độ lưu trữ và trả HTTP 503 khi PostgreSQL đã được cấu hình nhưng chưa kết nối được.

### Mở giao diện mua sắm và quản trị

Sau khi khởi động backend, mở **http://localhost:4000/** trên trình duyệt. Express phục vụ `backend/public/index.html` từ cùng origin với API để cookie giỏ hàng hoạt động. Khi dùng PostgreSQL, chạy lại schema trước rồi nạp seed nếu cần sản phẩm mẫu. Chế độ bộ nhớ tạm có bốn món mẫu để thử giao diện.

Giao diện ở `backend/public/index.html`, `mooz.css` và `mooz.js`. Khối `API_BASE` và `endpoints` ở đầu script ứng dụng quản lý đường dẫn. Ảnh minh họa mẫu và bộ vẽ QR được nhúng; sản phẩm thực lấy ảnh AliCDN từ API. Dùng **Tài khoản** để lấy mã phiên và nhập token liên kết hợp lệ, rồi mở **Admin**. Công thức ký token ở mục “Gắn tài khoản và trả bằng ví” bên dưới. Admin có thể cập nhật liên hệ/Zalo trong mục **Cấu hình**.

| Khu vực trong `index.html` | API và dữ liệu |
| --- | --- |
| Sản phẩm, tự dán link, giỏ | `/api/products`, `/api/products/custom-link`, `/api/cart`, `/api/recipient`, `/api/checkout` → `products`, `customer_link_access`, `carts`, `cart_items`, `recipient_profiles`, `orders`. |
| Đơn, thanh toán, QR và bảo hành | `/api/orders` và các đường dẫn con cho lượt chuyển khoản, kiểm hàng, bảo hành và trả hàng → `transfer_intents`, `payments`, `order_inspection_reports`, `return_requests`, `refunds`. Khi mở URL QR trên trình duyệt, backend điều hướng tới khu vực kiểm hàng trong cùng file. |
| Cách thức & Cam kết, Thông tin | Nội dung hướng dẫn, thanh toán 12 giờ, kiểm hàng, bảo hành và hỗ trợ. `GET /api/shop-info` đọc `catalog_categories` và liên hệ trong `payment_config`. |
| Admin | API nhập link, bản nháp, sản phẩm, cấu hình và trả/hoàn tiền hiện có. `routes/shop.js` thêm API quản lý danh mục/Liên hệ, đọc đơn Admin và đối soát bằng phiên Admin. |


### Chat hỗ trợ trực tiếp

Mở nút **Chat hỗ trợ** hoặc đường dẫn `/#chat`. Khách có thể gửi ngay. Đầu khung chat nhắc rằng hội thoại cookie tạm hết hạn sau **1 tiếng tính từ tin đầu tiên**; gửi thêm tin giữ nguyên hạn đó. Chat tự cập nhật tin mới mỗi 5 giây, có nút tải tin cũ và luôn giữ ô nhập riêng phía dưới.

Nút **Đăng nhập / liên kết tài khoản** mở cửa sổ tài khoản. Khi liên kết hợp lệ trước hạn, lịch sử chat chuyển sang tài khoản; nếu tài khoản đã có hội thoại thì hai lịch sử được gộp. Cảnh báo 1 tiếng tự ẩn. PostgreSQL giữ lịch sử tài khoản qua các lần khởi động; dữ liệu trong chế độ bộ nhớ tạm dùng để chạy thử trong phiên máy chủ.

Chat khách hết hạn sẽ không còn truy cập được và tin nhắn bị xóa theo hội thoại. Backend kiểm tra hạn ở mỗi yêu cầu chat, lúc liên kết tài khoản, khi khởi động và qua tác vụ dọn mỗi phút khi chạy. Cookie mua hàng vẫn có hạn **30 ngày**. Vì vậy hết hạn chat không làm hết giỏ hay đổi quyền xem đơn.

API tối thiểu:

| Endpoint | Dùng cho |
| --- | --- |
| `GET /api/chat` | Xem chat của cookie hoặc tài khoản hiện tại. `before=<sequence>` lấy trang tin cũ hơn; mỗi trang tối đa 50 tin. |
| `POST /api/chat/messages` | Gửi `{"body":"Tôi cần hỗ trợ","client_message_id":"UUID"}`. Sau tin đầu, gửi thêm `conversation_id` lấy từ phản hồi để tránh gửi nhầm hội thoại hết hạn. Giữ nguyên UUID khi thử lại cùng nội dung. |
| `GET /api/admin/chats` | Danh sách hội thoại còn hiệu lực cho tài khoản Admin. Có `offset` để chuyển trang. |
| `GET/POST /api/admin/chats/:id/messages` | Admin đọc hoặc trả lời. POST dùng `body` và `client_message_id` như trên. |

Trong `index.html`, khối “Chat hỗ trợ trực tiếp” quản lý banner và ô nhập của Khách, cùng mục “Chat hỗ trợ” trong menu Admin. Các đường dẫn chat nằm trong `endpoints` ở đầu script ứng dụng. `routes/supportChat.js` → `controllers/supportChatController.js` → `services/supportChatService.js` → `services/supportChatStore.js` qua `commerceStore.js`, lưu trong `support_conversations` và `support_messages`. `cartService.js` chuyển quyền chat trong cùng giao dịch liên kết tài khoản. Áp dụng lại `database/schema.sql` trước khi dùng PostgreSQL.

Chạy kiểm thử chat bằng `node --test backend/test/supportChat.test.js`. Đặt `SUPPORT_CHAT_TEST_DATABASE_URL` tới cơ sở dữ liệu thử nghiệm đã áp dụng schema và seed để chạy thêm PostgreSQL. Bộ kiểm thử xác minh hạn đúng 1 tiếng, xóa tin hết hạn, liên kết lịch sử, quyền Admin, phân trang và gửi lại cùng mã tin.

### Khách dán link xem trước

Kiểm tra crawler, trạng thái backend và lấy sản phẩm:

```bash
curl -fsS http://localhost:8001/parse-url \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://detail.1688.com/offer/123456789.html"}'

curl -fsS http://localhost:4000/health

BASE=http://localhost:4000
COOKIE_JAR=$(mktemp)
curl -fsS -b "$COOKIE_JAR" -c "$COOKIE_JAR" "$BASE/api/products/custom-link" \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://detail.1688.com/offer/123456789.html","category":"accessories"}'
```

Các ngành hàng hợp lệ gồm `fashion`, `home_living`, `accessories`, `electronics`, `mother_baby` và `general`. Bỏ qua `category` để dùng `general`. Phản hồi có giá VND, URL ảnh HTTPS AliCDN, `source_chinese_fields`, `visible_chinese_fields` và `image_cn_warnings_json`. Khi OCR chưa đọc được ảnh, API giữ cảnh báo `needs_review`.

Sản phẩm mới có nguồn `customer_link` và chỉ phiên đã dán link hoặc tài khoản đã liên kết được xem qua `GET /api/products/:id` và đặt mua. Dùng cùng tệp cookie khi thêm vào giỏ hoặc chốt đơn. Khi gắn tài khoản, quyền truy cập link đi cùng giỏ. API dùng lại dữ liệu đã lưu cho cùng URL; Admin có thể nhập lại để cập nhật danh mục. Nếu URL đã có trong danh mục công khai thì phản hồi dùng sản phẩm đó. Endpoint cũ `POST /api/products/crawl` dùng cùng công tắc và quyền truy cập.


### Danh mục sản phẩm và cấu hình Admin

Danh mục công khai chỉ trả sản phẩm `admin_catalog` đang bật. `q` tìm chuỗi trong tên và mô tả; `category`, `limit` và `offset` dùng để lọc và phân trang. Dùng `ADMIN_JAR` từ phiên đã liên kết tài khoản quản trị để nhập link, xem danh mục gồm sản phẩm ẩn hoặc chỉnh sản phẩm.

```bash
curl -fsS "$BASE/api/products?q=canvas&category=accessories&limit=20"
curl -fsS "$BASE/api/products/options"
curl -fsS -b "$ADMIN_JAR" "$BASE/api/admin/products"

curl -fsS -b "$ADMIN_JAR" "$BASE/api/admin/products/import" \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://detail.1688.com/offer/123456789.html","category":"accessories","publish":false}'

catalog_id=ID_SAN_PHAM_DANH_MUC
curl -fsS -b "$ADMIN_JAR" -X PATCH "$BASE/api/products/$catalog_id" \
  -H 'Content-Type: application/json' -d '{"title_vi":"Túi canvas","price_cny":29.9,"is_active":true}'

curl -fsS -b "$ADMIN_JAR" "$BASE/api/admin/product-config"
curl -fsS -b "$ADMIN_JAR" -X PUT "$BASE/api/admin/product-config" \
  -H 'Content-Type: application/json' -d '{"customer_custom_link_enabled":false}'
```

Admin có thể dùng `publish:true` để đưa sản phẩm lên danh mục ngay sau khi kiểm tra dữ liệu nguồn, hoặc nhập ở chế độ ẩn để rà cảnh báo trước. Đặt `is_active:false` để ẩn và dừng nhận đơn mới cho sản phẩm đó. Công tắc link khách mặc định bật. Khi tắt, API trả HTTP 409 cho xem trước và đặt sản phẩm `customer_link`, gồm cả món đã nằm trong giỏ trước đó. Danh mục công khai và Admin nhập link vẫn hoạt động; khách vẫn có thể xóa món trong giỏ hoặc xem đơn cũ.

### Đặt hàng trực tiếp từ danh sách món

Thay `ID_SAN_PHAM` bằng trường `id` trong phản hồi crawl. Dùng cùng tệp cookie để xem lại đơn:

```bash
curl -fsS -b "$COOKIE_JAR" -c "$COOKIE_JAR" http://localhost:4000/api/orders \
  -H 'Content-Type: application/json' \
  -d '{"items":[{"product_id":"ID_SAN_PHAM","sku_name":"Màu kem","quantity":2}]}'

curl -fsS -b "$COOKIE_JAR" http://localhost:4000/api/orders
```

Crawler trả HTTP 422 cho tên miền ngoài 1688, Taobao và Tmall. Backend trả HTTP 422 cho nền tảng đó. Giá đơn lấy từ sản phẩm đã lưu. `sku_name` là nhãn tùy chọn. Backend cộng tiền hàng theo CNY, đổi tổng sang VND, tính phí phần trăm trên số tiền chưa làm tròn, rồi làm tròn tiền hàng và phí riêng đến đồng gần nhất. Cột `orders.service_fee` lưu `service_fee_vnd`. Hai sản phẩm mẫu giá 29,90 CNY mỗi chiếc cho tổng 219.765 VND ở tỷ giá 3.500 và phí 5%.



## Giỏ hàng, chốt đơn và thanh toán

Nếu dùng PostgreSQL, chạy lại `database/schema.sql` trước khi khởi động backend. Seed có hồ sơ người nhận, một giỏ và một đơn đặt cọc mẫu. Chế độ bộ nhớ tạm có khách mẫu `00000000-0000-4000-8000-000000000001` với ví 500.000 VND. Hai chế độ mặc định bật thanh toán sau và tắt chuyển khoản cho đến khi Admin nhập tài khoản nhận tiền.

Các API mua hàng tự cấp cookie `cookie_session_id` có chữ ký, `HttpOnly` và `SameSite=Lax`. Đặt `SESSION_COOKIE_SECRET` thành khóa ngẫu nhiên ổn định để tiếp tục nhận cookie sau khi backend khởi động lại. Nếu để trống, khóa thử cục bộ thay đổi mỗi lần khởi động. Bật `SESSION_COOKIE_SECURE=true` khi phục vụ qua HTTPS.

### Thử với một phiên khách

Lấy ID sản phẩm từ phản hồi crawl như trên. Lưu hồ sơ người nhận với cookie dùng để đặt đơn.

```bash
BASE=http://localhost:4000
PRODUCT_ID=ID_SAN_PHAM

curl -fsS -b "$COOKIE_JAR" -c "$COOKIE_JAR" "$BASE/api/cart"
curl -fsS -b "$COOKIE_JAR" -X PUT "$BASE/api/recipient" \
  -H 'Content-Type: application/json' \
  -d '{"customer_name":"Khách mẫu","phone":"090 000 0000","shipping_address":"Địa chỉ mẫu, Hà Nội","copy_phone_to_zalo":true}'
cart=$(curl -fsS -b "$COOKIE_JAR" "$BASE/api/cart/items" \
  -H 'Content-Type: application/json' \
  -d "{\"product_id\":\"$PRODUCT_ID\",\"sku_name\":\"Màu kem\",\"quantity\":2,\"note\":\"Giao giờ hành chính\"}")
printf '%s\n' "$cart"
cart_id=$(node -p 'JSON.parse(require("node:fs").readFileSync(0,"utf8")).id' <<< "$cart")

order=$(curl -fsS -b "$COOKIE_JAR" "$BASE/api/checkout" \
  -H 'Content-Type: application/json' -d "{\"cart_id\":\"$cart_id\"}")
printf '%s\n' "$order"
order_id=$(node -p 'JSON.parse(require("node:fs").readFileSync(0,"utf8")).id' <<< "$order")
curl -fsS -b "$COOKIE_JAR" "$BASE/api/orders/$order_id/payment-method" \
  -H 'Content-Type: application/json' \
  -d '{"method":"pay_later"}'
```

`POST /api/cart/items` đặt số lượng theo cặp sản phẩm và SKU. Web dùng `increment:true` để cộng dồn và `via_link:true` cho luồng dán link. Dùng `DELETE /api/cart/items/:itemId` với ID dòng trong giỏ để xóa món. Giá trong giỏ là tạm tính. Khi chốt, backend đọc lại giá sản phẩm, lưu giá từng dòng cùng tỷ giá, phí và tổng VND, rồi đóng giỏ trong cùng giao dịch. Gửi `cart_id` khi chốt và giữ nguyên ID đó nếu cần thử lại. Yêu cầu đầu tiên tạo đơn và trả HTTP 201. Yêu cầu lặp trả HTTP 200 cùng đơn đã tạo và `replayed: true`, kể cả khi đã có giỏ mới. Cookie khác chỉ lấy được đơn nếu đã liên kết đúng tài khoản sở hữu đơn.

`GET /api/recipient` đọc hồ sơ theo cookie hoặc tài khoản. Checkout trên web gửi `plan` (full/deposit), `expected_total`, `expected_due` và lưu tên, điện thoại, địa chỉ tại lúc chốt. API cũ bỏ qua plan thì thông tin được lưu khi chọn phương thức lần đầu. Zalo là trường tùy chọn. `copy_phone_to_zalo: true` dùng số đã chuẩn hóa của `phone`. Các lần sửa hồ sơ sau đó áp dụng cho đơn chưa lưu thông tin người nhận.

### Bật chuyển khoản và đặt mã đơn từ Admin

Liên kết một cookie Admin riêng theo hướng dẫn bên dưới, dùng ID mẫu `00000000-0000-4000-8000-000000000002`. `GET /api/admin/payment-config` đọc cấu hình và `PUT` cập nhật các trường gửi lên. `GET /api/payment-options` công bố hai cờ bật/tắt. Ví dụ dưới dùng số tài khoản thử nghiệm:

```bash
curl -fsS -b "$ADMIN_JAR" -X PUT "$BASE/api/admin/payment-config" \
  -H 'Content-Type: application/json' \
  -d '{"pay_later":true,"bank_transfer":true,"order_prefix":"WD","order_format":"{prefix}-{seq}","order_padding":6,"bank_bin":"970436","bank_name":"Ngân hàng thử nghiệm","account_number":"0000000000","account_name":"TAI KHOAN MAU","transfer_content_template":"DH {order_code}"}'
```

Đơn mới dùng bộ đếm chung và định dạng `{prefix}-{seq}` hoặc `{seq}-{prefix}`. Mã đơn và thông tin ngân hàng của lượt đã tạo được lưu cố định. Mẫu nội dung chuyển khoản phải có `{order_code}` và kết quả tối đa 25 ký tự ASCII. Số tiền VND được mã hóa riêng trong VietQR.

### Tạo lượt, báo đã chuyển và đối soát

Sau khi bật chuyển khoản, thử đặt cọc cho đơn ở trên. Bỏ `amount_vnd` nếu muốn chuyển toàn bộ số còn thiếu. Phản hồi chứa `intent.qr_payload` để dựng QR và `intent.bank_info`, `intent.amount_vnd`, `intent.transfer_content` để sao chép.

```bash
transfers="$BASE/api/orders/$order_id/transfer-intents"
intent=$(curl -fsS -b "$COOKIE_JAR" "$transfers" \
  -H 'Content-Type: application/json' -d '{"amount_vnd":50000}')
printf '%s\n' "$intent"
intent_id=$(node -p 'JSON.parse(require("node:fs").readFileSync(0,"utf8")).intent.id' <<< "$intent")
curl -fsS -b "$COOKIE_JAR" "$transfers/$intent_id/report" \
  -H 'Content-Type: application/json' -d '{}'
curl -fsS -b "$COOKIE_JAR" "$transfers"

reference="demo-deposit-$(date +%s)"
curl -fsS "$transfers/$intent_id/reconcile" \
  -H "X-Payment-Confirmation: $PAYMENT_CONFIRMATION_SECRET" \
  -H 'Content-Type: application/json' \
  -d "{\"action\":\"confirm\",\"amount_vnd\":50000,\"reference_code\":\"$reference\"}"
```

Mỗi lượt có hạn đúng 12 giờ từ lúc tạo. API kiểm tra hạn khi đọc danh sách đơn/lượt hoặc thao tác. Lượt chưa báo đúng hạn chuyển sang `expired`; tạo lượt mới sẽ cấp hạn mới. Báo “Đã chuyển khoản” đưa lượt và đơn sang `pending_verification` mà số tiền đã trả vẫn giữ nguyên. Lượt báo đúng hạn có thể được đối soát sau mốc 12 giờ. Đối soát dùng số tiền thực nhận khớp lượt và mã giao dịch ngân hàng duy nhất. Khi đối soát thành công, lượt chuyển sang `confirmed` và đơn cập nhật `partial` hoặc `paid`. Nhân viên có thể gửi `{"action":"cancel"}` đến cùng endpoint để hủy lượt đang mở.

Mỗi đơn có tối đa một lượt mở. Số tiền của lượt được giữ chỗ khi tính khả năng thu qua ví/thao tác ghi nhận khác. Lặp yêu cầu tạo lượt cùng số tiền trả lượt hiện có. Lặp đối soát cùng mã tham chiếu trả `replayed: true`. Dùng lại mã ngân hàng cho một giao dịch khác trả HTTP 409.

### Gắn tài khoản và trả bằng ví

Gọi `GET /api/session` với cookie của khách để lấy `link_challenge`. Sau khi xác thực người dùng, dịch vụ tin cậy tạo token `<exp>.<hmac_hex>` cho chính phiên đó. Phần chữ ký là HMAC-SHA256 của chuỗi `account-link:<user_id_chữ_thường>.<exp>.<link_challenge>` với `ACCOUNT_LINK_SECRET`. `exp` là Unix timestamp tính bằng giây, tối đa 5 phút trong tương lai. Giữ khóa ký ở phía máy chủ. Backend cộng số lượng món trùng SKU vào giỏ tài khoản và đánh dấu giỏ khách là `merged`. Nếu cả hai món có ghi chú, giữ ghi chú bên giỏ tài khoản.

Để thử cục bộ với tài khoản mẫu, đặt `ACCOUNT_LINK_SECRET` trong `.env` rồi khởi động lại backend. Từ thư mục gốc:

```bash
account_id=00000000-0000-4000-8000-000000000001
session=$(curl -fsS -b "$COOKIE_JAR" -c "$COOKIE_JAR" "$BASE/api/session")
challenge=$(node -p 'JSON.parse(require("node:fs").readFileSync(0,"utf8")).link_challenge' <<< "$session")
link_token=$(ACCOUNT_ID="$account_id" LINK_CHALLENGE="$challenge" node --env-file=.env --input-type=module -e '
  import { createHmac } from "node:crypto";
  const exp = Math.floor(Date.now() / 1000) + 120;
  const data = "account-link:" + process.env.ACCOUNT_ID + "." + exp + "." + process.env.LINK_CHALLENGE;
  const mac = createHmac("sha256", process.env.ACCOUNT_LINK_SECRET.trim()).update(data).digest("hex");
  console.log(exp + "." + mac);
')
curl -fsS -b "$COOKIE_JAR" -c "$COOKIE_JAR" "$BASE/api/session/link" \
  -H 'Content-Type: application/json' -d "{\"user_id\":\"$account_id\",\"token\":\"$link_token\"}"
```

Sau khi lưu người nhận, cookie đã liên kết có thể gửi `method: "wallet"`, `amount_vnd` và `reference_code` tới `/api/orders/:id/payments`. Backend trừ ví và cập nhật đơn trong cùng giao dịch. Endpoint này cũng tiếp tục nhận giao dịch `manual` để đối soát nghiệp vụ. `GET /api/orders` trả đơn thuộc tài khoản đã liên kết cùng đơn khách thuộc cookie hiện tại.

## Đơn hàng của bạn và kiểm hàng

`GET /api/orders` và `GET /api/orders/:id` trả đơn thuộc cookie hiện tại hoặc tài khoản đã liên kết, cùng `fulfillment_status`, trạng thái thanh toán, `inspection_qr` và đồng hồ bảo hành. Admin dùng `PATCH /api/admin/orders/:id/fulfillment` để chuyển lần lượt qua `ordered`, `warehouse`, `shipping`, `delivered` và `completed`.

`inspection_qr.payload` là dữ liệu để dựng QR. Đặt `SHOP_PUBLIC_ORIGIN` thành origin HTTPS của API để payload là URL đầy đủ. Khi để trống, payload là đường dẫn API. Quét QR vẫn cần cookie đã đặt đơn hoặc phiên liên kết đúng tài khoản. Token QR không cấp quyền đọc đơn cho phiên khác.

```bash
# Dùng ADMIN_JAR của tài khoản quản trị đã liên kết.
for status in ordered warehouse shipping delivered; do
  curl -fsS -b "$ADMIN_JAR" -X PATCH "$BASE/api/admin/orders/$order_id/fulfillment" \
    -H 'Content-Type: application/json' -d "{\"fulfillment_status\":\"$status\"}"
done

curl -fsS -b "$COOKIE_JAR" "$BASE/api/orders/$order_id"
curl -fsS -b "$COOKIE_JAR" "$BASE/api/orders/$order_id/inspection"

# Lấy order_item_id từ checklist.
order_item_id=ID_DONG_HANG
curl -fsS -b "$COOKIE_JAR" "$BASE/api/orders/$order_id/inspection" \
  -H 'Content-Type: application/json' \
  -d "{\"checklist_items\":[{\"order_item_id\":\"$order_item_id\",\"quantity\":1,\"status\":\"passed\"}]}"

curl -fsS -b "$COOKIE_JAR" "$BASE/api/orders/$order_id/warranty"
curl -fsS -b "$ADMIN_JAR" "$BASE/api/admin/inspections"
report_id=ID_BAO_CAO
curl -fsS -b "$ADMIN_JAR" -X PATCH "$BASE/api/admin/inspections/$report_id" \
  -H 'Content-Type: application/json' -d '{"admin_note":"Đã kiểm tra báo cáo"}'
```

Mỗi phần kiểm hàng ghi dòng hàng, số lượng, kết quả `passed` hoặc `issue` và ghi chú; phần lỗi cần `issue_type` và `photo` dạng data URL ảnh base64. Sau khi giao, nộp báo cáo mặc định kích hoạt bảo hành. Gửi `activate_warranty: false` nếu chỉ muốn báo lỗi, hoặc gọi `POST /api/orders/:id/warranty/activate` để kích hoạt trực tiếp. Hạn bảo hành đúng 360 giờ kể từ lần kích hoạt đầu tiên. Gọi lại sau đó trả cùng mốc, kể cả khi đã hết hạn.

### Cập nhật giỏ, lượt chuyển khoản và xác nhận tiền

- `PATCH /api/cart/items/:itemId` nhận `{"quantity":2,"note":"Giao buổi sáng"}`. Gửi riêng một trường để giữ trường kia; dùng `"note":null` để xóa ghi chú.
- `POST /api/orders/:id/transfer-intents/:intentId/cancel` dùng cookie chủ đơn để hủy lượt chưa báo chuyển khoản. Gọi lại `POST /api/orders/:id/transfer-intents` để cấp lượt mới với hạn 12 giờ mới. Lượt chờ đối soát do phía vận hành hủy hoặc xác nhận.
- `GET /api/orders/:id/payments` xem các khoản đã ghi nhận. Admin xác nhận khoản nghiệp vụ đã thu bằng `POST /api/admin/orders/:id/payments/:paymentId/confirm` với `{"amount_vnd":50000,"confirmed":true}`. Chuyển khoản theo lượt vẫn dùng endpoint `/reconcile` ở trên.

### Trả hàng và hoàn tiền

```bash
curl -fsS -b "$COOKIE_JAR" "$BASE/api/orders/$order_id/returns" \
  -H 'Content-Type: application/json' \
  -d "{\"inspection_report_id\":\"$report_id\",\"inspection_item_index\":0,\"quantity\":1}"
curl -fsS -b "$COOKIE_JAR" "$BASE/api/orders/$order_id/returns"
curl -fsS -b "$ADMIN_JAR" "$BASE/api/admin/returns"

return_id=ID_YEU_CAU_TRA
payment_id=ID_THANH_TOAN_GOC
return_path="$BASE/api/admin/orders/$order_id/returns/$return_id"
curl -fsS -b "$ADMIN_JAR" -X PATCH "$return_path" \
  -H 'Content-Type: application/json' -d '{"status":"approved","admin_note":"Đã nhận hàng trả"}'
curl -fsS -b "$ADMIN_JAR" "$return_path/refunds" \
  -H 'Content-Type: application/json' \
  -d "{\"payment_id\":\"$payment_id\",\"amount_vnd\":50000,\"reference_code\":\"refund-$(date +%s)\",\"confirmed\":true}"
```

Chỉ số mục bắt đầu từ 0 trong `checklist_items_json`. Chỉ mục `issue` của đúng đơn mới dùng được để trả hàng. API lấy dòng hàng và lý do từ báo cáo, giới hạn theo số lượng lỗi và trả cùng yêu cầu khi gửi lại đúng dữ liệu. Khi cần tạo yêu cầu riêng, gửi `order_item_id`, `quantity` và `reason`. Thông tin báo cáo xuất hiện trong cả yêu cầu trả và khoản hoàn.

Hoàn tiền giới hạn theo số lượng trả, phần giá trị VND phân bổ của dòng hàng và số đã thu trên đơn/giao dịch gốc. Với giao dịch ví, backend cộng vào ví đã thanh toán. Với chuyển khoản hoặc thanh toán thủ công, Admin ghi nhận sau khi hoàn tiền qua kênh thực tế. Mỗi yêu cầu có một khoản hoàn; gửi lại cùng mã và dữ liệu trả bản ghi cũ. Sau khi có khoản hoàn, đơn dừng thu thêm và hiển thị `refunded_amount_vnd` cùng `net_paid_amount_vnd`.

### Chạy kiểm thử

Từ thư mục gốc, chạy `npm test --prefix backend` (hoặc `node --test backend/test/*.test.js`). Không có biến DB kiểm thử thì các ca bộ nhớ tạm chạy ngay, các bộ PostgreSQL được bỏ qua có lý do.

Để chạy đầy đủ trên PostgreSQL 16, tạo hai cơ sở dữ liệu **kiểm thử mới**, áp dụng `database/schema.sql` và `database/seed.sql` cho cả hai. Đặt `COMMERCE_TEST_DATABASE_URL` tới DB thứ nhất, `SUPPORT_CHAT_TEST_DATABASE_URL` có thể dùng cùng DB đó, và `INTEGRITY_TEST_DATABASE_URL` tới DB thứ hai, rồi chạy cùng lệnh. Các bộ này tạo đơn, sử dụng ví mẫu và thay đổi cấu hình; dùng DB mới cho lần chạy tiếp theo để giữ số dư fixture ban đầu. URL kiểm thử được truyền thẳng vào tiến trình con, không thay đổi `DATABASE_URL` vận hành.

`commerce.test.js` kiểm tra danh mục, link riêng, chốt đơn và đua thanh toán/hoàn tiền. `supportChat.test.js` kiểm tra gửi/nhận, hạn cố định 1 giờ, quyền Admin, phân trang và gộp lịch sử. `integrity.test.js` bổ sung điểm ghép giữa các service, hoàn tác liên kết tài khoản, khóa chốt đơn trực tiếp với gộp tài khoản, snapshot người nhận/giá, ràng buộc SQL và đối chiếu sổ tiền. `financialIntegrity.test.js` đối chiếu phép làm tròn bằng số nguyên chính xác; hai bộ deadline kiểm tra sát mốc 12 giờ và 360 giờ.

Kết quả rà soát và bản đồ đầy đủ: [docs/backend-audit-2026-12-11.md](docs/backend-audit-2026-12-11.md).

### Đối chiếu tiền và tính toàn vẹn

`GET /api/admin/orders/:id/reconciliation` yêu cầu cookie Admin hợp lệ. API khóa đơn trong giao dịch rồi đối chiếu tổng dòng CNY, tỷ giá/phí VND đã chốt, các giao dịch `completed`, tiền hoàn, giới hạn trả hàng/hoàn tiền và lượt chuyển khoản liên quan. Phản hồi có `consistent`, `totals`, `issues` với mã như `COLLECTED_MISMATCH`, `REFUNDED_MISMATCH`, `REFUND_ITEM_LIMIT`. API không tự ghi nhận tiền hoặc điều chỉnh ví; lượt chuyển khoản chờ quá hạn được cập nhật như khi xem chi tiết đơn.

```bash
curl -fsS -b "$ADMIN_JAR" "$BASE/api/admin/orders/$order_id/reconciliation"
```

Chạy lại schema để áp dụng các ràng buộc mới: chặn tiền `NaN`, kiểm tra tổng VND snapshot và trạng thái hoàn tiền, kiểm tra khóa chủ sở hữu, liên kết đúng mã đơn/giao dịch khi chuyển khoản và đúng phương thức gốc khi hoàn. Nếu dữ liệu cũ vi phạm, PostgreSQL dừng toàn bộ giao dịch áp dụng schema để xử lý sai lệch trước; script không tự sửa số tiền. Seed giữ tổng tiền đã thu khớp giao dịch mẫu và có thể nạp lại không nhân đôi dữ liệu.

Việc tạo đơn trực tiếp và gộp tài khoản dùng chung khóa phiên. Cấu hình phương thức thanh toán được giữ khóa đọc trong lúc chọn/tạo lượt, tránh thay đổi giữa giao dịch. Đơn tổng 0 VND vẫn lưu được thông tin người nhận ở chế độ thanh toán sau và không tạo lượt thu tiền. Phân trang API chỉ nhận chuỗi số nguyên hợp lệ, từ chối tham số lặp, số mũ và giá trị rỗng.

### Bản đồ liên kết

| Luồng | Route, service và dữ liệu |
| --- | --- |
| Phiên và giỏ | `routes/commerce.js` → `middleware/session.js` → `controllers/commerceController.js` → `services/cartService.js` → `carts`, `cart_items`, `users`. |
| Danh mục và link khách | `routes/products.js` → `productController.js` → `productService.js`, `catalogStore.js` và `store.js` → `products`, `customer_link_access`, `payment_config`. `cartService.js` và `orderService.js` kiểm tra quyền mua trước khi lưu giá và nguồn trên `order_items`. |
| Người nhận và cấu hình | `routes/checkoutPayment.js` → `controllers/transferController.js` → `recipientService.js` / `paymentConfigService.js` → `recipient_profiles`, `payment_config`, `users`. |
| Chốt đơn | `/api/checkout` hoặc `POST /api/orders` → `orderService.js` lấy mã từ cấu hình và `order_code_seq`, đọc giá `products` rồi ghi `orders` và `order_items`. |
| Chuyển khoản | `routes/orders.js` → `transferController.js` → `transferService.js` và `vietQr.js` → `transfer_intents`, `orders`. Khi đối soát, `paymentLedger.js` ghi `payments` và cập nhật tiền đã trả. |
| Ví và thao tác nghiệp vụ | `paymentService.js` dùng cùng `paymentLedger.js` để ghi `payments`, `orders`, `users.wallet_balance`. `commerceStore.js` và `checkoutStore.js` điều phối ghi dữ liệu trên PostgreSQL và bộ nhớ tạm. |
| Theo dõi, QR và kiểm hàng | `routes/orders.js` / `routes/afterSales.js` → `afterSalesController.js` → `orderTrackingService.js`, `warranty.js` → `orders`, `order_items`, `order_inspection_reports`. |
| Trả hàng và hoàn tiền | `returnService.js` → `afterSalesStore.js` → `order_inspection_reports`, `return_requests`, `refunds`, `payments`, `orders`, `users.wallet_balance`. |
| Đối chiếu sổ tiền | `GET /api/admin/orders/:id/reconciliation` → `routes/shop.js` → `reconciliationService.js` → `commerceStore.js`, `checkoutStore.js`, `afterSalesStore.js` → snapshot đơn, dòng hàng, `payments`, `refunds`, `return_requests`, `transfer_intents`. Không tự điều chỉnh số dư. |
| Danh mục, liên hệ | `routes/shop.js` → `catalogStore.js` / `checkoutStore.js` → `catalog_categories`, `payment_config.shop_contact`. `pagination.js` dùng chung cho danh mục, danh sách đơn Admin và chat. |
| Chat và liên kết tài khoản | `routes/supportChat.js` → `supportChatController.js` → `supportChatService.js` / `supportChatStore.js` → `support_conversations`, `support_messages`. `cartService.js` gộp lịch sử, quyền link và giỏ cùng giao dịch. Cookie mua hàng 30 ngày, chat khách 1 giờ từ tin đầu tiên. |
| Thu thập và Việt hóa | `crawler-tool/` tiếp tục cấp dữ liệu cho `/api/products/crawl`. Vòng lặp `localization_drafts` tiếp tục xuất bản vào `products` qua store sản phẩm hiện có. |


## Việt hóa bản nháp hàng loạt

`scan-and-queue` quét tên, mô tả, SKU và ảnh trước khi đưa mục cần xử lý vào hàng đợi. Mỗi lượt `process-batch` thử một lần cho từng bản nháp được chọn, chuẩn hóa tiếng Việt, quét lại rồi chuyển bản đạt sang `review`. Chỉ `POST /api/drafts/:id/approve` mới đăng bản đã qua xử lý. Bản còn lỗi trở về `retry_queued`. Mặc định có tối đa hai lượt xử lý. Lần lấy tiếp theo của bản vẫn lỗi ghi `attempt_count: 3`, `failed` và `error_code: "MAX_RETRIES_EXCEEDED"`, kèm lý do và cảnh báo còn lại. API giữ một bản nháp đang hoạt động cho mỗi URL.

Các API bản nháp dùng cookie Admin để bảo vệ thao tác xuất bản và chỉnh dữ liệu sản phẩm. Admin dùng `POST /api/drafts/:id/retry` để đưa riêng một bản `failed` về `pending_draft` với 0 lần thử. Lượt xử lý mới dùng cùng quy trình tự động và số lần thử bình thường.

- `contains_chinese` nghĩa là OCR phát hiện chữ Hán. Bản nháp phải giữ lại cho tới khi hết vấn đề ảnh. Sau khi bản cũ kết thúc, có thể tạo bản mới với ảnh đã thay.
- `needs_review` nghĩa là OCR chưa chạy hoặc chưa đọc được ảnh. Bản đạt phần văn bản vẫn có thể xuất bản với cảnh báo này trong `products.image_cn_warnings_json`. Một ảnh đã phát hiện chữ Hán tiếp tục chặn xuất bản nếu lượt quét lại chưa đọc được. API chỉ lưu URL HTTPS AliCDN và thông tin cảnh báo ảnh.
- Để chạy AI thật, đặt `AI_API_URL` thành URL đầy đủ của endpoint Chat Completions tương thích OpenAI và đặt `AI_API_KEY`, `AI_MODEL` trong `.env`. Để OCR hoạt động, model cần hỗ trợ ảnh qua URL và phản hồi JSON, đồng thời nhà cung cấp AI phải truy cập được AliCDN. Khi để trống key, backend dùng bộ từ mẫu nhỏ và gắn cờ ảnh chưa kiểm tra. Có thể gửi `image_ocr` dạng URL → văn bản OCR mẫu để tái hiện cảnh báo ảnh trong chế độ mock.

Nếu dùng PostgreSQL, chạy lại `database/schema.sql` trước khi khởi động backend. Chạy `database/seed.sql` nếu cần ba bản nháp mẫu gồm bản có thể xuất bản, bản có cảnh báo ảnh và bản đã thử hai lần.

Ví dụ chạy với backend cục bộ và key AI để trống:

```bash
curl -fsS -b "$ADMIN_JAR" http://localhost:4000/api/drafts/scan-and-queue \
  -H 'Content-Type: application/json' \
  -d '{
    "items": [
      {
        "source_url": "https://item.taobao.com/item.htm?id=201",
        "category": "fashion",
        "price_cny": 39.9,
        "title_cn": "纯棉T恤",
        "description_cn": "柔软透气，适合日常穿着。",
        "skus": [{"name": "白色", "code": "W-01"}]
      },
      {
        "source_url": "https://detail.1688.com/offer/202.html",
        "price_cny": 29.9,
        "title_cn": "帆布购物袋",
        "images": ["https://cbu01.alicdn.com/demo/localization-202.jpg"],
        "image_ocr": {"https://cbu01.alicdn.com/demo/localization-202.jpg": "购物袋"}
      }
    ]
  }'

# Gọi tổng cộng ba lần để quan sát cả bước chờ duyệt và vượt giới hạn thử.
curl -fsS -b "$ADMIN_JAR" http://localhost:4000/api/drafts/process-batch \
  -H 'Content-Type: application/json' -d '{"limit": 10}'

curl -fsS -b "$ADMIN_JAR" 'http://localhost:4000/api/drafts?status=failed&limit=20&offset=0'
```

Có thể truyền nguyên phản hồi JSON của `/api/products/crawl` làm một phần tử trong `items`, hoặc truyền `{"product_id":"UUID"}` để dùng dữ liệu sản phẩm đã lưu. Mục mới cần URL nguồn, tên gốc và giá CNY. Có thể lọc `GET /api/drafts` theo mọi trạng thái trong schema hoặc bỏ `status` để lấy tất cả. Mỗi yêu cầu xếp hàng nhận tối đa 20 mục với tối đa 20 ảnh mỗi mục.
