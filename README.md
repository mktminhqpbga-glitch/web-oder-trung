# MooZ — Clothing & More

[Hồ sơ thiết kế MooZ cho các lần phát triển giao diện](docs/mooz-design.md)

**[MooZ PHP 1.8.21 cho InfinityFree](docs/infinity.md)** · [Tải riêng gói cài đặt và cập nhật](https://raw.githubusercontent.com/mktminhqpbga-glitch/web-oder-trung/main/MooZ-InfinityFree.zip). Các hướng dẫn Node và PostgreSQL bên dưới dành cho máy chủ riêng.

[Bản 1.8.21](docs/evidence/php-1821/report.md) giữ bố cục khi ảnh phụ lỗi, xem trước khoản phí thay đổi và mở đúng lịch sử Admin. [Cập nhật và quay lui an toàn](docs/infinity.md).

[Bản 1.8.20](docs/evidence/php-1820/report.md) có lối vào Admin ngay dưới đầu trang, kiểm tra ảnh trùng theo từng mã, tải báo cáo JSON và xem trước ảnh từ đơn để khôi phục BG. [Cách cập nhật và kiểm tra trên hosting](docs/infinity.md).

[Bản luồng 1.8.19](docs/evidence/php-1819/report.md) bổ sung lối vào Quản trị và khôi phục ảnh BG từ đơn cùng chủ khi có đúng một tệp đủ điều kiện.

[Bản 1.8.18](docs/evidence/php-1818/report.md) mở và kiểm tra ảnh từng mã BG, nhận diện thêm link 1688 cũ, tách đợt đầu, phần còn lại và thực thu. [Hướng dẫn nâng cấp và kiểm tra](docs/infinity.md).

[Bản 1.8.17](docs/evidence/php-1817/report.md) lưu liên kết ảnh BG sau đối chiếu, bảo vệ ảnh nguồn và chặn phiếu chốt có phí cũ.

[Bản 1.8.16](docs/evidence/php-1816/report.md) tách phí trên báo giá, phân biệt tiền theo kế hoạch và thực thu, thêm xem trước bản sửa, phóng to và chuyển ảnh đã duyệt.

[Bản 1.8.15](docs/evidence/php-1815/report.md) bổ sung từ chối báo giá riêng, xác nhận phí theo BG, ảnh chi tiết đã duyệt và tách thực thu khỏi kế hoạch trả tiền.

[Bản 1.8.14](docs/evidence/php-1814/report.md) hướng dẫn khách đổi mẫu, đối chiếu tiền và theo dõi đơn. Admin xem bước tiếp theo, liên kết nguồn nhập tay và nhận biết các ảnh đã lưu trước khi khôi phục.

[Bản 1.8.13](docs/evidence/php-1813/report.md) hỗ trợ đổi phân loại và gộp dòng trong giỏ, báo trạng thái cho chủ đơn và kiểm tra lại luồng khách vãng lai.

[Bản 1.8.12](docs/evidence/php-1812/report.md) chuyển toàn bộ giao diện sang trắng, xám và đen. Ảnh giữ nguyên màu. Liên kết danh mục, ảnh theo sản phẩm và nhãn mô phỏng đã cập nhật.

[Bản 1.8.11](docs/evidence/php-1811/report.md) bổ sung ví dụ báo giá, đồng bộ phiên bản đang chạy và chống ghi lặp lịch sử Admin.

[Bản 1.8.10](docs/evidence/php-1810/report.md) dùng giao diện mua sắm cam đỏ, thanh mua cố định trên điện thoại và mặc định giữ tệp gốc khi tải banner.

[Bản 1.8.9](docs/evidence/php-189/report.md) dùng chung lựa chọn mua hàng, theo dõi ảnh BG riêng biệt và xác nhận shop, phí vận chuyển.

[Bản 1.8.8](docs/evidence/php-188/report.md) đối chiếu ảnh BG, xác nhận ship, lưu lịch sử và khôi phục banner. [So sánh mooz-test](docs/mooz-test-compare.md).

[Bản 1.8.7](docs/evidence/php-187/report.md) lọc ảnh banner phụ trùng và giữ khung ảnh bìa khi tải chậm hoặc gặp lỗi.

[Bản 1.8.6](docs/evidence/php-186/report.md) làm rõ nhập tay 1688, Zalo và thanh toán mô phỏng. [Bảng đối chiếu mooz-test](docs/mooz-ui-186.md).

[Bản 1.8.5](docs/evidence/php-185/report.md) kiểm tra giá riêng khi chốt đơn, chặn mua hàng nội bộ và mở rộng tìm báo giá.

[Bản 1.8.4](docs/evidence/php-184/report.md) cập nhật giao diện khách, Admin và màn hình điện thoại, tách sản phẩm nội bộ khỏi phần hiển thị cho người mua.

[Bản 1.8.3](docs/evidence/php-183/report.md) ghép ảnh công khai theo mã hàng, cho phép bổ sung ảnh theo từng mã BG trong Kiểm kê và tách nhãn hàng mẫu khỏi danh mục.

[Bản 1.8.2](docs/evidence/php-182/report.md) đưa danh mục lên cao hơn, tách rõ nút mua và sửa vị trí Chốt đơn trên điện thoại.

Bản 1.8.1 khôi phục ảnh bìa, bổ sung dữ liệu báo giá và kiểm tra MOQ khi mua hàng. Admin có thể lưu khóa, chọn model và kiểm tra kết nối AI. Xem [hướng dẫn nâng cấp](docs/infinity.md#bản-181) và [bằng chứng kiểm thử 390px](docs/evidence/php-181/report.md).

Hệ thống order hàng Trung Quốc gồm backend Express, PostgreSQL và crawler FastAPI. Giao diện cửa hàng/khách/Admin nằm duy nhất trong `backend/public/index.html`, được backend phục vụ trực tiếp. Có thể thử bằng bộ nhớ tạm hoặc dùng PostgreSQL để giữ dữ liệu. [Kế hoạch và đánh giá hiện trạng](docs/development-plan-2026-12-15.md) · [Báo cáo phát triển](docs/development-report-2026-12-15.md) · [Rà soát điểm nối API/giao diện mới nhất](docs/operational-integration-review.md).

Logo MooZ được nhúng trực tiếp trong file HTML duy nhất, dùng ở đầu/cuối trang và form tài khoản. Admin có mục **Cập nhật hệ thống**: kiểm tra commit từ repo gốc `main`, xem file thêm/sửa/xóa, cập nhật tăng dần và theo dõi khởi động lại. Không tải ZIP/clone lại repo mỗi lần; không tự chạy seed trên dữ liệu thật. Tính năng này cần thiết lập một lần trên VPS/Linux với PostgreSQL, Git, Node/npm, `pg_dump` và service quản lý tiến trình. [Hướng dẫn cài đặt và Bản đồ liên kết](docs/mooz-system-updates.md).

**Banner & Chủ đề AI:** Admin chỉnh riêng từng banner, tạo chủ đề sinh 1–4 ảnh trong nền, duyệt/áp dụng hoặc cho phép tự đổi ảnh đã qua kiểm tra. Chữ là HTML, ảnh được chuẩn hóa WebP ngoài repo; thiếu gateway dùng dự phòng có cờ rõ ràng và không tự xuất bản. Kho bền vững dùng `BANNER_MEDIA_DIR` hoặc tự lấy `MOOZ_UPDATE_STATE_DIR/banner-media`. Xem [cấu hình, API, giới hạn và Bản đồ liên kết](docs/banner-management.md).

## Chạy thử

**Kết nối AI qua MCP:** gói riêng `mcp-server/` cung cấp 47 tools và 4 resources qua stdio, mặc định chỉ đọc/xem trước. Thao tác tài chính có chế độ duyệt riêng, dùng xác thực Admin qua API hiện có; không sửa giao diện hoặc truy cập DB trực tiếp. Xem [cài đặt, biến môi trường, kiểm thử và Bản đồ liên kết MCP](mcp-server/README.md).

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
.venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 8001
```

Terminal 2, từ thư mục gốc:

```bash
cd backend
npm ci
npm start
```

Nếu cổng `8001` đang được dùng, đổi `--port` của crawler và cập nhật `CRAWLER_URL` trong `.env` (trên Codex Cloud có thể dùng `8011`, vì `8001` dành cho hệ thống). Backend mặc định dùng cổng `4000`. `GET /health` trả `schema_version: 20261215`; trả HTTP 503 nếu DB không kết nối được hoặc chưa áp dụng phiên bản schema mới. Khi dừng bằng SIGTERM/SIGINT, backend đóng HTTP server và pool DB.

### Mở giao diện mua sắm và quản trị

Sau khi khởi động backend, mở **http://localhost:4000/** trên trình duyệt. Express phục vụ `backend/public/index.html` từ cùng origin với API để cookie giỏ hàng hoạt động. Khi dùng PostgreSQL, chạy lại schema trước rồi nạp seed nếu cần sản phẩm mẫu. Chế độ bộ nhớ tạm có bốn món mẫu để thử giao diện.

Sửa CSS, các khối Khách/Admin và nội dung **Cách thức & Cam kết** ngay trong `backend/public/index.html`. Khối `API_BASE` và `endpoints` ở đầu script ứng dụng quản lý đường dẫn. Ảnh minh họa mẫu và bộ vẽ QR được nhúng; sản phẩm thực lấy ảnh AliCDN từ API. Giá thẻ sản phẩm đã gồm phí dịch vụ cho một món; giỏ tính lại tổng theo số lượng và làm tròn ở cấp đơn. Phí vận chuyển được báo riêng để khách đồng ý. Nút **Đăng nhập** mở đăng nhập/tạo tài khoản; ID/token cũ nằm trong phần nâng cao. Admin đã đăng nhập có mục **Việc cần xử lý**, báo phí và đối chiếu sổ tiền ngay trong đơn.

| Khu vực trong `index.html` | API và dữ liệu |
| --- | --- |
| Sản phẩm, tự dán link, giỏ | `/api/products`, `/api/products/custom-link`, `/api/cart`, `/api/recipient`, `/api/checkout` → `products`, `customer_link_access`, `carts`, `cart_items`, `recipient_profiles`, `orders`. |
| Đơn, thanh toán, QR và bảo hành | `/api/orders` và các đường dẫn con cho lượt chuyển khoản, kiểm hàng, bảo hành và trả hàng → `transfer_intents`, `payments`, `order_inspection_reports`, `return_requests`, `refunds`. Khi mở URL QR trên trình duyệt, backend điều hướng tới khu vực kiểm hàng trong cùng file. |
| Cách thức & Cam kết, Thông tin | Nội dung hướng dẫn, thanh toán 12 giờ, kiểm hàng, bảo hành và hỗ trợ. `GET /api/shop-info` đọc `catalog_categories` và liên hệ trong `payment_config`. |
| Admin | API nhập link, bản nháp, sản phẩm, cấu hình và trả/hoàn tiền hiện có. `routes/shop.js` thêm API quản lý danh mục/Liên hệ, đọc đơn Admin và đối soát bằng phiên Admin. |
| Tài khoản, báo phí và lịch sử | `/api/auth/*`, `/api/orders/:id/activity`, `/api/orders/:id/charges/:quoteId` → `users`, `revoked_sessions`, `auth_attempts`, `order_charge_quotes`, `order_events`. |
| Việc cần xử lý Admin | `/api/admin/operations`, `/api/admin/orders/:id/activity`, `/api/admin/orders/:id/charges` và reconciliation. Các số đếm tự cập nhật, không làm mất form đang điền. |

Crawler, cookie liên kết tài khoản và các bước xử lý bản nháp tự động tiếp tục dùng luồng hiện có. Mã lỗi `MAX_RETRIES_EXCEEDED` vẫn được hiển thị từ API.

### Chat hỗ trợ trực tiếp

Mở nút **Chat hỗ trợ** hoặc đường dẫn `/#chat`. Khách có thể gửi ngay. Đầu khung chat nhắc rằng hội thoại cookie tạm hết hạn sau **1 tiếng tính từ tin đầu tiên**; gửi thêm tin giữ nguyên hạn đó. Chat tự cập nhật tin mới mỗi 5 giây, có nút tải tin cũ và luôn giữ ô nhập riêng phía dưới.

Nút **Tạo tài khoản / Đăng nhập** mở form thông thường, kèm phần ID/token nâng cao hiện có. Khi xác thực hợp lệ trước hạn, lịch sử chat chuyển sang tài khoản; nếu tài khoản đã có hội thoại thì hai lịch sử được gộp. Cảnh báo 1 tiếng tự ẩn. PostgreSQL giữ lịch sử tài khoản qua các lần khởi động; dữ liệu trong chế độ bộ nhớ tạm dùng để chạy thử trong phiên máy chủ.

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

### Tài khoản khách và đăng nhập Admin

`POST /api/auth/register` nhận `{name,email,password}`; `POST /api/auth/login` nhận `{email,password}`. Email được chuẩn hóa chữ thường, mật khẩu từ 12 đến 128 ký tự được băm scrypt; không có mật khẩu mẫu hay mật khẩu gửi ngược trong API. Đăng ký công khai chỉ tạo `customer`, ví bắt đầu 0 VND. Đăng ký/đăng nhập gộp giỏ, quyền link, chat còn hạn, hồ sơ và đơn khách theo cookie trong một giao dịch. Gộp lỗi thì không cấp cookie tài khoản và không chuyển dở dữ liệu.

`POST /api/auth/logout` thu hồi cookie tài khoản hiện tại trên server rồi cấp cookie khách mới; bản sao cookie tài khoản cũ cũng bị từ chối. Cookie mua hàng vẫn 30 ngày. API `/api/session/link` dùng token server vẫn được giữ để tương thích luồng liên kết trước đây.

```bash
curl -fsS -b "$COOKIE_JAR" -c "$COOKIE_JAR" "$BASE/api/auth/register" \
  -H 'Content-Type: application/json' \
  -d '{"name":"Khách thử","email":"customer-qa@example.test","password":"A local test passphrase 123!"}'
curl -fsS -b "$COOKIE_JAR" -c "$COOKIE_JAR" "$BASE/api/auth/logout" -X POST
```

Admin cần tài khoản đã có vai trò `admin` trong DB. Sau khi nạp seed **phát triển**, có thể đặt mật khẩu cho `admin@example.test` qua stdin, rồi đăng nhập giao diện bình thường:

```bash
read -rsp 'Mật khẩu Admin (từ 12 ký tự): ' shop_admin_password
printf '%s' "$shop_admin_password" | node backend/scripts/set-password.js admin@example.test
unset shop_admin_password
```

Script chỉ đặt mật khẩu tài khoản đã có; không tự tạo Admin hoặc tăng quyền. Khi vận hành, dùng email Admin thực đã được tạo bằng quyền DB, không dùng dữ liệu seed. Chưa có xác minh email hoặc khôi phục mật khẩu qua email; hỗ trợ đặt lại bằng quy trình vận hành này. Khi xử lý sự cố mất khóa/phiên, xoay `SESSION_COOKIE_SECRET` sẽ vô hiệu toàn bộ cookie đã ký.

Các endpoint xác thực giới hạn 10 lần/IP/email và 120 lần/IP mỗi 15 phút, trả 429 cùng `Retry-After`. Thao tác API có Origin khác host bị từ chối. Khi đặt `NODE_ENV=production`, bắt buộc PostgreSQL, `SESSION_COOKIE_SECRET` ít nhất 32 ký tự và `SESSION_COOKIE_SECURE=true` qua HTTPS. Chỉ đặt `TRUST_PROXY_HOPS` đúng số proxy tin cậy phía trước (mặc định 0); cấu hình giới hạn lưu lượng và log ở reverse proxy phù hợp tải thực.

### Báo phí cân nặng, nội địa Trung và lịch sử đơn

| API | Chức năng |
| --- | --- |
| `POST /api/admin/orders/:id/charges` | Admin lập báo phí: `reference_code`, `weight_kg`, `domestic_shipping_cny`, `rate_per_kg_vnd`, `other_fee_vnd`, `reason`. Các giá trị thiếu dùng 0; tổng phải dương. |
| `POST /api/orders/:id/charges/:quoteId` | Chủ đơn gửi `{action:"accept"}` để đồng ý hoặc `{action:"cancel"}` để yêu cầu kiểm tra lại, giữ tổng cũ. |
| `POST /api/admin/orders/:id/charges/:quoteId` | Admin chỉ được hủy báo phí đang chờ, không xác nhận thay khách. |
| `GET /api/orders/:id/activity` | Chủ đơn đọc timeline và báo phí; `offset` phân trang 50 sự kiện. Có `server_time` để đồng bộ countdown. |
| `GET /api/admin/orders/:id/activity` | Admin đọc timeline và báo phí của đơn vận hành. |
| `GET /api/admin/operations` | Số đếm và danh sách việc đang chờ: chuyển khoản, trả hàng, báo lỗi QR, báo phí; thêm số chat đang lưu và lượt quá hạn. |

```bash
curl -fsS -b "$ADMIN_JAR" "$BASE/api/admin/orders/$order_id/charges" \
  -H 'Content-Type: application/json' \
  -d '{"reference_code":"shipping-quote-001","weight_kg":1.25,"domestic_shipping_cny":6.5,"rate_per_kg_vnd":30000,"other_fee_vnd":2500,"reason":"Cân thực tế, phí nội địa và đóng gói"}'
curl -fsS -b "$COOKIE_JAR" "$BASE/api/orders/$order_id/activity"
```

Giữ nguyên reference khi gửi lại cùng báo phí. Mỗi đơn có tối đa một báo phí đang chờ; muốn thay thì hủy bản cũ. Số tiền bằng `round(phí nội địa × tỷ giá snapshot) + round(kg × VND/kg) + phí khác`. CNY 2 chữ số thập phân, kg 3 chữ số, VND nguyên. Chỉ khi chủ đơn đồng ý, backend mới cộng vào `additional_fee_vnd` và `total_vnd`; `base_total_vnd` vẫn là tiền hàng/phí dịch vụ đã chốt. Báo phí đã chấp nhận không sửa/hủy lại được. Không đổi tổng khi có lượt chuyển khoản đang mở, đơn đã giao/hủy hoặc đã hoàn tiền. Đơn đã trả đủ có thể trở lại partial đúng phần phí mới còn thiếu.

Timeline được ghi cùng transaction cho tạo đơn, báo chuyển khoản, thực thu, trạng thái giao, kiểm hàng, bảo hành, trả/hoàn và báo phí. Giao diện kiểm tra cập nhật mỗi 15 giây, báo có thay đổi rồi cho tải lại; giữ form đang điền. Chat tiếp tục chu kỳ riêng 5 giây. Đây là thông báo trong website, chưa gửi SMS/email/Zalo tự động.

Hoàn theo dòng hàng chỉ phân bổ `base_total_vnd`; không tự hoàn phí vận chuyển phát sinh. Khoản vận chuyển đã thực hiện cần đối chiếu theo chính sách shop. Reconciliation kiểm thêm `ADDITIONAL_FEES_MISMATCH` nếu tổng phí khác các báo phí đã chấp nhận. Bản này chưa có API nạp ví; ví dùng số dư đã có và khoản hoàn về ví gốc. Không thay số dư trực tiếp để giả lập giao dịch vận hành.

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

### Xác minh nguồn hàng và giá trước khi bán

Crawler đi kèm hiện trả mẫu khi chưa có kết nối nguồn thật. Trong `NODE_ENV=production`, backend luôn chặn đặt sản phẩm dự phòng chưa duyệt. Để thử quy trình này ở máy phát triển, đặt `REQUIRE_PRODUCT_REVIEW=true`. Nếu tắt trong môi trường phát triển, dữ liệu mẫu vẫn dùng được để thử giỏ và thanh toán như trước.

1. Khách dán link ở **Tự dán link order**. Nếu `purchase_blocked=true`, trang chỉ báo chờ xác minh. Cả thêm giỏ, chốt giỏ và tạo đơn trực tiếp đều kiểm tra ở server.
2. Admin mở **Sản phẩm & Danh mục → Link chờ xác minh**, đối chiếu link gốc, nhập tên và đơn giá CNY thật, danh sách mẫu cùng giá và URL ảnh HTTPS AliCDN nếu có. Ảnh mới đi qua quét OCR. Không có ảnh thì hiển thị chỗ trống có nhãn. Khi nhập hàng danh mục, sản phẩm mẫu mới ở trạng thái ẩn, cần bật riêng sau khi duyệt.
3. Khách trở lại **Link của bạn** và chọn **Tải kết quả mới**. Link riêng không tự vào danh mục. Khi tắt công tắc tự dán link, danh sách này cũng tạm đóng. Mỗi phiên hoặc tài khoản chỉ thấy những link mình có quyền. Việc gắn tài khoản tiếp tục chuyển quyền theo cơ chế cũ.
4. `fallback_used` và `fallback_reason` giữ xuất xứ dữ liệu. `reviewed_at` ghi thời điểm shop xác minh. Nếu hai Admin cùng duyệt, chỉ yêu cầu đầu tiên thành công. Nhập lại bằng kết quả mẫu không ghi đè hàng đã duyệt.

| API | Hành vi |
| --- | --- |
| `GET /api/products?sort=price_asc` | Hỗ trợ `newest`, `price_asc`, `price_desc` cùng `q`, `category`, `limit`, `offset`. Dùng `has_more` để đổi trang. |
| `GET /api/products/my-links?offset=0` | 10 link riêng mỗi trang. Mục chờ duyệt không hiển thị giá mẫu trong chế độ kiểm tra. |
| `GET /api/admin/product-reviews?offset=0` | Admin đọc 20 mục chờ duyệt, ưu tiên mục cũ. |
| `POST /api/admin/product-reviews/:id` | Ví dụ `{"confirmed":true,"title_vi":"Túi đeo vai","price_cny":42.5,"skus":["Đen","Nâu"],"images":[]}`. Giá dương, tối đa 100 mẫu và 10 URL ảnh khác nhau. |
| `GET /api/admin/orders?q=WD-000001` | Tìm mã đơn, tên hoặc điện thoại trên toàn bộ đơn trước khi phân trang. Khách tìm theo mã trong đơn của chính mình. |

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

Admin có thể dùng `publish:true` cho hàng có dữ liệu thật, hoặc nhập ở chế độ ẩn để rà cảnh báo trước. Đặt `is_active:false` để ẩn và dừng nhận đơn mới cho sản phẩm đó. Công tắc link khách mặc định bật. Khi tắt, API trả HTTP 409 cho xem trước và đặt sản phẩm `customer_link`, gồm cả món đã nằm trong giỏ trước đó. Danh mục công khai và Admin nhập link vẫn hoạt động; khách vẫn có thể xóa món trong giỏ hoặc xem đơn cũ.

### Đặt hàng trực tiếp từ danh sách món

Thay `ID_SAN_PHAM` bằng trường `id` trong phản hồi crawl. Dùng cùng tệp cookie để xem lại đơn:

```bash
curl -fsS -b "$COOKIE_JAR" -c "$COOKIE_JAR" http://localhost:4000/api/orders \
  -H 'Content-Type: application/json' \
  -d '{"items":[{"product_id":"ID_SAN_PHAM","sku_name":"Màu kem","quantity":2}]}'

curl -fsS -b "$COOKIE_JAR" http://localhost:4000/api/orders
```

Crawler trả `unknown` cho tên miền ngoài 1688, Taobao và Tmall. Backend trả HTTP 422 cho nền tảng đó. Giá đơn lấy từ sản phẩm đã lưu. `sku_name` là nhãn tùy chọn. Backend cộng tiền hàng theo CNY, đổi tổng sang VND, tính phí phần trăm trên số tiền chưa làm tròn, rồi làm tròn tiền hàng và phí riêng đến đồng gần nhất. Cột `orders.service_fee` lưu `service_fee_vnd`. Hai sản phẩm mẫu giá 29,90 CNY mỗi chiếc cho tổng 219.765 VND ở tỷ giá 3.500 và phí 5%.

Bộ khung hiện phục vụ phát triển cục bộ với crawler mẫu.

## Giỏ hàng, chốt đơn và thanh toán

**Nâng cấp DB đang có** — Chạy [migration bổ sung tên và link hàng](database/migrations/20261218_001_order_item_details.sql) trước khi chạy backend mới hoặc dùng trình cập nhật Admin. Bản cài mới dùng `database/schema.sql`. Không chạy seed trên dữ liệu bán hàng thật. Health trả 503 nếu thiếu hai cột mới. Đơn cũ thiếu bản chụp sẽ dùng tên và link hiện có khi xem chi tiết.

Giao diện gửi `cart_id`, `checkout_revision` lấy từ `GET /api/cart` và `recipient` trong một lần gọi `POST /api/checkout`. Backend khóa giỏ, kiểm tra dòng hàng, ghi chú, giá, tỷ giá và phí. Nếu phiên bản thay đổi, API trả 409 để khách xem lại. Khi thành công, hồ sơ người nhận và thông tin giao cho đơn được lưu trong cùng giao dịch. Gửi lại cùng giỏ sẽ trả đơn cũ, không ghi đè hồ sơ. Client cũ không truyền phiên bản vẫn dùng chính sách lấy giá hiện tại khi chốt.

`POST /api/cart/items` với `increment:true` cộng số lượng vào mẫu đã có. Khi bỏ qua `note`, ghi chú cũ được giữ. Dùng PATCH để thay số lượng hoặc xóa ghi chú. Tên, link nguồn, mẫu, số lượng, đơn giá và ghi chú được chốt theo dòng hàng. Khi đổi tên hoặc ẩn sản phẩm, đơn cũ và danh sách kiểm QR vẫn nhận diện được từng món.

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
revision=$(node -p 'JSON.parse(require("node:fs").readFileSync(0,"utf8")).checkout_revision' <<< "$cart")

order=$(curl -fsS -b "$COOKIE_JAR" "$BASE/api/checkout" \
  -H 'Content-Type: application/json' -d "{\"cart_id\":\"$cart_id\",\"checkout_revision\":\"$revision\"}")
printf '%s\n' "$order"
order_id=$(node -p 'JSON.parse(require("node:fs").readFileSync(0,"utf8")).id' <<< "$order")
curl -fsS -b "$COOKIE_JAR" "$BASE/api/orders/$order_id/payment-method" \
  -H 'Content-Type: application/json' \
  -d '{"method":"pay_later"}'
```

`POST /api/cart/items` đặt số lượng theo cặp sản phẩm và SKU. Dùng `DELETE /api/cart/items/:itemId` với ID dòng trong giỏ để xóa món. Giá trong giỏ là tạm tính. Khi chốt, backend đọc lại giá sản phẩm, lưu giá từng dòng cùng tỷ giá, phí và tổng VND, rồi đóng giỏ trong cùng giao dịch. Gửi `cart_id` khi chốt và giữ nguyên ID đó nếu cần thử lại. Yêu cầu đầu tiên tạo đơn và trả HTTP 201. Yêu cầu lặp trả HTTP 200 cùng đơn đã tạo và `replayed: true`, kể cả khi đã có giỏ mới. Cookie khác chỉ lấy được đơn nếu đã liên kết đúng tài khoản sở hữu đơn.

`GET /api/recipient` đọc hồ sơ theo cookie hoặc tài khoản. Nếu chưa chốt người nhận ở bước checkout, đơn lưu tên, điện thoại và địa chỉ khi chọn phương thức lần đầu. Zalo là trường tùy chọn. `copy_phone_to_zalo: true` dùng số đã chuẩn hóa của `phone`. Các lần sửa hồ sơ sau đó áp dụng cho đơn chưa lưu thông tin người nhận.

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

Sau khi lưu người nhận và chọn phương thức cho đơn, cookie đã liên kết có thể gửi `method: "wallet"`, `amount_vnd` và `reference_code` tới `/api/orders/:id/payments`. Backend trừ ví và cập nhật đơn trong cùng giao dịch. Endpoint này cũng tiếp tục nhận giao dịch `manual` để đối soát nghiệp vụ. `GET /api/orders` trả đơn thuộc tài khoản đã liên kết cùng đơn khách thuộc cookie hiện tại.

## Đơn hàng của bạn và kiểm hàng

`GET /api/orders` và `GET /api/orders/:id` trả đơn thuộc cookie hiện tại hoặc tài khoản đã liên kết, cùng `fulfillment_status`, trạng thái thanh toán, `inspection_qr` và đồng hồ bảo hành. Admin dùng `PATCH /api/admin/orders/:id/fulfillment` để chuyển lần lượt qua `ordered`, `shipping`, `delivered` và `completed`.

`inspection_qr.payload` là dữ liệu để dựng QR. Đặt `SHOP_PUBLIC_ORIGIN` thành origin HTTPS của API để payload là URL đầy đủ. Khi để trống, payload là đường dẫn API. Quét QR vẫn cần cookie đã đặt đơn hoặc phiên liên kết đúng tài khoản. Token QR không cấp quyền đọc đơn cho phiên khác.

```bash
# Dùng ADMIN_JAR của tài khoản quản trị đã liên kết.
for status in ordered shipping delivered; do
  curl -fsS -b "$ADMIN_JAR" -X PATCH "$BASE/api/admin/orders/$order_id/fulfillment" \
    -H 'Content-Type: application/json' -d "{\"fulfillment_status\":\"$status\"}"
done

curl -fsS -b "$COOKIE_JAR" "$BASE/api/orders/$order_id"
curl -fsS -b "$COOKIE_JAR" "$BASE/api/orders/$order_id/inspection"

# Lấy order_item_id từ checklist.
order_item_id=ID_DONG_HANG
curl -fsS -b "$COOKIE_JAR" "$BASE/api/orders/$order_id/inspection" \
  -H 'Content-Type: application/json' \
  -d "{\"checklist_items\":[{\"order_item_id\":\"$order_item_id\",\"quantity\":1,\"status\":\"issue\",\"issue_type\":\"Đường may lỗi\",\"note\":\"Chỉ bị bung\"}]}"

curl -fsS -b "$COOKIE_JAR" "$BASE/api/orders/$order_id/warranty"
curl -fsS -b "$ADMIN_JAR" "$BASE/api/admin/inspections"
report_id=ID_BAO_CAO
curl -fsS -b "$ADMIN_JAR" -X PATCH "$BASE/api/admin/inspections/$report_id" \
  -H 'Content-Type: application/json' -d '{"admin_note":"Đã kiểm tra báo cáo"}'
```

Mỗi phần kiểm hàng ghi dòng hàng, số lượng, kết quả `passed` hoặc `issue` và ghi chú; phần lỗi cần `issue_type`. Sau khi giao, nộp báo cáo mặc định kích hoạt bảo hành. Gửi `activate_warranty: false` nếu chỉ muốn báo lỗi, hoặc gọi `POST /api/orders/:id/warranty/activate` để kích hoạt trực tiếp. Hạn bảo hành đúng 360 giờ kể từ lần kích hoạt đầu tiên. Gọi lại sau đó trả cùng mốc, kể cả khi đã hết hạn.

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

Màn hoàn tiền đọc `GET /api/admin/orders/:id/returns/:returnId/refund-options` để lấy từng giao dịch gốc và hạn mức thực còn lại. API này chỉ đọc, yêu cầu Admin, không giữ chỗ hoặc ghi nhận tiền; POST hoàn tiền vẫn kiểm tra lại trong transaction. Giao dịch đã hoàn hết không còn trong lựa chọn. Hoàn ngân hàng/thủ công yêu cầu tích đã thực hiện hoàn; hoàn ví đi về ví gốc theo API hiện có.

Giỏ kiểm tra mới sản phẩm/giá, chặn chốt khi món đã ẩn, link khách bị tắt hoặc chưa xác nhận giá mới. Thông tin người nhận đã chốt hiển thị chỉ đọc; form chưa chốt đọc hồ sơ hiện tại và ghi rõ phạm vi lưu. Đơn 0 VND có bước xác nhận bằng thanh toán sau khi phương thức này đang bật. Khi các phương thức bị tắt, website báo rõ và giữ đơn; QR quá hạn được ẩn và ngừng cho báo chuyển khoản, kèm nút tải lại để tạo lượt mới.

### Chạy kiểm thử

Từ thư mục gốc, chạy `npm test --prefix backend` (hoặc `node --test backend/test/*.test.js`). Không có biến DB kiểm thử thì các ca bộ nhớ tạm chạy ngay, các bộ PostgreSQL được bỏ qua có lý do.

CI tạo sáu DB kiểm thử PostgreSQL 16 riêng và áp dụng schema cùng seed cho từng DB. Dùng `COMMERCE_TEST_DATABASE_URL` và `SUPPORT_CHAT_TEST_DATABASE_URL` chung DB commerce. Đặt `INTEGRITY_TEST_DATABASE_URL`, `OPERATIONS_TEST_DATABASE_URL`, `BANNER_TEST_DATABASE_URL`, `PURCHASE_TEST_DATABASE_URL` và `MCP_TEST_DATABASE_URL` vào năm DB còn lại. Đặt `BROWSER_EXECUTABLE` trỏ đến Chromium. Dùng DB thử mới cho mỗi lần chạy. Xem [.github/workflows/ci.yml](.github/workflows/ci.yml) và [bộ kiểm thử mua hàng](backend/test/purchase.test.js).

Có Chromium cài sẵn thì thêm `BROWSER_EXECUTABLE=/usr/bin/chromium` để chạy hai ca trình duyệt ở 1280px/390px. Hoặc chạy `cd backend` và `npx playwright-core install --with-deps chromium` trong môi trường cho phép cài browser; đường dẫn lấy bằng `node -e 'console.log(require("playwright-core").chromium.executablePath())'`. Đặt `BROWSER_ARTIFACT_DIR` để lưu ảnh kiểm tra ngoài thư mục frontend. Nếu thiếu browser/DB, các bộ tương ứng được bỏ qua có lý do. Workflow `.github/workflows/ci.yml` chuẩn bị đủ PostgreSQL 16 và Chromium trên GitHub Actions.

`commerce.test.js` kiểm tra danh mục, link riêng, chốt đơn và đua thanh toán/hoàn tiền. `supportChat.test.js` kiểm tra gửi/nhận, hạn cố định 1 giờ, quyền Admin, phân trang và gộp lịch sử. `integrity.test.js` bổ sung điểm ghép giữa các service, hoàn tác liên kết tài khoản, khóa chốt đơn trực tiếp với gộp tài khoản, snapshot người nhận/giá, ràng buộc SQL và đối chiếu sổ tiền. `financialIntegrity.test.js` đối chiếu phép làm tròn bằng số nguyên chính xác; hai bộ deadline kiểm tra sát mốc 12 giờ và 360 giờ.

`operations.test.js` kiểm tra tài khoản, rollback, báo phí/thu tiền đồng thời, đối chiếu, readiness và bootstrap Admin. `storefront.test.js` chạy toàn luồng qua UI; `deployment.test.js` kiểm tra điều kiện production. `structure.test.js` kiểm tra import ứng dụng không tự mở server/chạy cleanup và đối chiếu 85 cặp endpoint/phương thức HTTP từ cấu hình trong file HTML duy nhất. `systemUpdate.test.js` kiểm tra Git tăng dần, tiến trình HTTP thật, npm offline/ignore-scripts, lỗi và phục hồi, migration PostgreSQL, quyền Admin và listener bảo trì. `banners.test.js`/`bannerUi.test.js` kiểm tra Banner/AI, duyệt/auto-update, queue/lease/giới hạn, ảnh lỗi và responsive. Kết quả mới nhất: [Banner & Chủ đề AI — 118/118 đạt](docs/banner-management.md). Báo cáo nền: [MooZ/updater](docs/mooz-system-updates.md), [cấu trúc và luồng](docs/structure-flow-review.md), [phát triển ngày 15/12](docs/development-report-2026-12-15.md), [điểm nối vận hành](docs/operational-integration-review.md) và [backend audit ngày 11/12](docs/backend-audit-2026-12-11.md).

API Admin cập nhật liên hệ/danh mục từ chối đối tượng rỗng, mảng và khóa không hợp lệ để tránh mất cấu hình khi gửi nhầm payload. `PUT /api/admin/shop-info` nhận `name`, `phone`, `zalo`, `email`; muốn xóa thông tin thì gửi rõ các trường chuỗi rỗng. `PATCH /api/admin/categories/:slug` chỉ nhận `name` và/hoặc `is_active` kiểu boolean, không đổi slug. Chat giữ tính chống trùng khi gửi lại cùng `client_message_id` và nội dung sau khi gộp tài khoản hợp lệ; tin mới từ form thuộc hội thoại cũ vẫn bị chặn. Hạn chat khách vẫn cố định từ tin đầu tiên.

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
| Xác minh link | Trong `backend/public/index.html`, `linksPage`, `reviewQueue` và `adminProducts` gọi `routes/products.js` → `productController.js` → `productService.js` → `catalogStore.js` và `store.js`. Hàng chờ lấy từ `products.crawl_info_json`, lịch sử riêng theo `customer_link_access`. `productData.js` cung cấp cùng quy tắc chặn cho xem trước và đặt hàng. |
| Chốt giỏ trên web | `cartPage` và form checkout → `routes/commerce.js` → `commerceController.js` → `cartService.js`, `recipientService.js`, `orderService.js` → `commerceStore.js` và `checkoutStore.js`. Giá đọc dưới khóa, lưu `carts`, `cart_items`, `recipient_profiles`, `orders`, `order_items` và `order_events`. |
| Đơn và kiểm hàng | `ordersPage`, `adminOrders`, `orderLine`, `adminClaims` → `routes/shop.js` và `routes/afterSales.js` → `orderTrackingService.js` và `afterSalesStore.js`. Tên hàng ở từng dòng đơn, checklist QR và `order_inspection_reports.checklist_items_json`. |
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
| Tài khoản và thu hồi phiên | `routes/accounts.js` → `accountController.js` → `accountService.js`, `accountStore.js`, `cartService.js` → `users.password_hash`, `revoked_sessions`, `auth_attempts`, dữ liệu khách được gộp trong cùng `withCommerce`. |
| Báo phí / lịch sử / việc Admin | `routes/operations.js` → `operationsController.js` → `operationsService.js`, `operationsStore.js` → `order_charge_quotes`, `order_events`, `orders.additional_fee_vnd`, các hàng việc từ bảng nghiệp vụ hiện có. |
| Schema / vận hành / CI | `database/schema.sql` → `app_schema_versions`; `app.js` → readiness và graceful shutdown; `scripts/set-password.js` → đặt mật khẩu tài khoản đã có; workflow CI → toàn bộ test. |

Đợt phát triển ngày 15/12 nâng cấp trực tiếp **duy nhất** `backend/public/index.html`; không tạo file frontend khác. Giữ nguyên `crawler-tool/`, các service vòng lặp Việt hóa, giới hạn retry và các mốc 12h / 360h / chat 1h / cookie 30 ngày. Các API cũ vẫn hoạt động; bổ sung trường và endpoint phục vụ tài khoản/phí/lịch sử. Bản đồ chi tiết và giới hạn vận hành nằm trong báo cáo mới nhất.

## Việt hóa bản nháp hàng loạt

`scan-and-queue` quét tên, mô tả, SKU và ảnh trước khi đưa mục cần xử lý vào hàng đợi. Mỗi lượt `process-batch` thử một lần cho từng bản nháp được chọn, chuẩn hóa tiếng Việt, quét lại và ghi bản đạt vào `products`. Bản còn lỗi trở về `retry_queued`. Mặc định có tối đa hai lượt xử lý. Lần lấy tiếp theo của bản vẫn lỗi ghi `attempt_count: 3`, `failed` và `error_code: "MAX_RETRIES_EXCEEDED"`, kèm lý do và cảnh báo còn lại. API giữ một bản nháp đang hoạt động cho mỗi URL.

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

# Gọi tổng cộng ba lần để quan sát cả xuất bản và vượt giới hạn thử.
curl -fsS -b "$ADMIN_JAR" http://localhost:4000/api/drafts/process-batch \
  -H 'Content-Type: application/json' -d '{"limit": 10}'

curl -fsS -b "$ADMIN_JAR" 'http://localhost:4000/api/drafts?status=failed&limit=20&offset=0'
```

Có thể truyền nguyên phản hồi JSON của `/api/products/crawl` làm một phần tử trong `items`, hoặc truyền `{"product_id":"UUID"}` để dùng dữ liệu sản phẩm đã lưu. Mục mới cần URL nguồn, tên gốc và giá CNY. Có thể lọc `GET /api/drafts` theo mọi trạng thái trong schema hoặc bỏ `status` để lấy tất cả. Mỗi yêu cầu xếp hàng nhận tối đa 20 mục với tối đa 20 ảnh mỗi mục.
