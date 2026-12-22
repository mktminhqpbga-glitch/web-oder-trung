# MooZ · Đối chiếu yêu cầu trên repo gốc

Phạm vi là bản làm việc của [web-oder-trung](https://github.com/mktminhqpbga-glitch/web-oder-trung) trên nền `4ac5e9d`. Không có mã Muse trong repo. Chưa đồng bộ lên GitHub, chưa triển khai, không gửi đơn hoặc tiền ra bên ngoài. Toàn bộ số liệu dưới đây là dữ liệu thử.

## Hiện trạng và thay đổi

Trước khi sửa đã có Express, giao diện HTML, giỏ theo cookie, hồ sơ, đối soát, bảo hành, trả hàng, chat, nháp và PostgreSQL. [Lần chạy đầu](evidence/baseline.txt) có 17 bài đạt và 3 bài bỏ qua do thiếu DB. Các thiếu sót chính gồm crawler luôn trả cùng một mặt hàng, nút quản trị xuất hiện cho khách, thẻ và nút cộng cùng mở một popup, thêm xong tự đóng, giá thẻ chưa gồm phí, thiếu cọc và hai chặng ship, ví chỉ hiện sau khi chọn phương thức khác, nháp tự xuất bản, kiểm hàng không bắt buộc ảnh và thiếu test trình duyệt.

## Bằng chứng chạy lại

| Lệnh | Phạm vi | Kết quả |
|---|---|---|
| `npm ci --prefix backend --no-audit`, `unzip -t mooz-extension.zip` | Node 24, Chromium 156, cấu trúc ZIP | [Cài đặt và ZIP](evidence/install.txt), [Python](evidence/python.txt) |
| `npm test --prefix backend` | Không đặt biến DB test | [22 đạt, 3 bỏ qua, 0 lỗi](evidence/memory.txt) |
| `python tests/postgres.py` | Bộ Node đầy đủ, PostgreSQL 16.14, 3 DB mới, mỗi DB chạy schema hai lần và seed một lần | [39 đạt, 0 bỏ qua, 0 lỗi](evidence/postgres.txt). Đã dừng cluster. Không cộng dồn với lượt trên. |
| `python -m unittest discover -s crawler-tool -v` | Python, nguồn giả lập và nhánh lỗi | [3/3](evidence/crawler.txt) |
| `python tests/browser.py` | [Playwright](../tests/browser.py) chạy Chromium, Express bộ nhớ, FastAPI demo. Ảnh ngoài được thay bằng ảnh thử. | [Log 17 dòng](evidence/browser.txt) |
| Thao tác từng bước trong Chromium 390 px qua phiên Python tương tác | Chạy console demo, tắt nguồn, nhập tay, kiểm tra giỏ, chốt và chat | [Nội dung đọc từ UI/API](evidence/manual.txt) |

## Màn hình và tiêu chí

Số dòng B dưới đây trỏ đến [browser.txt](evidence/browser.txt), P trỏ đến [postgres.txt](evidence/postgres.txt). “Cục bộ” chỉ kết quả chạy trong môi trường thử. Kiểm tra trình duyệt không bao gồm thao tác trên điện thoại thật.

| Mục | Màn hình và kết quả | Bằng chứng |
|---|---|---|
| Nhận diện, bố cục, menu | Cục bộ. `/#shop` chỉ có logo MooZ, nền trắng, nút đen, ba khung tách biệt. Hover desktop và hamburger 390 px. | B2–4, [trang chủ](evidence/home.png), [mobile](evidence/mobile.png) |
| Tài khoản khách | Cục bộ. Đăng ký, nhận đơn đã đặt khi chưa đăng nhập, lưu người nhận, thu hồi phiên khi đăng xuất, đăng nhập lại thấy giỏ và hồ sơ. Chưa có khôi phục mật khẩu. | B3, P43,59, [dịch vụ](../backend/src/services/accounts.js) |
| Bảng giá phân loại | Cục bộ. Shop chỉnh giá, số lượng tối thiểu và các bậc. Hiển thị khoảng giá trước khi chọn. Kiểm tra ngưỡng, giá đơn cũ, từ chối bậc sai thứ tự. | B7, P51,68, [ảnh sản phẩm](evidence/variant.png) |
| Hai cách xem sản phẩm | Cục bộ. Bấm + mở popup tiêu đề dính. Thẻ sang trang chi tiết có mô tả, nội dung gốc, link. Thêm liên tiếp giữ popup, badge 1 rồi 2. | B4, B8, [popup](evidence/quick.png), hàm order trong tests/browser.py |
| Ảnh và phân loại | Cục bộ với URL ảnh giả. Chọn thumbnail và SKU đổi src, zoom mở ảnh. | B15, tests/browser.py |
| Link 1688/Taobao/Tmall | Cục bộ. Ba nền tảng có mẫu TEST riêng. Adapter kiểm tra dữ liệu, không dùng mẫu khi provider lỗi. Khi tắt nguồn có 0 thẻ và link vào hộp nháp. | B11, [parser](evidence/crawler.txt), [nhập tay](evidence/manual.txt), P53,70 |
| Extension | Một phần. JS lấy tên, giá, ảnh, SKU, thông số, bỏ giá không rõ, chép JSON qua clipboard mô phỏng. Chưa đạt cài và đọc trang 1688 thật. | B14–15, [lỗi chính sách](evidence/extension.txt), [ZIP](../mooz-extension.zip) |
| Nháp | Cục bộ. `/#admin?tab=import` nhận JSON, báo chữ Hán, xử lý loạt, chờ duyệt. Có thử lại, chặn duyệt sai quyền và duyệt lặp. Cần xác nhận riêng để công khai sản phẩm vốn riêng tư. | [Nháp](evidence/review.png), B15, P35–37,53,70, [test](../backend/test/commerce.test.js) |
| Giá áp dụng và tỷ giá tham khảo | Cục bộ. Mặc định 3.500, 5%, cọc 50%, ship 0. Test đổi giá chỉ trên DB tạm. Báo giá cũ trả 409, đơn cũ giữ giá cũ. Dữ liệu tỷ giá tham khảo thử bằng mock, chưa kiểm nguồn trực tuyến trong ngày. | P53,70, [referenceRate.test.js](../backend/test/referenceRate.test.js), [cấu hình](evidence/settings.png) |
| Giỏ, hồ sơ và đặt đơn | Cục bộ. `/#cart` bắt tên, số điện thoại, địa chỉ. Sao chép Zalo. Chặn số sai, chốt lại cùng giỏ không tạo đơn kép. | B8, P44–46, [thử thủ công](evidence/manual.txt) |
| Trả đủ, cọc và vận chuyển | Cục bộ. Phí thử 12.000 + 8.000 chỉ cộng một lần. Hai món 239.765 → cọc 119.883, còn 119.882. Một món 129.883 → sàn thử 90.000, còn 39.883. | B16, P53,70, [giỏ](evidence/deposit.png), [đơn](evidence/timeline.png) |
| Tiền mặt, VietQR và ví | Cục bộ. Trả sau → gửi biên nhận → shop xác nhận. Ẩn trả sau khi tắt. Kiểm tra QR chứa số tiền, mã đơn và nội dung. Khách báo chuyển chưa ghi thu. Ví trừ trực tiếp, kiểm tra giao dịch trùng và hoàn về ví. | B5,8,11–13,16, P35–38,47–48 |
| Đơn hàng, trạng thái | Cục bộ. `/#orders` → mã đơn. Xác nhận cọc dựa trên tiền đã thu, kho chỉ đánh dấu sau khi shop cập nhật. Không suy đoán vị trí hay ngày giao. | B10,16, P70, [timeline](evidence/timeline.png) |
| Kiểm hàng, QR, bảo hành | Cục bộ. Tải PNG, giải mã bằng ZXing, mở lại đúng phiên. Thiếu lý do, thiếu ảnh và ảnh hỏng trả 400. Gửi ảnh hợp lệ, shop thấy minh chứng. Kiểm mốc 15 ngày. Chưa thử camera thật/domain công khai. | B9–11, P48,80, [kiểm tra quyền](../backend/test/integrity.test.js) |
| Trả hàng, hoàn tiền | Cục bộ. `/#admin?tab=claims` duyệt báo cáo, trả theo dòng lỗi, kiểm giới hạn và số dư ví sau hoàn. Hoàn ngân hàng vẫn do shop thực hiện và xác minh. | B11, P35–37,48 |
| Chat | Cục bộ. `/#chat` và `/#admin?tab=chat`, gửi, trả lời, hạn khách một giờ, phân trang, gộp tài khoản. | B17, P75–78, [tin hai chiều](evidence/manual.txt) |
| Admin | Cục bộ. `/admin` kiểm quyền trước khi vào dashboard. Khách nhận 403, gõ hash bị điều hướng. Thử API riêng, nhập/sửa món, danh mục, đổi trạng thái đơn, cấu hình. Vẫn dùng cùng mã giao diện, phân quyền trên server. | B2,6, P42,53, [ảnh](evidence/settings.png) |
| AI | Một phần. Ô khóa che, không trả khóa qua API, URL có danh sách cho phép, bật/tắt tác vụ, khi thiếu cấu hình trả 409. Kiểm kết nối thành công bằng mock. Chưa có bằng chứng model thật viết mô tả hay dịch ảnh. | B5, P54,71, [AI](../backend/src/routes/ai.js) |
| Triển khai, Muse, tổng hợp shipment | Ngoài lần thử. Không truy cập Muse, không dựng cầu nối, không triển khai. Tổng hợp xuyên đơn được hoãn theo yêu cầu. | [README](../README.md) |

## Quyết định trước khi vận hành

- Duyệt nhà cung cấp dữ liệu, quyền dùng nội dung, tài khoản thử 1688 và máy Chrome cho phép nạp extension. Kiểm tra bảng giá theo SKU, số lượng tối thiểu và selector trên trang thật. Bảng giá theo mẫu đã thử bằng nhập tay. Chưa kiểm chứng tự động lấy bảng giá từ trang thật. Không tự mua bên nguồn.
- Xác nhận tỷ giá, phí, cọc, sàn mua hộ (tạm 0), phí hai chặng, quy tắc làm tròn, xử lý thiếu cọc, hoàn phí vận chuyển và mức hoàn. Cọc hiện là mức đề nghị, vẫn hỗ trợ thanh toán từng phần. Shop kiểm tra trước khi mua.
- Chốt tài khoản nhận, quy trình đối soát, cấp số dư ví, dịch vụ xác thực, nhà cung cấp AI và chính sách dữ liệu. Thay đổi AI từ màn hình chỉ nằm trong bộ nhớ của một tiến trình. Tác vụ ảnh trả bản dịch chữ, chưa tạo ảnh mới.
- Chọn hosting, PostgreSQL, HTTPS, tên miền, phân quyền vận hành, giới hạn tốc độ, thời hạn lưu ảnh và sao lưu. Ảnh minh chứng nằm trong JSON PostgreSQL, cần đánh giá dung lượng trước lưu lượng lớn. Không dùng seed, demo hoặc token thử trong môi trường thật.

[Danh sách file đã sửa và thêm](evidence/files.txt)
