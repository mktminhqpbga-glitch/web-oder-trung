# Rà soát backend và dữ liệu — 11/12/2026

Phạm vi: database, backend/API, quyền phiên, khóa giao dịch, tiền thu/hoàn và kiểm thử. Không sửa giao diện. Thực hiện trên nhánh `main`, giữ các thay đổi có sẵn trong workspace.

## Thay đổi

- Tạo đơn trực tiếp dùng khóa phiên như giỏ/checkout, đồng bộ với việc chuyển quyền link khách khi liên kết tài khoản.
- Chọn thanh toán sau và tạo lượt chuyển khoản giữ khóa đọc cấu hình tới hết giao dịch; Admin cập nhật cấu hình dùng khóa ghi hiện có.
- Tính tổng dòng hàng và giới hạn hoàn tiền dùng Decimal độ chính xác 40 chữ số. Phép làm tròn VND giữ nguyên, được kiểm chứng bằng số nguyên BigInt.
- Đơn giá trị 0 VND vẫn có thể lưu snapshot người nhận bằng thanh toán sau; không tạo lượt chuyển khoản cho số tiền 0.
- Phân trang sản phẩm, đơn Admin và chat dùng một bộ kiểm tra, từ chối số mũ, tham số lặp/rỗng hoặc vượt giới hạn.
- Thêm API Admin đối chiếu sổ tiền theo đơn, phát hiện lệch snapshot, thực thu, tiền hoàn, giới hạn số lượng/hoàn tiền và giao dịch liên quan. Không tự sửa tiền/số dư.
- Bổ sung ràng buộc SQL cho tiền hữu hạn, snapshot, trạng thái hoàn và khóa liên kết đúng chủ sở hữu, đơn, mã đơn, phương thức thanh toán gốc. Schema áp dụng lại được; seed giữ dữ liệu tương ứng.

## Kiểm thử

Node.js 24.22.3; PostgreSQL **16.16** chạy trong container cục bộ. Toàn bộ bộ kiểm thử: **30 tests/subtests đạt, 0 lỗi, 0 bỏ qua** khi cấu hình đủ ba biến URL DB kiểm thử. Các ca API chạy trên cả bộ nhớ tạm và PostgreSQL. Các kiểm tra SQL chạy riêng trên PostgreSQL; kiểm tra sát mốc thời gian dùng đồng hồ giả trên memory và backdate fixture có kiểm soát trên PostgreSQL.

