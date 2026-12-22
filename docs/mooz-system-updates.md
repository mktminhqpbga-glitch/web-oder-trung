# MooZ: thương hiệu và cập nhật từ repo gốc

Tên chính thức là **MooZ**. Logo đen cùng dòng `CLOTHING & MORE` được xử lý từ ảnh người dùng gửi và nhúng vào `backend/public/index.html`; không tạo file frontend rời. Đầu trang, cuối trang, form tài khoản, tiêu đề trình duyệt và Admin dùng thương hiệu này.

## Thao tác hằng ngày

Mở **Admin → Cập nhật hệ thống → Kiểm tra cập nhật**. Website so sánh commit đã cài với nhánh `main` của `https://github.com/mktminhqpbga-glitch/web-oder-trung.git`, hiển thị các file A/M/D và việc có đổi thư viện/migration hay không. Chọn **Cập nhật ngay**, xem bản đã chọn rồi bấm **Bắt đầu cập nhật**. Theo dõi nhật ký tại chỗ; trang tự kết nối lại trong lúc ứng dụng khởi động. Khi thành công, **Mở phiên bản mới** tải lại giao diện mới.

Git dùng lại `.git/objects` và fetch nhánh main, chỉ truyền các object còn thiếu; không tải ZIP hoặc clone lại toàn bộ repo. Git áp dụng các file thêm/sửa/xóa, bao gồm đổi tên được biểu diễn thành xóa + thêm. File không đổi được giữ nguyên. Một file HTML thay đổi vẫn là một file cần cập nhật; không có cam kết truyền đúng số dòng đã sửa. Nếu package/lock đổi, `npm ci --omit=dev --ignore-scripts` đồng bộ thư viện, dùng cache npm nếu có; không chạy npm khi hai file này không đổi.

Repo/nhánh được cố định trong code, không nhận URL, nhánh hoặc lệnh shell do trình duyệt nhập. Chỉ tài khoản Admin đã xác thực dùng được cả ba API. Khách và cookie không gắn quyền Admin bị từ chối.

## Thiết lập lần đầu trên VPS/Linux

Cơ chế này dành cho một VPS/Linux có checkout Git ghi được và PostgreSQL lưu dữ liệu bền vững. Cần Node.js 22+, npm, Git và `pg_dump` cùng hoặc mới hơn major PostgreSQL. Crawler vẫn là service riêng đang chạy. Không dùng chế độ bộ nhớ tạm để tự cập nhật vì restart sẽ mất dữ liệu tạm. Với hosting/container chỉ đọc như một số gói Render/Railway, cần tích hợp cơ chế deploy của nhà cung cấp; không bật tự sửa checkout trong container tạm.

Ví dụ đường dẫn cài đặt: `/srv/mooz`, tài khoản hệ điều hành `mooz`. Kỹ thuật viên thực hiện một lần:

1. Cài mã từ repo gốc trên nhánh `main`, cài thư viện backend, chuẩn bị PostgreSQL và schema hiện tại. Seed chỉ dùng cho DB thử, không đưa dữ liệu mẫu lên DB đang vận hành. Checkout phải sạch; không sửa mã trực tiếp trên máy chủ sau cài đặt. `.env`, node_modules và dữ liệu upload phải được bỏ qua bởi Git; dữ liệu lâu dài nên đặt ngoài repo.
2. Chuẩn bị `/etc/mooz.env`, chỉ cho user chạy dịch vụ đọc, chứa cấu hình nghiệp vụ/DB và các khóa phiên ổn định. Thư mục `/var/lib/mooz-updater` thuộc user `mooz`, quyền 0700, nằm ngoài repo. Website và Git checkout cũng phải thuộc user này; không chạy cập nhật bằng root.
3. Trong file môi trường, đặt các giá trị sau và giữ toàn bộ cấu hình tỷ giá/thanh toán/AI hiện có:

```dotenv
NODE_ENV=production
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require
SESSION_COOKIE_SECRET=THAY_BANG_KHOA_NGAU_NHIEN_ON_DINH_IT_NHAT_32_KY_TU
SESSION_COOKIE_SECURE=true
SHOP_PUBLIC_ORIGIN=https://TEN_MIEN_CUA_BAN
BACKEND_PORT=4000
MOOZ_UPDATE_ENABLED=true
MOOZ_UPDATE_STATE_DIR=/var/lib/mooz-updater
MOOZ_ENV_FILE=/etc/mooz.env
MOOZ_BACKUP_DATABASE_URL=
```

