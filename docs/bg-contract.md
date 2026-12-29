# Điểm nối luồng sau 1.8.14

Quang phụ trách PHP và kiểm thử, Đinh giữ CSS. Form POST /admin/?p=links dùng csrf, request (số BG), revision = photoRevision(photoRequest(id)), action và memo (lý do nội bộ). Hàm bgControls($id) đặt trong mỗi dòng Admin, bgSummary($meta,$product) dùng ở kết quả khách và Admin.

- reject_bg cần memo, chỉ từ chối yêu cầu riêng, không hủy đơn. meta link:<id> có rejected_at. Gửi lại yêu cầu tạo mã mới.
- confirm_bg_fees dùng shop_fee (phí shop riêng ngoài dịch vụ), china và local_fee, đều là số nguyên VND không âm. Lưu bg_fees, tính mỗi BG một lần, thay hai khoản ship mặc định, không cộng freight_cny tham khảo. Đổi phí cần lý do. Giữ confirm_shop và confirm_shipping hiện hữu.
- Ảnh chi tiết bổ sung dùng gallery_1 đến gallery_4 (file tùy chọn), gallery:<id> lưu theo thứ tự. Bìa hiện tại vẫn đứng đầu. Không tự xuất bản ảnh nguồn bị che bởi bìa sạch.
- paid là thực thu. simulated_paid là mô phỏng riêng. full có đợt đầu bằng tổng và còn lại theo kế hoạch bằng 0.

## Giao diện Đinh

Nhánh interface/quotes-1816 đang thử CSS và giao diện. Quang cứ triển khai bgSummary, bgControls, form gallery, kiểm soát truy cập và markup trong PHP trên main. Đinh sẽ lấy bản luồng, ưu tiên markup mới và giữ phần zoom, lịch sử, xem trước, nhãn thanh toán. Không đưa ảnh nguồn làm ảnh phụ. Đinh dành số 1.8.16 sau bản luồng 1.8.15, sẽ tăng tiếp nếu cần.

## Sau 1.8.16

Quang lấy số 1.8.17 cho logic. Đinh dùng số tiếp theo khi tích hợp. Giữ nguyên các form, đường dẫn và CSS. Bổ sung kiểm tra thay đổi phí khi chốt, ràng buộc ảnh theo mã nguồn và chủ BG, bảo vệ ảnh nguồn khi mất bìa. Không đưa ảnh nguồn chưa duyệt vào gallery.

## Hợp đồng 1.8.17

- Không đổi POST hoặc route. confirm_bg_fees tăng fees_revision khi xác nhận hoặc sửa phí. Giỏ ghi fee_versions theo BG vào bill để kiểm tra khi chốt. Dữ liệu cũ mặc định 0. Nếu báo giỏ thay đổi, mở lại giỏ trước khi chốt.
- scan_images lưu request_photo và matched_photo bằng cùng khóa pic: của ảnh công khai đã đối chiếu, không sao chép byte hoặc cấp quyền mua. Chỉ khi đúng mã nguồn, một ảnh cục bộ duy nhất trong kết quả đối chiếu, không xung đột và BG chưa có ảnh, chưa bị từ chối, không phải liên hệ Zalo. Khi Admin tải ảnh riêng, bỏ dấu ghép tự động. Không suy ra sản phẩm từ tên.
- Bìa đã chọn bị hỏng thì không tự hiển thị ảnh gốc. Trang theo dõi chỉ khôi phục ảnh từ sản phẩm khi BG đúng chủ và khóa dòng khớp. Ảnh đã lưu trên đơn được ưu tiên.

## 1.8.19 · Quang, trước bản giao diện của Đinh

Giữ nguyên action request_image, trang /admin/?p=photo&request=16 và các trường cũ. Biểu mẫu khôi phục riêng gửi thêm restore_order_image để đối chiếu với bản xem trước. Máy chủ tự tìm lại ảnh từ line_bg và images của cùng dòng trong đơn cùng chủ. Chỉ ảnh nhúng đọc được và duy nhất mới đủ điều kiện. Không tải ảnh từ xa. Không nhập khóa ảnh từ máy khách. Không ghi vào sản phẩm, đơn, giá hay phí.

Đinh giữ hai lối vào cho role admin trong views.php và modules/forms.php, giữ nút khôi phục tách khỏi nút lưu tệp. Nếu không có ảnh đủ điều kiện, Admin tải tệp gốc hoặc xem lại nguồn trong Kiểm kê. Giữ các cảnh báo ảnh trùng. Phiên bản 1.8.19 thuộc vòng luồng, bản tích hợp tiếp theo do Đinh tăng số.