| Luồng / ca biên | Kết quả |
| --- | --- |
| Admin nhập link, xuất bản/ẩn/bật, tìm từ khóa và lọc ngành hàng | Đạt; sản phẩm ẩn không được thêm/chốt từ giỏ cũ. |
| Quản lý danh mục, ẩn danh mục, bảo vệ danh mục `general`, lưu liên hệ | Đạt; API công khai phản ánh cấu hình, dữ liệu sai bị từ chối, không ghi đè cấu hình hợp lệ. |
| Link khách theo cookie/tài khoản, chặn xem và đặt chéo phiên | Đạt; nguồn `customer_link` và quyền truy cập theo chủ được giữ đúng. |
| Tắt công tắc link khách, kể cả khi crawler đang chạy hoặc giỏ đã có món | Đạt; chặn preview/thêm/chốt; danh mục công khai và luồng Admin vẫn dùng được. |
| Crawler lỗi, ảnh ngoài AliCDN, OCR chữ Hán và ảnh chưa đọc được | Đạt; upstream lỗi trả 502 không lưu sản phẩm; chỉ giữ URL AliCDN; phân biệt `contains_chinese` và `needs_review`. |
| Giá/số tiền giả do client gửi, đổi giá trước/sau khi chốt | Đạt; giá lấy từ server tại checkout, snapshot đơn cũ không đổi. |
| Hai checkout cùng giỏ, gửi lại cart cũ khi đã có giỏ mới | Đạt; một đơn, một kết quả replay, giữ nguyên giỏ mới. |
| Tên/SĐT/địa chỉ bắt buộc, copy SĐT sang Zalo, sửa hồ sơ sau thanh toán | Đạt; số được chuẩn hóa, snapshot người nhận không đổi theo sửa hồ sơ sau này. |
| Bật/tắt phương thức, mã đơn Admin, QR/nội dung/số tiền và ngân hàng snapshot | Đạt; phương thức bị tắt không được chọn, lượt đã tạo giữ dữ liệu gốc. |
| Hạn chuyển khoản +12 giờ, sát hạn và đúng mốc, hủy/tạo lại | Đạt; không báo chuyển quá hạn; lượt mới có hạn mới, mã đơn giữ nguyên. |
| “Đã chuyển khoản” và đối soát tiền thật | Đạt; `pending_verification` chưa tăng thực thu; chỉ quyền đối soát hợp lệ xác nhận; pending báo trong hạn vẫn chờ đối soát sau hạn. |
| Gửi lại mã, hai xác nhận đồng thời, sai số tiền, vượt số dư đơn | Đạt; chỉ thu một lần, yêu cầu khác/trùng sai bị chặn. |
| Hai giao dịch ví tranh số dư, giả mạo `user_id`/cookie/token liên kết | Đạt; chỉ giao dịch đủ số dư thành công, không âm ví, không dùng quyền từ ID do client tự khai. |
| QR đúng chủ đơn, báo cáo từng dòng/mẫu mã và lỗi | Đạt; chặn truy cập khác phiên, dòng ngoài đơn và kiểm vượt số lượng. |
| Bảo hành đúng 360 giờ, kích hoạt đồng thời/lặp, hết hạn | Đạt; cùng mốc ban đầu, không gia hạn khi kích hoạt lại, countdown về 0 đúng hạn. |
| QR lỗi → trả hàng, hai yêu cầu cùng mục lỗi | Đạt; một yêu cầu + replay; chặn mục không lỗi, số lượng vượt báo cáo và tổng dòng. |
| Duyệt trả, hoàn qua ví gốc/kênh ngân hàng, hoàn trùng/vượt | Đạt; một lần hoàn; số tiền giới hạn bởi dòng hàng, đơn và giao dịch gốc; ví được cộng đúng người trả. |
| Chat gửi/nhận, Admin trả lời, idempotency, phân trang, tách phiên | Đạt; quyền khách/Admin độc lập và lịch sử đúng chủ. |
| Chat khách 1 giờ từ tin đầu, không gia hạn khi gửi thêm | Đạt; hết hạn không truy cập được, tin bị xóa theo hội thoại; cookie mua hàng vẫn 30 ngày. |
| Liên kết tài khoản trước hạn, gộp hai lịch sử | Đạt; lịch sử tài khoản giữ lâu dài, chat khách chuyển/gộp trong cùng giao dịch. |
| Gộp giỏ thất bại sau bước chuyển chat/quyền link | Đạt; hoàn tác cả chat, quyền link và giỏ; không cấp cookie tài khoản khi giao dịch thất bại. |
| Tạo đơn trực tiếp đua với liên kết tài khoản | Đạt; PostgreSQL giữ khóa giỏ để buộc hai yêu cầu chồng nhau; yêu cầu cookie cũ phải đợi và không còn quyền đặt link đã chuyển. |
| Đơn 0 VND | Đạt; giữ người nhận, trạng thái paid, không tạo lượt thu 0 VND. |
| SQL `NaN`, sai tổng VND, sai trạng thái hoàn, sai owner, sai mã đơn/phương thức/đơn giao dịch | Đạt; CHECK/FK từ chối dữ liệu sai. |
| Đối chiếu phát hiện lệch counter với ledger | Đạt; chủ động tạo sai lệch fixture, API trả `COLLECTED_MISMATCH` và giữ nguyên số tiền để vận hành xử lý; sau phục hồi đối chiếu sạch. |
| Bản nháp và giới hạn thử lại | Đạt qua bộ commerce hiện có: xuất bản, retry, `MAX_RETRIES_EXCEEDED`, reset riêng bản failed. Service vòng lặp không sửa. |
| HTTP phục vụ file giao diện | Đạt; `/` tiếp tục trả HTML hiện có. Không chỉnh file giao diện. |