Nếu URL ứng dụng qua pooler không hỗ trợ `pg_dump`, đặt `MOOZ_BACKUP_DATABASE_URL` thành URL kết nối trực tiếp tới **cùng database**. Có thể để trống khi DATABASE_URL dùng được để dump. Không đưa URL có mật khẩu vào Git hay giao diện Admin. File môi trường và các bản sao lưu chứa bí mật phải giữ quyền 0600/0700.

4. Dùng `deploy/mooz.service`, thay đường dẫn/user nếu khác mẫu, cài vào systemd và chạy:

```bash
sudo cp deploy/mooz.service /etc/systemd/system/mooz.service
sudo systemctl daemon-reload
sudo systemctl enable --now mooz
sudo systemctl status mooz
```

Đặt reverse proxy HTTPS tới `127.0.0.1:4000`. Chỉ bật TRUST_PROXY_HOPS đúng số proxy tin cậy theo hướng dẫn vận hành cũ. Unit có `Restart=always` và `MOOZ_UPDATE_RESTART_SUPERVISOR=true`: sau một cập nhật thành công, cả bộ quản lý cũng khởi động lại để nạp code mới của chính nó. Nếu chỉ thử bằng `npm run start:managed --prefix backend`, không đặt cờ restart-supervisor; phiên chạy terminal phục vụ kiểm tra, không thay thế watchdog systemd khi vận hành.

Từ đây người vận hành chỉ dùng nút trong Admin; không cần vào GitHub hoặc tải/upload file. Cài đặt đầu tiên và cấp quyền đọc repo riêng tư, nếu có, vẫn là công việc kỹ thuật một lần. Hiện workspace phát triển không được tự cập nhật vì đang có thay đổi chưa commit; không áp dụng cập nhật lên các thay đổi đó.

## Bảo vệ dữ liệu và phục hồi

- Kiểm tra checkout sạch, đúng origin/main và lịch sử fast-forward; không tự ghi đè thay đổi cục bộ hoặc đi lùi khi main bị viết lại. Kiểm tra lại đúng commit đã chọn trước khi áp dụng; repo có bản mới khác thì yêu cầu kiểm tra lại.
- Chặn đồng thời hai lượt cập nhật bằng trạng thái job và khóa file; một bộ quản lý duy nhất giữ `manager.lock`. State và lịch sử được ghi nguyên tử ngoài repo. Khi khởi động lại sau một job bị gián đoạn, phục hồi commit trước đã ghi nhận thay vì tiếp tục nửa chừng.
- Chặn đường dẫn `.env`, dữ liệu riêng, symlink và submodule trong diff; không chạy hooks Git hoặc lifecycle scripts npm. Bản thay đổi crawler Python riêng bị chặn để tránh cập nhật file mà không khởi động lại service đó.
- Kiểm tra cú pháp JS và công cụ sao lưu trước downtime. Dừng website có chờ yêu cầu đang xử lý; sau đó tạo PostgreSQL custom-format dump và sao lưu file môi trường trước khi áp dụng Git. Dừng nếu backup lỗi. Bản sao lưu nằm trong `STATE_DIR/backups/JOB_ID`, quyền riêng tư; cần chính sách giữ/xóa và giám sát dung lượng trên máy chủ.
- Trong lúc website dừng, supervisor giữ endpoint đọc trạng thái cập nhật trên cùng cổng, kiểm tra cookie/role Admin bằng backend hiện có. Các thao tác mua hàng/ghi dữ liệu trả 503 cùng `Retry-After`. Candidate chỉ được mở phục vụ sau khi health trả đúng commit, schema sẵn sàng và xác nhận kết thúc bảo trì.
- Bản mới lỗi: dừng candidate, quay về commit trước, đồng bộ lại thư viện cũ nếu cần và kiểm tra health trước khi phục vụ. Nếu khôi phục cũng lỗi, giữ trạng thái `rollback_failed` và snapshot; Admin vẫn đọc được kết quả qua listener bảo trì. Không tự lặp vô hạn hoặc tự hoàn nguyên số dư/đơn hàng bằng dữ liệu cũ.

## Migration tăng dần

Thêm file mới `database/migrations/YYYYMMDD_NNN_ten.sql`; không sửa/xóa file đã phát hành. Schema thay đổi mà không có migration mới sẽ bị chặn. `database/schema.sql` vẫn dùng cho cài đặt ban đầu; updater không chạy lại schema hoặc seed lên DB thật.

