# Kiểm thử MooZ PHP 1.8.0

Bản gốc 8546140f260e. Đối chiếu 20 nhóm mã với [mooz-test 0ce8aaa](https://github.com/mktminhqpbga-glitch/mooz-test/tree/0ce8aaa834116960b36262a34bf487dfbd2f4eac). Dùng dữ liệu kiểm thử trong thư mục tạm và database riêng. Không có dữ liệu từ hosting hoặc điện thoại thật.

| Phạm vi | Đạt | Lỗi | Bỏ qua |
|---|---:|---:|---:|
| Backend Node 24, PostgreSQL 17 và Chromium | 128 | 0 | 0 |
| MCP | 28 | 0 | 0 |
| Kịch bản PHP, nâng cấp và đối chiếu | 22 | 0 | 0 |

[Nhật ký và mã thoát](results.txt) · [Số đo 72 màn hình](metrics.json). Kịch bản PHP được đếm theo lệnh, không cộng lần chạy lại hoặc số câu lệnh kiểm tra. Trong 22 kịch bản có 1 lệnh đối chiếu vị trí mã nguồn. Kiểm tra PostgreSQL dùng biến môi trường và schema/seed theo CI trên database riêng. Bài thử mua hàng Node cũ chờ liên kết nguồn ở cả hai vai trò. Bản mới kiểm tra liên kết của Admin và xác minh khách không thấy liên kết.

## Bằng chứng giao diện

| Luồng | Bằng chứng |
|---|---|
| BG-16 | [Admin](bg16-390.png) · [Khách](quote-390.png) · [Trả sau 7.350 ₫](later-390.png) |
| Sản phẩm | [Thẻ 390px](cards-390.png) · [Thẻ 1920px](cards-1920.png) · [Admin 1440px](editor-1440.png) |
| Gợi ý và ảnh AI | [Admin 390px với phản hồi thử](ai-390.png) |

Chromium mô phỏng cảm ứng 390 × 844. Kiểm tra 79 lượt nút hiện trên 18 trang về nhãn, biểu mẫu hoặc trình xử lý nhấp. Truy vấn 25 đích liên kết nội bộ Admin và 22 đích khách. Các bài chức năng riêng thực hiện đặt hàng, quản trị, thay ảnh, dịch, nhắn tin và cập nhật. Chưa có bằng chứng nhấp mọi nút với mọi trạng thái hoặc kiểm tra liên kết bên ngoài. 36 màn hình 390px và 36 màn hình 1920px không phát hiện tràn ngang, ảnh hỏng, nút nhỏ, cắt nội dung hoặc chữ quá nhỏ theo ngưỡng của php_visual.py.

Ảnh BG-16 trong phép thử là workflow/assets/fashion.jpg của kho tham chiếu. Kiểm tra từng byte trên thẻ và giỏ hàng, kiểm tra ảnh ở chi tiết và quyền riêng tư BG-17. Giá 1 CNY × 3.500 × 1,05 × 2 = 7.350 ₫. Ship tham khảo 2,50 CNY = 8.750 ₫ chưa cộng vào giá. Mã đơn ảnh chụp do phiên thử tạo. Không có ảnh hoặc toàn bộ dữ liệu của đơn MZF4BB8822042B7A0B.

Kiểm tra OpenAI dùng HTTP cục bộ trong bản giải nén tạm thời. Có kiểm tra thiếu khóa, CSRF, khóa bị từ chối, dữ liệu dịch, ba chỉ dẫn sửa ảnh, nén và lưu WebP. Chưa đo độ chính xác bản dịch hay chất lượng chỉnh ảnh thật. Cần thử với khóa của shop và ảnh có quyền sử dụng trước khi đăng.

## Chạy lại

Dùng PHP 8.4 với cURL, PDO SQLite/MySQL, Playwright Python và Chromium. Đặt mooz-test tại ../mooz-test ở commit trên. Từ thư mục gốc chạy các lệnh sau trên máy phát triển riêng.

```bash
set -e
git show bb13b19:MooZ-InfinityFree.zip > /tmp/mooz140.zip
git show 021e237:MooZ-InfinityFree.zip > /tmp/mooz174.zip
python tests/compare_mooz.py ../mooz-test
python tests/sqlite_limits.py php8.4
python tests/php_migrate175.py /tmp/mooz174.zip MooZ-InfinityFree.zip
for name in php_cards175 php_header php_sections175 php_visual php_release170 php_release171 php_release172 php_release173 php_release174 php_release176 php_release180; do
  mkdir -p "/tmp/$name"
  python "tests/$name.py" MooZ-InfinityFree.zip "/tmp/$name" ../mooz-test
done
python tests/php_release176.py MooZ-InfinityFree.zip /tmp/mooz-touch ../mooz-test --touch
python tests/php_touch.py
python tests/infinity.py json php8.4
python tests/infinity.py sqlite php8.4
python tests/infinity.py upgrade php8.4 /tmp/mooz140.zip
python tests/infinity.py unsafe php8.4
python tests/infinity.py guard "$APACHE_BIN" "$APACHE_MODULES"
python tests/infinity.py "$DISPOSABLE_MARIADB_SOCKET" php8.4
```

Apache dùng mod_php 8.4, MariaDB 11.8 chỉ mở socket thử cục bộ. Kịch bản upgrade gọi php_updates.py để kiểm tra cài, khôi phục và giữ nguyên dữ liệu. Đã kiểm tra SHA-256 và nội dung của cả 13 tệp trong nguồn cập nhật so với ZIP.

SHA-256 của MooZ-InfinityFree.zip là `effe93e2d49e3b73a154ce278a434bc214647870768486585d66f6d0b1b44ac6`.