Schema + seed được áp dụng **hai lần** trên mỗi DB mới, không nhân đôi dữ liệu: 2 users, 5 products, 2 orders, 2 order_items, 1 payment, 1 return và 3 localization_drafts. Đối chiếu SQL sau kiểm thử trên cả DB commerce và DB integrity không có lệch tổng CNY, VND, thực thu hoặc tiền hoàn.

Crawler/AI/OCR dùng HTTP fixture trong kiểm thử backend, ngân hàng dùng dữ liệu mẫu; bộ kiểm thử không gửi tiền hay gọi đối soát ngân hàng thật. Kết quả xác nhận logic tích hợp, không xác nhận khả năng đọc mọi trang nguồn hoặc độ chính xác OCR bên ngoài.

## Vận hành và chạy lại

```bash
npm ci --prefix backend
npm test --prefix backend
```

Để chạy thêm PostgreSQL, chuẩn bị hai DB thử mới bằng schema + seed. Đặt `COMMERCE_TEST_DATABASE_URL`, `SUPPORT_CHAT_TEST_DATABASE_URL` và `INTEGRITY_TEST_DATABASE_URL` trong terminal trước cùng lệnh trên. Hai biến đầu có thể trỏ cùng DB; integrity dùng DB riêng vì có ca cố ý tạo sai lệch rồi phục hồi. Các ca tích hợp thay đổi dữ liệu mẫu, nên bắt đầu từ DB mới mỗi lượt.

API mới: `GET /api/admin/orders/:id/reconciliation`, cookie Admin hợp lệ. Phản hồi gồm `order_id`, `order_code`, `checked_at`, `consistent`, `totals`, `issues`. Mọi giao dịch tiền vẫn đi qua API thu/đối soát/hoàn hiện có; API đối chiếu không bù tiền tự động. Lượt chờ chuyển quá hạn được cập nhật trạng thái khi đọc như API chi tiết đơn.

Áp dụng lại `schema.sql` trước khi chạy phiên bản này trên PostgreSQL. Ràng buộc mới kiểm tra dữ liệu cũ trong cùng transaction; dữ liệu vi phạm cần được đối chiếu trước, script không tự thay đổi số dư. Chế độ memory dành cho thử nghiệm trong một tiến trình; dùng PostgreSQL khi chạy nhiều backend hoặc cần giữ dữ liệu qua restart.

## Bản đồ liên kết

| Dữ liệu | Vai trò và liên kết |
| --- | --- |
| `users` | Vai trò được đọc từ server; số dư ví; người trả và người nhận hoàn ví theo payment gốc. |
| `catalog_categories`, `products` | Ngành hàng, trạng thái hiển thị, nguồn admin/catalog/link, giá và URL ảnh/cảnh báo. |
| `customer_link_access` | Quyền xem/đặt link theo cookie hoặc tài khoản; owner key khớp danh tính. |
| `payment_config`, `order_code_seq` | Công tắc sản phẩm/phương thức, cấu hình mã đơn, ngân hàng và liên hệ. |
| `recipient_profiles` | Hồ sơ theo chủ; sao chép sang snapshot `orders` khi chọn thanh toán. |
| `carts`, `cart_items` | Giỏ active/merged/checked_out và các dòng hàng; khóa phiên bảo vệ cập nhật/gộp/chốt. |
| `orders`, `order_items` | Snapshot giá, tỷ giá, phí, người nhận; thực thu/hoàn; mã đơn/QR, giao hàng, bảo hành. |
| `transfer_intents`, `payments` | Ý định chuyển khoản có hạn 12 giờ tách với sổ tiền completed. FK ràng buộc đúng đơn/mã đơn/giao dịch. |
| `order_inspection_reports`, `return_requests`, `refunds` | Báo lỗi QR → mục lỗi/dòng hàng → yêu cầu trả → giao dịch hoàn; giới hạn số lượng/tiền và một lần hoàn cho mỗi yêu cầu. |
| `support_conversations`, `support_messages` | Chat khách hạn 1 giờ cố định; account không expiry; khóa chat bảo vệ gửi/merge/xóa hết hạn. |
| `localization_drafts` | Hàng đợi Việt hóa hiện có, giữ nguyên vòng lặp tự động. |

