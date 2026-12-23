# MooZ PHP 1.8.5 · Kiểm thử luồng

Mốc gốc là 1.8.3 tại b936b0d1fee7, tích hợp giao diện 1.8.4 tại 40db086. Dùng PHP 8.4, kho JSON cài mới, Chromium qua Playwright, dữ liệu giả và phiên tách biệt. Không thu tiền hay tạo đơn trên hosting. Điện thoại được mô phỏng bằng Chromium 390 × 844 có cảm ứng. Không kiểm tra thiết bị vật lý, Safari, MySQL hoặc tải đồng thời trên hosting.

## Điểm nối với giao diện

- Giữ nguyên hàm, route, trường POST, tên khóa, cấu trúc DB và cách tính tiền. Giữ nguyên CSS, JS và HTML. Chuyển nguyên hàm internalDisplayItem từ views.php sang modules/supplier.php để actions.php và available dùng chung trước khi dựng trang. Hai nhãn phiên bản cài đặt trong app.php theo phiên bản mới.
- Trong modules/operations.php, gửi giá riêng mới cho cùng yêu cầu làm hết hạn quyền mua theo giá riêng trước đó của đúng khách. Giỏ cũ vẫn hiện món ngừng bán. Khách bỏ món và thêm lại từ BG mới. Bản ghi đơn đã chốt giữ nguyên. Khi chốt, máy chủ đọc quyền mua trong giao dịch.
- Trong modules/forms.php, tìm báo giá ưu tiên tiêu đề rồi tên shop và mô tả công khai, kể cả thẻ như #cotton. Không thêm trường tags. Link mobile được đối chiếu theo sàn và mã hàng do listingIdentity nhận diện. Kết quả chỉ lấy sản phẩm đang bán công khai. Không tự cấp quyền mua riêng bằng link.
- Trong modules/supplier.php, tiêu đề có nhãn TEST, demo hoặc placeholder bị chặn khi đăng bán, gửi giá, thêm giỏ và chốt đơn. Banner có nhãn mẫu đánh số như TEST 02 cũng bị chặn. Không tự xóa dữ liệu đã lưu hoặc lọc mọi câu có chứa từ test. Hai bộ test 171 và 172 dùng tiêu đề hợp lệ và tắt việc tự tải lại trang chủ trong ca kiểm tra tải lại thủ công.

## Kết quả quan sát

| Luồng | Thao tác và kết quả | Bằng chứng |
|---|---|---|
| Sản phẩm, nội dung | Mở danh mục, kiểm tra tên hàng. Xuất bản, xem và hoàn tác thông báo, giữ logo và lịch sử riêng của bốn mục. | php_flow185, php_sections175 |
| Dán link và báo giá | Hai tài khoản gửi cùng URL. Chỉ đúng người nhận xem được giá riêng. Thay giá từ 2 xuống 1 CNY làm yêu cầu chốt cũ bị chặn, số đơn vẫn bằng 0. | php_flow185 |
| Tìm kiếm P0 | Tìm tên không dấu, shop, thẻ, URL gốc và link mobile. Mỗi lần chỉ ra một sản phẩm công khai, đủ nơi gửi, MOQ và ship nội địa tham khảo. | php_flow185, php_release171 |
| Giỏ và tiền | MOQ 3 chặn thêm 1. Bỏ món hết hiệu lực. 3 × 1 CNY × 3.500 = 10.500 ₫, phí 5% = 525 ₫, tổng 11.025 ₫. Cọc 50% làm tròn lên 5.513 ₫, còn 5.512 ₫. Trả sau 0 ₫ lúc chốt, trả đủ 11.025 ₫. Giữ cọc tối thiểu mặc định 0. | [Giỏ 390](checkout-390.png) |
| Tạo đơn | Cập nhật số lượng 3 → 4 → 3. Đổi lựa chọn không gửi POST. Mỗi lần chốt gửi một POST. Phát lại cùng dữ liệu vẫn chỉ có lần lượt 1, 2, 3 đơn. QR đối chiếu không thực hiện chuyển khoản. | [Đơn 390](orders-390.png) |
| Admin và theo dõi | Chỉnh phí, từ chối lệnh tiến bước dùng revision cũ, ghi cọc, hủy, mở lại, từ chối, mở lại, ghi đủ. Admin chuyển từng bước. Khách và Admin cùng thấy Đã đặt → Xác nhận đơn hoặc cọc → Shop đã đặt → Hàng về kho → Đang giao → Đã giao. Hết nút tiến ở bước cuối. | [Admin 390](manage-390.png) |
| Riêng tư | Tài khoản B không thấy đơn A qua mã trực tiếp hoặc trang Admin, không thấy chat, liên hệ hay chi tiết giá riêng, không thêm được món riêng. A không thấy ghi chú nội bộ. | php_flow185 |
| Ảnh | Dữ liệu 1.8.2 có 0/16 ảnh. Nâng cấp khớp 12 ảnh công khai, Admin bổ sung 4 ảnh theo mã. So từng byte ảnh giải mã cho 16/16 ở cả hai vai trò, không cấp giá. Kiểm tra 390 và 1366 px. | [BG-16 khách](bg16-buyer-390.png) · [BG-16 Admin](bg16-admin-390.png) |
| TEST | Quét seed, nội dung hiện và thuộc tính, kiểm tra chặn tên hàng mẫu, chặn xuất bản banner đánh số, chặn thêm 4 sản phẩm nội bộ và gửi lại biểu mẫu cũ. [Giỏ cũ](old-cart-390.png) | php_ui184, php_release183, php_supplier |
| Mobile | Thao tác chạm mở menu, tìm kiếm, đặt ngay, trả đủ, chốt, mở chi tiết. Kiểm tra không tràn ngang ở các màn hình đã chụp. | php_release171, php_flow185 |
| Nâng cấp | Giải nén 1.8.5 lên 1.8.4 giữ nguyên từng byte JSON và cấu hình, còn link khách và đơn. Thử nguồn cập nhật cục bộ, từ chối khách, thiếu CSRF, tệp sai và bản cũ. Cài bản thử 1.8.6 rồi quay lại 1.8.5. 1.8.6 chỉ là dữ liệu kiểm thử. | php_upgrade185, php_updates |
| Đóng gói | Kiểm tra cú pháp toàn bộ PHP trong ZIP, CRC và đối chiếu nội dung cùng SHA-256 cho 13/13 tệp feed. | [Nhật ký](results.txt) |

## Chạy lại

Từ thư mục gốc với php8.4, curl, PDO SQLite, Chromium tại /usr/bin/chromium và Playwright Python, chạy lần lượt để tránh tranh chấp tài nguyên.

```sh
php8.4 tests/php_supplier.php
for test in php_upgrade185 php_ui184 php_flow185 php_release171 php_release172 php_sections175 php_release183
do
    python tests/$test.py MooZ-InfinityFree.zip /tmp/$test || exit 1
done
```

Ca nâng cấp cần lịch sử Git chứa 0e85e7b, b936b0d và 40db086. Bằng chứng dùng dữ liệu giả. Không tìm thấy mã MZF68922F4E806129C trong bản nguồn gốc. Proxy trả 403 khi kết nối mooz.gt.tc nên chưa xác nhận phiên bản đang chạy, đơn đó, dữ liệu BG thật hoặc cập nhật trực tiếp trên hosting.
