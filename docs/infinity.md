# MooZ PHP 1.1.0 · SQLite hoặc MySQL

Gói [MooZ-InfinityFree.zip](../MooZ-InfinityFree.zip) chạy riêng bằng PHP 8.1+ 64-bit, HTTPS và PDO SQLite hoặc PDO MySQL với InnoDB. Không cần Node hay Composer. Đã thử cục bộ trên PHP 8.4 và MariaDB 11.8. Chưa xác nhận trực tiếp trên InfinityFree. Dùng site thử và database mới. Không nhập đơn, mật khẩu hay dữ liệu thật khi thử.

## Cài SQLite không cần MySQL

Sao lưu trước. Giải nén gói đầy đủ vào htdocs của tên miền, giữ nguyên config.php nếu có. Không để index.html cũ được ưu tiên hơn index.php. Mở [cài đặt SQLite](https://mooz.gt.tc/install/?db=sqlite). Nếu đã có config.php, hệ thống tiếp tục dùng cấu hình cũ. Bản này không tự chuyển dữ liệu.

Đối với cài mới, tạo file xác minh trống đúng tên đang hiện trong htdocs nếu chưa có. Chỉ nhập tên quản trị, mật khẩu riêng 12–72 byte rồi bấm **Cài đặt MooZ**. Đăng nhập tại /admin/. Tài khoản quản trị không phải tài khoản khách.

SQLite yêu cầu PDO SQLite và quyền tạo thư mục riêng .mooz-private bên cạnh htdocs, ngoài vùng web công khai. Mỗi thư mục cha chỉ dùng cho một cửa hàng. Không đưa dữ liệu này vào htdocs. Khi sao lưu, tạm dừng ghi rồi sao lưu cả thư mục riêng và config.php. Không xóa hoặc ghi đè các file đó khi cập nhật. Nếu nhà cung cấp chặn, dùng MySQL hoặc hosting hỗ trợ SQLite. Chưa kiểm chứng quyền trên InfinityFree thật.

[Log thử nghiệm SQLite và MySQL](evidence/storage.txt). Chạy tests/infinity.py sqlite php và tests/sqlite_limits.py php bằng Python có Playwright.

## Cài MySQL trong trình duyệt

1. Trong bảng điều khiển hosting, chọn đúng tên miền, bật HTTPS. Tạo database trống ở **MySQL Databases**. Ghi lại MySQL Hostname, Database Name, Username và mật khẩu database trong nơi riêng tư. Không gửi vào chat.
2. Sao lưu thư mục web và database trước khi đổi. Tốt nhất dùng thư mục gốc sạch. Chuyển mã nguồn cũ, các file ZIP, SQL, file cấu hình và bản sao ra ngoài vùng công khai. Đặc biệt tránh giữ index.html cũ. Nếu đã có .htaccess, sao lưu và gộp quy tắc DirectoryIndex thay vì ghi đè tùy tiện.
3. Tải riêng **MooZ-InfinityFree.zip**. Dùng **Upload & Unzip** vào htdocs của đúng tên miền. Phải có htdocs/index.php, admin/index.php, install/index.php, hero.webp và shop.css. Không giải nén toàn bộ repo. Nếu hosting báo 500 do cấm DirectoryIndex, dùng cấu hình mặc định của host với index.php duy nhất ở gốc và kiểm tra log.
4. Mở [trình cài MySQL](https://mooz.gt.tc/install/?db=mysql). Giữ nguyên cửa sổ. Dùng File Manager → htdocs → New File, tạo file **trống** đúng tên owner-…txt hiển thị. Tên gắn với phiên trình duyệt. Không tạo file theo tên người khác gửi. Trình cài kiểm tra quyền sở hữu, tạo bảng mz_ và ghi config.php, sau đó xóa file xác minh. Nếu còn file xác minh, bỏ file đó sau khi cài.
5. Điền thông tin database và tự tạo tên quản trị 4–32 ký tự không dấu, mật khẩu riêng 12–72 byte. Bấm **Cài đặt MooZ**. Đăng nhập [quản trị](https://mooz.gt.tc/admin/) → **Sản phẩm** → nhập tên, giá CNY, mẫu cách nhau bằng dấu phẩy, URL ảnh HTTPS tùy chọn, chọn đăng bán và lưu. Shop mới không có sản phẩm giả.
6. Ở cửa sổ riêng, mở [trang chủ](https://mooz.gt.tc/), chọn hàng và chốt thử. Đơn khách chưa đăng ký gắn với phiên trình duyệt. Đăng ký trong phiên đó để giữ lịch sử. Shop vào Đơn hàng để cập nhật trạng thái. Liên kết khách gửi được xử lý thủ công trong **Link khách → Nhập tay**, giữ nguyên URL để khách tra lại.
7. [Cập nhật](https://mooz.gt.tc/admin/updates/) cung cấp link tải thủ công. Sao lưu MySQL và config.php riêng tư trước khi thay mã, giữ nguyên config.php, kiểm tra hướng dẫn nâng schema từng phiên bản. Không xóa config.php để cài lại, không gửi nội dung file này cho ai.

## Phạm vi

Bản này độc lập với bản Node/PostgreSQL. Không tự chuyển dữ liệu giữa hai bản. Có tài khoản, sản phẩm, phân loại cùng giá, giỏ theo phiên, đơn trả sau, tính mức cọc dự kiến, trạng thái giao hàng, tin nhắn tải lại thủ công và cấu hình giá. Mức cọc không chứng minh đã thu tiền. Tỷ giá 3.500, phí 5%, cọc 50%, phí hai chặng 0 là giá trị tạm. Chưa có thanh toán QR/ví, xác nhận thu, hoàn tiền, kiểm hàng QR, AI, trích xuất tự động, nhập JSON extension, bảng giá sỉ hay tự cài cập nhật. Chưa dùng để vận hành thật.

## Kiểm thử

Tạo gói bằng `python3 hosting/package_php.py`. Chạy `python3 tests/infinity.py /đường/dẫn/socket-mariadb-thử php` với Playwright và Chromium ở /usr/bin/chromium, MariaDB thử cục bộ hỗ trợ đăng nhập socket bằng user hệ điều hành, được tạo database. Test giải nén ZIP vào thư mục tạm, tạo và dọn database ngẫu nhiên riêng. [Log](evidence/php.txt) · [Trang chủ](evidence/php-mobile.png) · [Quản trị](evidence/php-admin.png).

## Chẩn đoán lỗi cài đặt

Chỉ áp dụng cho bản 1.0.0 cũ, không dùng gói sửa riêng với 1.1.0. Nếu bản cài cũ báo lỗi chung, sao lưu index.php ở gốc, giải nén [gói sửa trình cài](../MooZ-Fix-Install.zip) vào htdocs. Gói chỉ thay htdocs/index.php. Không thay admin/index.php hay install/index.php. Giữ nguyên config.php nếu có. Mở lại /install/ trong cùng trình duyệt, xác minh tên file trống đang hiển thị. Bấm **Kiểm tra MySQL** trước khi điền tài khoản quản trị. Kiểm tra thành công không đảm bảo quyền tạo bảng hay ghi file. Nếu lỗi chỉ gửi tên bước và mã số, không chia sẻ thông tin đăng nhập. [Log thử nghiệm](evidence/php-install.txt)
