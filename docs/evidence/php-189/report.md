# MooZ PHP 1.8.9 · Luồng mua và kiểm kê Sprint 1

Nền [641b383](https://github.com/mktminhqpbga-glitch/web-oder-trung/commit/641b3830b2e4f969d363b6f872fa255c336b6e20) và [mooz-test 0ce8aaa](https://github.com/mktminhqpbga-glitch/mooz-test/tree/0ce8aaa834116960b36262a34bf487dfbd2f4eac). [Nhật ký ZIP](results.txt) · [Kiểm kê 20 mục](../../mooz-test-compare.md). Chỉ thử cục bộ với PHP 8.4, kho JSON mã hóa, Chromium 390 × 844 có cảm ứng và 1366 × 844. Không có CSS mới. Giao diện bán hàng mới đang chờ commit riêng.

## Kẹp cáp

Sản phẩm thử #2 đặt giữa hai sản phẩm khác giá. Nhập tay 0,75 CNY để tái hiện đơn giá đã báo. 0,75 × 3.500 = 2.625 đồng, phí 5% làm tròn thành 131 đồng. 3 × 2.756 = 8.268 đồng. Chưa biết giá nhập hoặc ID thật. Không có ảnh gốc, không gắn ảnh thay thế. Dữ liệu thử chỉ có trong thư mục tạm.

| Thao tác | Desktop | Mobile | Kiểm tra trong php_clip189 |
|---|---|---|---|
| Chi tiết | [1366](detail-1366.png) | [390](detail-390.png) | Một form, mỗi trường một lần, từ chối gửi ID khác |
| Thêm giỏ | [1366](cart-1366.png) | [390](cart-390.png) | Đếm 3 rồi mở giỏ và chốt một dòng đơn |
| Đặt ngay | [1366](buy-1366.png) | [390](buy-390.png) | Sang thẳng cùng giỏ, chốt một dòng đơn |
| Zalo | [1366](zalo-1366.png) | [390](zalo-390.png) | Chỉ lưu BG và chat trong shop, giỏ trống, kiểm tra ID và đơn giá trong JSON |

Cả ba giữ Trắng, Bản nhỏ, ghi chú và số lượng. So văn bản toàn thân trang kể cả hướng dẫn đóng trên chi tiết, giỏ và chat. Trên trang đơn, trạng thái thanh toán vẫn ghi rõ mô phỏng để tránh hiểu nhầm đã thu thật. Không có dịch vụ Zalo, thanh toán hoặc nhập 1688 tự động.

## Đường đi ảnh và lưu trữ

- Mã có số 0 đầu quy về cùng ID. Tệp tải lên được kiểm định, lưu theo pic:SHA256 trong mz_meta. Đọc lại kiểm tra băm và định dạng. Khi có ảnh riêng lỗi, báo tải lại đúng mã. Không tự thay bằng ảnh hàng khác. URL ngoài chưa được xác minh và tệp trùng đều không tính vào số ảnh lưu riêng biệt.
- [Tự ghép](auto.tsv) dùng 16 ảnh kiểm thử khác pixel, nhập sản phẩm theo thứ tự đảo, ghép URL mobile bằng offerId. [Tải theo mã](distinct.tsv) bắt đầu từ 0/16 trên 1.8.8, tải 16 ảnh theo thứ tự đảo sau nâng cấp. Hai ca độc lập cùng đạt 16/16 theo byte cho cả hai vai trò. BG-16 khớp 810016, khách khác bị chặn. Dùng chung ảnh BG-01 và BG-16 còn 14 ảnh không trùng. Đây là tệp kỹ thuật, không phải ảnh sản phẩm thật.
- Ảnh đơn đã lưu hợp lệ được ưu tiên. Nếu trống, chỉ dùng ảnh riêng từ BG cùng chủ theo line_bg, hoặc một BG duy nhất trên đơn cũ chỉ có một dòng. Không đoán khi thiếu liên kết. Kiểm tra lại sau khi thay mã bằng 1.8.8 rồi nâng lại. Ca 1.8.5 riêng của php_host188 dùng bốn nguồn lặp, không tính là chứng cứ 16 ảnh riêng.
- Ca bảy ảnh của php_release181 từng từ chối ghi yêu cầu 21 khi kho đạt 949.559 byte. Bỏ escape lặp dấu / trong JSON, giữ nguyên cấu trúc, mã hóa và trần 950.000 byte. Lượt thử sau ghi được 21 yêu cầu ở 857.039 byte. Khi quá trần, không lưu một phần hoặc hiển thị thành công sai. Đã đối chiếu phản hồi, nhật ký và tệp trước sau. Dữ liệu lớn vẫn cần cơ sở dữ liệu phù hợp.

## Sprint 1

Dùng 8 mục P0 trong bảng kiểm kê của repo làm phạm vi Sprint 1. Không thấy tệp kế hoạch Sprint 1 độc lập. Đối chiếu mã pilot và chạy qTotals của mooz-test, không chạy toàn bộ hệ bán lẻ.

| P0 | Kết quả trên ZIP | Bằng chứng |
|---|---|---|
| Quyền khách, chống chốt lặp | Đạt | php_flow185, php_boundaries186, php_distinct189 |
| Phí, cọc, trả đủ và trả sau | Đạt | php_totals188 đối chiếu 144 ca, php_flow185 và php_pilot186 kiểm tra paid giữ 0 |
| Tìm link và tên | Đạt | php_release171, php_flow185 |
| Tìm shop, thẻ, URL mobile | Đạt | php_pilot186, php_flow185 |
| Nguồn, nơi gửi, MOQ và ship | Đạt | php_host188, php_distinct189 kiểm tra xác nhận, từ chối lặp, thông báo và nâng lại |
| MOQ từng phân loại | Đạt | php_release181 kiểm tra thêm, sửa số lượng, chốt giá cũ và nút chốt |
| Ảnh và liên hệ | Đạt | php_clip189, php_distinct189, php_release183 |
| Nội dung, lịch sử, hoàn tác | Đạt | php_sections175, php_host188, php_boundaries186 và php_banner187 |

## Điểm nối và trách nhiệm

- Codex giao diện giữ buyForm với action add, id, offer_version, bg nếu có, variant, qty, line_model, line_note. Nút buy_now hoặc zalo_action đi theo POST gốc. verify.js chỉ chặn thao tác thêm giỏ để gửi AJAX. Endpoint action zalo cũ vẫn nhận contact và zalo_qty, zalo_model, zalo_note. Không gắn lại form Zalo thứ hai. Không hiển thị ghi chú nguồn, liên hệ nội bộ hoặc mô tả nhập thô ở chi tiết. Chờ Codex giao diện xử lý ảnh thật Kẹp cáp, ba banner gốc và giao diện bán hàng.
- Admin lưu shop_vi và origin_vi rồi xác nhận bằng confirm_shop với id và revision. Khi nguồn thay đổi phải kiểm tra lại. Chat báo cho chủ BG, không nhắn bên ngoài. confirm_shipping thay hai phí trên đơn, không cộng phí nguồn tham khảo. Thử phiên cũ, phí âm, gửi lặp và sửa phí. Giữ shipping_confirmed, simulated_paid, bg_codes, scan_images, restore_banner. Không đổi 3.500 / 5% / 50% / 0.
- Lọc bằng /admin/?p=inventory&history=BG-16#operations. Lưu tối đa 100 sự kiện chung, 10 thay đổi ảnh mỗi BG, 30 thay đổi nội dung mỗi mục và 5 bộ banner. Ghi tên Admin hoặc mã khách rút gọn, giờ Việt Nam, hành động và đối tượng, không đưa thông tin giao nhận vào nhật ký chung. Lịch sử cũ được giữ trong giới hạn, không dựng lại sự kiện chưa từng ghi.
- Chủ hosting và Codex luồng cần kiểm tra thực tế. Proxy trả CONNECT 403 cả khi thử lại. Cần phiên Admin được cấp quyền hoặc bản xuất đã che dữ liệu riêng gồm phiên bản, loại kho và số byte, báo cáo scan_images từng BG, mã offer, mã sản phẩm, dấu băm ảnh đúng và lỗi tải, cùng liên kết dòng đơn MZF68922F4E806129C với BG. Cần đối chiếu lại với phiên khách chủ đơn sau tải lại. Không gửi mật khẩu, khóa hoặc JSON chứa dữ liệu khách. Chưa xác minh MySQL, InfinityFree, Safari hay thiết bị thật.
- Các mục P1/P2 về kiểm kiện vật lý, đổi trả, xử lý hàng loạt và tích hợp ngoài do chủ sản phẩm quyết định sau pilot. Xem [phạm vi so sánh](../php-188/report.md). Không tính vào P0.
