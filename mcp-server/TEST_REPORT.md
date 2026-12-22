# Kết quả kiểm thử MCP

Môi trường xác minh: Node.js **24.22.3**, PostgreSQL **16.16**, SDK MCP **1.32.2**, Zod **4.6.7**. Dùng database thử riêng; crawler/AI là fixture và không có giao dịch ngân hàng thật.

| Bộ kiểm thử | Kết quả |
| --- | --- |
| MCP protocol, policy và tích hợp backend memory/PostgreSQL | **28/28 đạt**, không bỏ qua |
| Hồi quy backend/API/store/giao dịch và trình duyệt desktop/mobile | **118/118 đạt**, không bỏ qua |
| Cú pháp toàn bộ `mcp-server/src/*.js` | Đạt |
| `npm audit --omit=dev` trong `mcp-server/` | **0** lỗ hổng được báo ở lần kiểm tra |
| `schema.sql` + `seed.sql` trên 5 DB PostgreSQL độc lập, chạy mỗi file hai lần | Đạt |

Các ca MCP đã xác minh:

- Official SDK Client khám phá đủ **47 tools / 4 resources**, đọc từng resource; tiến trình stdio thật khởi tạo/gọi tool với stdout chỉ chứa protocol.
- Thiếu/sai ID, số tiền âm, trường lạ, đường dẫn chèn, URL/config không hợp lệ bị chặn. Không có auth/sai role/cookie khách không được dùng API Admin; đăng nhập email/password thật qua backend PostgreSQL thành công.
- Chỉ đọc chặn ghi thật; preview không gửi lệnh ghi nghiệp vụ. Chế độ tiền disabled/direct/approval thực thi phía server. File cookie cần riêng tư, không theo symlink; file env chỉ định nhưng thiếu làm tiến trình dừng.
- CLI người vận hành thật duyệt qua stdin. Quyết định bị sửa/từ chối/hết hạn, thay tham số hoặc snapshot tiền đổi đều bị chặn. Hai lệnh tranh cùng approval chỉ một lệnh ghi được.
- Redirect không chuyển credential sang URL khác; JSON lỗi và mất phản hồi ghi trả lỗi rõ, không retry. Audit trước ghi lỗi chặn API; secret không xuất hiện trong phản hồi/audit.
- Memory **và** PostgreSQL: tạo/sửa danh mục, liên hệ; nhập/tìm/ẩn/bật sản phẩm; sản phẩm ẩn không thêm giỏ được; tắt khách dán link vẫn giữ danh mục Admin. Phân biệt cảnh báo ảnh `contains_chinese` với `needs_review`.
- Memory **và** PostgreSQL: queue/process/reset một draft; lần xử lý thứ ba vẫn trả `MAX_RETRIES_EXCEEDED`, không thay quy tắc lõi.
- Memory **và** PostgreSQL: lượt chuyển đúng **12h**; khách báo chuyển vẫn có `paid_amount_vnd=0`; duyệt/ghi receipt một lần; số tiền lệch bị chặn; hủy intent, xác nhận payment manual pending, báo/hủy phí qua API chuẩn.
- Memory **và** PostgreSQL: cập nhật giao hàng, đọc QR, lưu báo cáo lỗi, kích hoạt bảo hành đúng **360h** và kích hoạt lại giữ mốc; review/report/return liên kết đúng; hoàn vượt hoặc bank/manual chưa xác nhận hoàn ngoài hệ thống bị chặn; hoàn ví cộng lại đúng tài khoản đã trả. Đối soát vẫn `consistent:true` sau thu/hoàn/phí.
- Memory **và** PostgreSQL: Admin xem/trả lời chat; gửi lại `client_message_id` không thêm tin trùng; chat khách giữ nguyên hạn **1h** từ đầu.
- Memory **và** PostgreSQL: AI banner chạy dạng job, thiếu gateway trả fallback; áp dụng mặc định nháp; sửa/xóa/đổi thứ tự theo version; version cũ bị chặn và nháp không lọt ra banner công khai.

CI đã bổ sung cài gói MCP và chạy suite với `MCP_TEST_DATABASE_URL` tới database `mcp` tách khỏi các suite backend. Lệnh tái hiện và giới hạn vận hành nằm trong [README MCP](README.md#kiểm-thử).

So sánh SHA-256 với manifest trước khi bắt đầu xác nhận toàn bộ file backend/database/crawler/giao diện hiện có giữ nguyên. Ngoài gói MCP, chỉ bổ sung liên kết trong `README.md` và bước kiểm thử tại `.github/workflows/ci.yml`. [Bản đồ liên kết đầy đủ](README.md#bản-đồ-liên-kết) chỉ rõ tool → API → service/store → bảng dữ liệu.

Phạm vi kết quả: các thao tác mẫu chạy trên dữ liệu thử và API thật của backend, không chứng nhận kết nối nhà cung cấp AI/ngân hàng bên ngoài hay triển khai MCP vào ứng dụng của người dùng. Cần cấu hình địa chỉ API và credential Admin thật trước khi sử dụng vận hành.
