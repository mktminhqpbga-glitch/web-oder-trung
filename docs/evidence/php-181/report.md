# Kiểm chứng MooZ PHP 1.8.1

[Nhật ký đã lọc](results.txt) · [Số đo bố cục](metrics.json) · [Hướng dẫn nâng cấp và xác minh trên hosting](../../infinity.md)

## Chromium 390px

[Cửa hàng](shop-390.png) · [Chi tiết](detail-390.png) · [Báo giá](quote-390.png) · [Giỏ](cart-390.png) · [Đơn](order-390.png) · [Admin](admin-390.png) · [BG-16 trong Admin](admin-bg16-390.png) · [Cấu hình AI](ai-390.png)

Ảnh chụp từ cài đặt thử độc lập. Chưa kiểm tra điện thoại vật lý, dữ liệu hosting, ảnh gốc của BG-16 hoặc đơn MZ30913B227917E3E7.

## Tái hiện và kiểm tra

Chạy từ gốc repo với PHP 8.4, Python Playwright, Chromium, lịch sử Git có hai bản trước và bản tham chiếu mooz-test tại /tmp/moozref.

```sh
php tests/php_supplier.php
python tests/php_release181.py MooZ-InfinityFree.zip /tmp/check181-new /tmp/moozref
python tests/php_release180.py MooZ-InfinityFree.zip /tmp/check180-new /tmp/moozref
python tests/php_visual.py MooZ-InfinityFree.zip /tmp/visual-new /tmp/moozref
```

1. Nâng 1.7.6 lên 1.8.0, tái hiện 0/6 ảnh bìa và 7 dòng thiếu ảnh trong Admin. Nâng lên 1.8.1 giữ nguyên URL, được 6/6 thẻ và 7/7 dòng. Trình duyệt dùng phản hồi ảnh kiểm soát ở bước này nên chưa xác nhận CDN thật cho phép tải.
2. Tắt chặn mạng và tải lên bảy tệp ảnh từ kho mã và mooz-test. Kiểm tra 6/6 thẻ, nội dung tệp trên 6/6 chi tiết, 7/7 dòng Admin, 6/6 báo giá. BG-16 thử có ảnh đúng sản phẩm ở cả hai vai trò. Không đưa dữ liệu thử vào cửa hàng thật.
3. Xác nhận shop Sen, ship 2,50 CNY tương ứng 8.750₫ tham khảo, MOQ 2. Kiểm tra chặn dưới mức ở giao diện, POST thêm, sửa và thanh toán giỏ cũ. Đơn Trả sau thử 5.512₫ có ảnh ở cả hai vai trò.
4. Kiểm tra lưu, đổi model, ẩn và xóa khóa. Máy chủ thử kiểm tra yêu cầu dịch và ba chế độ sửa ảnh, kể cả lưu WebP. Chưa gọi OpenAI thật hoặc đánh giá chữ trong ảnh đầu ra. Cần kiểm tra từng ảnh sau khi thực hiện tác vụ AI trong Admin.
5. Rà soát 83 lượt nút và 48 đích liên kết nội bộ trên 19 trang. Kiểm tra nhãn, biểu mẫu, liên kết và lỗi trang. Chưa bấm hết mọi tổ hợp trạng thái và quyền.

SHA-256 của MooZ-InfinityFree.zip là `74e67f218ac9697349c64f71f1f30bf71f00aa259e522dda95eed4deab1a5cb3`. Đối chiếu 13 tệp cập nhật với ZIP theo byte và SHA-256. Gói không kèm cấu hình riêng hoặc khóa máy chủ.
