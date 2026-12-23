# MooZ PHP 1.8.3 · Ảnh báo giá

[Hướng dẫn và phạm vi](../../infinity.md) · [Nhật ký](results.txt) · [Số đo bố cục](metrics.json)

## Kết quả trên bản cài độc lập

| Giai đoạn | Ảnh hiện ở khách |
|---|---|
| 1.8.2 với 16 yêu cầu chờ | 0/16 |
| 1.8.3 sau nâng cấp, chưa bổ sung tệp | 12/16 |
| Sau khi Admin bổ sung bốn ảnh đúng mã | 16/16 |

Đối chiếu từng tệp ảnh đã giải mã ở cả hai vai trò. Không phát sinh giá hay quyền mua. Bốn ảnh sản phẩm từ kho mã được dùng lặp cho các yêu cầu thử. Ba URL di động có tham số theo dõi cho mỗi mã hàng tạo 12 yêu cầu có sản phẩm công khai tương ứng. Bốn URL còn lại không có nguồn ảnh công khai khớp, gồm BG-16. Kiểm tra tải tệp riêng trong Admin và xác nhận tab khách đang chờ nhận được ảnh mới mà không tải lại trang.

| Ảnh chụp Chromium | Desktop | Mobile |
|---|---|---|
| BG-16 khách | [1366px](bg16-buyer-1366.png) | [390px](bg16-buyer-390.png) |
| BG-16 Admin | [1366px](bg16-admin-1366.png) | [390px](bg16-admin-390.png) |
| 16 yêu cầu khách | [1366px](quotes-buyer-1366.png) | [390px](quotes-buyer-390.png) |
| 16 yêu cầu Admin | [1366px](quotes-admin-1366.png) | [390px](quotes-admin-390.png) |
| Sản phẩm sau loại nhãn mẫu | [1366px](cards-1366.png) | [390px](cards-390.png) |
| Kiểm kê | [1366px](inventory-1366.png) | [390px](inventory-390.png) |
| Chọn ảnh theo mã | | [390px](batch-390.png) |

## Cách chạy

Dùng PHP 8.4, Playwright và Chromium, với lịch sử Git chứa 0e85e7b.

```sh
php tests/php_supplier.php
python tests/php_release183.py MooZ-InfinityFree.zip /tmp/verify-183
python tests/php_visual.py MooZ-InfinityFree.zip /tmp/visual-183
```

Kiểm tra mã tạo kho trong ZIP, chữ hiển thị, thuộc tính alt, tiêu đề và gợi ý nhập ở các trang thử. Tạo thêm một sản phẩm nhãn mẫu trong bản cũ để kiểm tra loại khỏi danh mục và sửa trong Admin. Tên hàng có nghĩa như “Balo đi học” vẫn dùng được. Không xóa bản ghi, sửa đơn cũ hoặc tự động nhận dạng chữ trong ảnh.

Chưa có bản xuất dữ liệu hosting, tệp BG-16 gốc, đơn MZ3FE8AB58B384E00B, điện thoại vật lý hoặc khóa AI thật. Không suy ra số ảnh trên hosting từ số liệu thử. Khi đối chiếu cần mã BG, URL nguồn, mã sản phẩm, đường dẫn ảnh bìa và ảnh riêng, mã phản hồi tải ảnh và tệp gốc đúng mẫu. Loại bỏ thông tin khách và bí mật trước khi chia sẻ.

SHA-256 của gói ZIP là `7bf70e4619a0311827b7d464176ea514082af9cce3d2ff1275bae14eb1850834`.