Runner chỉ thực hiện các migration chưa có trong `system_update_migrations`, xác minh SHA-256 của bản đã chạy và dùng một transaction cùng khóa advisory. Nếu batch lỗi, toàn bộ DDL/metadata trong batch được rollback. Subset SQL tự động được hỗ trợ: `CREATE TABLE IF NOT EXISTS`, `CREATE [UNIQUE] INDEX IF NOT EXISTS`, thêm cột nullable bằng `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` với kiểu được hỗ trợ trong validator. Không chạy thay đổi/xóa dữ liệu, drop/rename, cột bắt buộc hoặc transaction SQL tự viết qua luồng này.

Migration cần giữ tương thích với code trước. Sau khi migration bổ sung đã commit mà health candidate thất bại, rollback **mã nguồn**, giữ các bảng/cột bổ sung cùng metadata migration; không tự phục hồi toàn DB rồi làm mất giao dịch mới. Dump là phương án phục hồi có kiểm soát cho vận hành. Nâng cấp phá vỡ tương thích cần kế hoạch riêng, không đưa qua nút tự cập nhật.

## Kết quả kiểm thử

**93/93 tests/subtests đạt, 0 lỗi, 0 bỏ qua**, Node.js 24.22.3, PostgreSQL **16.16**, Chromium ở **1280px và 390px**. `node --check` đạt cho 74 file JS và hai script nội tuyến; đối chiếu đủ 74 cặp endpoint/phương thức HTTP từ file HTML duy nhất. Schema và seed chạy lặp hai lần trên cả ba DB thử mới.

| Ca xác minh | Kết quả |
| --- | --- |
| Git tăng dần | Bare repo local làm nguồn, checkout cài lần đầu, publish commit tiếp theo rồi updater fetch. Thêm/sửa/xóa đúng; inode file không đổi và byte `.env` giữ nguyên; không gọi install khi package không đổi. |
| Thư viện | Có đổi package/lock thì chạy npm ci offline thật với fixture không có dependency; lifecycle marker không được tạo do ignore-scripts. Ca rollback kiểm tra gọi đồng bộ lại bản thư viện cũ. |
| Xử lý lỗi | JS backend sai cú pháp, JS nội tuyến HTML sai, repo đổi tip sau lúc chọn, checkout bẩn, sai origin, lịch sử phân nhánh, symlink, file bí mật, schema thiếu migration và crawler riêng đều bị chặn. |
| Backup/install/migration/health lỗi | Kiểm tra từng phase, khôi phục commit và HTTP process bản cũ; ghi trạng thái failed/history. Khôi phục cũng lỗi thì rollback_failed được giữ rõ ràng. Mô phỏng job gián đoạn xác minh phục hồi commit trước. |
| PostgreSQL và tiến trình quản lý | Migration thật chạy một lần, checksum sửa bị chặn, batch DDL lỗi rollback toàn bộ. Khởi động manager và app child thật, xác minh IPC, health/maintenance handshake và chặn ghi đè cài đặt có sửa cục bộ. |
| Quyền và bảo trì | Khách bị chặn API Admin; không nhận repo/command tùy ý. Listener bảo trì đọc tiến độ bằng cookie Admin thật, chặn khách và mọi POST nghiệp vụ. |
| Giao diện | Logo MooZ, tiêu đề, một file HTML, mở tab update, xem plan, xác nhận bắt đầu, polling/reconnect và nút mở bản mới đạt trên desktop/mobile. Luồng apply trong ca UI dùng phản hồi fixture, không deploy lên repo/máy chủ thật. |
| Lõi cũ | Giỏ/chốt trùng/giá server, quyền phiên/tài khoản, hai phương thức/12h/thực nhận/đối soát, ví, QR/bảo hành 360h/trả/hoàn, chat 1h/merge/cookie 30 ngày, localization retry và production checks tiếp tục đạt. |

Đối chiếu cuối lượt bằng `inspectOrderLedger` trong transaction chỉ đọc: **18 đơn, 0 sai lệch** trên ba DB thử. Tạo custom dump thật bằng PostgreSQL 16 trong container và kiểm tra đọc được bằng `pg_restore --list`, gồm bảng orders/payments/metadata migration. Các hook sao lưu của fixture Git dùng bản sao cấu hình thử; không có dữ liệu khách thật, giao dịch ngân hàng hay cập nhật production trong lượt kiểm thử này.

