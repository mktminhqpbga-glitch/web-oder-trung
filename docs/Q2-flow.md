# Q2 · Chốt giỏ, sửa phí và ảnh BG

Nền fbc919ede5e3, bản 1.8.20. Quang phụ trách logic. Đinh tích hợp, tăng phiên bản, đóng gói và triển khai. Không dùng ZIP 1.8.20 gốc để xác minh mã Q2. Chạy lệnh đóng gói trong bản sao riêng để tránh sửa gói phát hành đang dùng chung.

## Điểm nối cho Đinh

- Form tại chi tiết có tham số bg phải gửi đúng bg cùng với id, kể cả khi chọn liên hệ Zalo. Giữ nguyên tên trường. Luồng hàng bán trực tiếp không có tham số bg vẫn dùng như cũ.
- Sau thay đổi giỏ, lấy lại confirm_order từ trang giỏ hiện tại. Không tái sử dụng phiếu lấy từ tab cũ kể cả khi số tiền và nội dung quay về như cũ. Dòng BG bị từ chối phải được bỏ ra, không tự chuyển thành hàng bán công khai.
- Giữ nguyên confirm_shipping. Lần xác nhận đầu tiên không bắt buộc memo. Nếu đã xác nhận, muốn đổi một trong hai chặng cần điền lý do vào memo. Mức cũ, mới và lý do nằm trong lịch sử Admin. Khách chỉ nhận thông báo theo mã đơn và số tiền.
- Khôi phục từ đơn chỉ có khi các dòng đúng chủ và BG cùng chỉ về một tệp nhúng hợp lệ. Nếu có hai tham chiếu khác nhau, kể cả khi mất một tệp, không chọn hộ. Đối chiếu ảnh gốc trước khi tải lại.
- Không đổi cấu trúc dữ liệu, route, công thức 3.500 / 5% / 50% / 0, thao tác nhập tay 1688, hay mô phỏng Zalo và thanh toán.

## Kiểm tra trong bản sao làm việc

Chạy từ gốc bản sao có lịch sử Git và có bản mooz-test cục bộ tại /tmp/ref186.

```sh
python hosting/package_php.py
python tests/php_q2.py MooZ-InfinityFree.zip
python tests/php_distinct189.py MooZ-InfinityFree.zip /tmp/bg-q2 --restore-bg --conflict --missing-conflict
python tests/php_acceptance.py /tmp/ref186 /tmp/Q2-all --jobs 4
```

Chỉ dùng kho thử riêng. Tùy chọn --missing-conflict xóa một tệp ảnh kiểm thử trong kho tạm để tái hiện ca thiếu tệp. Không được chạy phép thử ghi trên dữ liệu thật.