Luồng chung: **route → middleware phiên / controller → service kiểm quyền và nghiệp vụ → `withCommerce` → store → PostgreSQL hoặc snapshot memory**. PostgreSQL dùng transaction và khóa đơn/ví/phiên; memory xếp hàng giao dịch và chỉ commit snapshot khi thành công.

| Nhóm | File kết nối chính | File thay đổi trong đợt này |
| --- | --- | --- |
| Phiên / giỏ / tạo đơn | `routes/commerce.js`, `controllers/commerceController.js`, `middleware/session.js`, `cartService.js`, `orderService.js` | `orderService.js`: khóa tạo đơn trực tiếp, Decimal 40. |
| Danh mục / sản phẩm / liên hệ | `routes/products.js`, `productController.js`, `productService.js`, `routes/shop.js`, `catalogStore.js`, `store.js` | `productService.js`, `routes/shop.js`, thêm `pagination.js`. |
| Người nhận / cấu hình / chuyển khoản | `routes/checkoutPayment.js`, `routes/orders.js`, `transferController.js`, `recipientService.js`, `paymentConfigService.js`, `transferService.js`, `vietQr.js` | `transferService.js`: khóa cấu hình và đơn 0 VND. |
| Tiền thu / hoàn / đối chiếu | `paymentService.js`, `paymentLedger.js`, `returnService.js`, `afterSalesController.js`, `routes/afterSales.js` | `returnService.js`: Decimal 40; thêm `reconciliationService.js` và route trong `routes/shop.js`. |
| Theo dõi / QR / bảo hành | `orderTrackingService.js`, `warranty.js`, `afterSalesStore.js` | Giữ logic, bổ sung kiểm thử điểm ghép. |
| Chat / gộp tài khoản | `routes/supportChat.js`, `supportChatController.js`, `supportChatService.js`, `supportChatStore.js`, `cartService.js` | `supportChatService.js`: dùng bộ kiểm tra phân trang chung; giữ thời hạn và cơ chế merge. |
| Store / database | `commerceStore.js`, `checkoutStore.js`, `catalogStore.js`, `afterSalesStore.js`, `supportChatStore.js`, `store.js` | Giữ triển khai store; tăng ràng buộc ở `database/schema.sql`, chú thích tính nhất quán fixture trong `seed.sql`. |
| Kiểm thử / tài liệu | `backend/test/`, `backend/package.json`, `README.md` | Thêm `integrity.test.js`, `financialIntegrity.test.js`, helper `helpers/api.js`; commerce tái sử dụng helper; thêm lệnh `npm test` và báo cáo này. |

**Không bị ảnh hưởng:** `backend/public/index.html` và mọi khối/menu trong đó; `crawler-tool/`; hai service vòng lặp `localizationDraftService.js`, `localizationDraftStore.js`; cơ chế token/cookie, hạn cookie mua hàng 30 ngày, giới hạn >2 lần `MAX_RETRIES_EXCEEDED`; các cấu trúc phản hồi API hiện có. Không tạo file giao diện mới.

Checksum SHA-256 của `index.html` trước/sau trùng nhau: `53ce8b9ecab0993c0817437ffa6429c4514d84a9b858d0e4fa814d89cc0c5b6a`. Checksum crawler và hai service vòng lặp cũng được đối chiếu nguyên vẹn trong lượt làm việc.
