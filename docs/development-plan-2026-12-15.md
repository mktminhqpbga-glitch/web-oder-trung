# Kế hoạch phát triển toàn diện — 15/12/2026

## Hiện trạng trước thay đổi

Repo tại `4ac5e9d` có ba phần độc lập `database/`, `backend/`, `crawler-tool/`. Express phục vụ duy nhất `backend/public/index.html` với CSS/JS và cấu hình endpoints nhúng. Database có danh mục, quyền link khách, giỏ, snapshot đơn, chuyển khoản, thực thu, QR, bảo hành, trả/hoàn, chat và bản nháp. Có 30 tests/subtests ở lượt kiểm thử gần nhất và báo cáo đối chiếu backend ngày 11/12.

Sẵn sàng: luồng cookie 30 ngày, xác thực liên kết tài khoản bằng token server, kiểm soát Admin, chống chốt/thu/hoàn trùng, chuyển khoản 12 giờ, bảo hành 360 giờ, chat khách 1 giờ cố định và merge tài khoản, đối chiếu sổ tiền, cảnh báo OCR và giới hạn Việt hóa >2 lần.

Thiếu khi vận hành: form tài khoản còn kỹ thuật; chưa có đăng ký/đăng nhập mật khẩu và logout có thu hồi phiên; chưa quản lý cân nặng/phí nội địa/phí phát sinh; chưa có lịch sử đơn và hàng việc Admin tập trung; giao diện chưa giải thích đầy đủ giá hàng/phí/dòng thời gian. Crawler và AI có fallback; ngân hàng đối soát thủ công. Chưa có email xác minh/khôi phục mật khẩu, SMS/Zalo gửi tự động, kết nối ngân hàng, backup tự động và theo dõi lỗi tập trung.

## Thứ tự triển khai trong lượt này

1. Tài khoản khách: đăng ký/đăng nhập bằng mật khẩu băm scrypt, giới hạn thử đăng nhập, logout thu hồi phiên, gộp chat/giỏ/quyền link/hồ sơ và đơn khách trong giao dịch. Giữ API liên kết token hiện có.
2. Báo phí: Admin lập báo phí cân nặng, phí nội địa CNY, vận chuyển theo kg và phí khác có lý do. Chỉ sau khi khách xác nhận mới tăng tổng đơn. Không thay QR đang mở; không sửa giá/tỷ giá/phí dịch vụ đã chốt. Đối chiếu thêm sổ phí, chống chấp nhận trùng.
3. Lịch sử và vận hành: sự kiện đơn ghi cùng giao dịch với nghiệp vụ, API timeline đúng chủ, bảng việc Admin cho chuyển khoản chờ, trả hàng, kiểm hàng và chat.
4. Một file giao diện: giữ phong cách cửa hàng hiện có, rõ tổng giá/phí, trạng thái tiếng Việt, thêm tài khoản tự phục vụ, timeline và báo phí ở đơn, bảng vận hành Admin. Tất cả endpoints ở đầu script.
5. Kiểm thử memory/PostgreSQL, kiểm thử trình duyệt desktop/mobile, schema/seed lặp lại và tài liệu/bản đồ liên kết.

## Quy tắc và giới hạn

Phí phát sinh cần khách xác nhận; không đổi tổng đơn trong khi có lượt chuyển khoản đang mở, đơn đã hoàn tiền hoặc đã giao/hủy. Giá trị VND nguyên, CNY hai chữ số, kg ba chữ số; tổng trong phạm vi schema. Hoàn theo dòng hàng dựa trên tiền hàng/phí dịch vụ gốc, không tự hoàn phí vận chuyển phát sinh. Dịch vụ bên ngoài chỉ được coi sẵn sàng khi đã cấu hình và kiểm thử riêng.

Giữ nguyên crawler, các service vòng lặp Việt hóa và giới hạn `MAX_RETRIES_EXCEEDED`; không tạo thêm file frontend. Báo cáo cuối bổ sung kết quả và các việc cần triển khai ngoài phạm vi cấu hình hiện tại.