Chạy `npm test --prefix backend`. Để đủ các ca, dùng ba DB thử mới theo hướng dẫn README, đặt các biến COMMERCE_TEST_DATABASE_URL/SUPPORT_CHAT_TEST_DATABASE_URL, INTEGRITY_TEST_DATABASE_URL, OPERATIONS_TEST_DATABASE_URL và BROWSER_EXECUTABLE. Các bộ tiền cần DB mới cho mỗi lượt đầy đủ. Không đổi DATABASE_URL vận hành.

## API và bản đồ liên kết

| API | Chức năng |
| --- | --- |
| `GET /api/admin/system-update` | Phiên bản, repo/main, trạng thái thiết lập, last_check, job, nhật ký và 10 job gần nhất; không tự fetch. |
| `POST /api/admin/system-update/check` với `{}` | Fetch tăng dần và trả plan, hoặc báo đang dùng bản mới nhất. |
| `POST /api/admin/system-update/apply` với `{current_commit,target_commit}` | Xếp job đã được kiểm tra, trả 202. Không nhận lệnh/URL từ khách. |

| File / dữ liệu | Liên kết |
| --- | --- |
| `backend/public/index.html` | Logo base64 một lần, header/footer/tài khoản, Admin tab updates; endpoints vẫn ở đầu script. Poll trạng thái/reconnect, xem diff, bắt đầu và mở giao diện mới đều trong file này. |
| `routes/systemUpdate.js` → `controllers/systemUpdateController.js` | Session middleware → kiểm tra Admin → trả JSON no-store. |
| `services/systemUpdateService.js` | Kiểm tra payload và role trong transaction ngắn → IPC tới supervisor; không giữ DB transaction trong lúc fetch/restart. |
| `scripts/serve-managed.js` | Quản lý app child, backup pg_dump, khóa tiến trình, health + maintenance handshake, restart dưới systemd. |
| `services/systemUpdateEngine.js` | Kiểm tra Git/diff, xác minh commit, state/job ngoài repo, file lock, chỉ áp dụng thay đổi, phục hồi commit cũ. Không có URL/lệnh tùy ý qua API. |
| `services/systemUpdateMaintenance.js` | Listener đọc tiến độ cùng cổng lúc app dừng; vẫn dùng session + requireAdmin; không phục vụ ghi nghiệp vụ. |
| `services/systemUpdateMigrations.js` | PostgreSQL transaction/checksum/advisory lock → bảng mới `system_update_migrations`. Không ghi các bảng tiền/đơn/chat. |
| `database/schema.sql`, migration đầu tiên | Tạo metadata migration cho cài mới và nâng cấp; seed giữ nguyên. |
| `src/app.js` | Mount route mới, health thêm `release_commit`/`maintenance`, khóa phục vụ trong candidate và chỉ chạy cleanup chat sau khi sẵn sàng. Khi chạy bình thường, API cũ giữ nguyên. |
| `.env.example`, `deploy/mooz.service` | Cấu hình một lần, state/backup ngoài repo và watchdog nạp cả supervisor mới. |
| Test | `systemUpdate.test.js`: Git local, HTTP process thật, các lỗi/rollback, quyền API, listener bảo trì, PG migration và IPC. `structure.test.js`: 74 cặp endpoint/phương thức. `storefront.test.js`: brand và Admin cập nhật ở 1280px/390px. |

Các bảng nghiệp vụ `users`, `orders`, `order_items`, `carts`, `cart_items`, `payments`, `transfer_intents`, `return_requests`, `refunds`, `support_conversations`, `support_messages`, cấu hình shop và sản phẩm được giữ nguyên dữ liệu. Job cập nhật không dùng DB nghiệp vụ; file state/backup nằm ngoài checkout.

**Các phần giữ nguyên:** `crawler-tool/`, các service/store vòng lặp localization và giới hạn `MAX_RETRIES_EXCEEDED`; cookie mua hàng 30 ngày; chat khách 1 giờ từ tin đầu + merge tài khoản; chuyển khoản 12 giờ; bảo hành 360 giờ; API đối soát `reconciliation`. Không thêm CSS/JS/HTML frontend rời.

Luồng: **index.html Admin → session/role → route/controller/service → IPC → supervisor → fetch/diff → dừng app + listener tiến độ → backup → Git áp dụng phần đổi → thư viện nếu cần → migration mới → candidate/health → mở phục vụ → systemd nạp lại supervisor**. Mọi lỗi trong khâu áp dụng đều giữ log và chuyển sang phục hồi bản trước, không tự seed/xóa dữ liệu.
