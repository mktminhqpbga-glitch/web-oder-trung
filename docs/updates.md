# Cập nhật MooZ từ trang quản trị

Sau lần cài đầu tiên, mở **Admin → Tải cập nhật → Kiểm tra phiên bản** tại `/#admin?tab=updates`. Trang chỉ liên hệ GitHub khi bấm kiểm tra. Mã rút gọn là 12 ký tự đầu của commit. Hãy kiểm tra nội dung thay đổi trước khi cài.

## Nguồn mã

Đưa mã đã kiểm tra lên nhánh phát hành của [repo gốc](https://github.com/mktminhqpbga-glitch/web-oder-trung) trước lần kiểm tra đầu. Đặt biến máy chủ `MOOZ_BRANCH` theo tên nhánh (mặc định `main`). Bảo vệ nhánh, hạn chế người được ghi và chạy kiểm thử trước khi hợp nhất. Web lấy commit đầu nhánh, không kiểm tra chất lượng hay thứ tự phiên bản. Nếu nhánh cũ hơn bản đang chạy thì cài có thể làm lùi mã.

**Tải mã nguồn ZIP** mở GitHub, chốt theo đúng commit đã xem. Repo riêng cần `MOOZ_GITHUB_READ_TOKEN` có quyền đọc Contents ở máy chủ và tài khoản có quyền truy cập GitHub ở trình duyệt để tải. Với hosting tự quản có thể đặt `MOOZ_COMMIT` bằng SHA 40 ký tự của bản đang chạy. ZIP không gồm dữ liệu vận hành. Không ghi đè thư mục đang chạy hoặc file cấu hình bí mật.

## Cài trực tiếp với Render

1. Tạo Web Service kiểu Node từ đúng repo và nhánh trên. Chọn Node 22 trở lên, thư mục gốc repo, Build Command `npm ci --prefix backend`, Start Command `npm start --prefix backend`, Health Check Path `/health`. Tắt Auto-Deploy để chủ động bấm cài. Render cấp `RENDER=true`, `PORT`, `RENDER_SERVICE_ID`, `RENDER_GIT_COMMIT`. Để trống BACKEND_PORT trên Render.
2. Hoàn tất [cấu hình vận hành](../README.md) gồm PostgreSQL bền vững, schema, cookie bảo mật, HTTPS, tài khoản quản trị và dịch vụ crawler. Không dùng demo. Dùng một instance cho chức năng này vì khóa chống bấm lặp nằm trong bộ nhớ. Sao lưu DB và kiểm tra phục hồi trên staging.
3. Trong phần Environment của hosting đặt `MOOZ_UPDATES=render` và `MOOZ_RENDER_KEY` bằng API key của tài khoản giới hạn trong phạm vi cần thiết. Giữ khóa trong kho bí mật. Mọi quản trị viên có quyền cài khi bật. Tắt bằng cách bỏ biến MOOZ_UPDATES và khởi động lại. Không đưa khóa vào repo hoặc trang web.
4. Thử trên staging. Chọn **Cài bản mới**, kiểm tra mã và xác nhận. Hosting nhận yêu cầu xây dựng lại đúng commit. Sau vài phút tải lại trang rồi kiểm tra phiên bản. Chỉ coi là thành công khi mã đang chạy trùng mã đã chọn, Render báo live và kiểm tra mua hàng thử đạt. Nếu mất kết nối, kiểm tra lịch sử Render trước khi gửi lại.
5. **Quay lại** yêu cầu Render build lại commit gần nhất đã ngừng phục vụ (deactivated) khác bản hiện tại trong 20 lượt gần đây. Nếu trang quản trị không mở được, dùng Render Dashboard để khôi phục. Luôn giữ quyền vào hosting dự phòng.

Chỉ cập nhật dịch vụ web Node. Crawler riêng, extension, biến môi trường, thay đổi schema và khôi phục DB phải xử lý riêng. Thiết lập AI trong bộ nhớ mất khi khởi động lại. Không dùng cập nhật một nút nếu migration chưa tương thích hai chiều. Hosting khác cần tích hợp API riêng để cài trực tiếp.

## Bằng chứng cục bộ

[Ảnh giao diện](evidence/updates.png) · [Kiểm thử API và dịch vụ](evidence/updates-postgres.txt) · [Chromium](evidence/updates-browser.txt) · [Mã kiểm thử](../backend/test/updates.test.js)

GitHub và Render được giả lập. Chưa thử trên hosting thật, chưa tải ZIP từ repo riêng và chưa triển khai bản nào.
