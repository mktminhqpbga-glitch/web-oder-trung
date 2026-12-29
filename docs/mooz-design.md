# MooZ · Hồ sơ thiết kế giao diện

## 1.8.21 · Xử lý lỗi ảnh, phí và lịch sử

Khi Admin sửa phí đã xác nhận, hướng dẫn trên đơn yêu cầu lý do. Lần xác nhận đầu và thao tác khác giữ nguyên yêu cầu của luồng. Xem [điểm nối Q2](Q2-flow.md).

Ảnh phụ hỏng chỉ gỡ đúng ô lỗi. Giữ nhãn của từng ảnh đã duyệt khi chuyển trong hộp xem lớn. Ở chiều rộng đến 365px, tìm kiếm chiếm một hàng, báo giá và chat chia đôi hàng kế tiếp. Phần phí Admin hiển thị riêng khoản thay đổi theo thứ tự cũ → mới, kể cả 0 ₫, trước nút lưu. Phân cách nút từ chối bằng viền đậm và khoảng cách. Liên kết lịch sử tự mở nhật ký và cho phép bỏ lọc tại chỗ. [Ảnh kiểm tra](evidence/php-1821/report.md).

## 1.8.20 · Lối vào quản trị và kiểm tra ảnh

Thanh công cụ quản trị nằm ngay dưới đầu trang cửa hàng, kể cả trang tài khoản. Ba nút cao tối thiểu 44px. Khách không có quyền quản trị không thấy thanh này. Sổ địa chỉ dùng các hàng nền trắng và dấu mở rộng. Ảnh từ đơn được xem nguyên khung, nút khôi phục tách khỏi biểu mẫu tải tệp. Kiểm kê đánh dấu cả hai mã trùng, tách số ảnh đọc được và số ảnh nhúng khác nhau. [Kiểm tra desktop và mobile](evidence/php-1820/report.md).

## 1.8.18 · Kiểm tra ảnh và đọc số tiền

- Tách tiền hàng, dịch vụ, phí shop riêng, ship Trung → Việt và ship kho → khách. Mỗi mã có phí đã xác nhận chỉ cộng một lần cho các phân loại cùng mã. Dùng số thẳng cột. Trên đơn, các ô xám tách thông tin kế hoạch với thực thu. Trả đủ không đồng nghĩa đã thu tiền. Giữ 3.500 / 5% / 50% / 0 ₫ thực thu mô phỏng, Zalo mô phỏng và nhập 1688 thủ công.
- Ảnh chi tiết được duyệt hiển thị vừa khung. Kéo chuột hoặc vuốt ngang khi chưa phóng, giữ cuộn dọc và thao tác xem ảnh lớn. Không thay ảnh hỏng bằng ảnh khác.
- Kiểm kê tách rõ tham chiếu đã lưu với kết quả mở ảnh trong trình duyệt. Không dùng màu để phân biệt trạng thái. [Bằng chứng](evidence/php-1818/report.md).

## 1.8.16 · Từ báo giá đến đối chiếu thanh toán

Giữ hệ màu trắng, xám và đen. Dùng số thẳng cột, nhãn bên trái và số tiền bên phải. Đường kẻ xám đậm hơn trước dòng tổng. Không đặt cọc tính cho một chiếc cạnh tổng BG nhiều chiếc. Không cộng phí nội địa nguồn tham khảo vào số tiền phải trả.

Tách bìa và các ảnh đã duyệt theo vị trí. Khung xem toàn ảnh dùng object-fit contain, ảnh lớn có vùng cuộn riêng. Chạm Ảnh trước hoặc Ảnh sau, dùng phím mũi tên hoặc vuốt khi đang vừa khung. Chỉ chuyển giữa ảnh được cấp cho đúng trang sản phẩm. Không làm sạch ảnh bằng cách cắt chữ. Ảnh mẫu có chữ trong bài thử chỉ kiểm tra hiển thị, không chứng minh OCR hoặc dịch tự động.

Xem trước trong Admin đọc trực tiếp nội dung đang sửa. Hành động từ chối viền đen, cần ghi lý do. Ghi chú và số tiền mô phỏng ở lịch sử đơn được chia dòng. Đặt giá trị thực thu theo dữ liệu lưu, không suy ra đã trả từ lựa chọn phương thức.

[Ma trận kiểm thử và ảnh chụp](evidence/php-1816/report.md) · [Hợp đồng luồng](bg-contract.md)

## 1.8.14 · Giỏ, thanh toán và đóng đơn

Giữ hệ màu 1.8.12. Nhãn mẫu trong giỏ dùng phần chiều ngang còn lại cạnh số lượng. Ở màn hẹp, nút cập nhật giỏ nằm dưới cả hai ô. Ba lựa chọn thanh toán cùng hiển thị, giải thích số tiền theo phương thức đang chọn. Giữ trạng thái bằng chữ và dấu hiệu bước hiện tại cho trình đọc màn hình. Admin có hướng dẫn theo thao tác, đường dẫn nguồn riêng và mã nhận biết ảnh trong bản lưu. Không đổi API hoặc cách tính. [Ma trận màn hình](evidence/php-1814/report.md).

## 1.8.12 · Chuẩn hiện hành cho khách và Admin

Mọi quy tắc màu cũ bên dưới chỉ còn là lịch sử. Dùng nền trắng và #f6f6f6, chữ #1c1c1c, hành động chính #202020 chữ trắng, hành động phụ viền đen. Nhãn nguồn và trạng thái dùng xám. Thông báo dùng chữ, dấu kiểm, biểu tượng thông tin hoặc cảnh báo và viền nét đứt. Không dùng gradient, không tô lại hình ảnh. Tiêu điểm bàn phím có viền rõ. Chữ nội dung 16px, nút chính tối thiểu 44px. Giá được nhấn bằng độ đậm và cỡ chữ.

| Tham chiếu mooz-test 0ce8aaa | Giao diện PHP |
|---|---|
| app/storefront/layout.php, danh mục và tìm kiếm | Tìm kiếm ngay dưới đầu trang, lối tắt nguồn và 5 cột ở desktop lớn, 2 cột tại 390px. Thẻ vuông, tên, giá, MOQ khi có. |
| product.php | Thư viện ảnh bên trái, mua bên phải, một bộ mẫu, số lượng và ghi chú. Thanh mua cố định trên điện thoại. |
| quote.php, app/quote-ui.php | Báo giá, thẻ nguồn, lộ trình, tỷ giá, phí, cọc và tìm kiếm. Chỉ dùng ảnh hợp lệ của bản ghi. |
| cart.php, checkout.php, theo dõi đơn | Giỏ và chốt chung một trang, tách dòng tiền, ghi rõ mô phỏng. |
| admin/views, admin/quotes.php | Điều hướng theo vai trò, nhập 1688 thủ công, kiểm kê, cảnh báo, lịch sử và khôi phục. Bảng màu chung. |
| Mẫu tải lên, yêu thích và tác vụ hàng loạt | Không đưa nút chưa có luồng PHP tương ứng. Cần hợp đồng lưu trữ, quyền và thao tác phía máy chủ. |

Xem [đối chiếu chi tiết](mooz-ui-186.md) và [bằng chứng mới](evidence/php-1812/report.md).

## 1.8.10 · Cửa hàng cam đỏ

Quy chuẩn này thay thế hướng tối giản trước đây ở phía khách. Dùng nền xám nhạt, thẻ trắng bo góc có bóng nhẹ, đầu trang chuyển sắc cam đỏ, tìm kiếm nổi bật, lối tắt danh mục hình tròn. Lưới 5 cột ở desktop lớn và 2 cột tại 390px. Giá cam đỏ đậm, chỉ dùng nhãn nguồn và ưu đãi khi có dữ liệu. Không tạo số lượt bán, đánh giá hay giá gạch ngang.

Chi tiết chia ảnh bên trái, giá và một biểu mẫu bên phải. Trên điện thoại giữ giá và hai thao tác trong thanh cố định, “Mua ngay” nền cam đỏ, “Thêm giỏ” viền cam. Báo giá, giỏ, thanh toán và đơn dùng chung màu, thẻ và thứ bậc tổng tiền. Zalo lưu vào hộp thư nội bộ. Giữ cảnh báo không chuyển tiền thật. Admin tiếp tục nhập tay 1688. [Ảnh và kiểm thử](evidence/php-1810/report.md).

## Tham chiếu lịch sử

**Mẫu chủ dự án chọn** · [Refero 4fa67bd1-f01d-454a-b522-4a0359ff9815](https://styles.refero.design/style/4fa67bd1-f01d-454a-b522-4a0359ff9815)

**Chuẩn áp dụng từ PHP 1.6.1** · Shop light theo 9 trang của shop-design-system-codex.pdf do chủ dự án gửi. Tài liệu tổng hợp từ Refero, chưa đối chiếu trang trực tuyến. Ảnh trong PDF chỉ để tham khảo. Không đưa font thương mại hoặc hình của mẫu vào gói phát hành.

## Quy tắc cho các màn hình tiếp theo

Đọc [biến CSS chung](../infinity/shop.css) trước khi sửa [bố cục](../infinity/views.php), [thẻ sản phẩm](../infinity/helpers.php) hoặc [tương tác](../infinity/verify.js). Dùng lại các thành phần cho cả hai vai trò. Khi đổi quy tắc, cập nhật hồ sơ và bằng chứng trong cùng thay đổi.

| Thành phần | Chuẩn Shop light | Cách kiểm tra |
|---|---|---|
| Nền | #f2f4f5, thẻ trắng #ffffff, chữ #000000 hoặc #332f2d | Che ảnh sản phẩm, phần còn lại trung tính |
| Điểm nhấn | #5433eb chỉ cho dấu chấm MooZ và nút gửi tìm kiếm. Quầng #c0b5f3 | Trạng thái dùng chữ và tương phản, không thêm màu bão hòa |
| Chữ | GT Standard nếu có phép, tiếp đến Inter, system-ui, -apple-system, sans-serif. 16px/1.38, tracking -0.031em | Nhãn và thẻ 12–20px, độ đậm 400–600. Tiêu đề lớn 40/48px theo thang Extended |
| Tìm kiếm | Ô giữa cao 48px, nút tròn 36px, bóng kép theo --shadow-search | Nút có tên truy cập bằng tiếng Việt |
| Nút, ô nhập và bộ lọc | Bo 9999px, viền #ebebeb, bóng --shadow-pill cho nút và chip | Kiểm tra nội dung dài trên điện thoại |
| Thẻ | Bo 28px, --shadow-card hai lớp, không viền cứng, ảnh tràn mép | Không gradient, không thêm hình trang trí |
| Lưới | Tối đa 1200px, 4 cột trên máy tính, 3 trên máy tính bảng, 2 trên điện thoại | Khoảng cách 12px, cách phần lớn 64px |
| Riêng MooZ | Duy trì ô gửi link, khung tỷ giá, phí và hỗ trợ. Dùng ảnh bìa khi chưa có ảnh sản phẩm hoặc đã đặt banner | Không tự tạo giá, đánh giá hay số lượng bán |

## Đối chiếu trang 7

- [Kiểm thử trình duyệt](evidence/php-161.txt) đo nền, cỡ chữ, nút tìm, ô tìm, độ bo, viền, bóng, cột và khoảng cách.
- Đối chiếu ảnh khách và người bán với trang 1 và 6. Giữ bộ lọc đơn, thanh bên và các thao tác của shop. Dùng phông dự phòng trên máy không có GT Standard. Kiểm tra font thực tế mỗi khi đổi môi trường.
- Ảnh mẫu không có sẵn trong dữ liệu thử. Với sản phẩm thiếu ảnh, hiển thị khung trung tính. Kiểm tra riêng khi shop thêm nguồn ảnh HTTPS.

### Trang khách

- Giữ ô dán link mua hộ dễ tìm. Hiện rõ tỷ giá áp dụng, phí dịch vụ và hỗ trợ kiểm hàng trong ba khung có viền. Đọc số tiền từ cấu hình cửa hàng.
- Bấm thẻ để mở chi tiết. Nút + mở chọn nhanh. Thêm giỏ giữ nguyên vị trí, cập nhật số lượng và báo kết quả. Đóng hộp thoại bằng bàn phím được.
- Khi thanh toán, phân biệt tổng đơn, tiền cần trả và số còn lại. Chỉ hiển thị phương thức đang bật. Dùng lời của shop, không dẫn khách đến khu quản trị.

### Kênh người bán

- Ưu tiên đơn cần xác nhận, link chờ báo giá và hàng về kho. Thẻ thống kê mở đúng danh sách đã lọc. Phân biệt giá trị đơn và tiền đã thu.
- Giữ tìm kiếm, trạng thái, hành động kế tiếp dễ thấy. Mỗi trạng thái có chữ đi kèm màu. Kiểm tra quyền trên máy chủ.
- Tham khảo cách tổ chức công việc của mooz-test và Shopee. Giữ nhận diện MooZ trên cả hai khu vực.

## Ảnh làm mốc và kiểm tra trước khi phát hành

| Vai trò | Máy tính | Điện thoại |
|---|---|---|
| Khách | [Trang chủ](evidence/shop-desktop.png) | [Trang chủ](evidence/php-mobile.png) |
| Người bán | [Đơn hàng](evidence/php-admin.png) | [Đơn hàng](evidence/seller-phone.png) |

Các liên kết trên theo ảnh kiểm thử trong repo. [Ảnh cố định tại bản 1.6.0](https://github.com/mktminhqpbga-glitch/web-oder-trung/tree/1035f7eca8367e78333ba951e19522d20d6ad7dd/docs/evidence) dùng để so sánh khi cập nhật.

- [ ] Chụp màn hình thay đổi ở 390px và 1366px với dữ liệu thử. Kiểm tra tên dài, dấu tiếng Việt, giá lớn, ảnh thiếu, danh sách trống và lỗi nhập liệu.
- [ ] Không tràn ngang toàn trang. Nút vẫn đọc được khi rê chuột, nhận tiêu điểm hoặc bị vô hiệu hóa. Không che thao tác chính khi mở bàn phím điện thoại.
- [ ] Kiểm tra tìm hàng, thêm giỏ, chốt đơn thử, lọc đơn và phân quyền. Chạy thử theo [hướng dẫn PHP](infinity.md) và lưu log. Không gửi đơn hay thanh toán thật.
- [ ] Ghi lại khác biệt với mẫu, lý do điều chỉnh và liên kết ảnh trước/sau trong lần sửa giao diện.

### Kiểm tra 1.6.2

Nút tìm kiếm vẫn có đĩa tím 36px bên trong vùng bấm 44px. Các tab trạng thái tự xuống hàng trên điện thoại. Ảnh lỗi được thay bằng nhãn trung tính, banner dùng ảnh cục bộ. Kiểm tra lại bằng `python tests/php_visual.py MooZ-InfinityFree.zip /tmp/mooz-after` trên máy có Playwright, Chromium và PHP 8.4. Xem [kết quả 1.6.2](evidence/php-162.txt).

### Báo giá 1.6.3

Hiện số khách theo URL ở hàng chờ của shop. Cho khách kiểm tra lại báo giá mà không gửi lại yêu cầu. Giữ nhãn trạng thái và hành động kế tiếp bằng chữ. [Ảnh tiếp tục nháp](evidence/quote-draft-163.png) · [Nhật ký kiểm thử](evidence/php-163.txt).

### Giao diện 1.6.4

- Dành khoảng đệm cho chữ Đ và dấu tiếng Việt. Dùng money() trong HTML, moneyText() cho lựa chọn dạng văn bản. Giữ số và ₫ trên cùng dòng.
- Khung ảnh sản phẩm 4:3. Sản phẩm chưa có ảnh dùng biểu tượng túi và nhãn cập nhật ảnh. Banner bị lỗi có ảnh dự phòng. Dùng ba thẻ cùng cấu trúc cho tỷ giá, phí và cọc, tách riêng liên kết hỗ trợ.
- Giới hạn danh mục 1200px. Trang tác vụ trên màn hình từ 1500px dùng khung tối đa 1360px. Footer cung cấp lối đi đến báo giá, đơn và hỗ trợ.
- Chụp 1920px và 390px bằng tests/php_visual.py. Thử thao tác chạm ở 320, 360, 390, 430px bằng tests/php_touch.py trên bản cài tạm. Xem [kết quả](evidence/php-164.txt).

### Giỏ hàng và phản hồi · PHP 1.6.5

- Thẻ giỏ có ảnh 80px, tên xuống dòng và thành tiền ở trên đường phân cách. Sửa số lượng và bỏ món ở dưới. Với ảnh nhỏ chỉ dùng biểu tượng túi khi chưa có ảnh.
- Thông báo thêm món ở đáy màn hình hoặc trong hộp chọn nhanh. Khi mất phản hồi chỉ đọc lại giỏ, tránh tự gửi lần hai.
- Dùng cùng nhãn Chờ báo giá và Đã báo giá cho khách và người bán. Dùng nền xám nhẹ khi tải ảnh bìa và tắt chuyển động nếu thiết bị yêu cầu.
- Chạy tests/php_visual.py và tests/php_touch.py với dữ liệu giả. Kiểm tra chiều dọc của giá so với nút và ô số lượng. Xem [log](evidence/php-165.txt).

### Trạng thái và ảnh chờ · 1.6.6

Thông báo dùng thẻ trắng, không kẻ viền trái trên góc tròn. Toast của hộp chọn nhanh căn giữa theo màn hình, cách đáy 18px. Ảnh bìa giữ cùng chiều cao trước và sau khi tải. Vệt sáng chạy trên nền trung tính, dừng khi bật giảm chuyển động. Ảnh chi tiết chưa có dùng biểu tượng túi trên thẻ nhỏ, thu xuống 96px trên điện thoại. Xem [kiểm thử](evidence/php-166.txt).

### Điều hướng và ảnh chờ · 1.6.7

- Header khách có đúng một mục hiện hành với `aria-current="page"`, nền đen và chữ trắng. Trang chủ và chi tiết dùng Sản phẩm, đăng nhập dùng Tài khoản, giỏ dùng chính nút Giỏ hàng.
- Khung chi tiết chưa có ảnh vuông trên desktop và 4:3 ở chiều rộng tối đa 760px. Quy tắc này thay chiều cao cố định 96px của 1.6.6.
- Vệt trắng nghiêng lướt qua nền xám trong 1,35 giây, nằm dưới nhãn tải. Khi bật giảm chuyển động chỉ hiện nhãn tĩnh. Đo vị trí ô tìm kiếm trước và sau tải ở 1920px và 390px.
- [Kiểm thử 7 trang khách](../tests/php_header.py) · [Log 1.6.7](evidence/php-167.txt)

## Trình biên tập cửa hàng 1.7.0

Hiển thị hình xem trước cạnh nội dung trên màn hình rộng và phía trên các trường ở điện thoại. Dùng nhãn chữ để phân biệt trạng thái đang chạy với công tắc của bản soạn. Chỉ dùng màu xanh cho trạng thái đã xuất bản. Cho phép sắp xếp bằng nút bên cạnh tay nắm kéo. Đặt thanh xuất bản ở cuối luồng trên điện thoại để tránh che ảnh. Không trộn nội dung công khai với nhật ký hoặc ghi chú xử lý đơn. Bảng tiền đặt nhãn và giá trị ở hai cột, có thời điểm thu riêng.

## Báo giá và nội dung 1.7.1

Thẻ báo giá giữ giá VND trên một dòng. Trên điện thoại, đưa dòng quy đổi và phí xuống dưới ảnh. Đặt thông tin nhà cung cấp thành hai cột có nhãn. Tránh dùng số 0 để thay thông tin chưa xác nhận. Phân biệt lựa chọn thanh toán và khoản thực thu. Hiển thị ảnh bìa mặc định trong lúc chờ ảnh mạng. Đặt nút chọn tệp ngay dưới ảnh xem trước.

## Phiên bản 1.7.2

Đặt phiên bản công khai và thao tác gần nhất ngay trên biểu mẫu. Chỉ hiển thị nút quay lại khi có bản trước. Tách nút này khỏi biểu mẫu chỉnh sửa để tệp đang chọn và dữ liệu chưa lưu không gửi kèm. Tách nháp Banner và Nội dung. Đặt vùng chọn tệp ngay dưới ảnh xem trước. Với thẻ báo giá, ghi rõ thiếu ảnh và nhóm thông tin cần xác minh thành một dòng. Không dùng ảnh bìa làm ảnh thay thế sản phẩm.

## 1.7.3

Đặt tùy chọn giữ ảnh gốc và giới hạn tệp tại từng vị trí. Hiển thị mã ảnh đã lưu cạnh khung xem trước. Tránh tải lại trang chủ khi khách đang nhập liệu hoặc xem hộp thoại.

## 1.7.4

Ảnh riêng của yêu cầu có mã BG trên tiêu đề, nút lưu và thông báo kết quả. Giá là văn bản chỉ đọc. Thẻ Banner hiển thị mã ổn định, tách khỏi thông báo xem trước. Mục Cấu hình đặt thông số đang áp dụng phía trên, ví dụ tính tiền và nút xuất bản trong cùng thẻ. Màn hình nhỏ chia chín mục quản trị thành ba hàng.

## 1.7.5

Thẻ danh mục có ảnh bìa vuông, phủ kín khung và căn giữa mặc định. Nhãn sàn ở góc trái, nút chọn nhanh tròn 30px trong vùng chạm 44px ở góc phải. Chừa đều hai dòng tên, cỡ 16px trên desktop và 14px trên điện thoại. Giá VND đậm 22px và 18px tương ứng. Đưa thông tin CNY, phí và cọc vào chọn nhanh và chi tiết. Ưu tiên ảnh sạch đúng mẫu, dùng chú thích Việt đã duyệt nếu cần. Không dùng ảnh minh họa khác sản phẩm để lấp khoảng trống.

## PHP 1.8.0

Nhóm nút AI tự xuống dòng với vùng chạm tối thiểu 44px. Phản hồi nằm cạnh nút trong vùng trạng thái. Ảnh chi tiết phóng to trong hộp thoại, ưu tiên ảnh riêng của yêu cầu rồi tới bìa đã lưu. Đối chiếu với DESIGN.md và admin/views/ai-product-image.php của mooz-test tại 0ce8aaa. Giữ quy ước Shop light hiện có, chưa đối chiếu trực tuyến Refero. Xem [ảnh và kết quả 390px](evidence/php-180/report.md).

## PHP 1.8.1

Ảnh sản phẩm và ảnh báo giá dùng chung quy tắc chọn bìa. Giữ bìa vuông ở lưới hai cột, hiển thị ảnh thu nhỏ trong danh sách Admin và từng dòng đơn. Hiển thị mức đặt tối thiểu gần số lượng và giải thích khi cần cập nhật giỏ. Đặt trang Cấu hình AI trong Cấu hình, liên kết từ Sản phẩm. Khóa đã lưu không điền lại vào biểu mẫu. Tham chiếu qSave và qQuantity của mooz-test 0ce8aaa. Giữ quy ước Shop light, chưa đối chiếu Refero trực tuyến. Xem [ảnh kiểm thử và phạm vi](evidence/php-181/report.md).

## PHP 1.8.2 · Phân cấp thông tin

Đối chiếu [1.8.1](evidence/php-181/report.md) với DESIGN.md và assets/ui-foundation.css của mooz-test tại 0ce8aaa. Refero được đối chiếu qua hồ sơ Shop light trong repo, chưa xem mẫu trực tuyến.

- Hướng A áp dụng thẻ dọc 4:5, bo 12px của mooz-test. Ảnh thời trang được thêm chiều cao nhưng thay đổi vùng cắt đã duyệt trên bìa vuông và giảm số hàng nhìn thấy.
- Chọn hướng B giữ ảnh vuông, nhận diện Shop light và dùng cách nhóm công việc của mooz-test. Giữ lưới 4/3/2, ảnh phủ khung theo điểm cắt của shop, tên hai dòng 16/14px, giá 22/18px. Theo yêu cầu bổ sung, nền #ffffff thay #f2f4f5, thẻ trắng bo 28px với bóng kép, chữ #332f2d và đen, phông GT Standard nếu có, Inter hoặc hệ thống 16px. Khoảng cách 12/16/24px, nhãn phụ 13–14px. Giữ tím #5433eb của thương hiệu. Nút chính đậm, nút phụ trắng viền mảnh, thao tác xóa đỏ sẫm #982525. Dùng viền focus, bóng lõm khi nhấn, giảm độ đậm khi khóa và giữ phản hồi gửi biểu mẫu.
- Trước đây hướng dẫn chiếm ba hàng trước sản phẩm trên điện thoại. Nay đặt sau danh mục. Từ 900px chia hai cột cho ảnh và tìm kiếm. Banner tự tải lên dùng contain để giữ chữ, ảnh mẫu mặc định dùng cover. Chữ và liên kết nằm ngoài ảnh.
- Báo giá cũ đặt ảnh sau thông tin nguồn. Nay ảnh và giá đi cùng mã, nhóm các trường nguồn trên nền nhạt. Tách tổng tiền khỏi biểu mẫu và đưa Chốt đơn về cuối luồng vì vị trí dính từng đè lên ô họ tên. Admin dùng dòng phân cách nhẹ và lối tắt tới danh sách dưới biểu mẫu dài.
- Không đổi luồng mua, phân quyền, quy tắc tính phí, AI hay nguồn ảnh. [Ảnh sau thay đổi và kết quả](evidence/php-182/report.md).

- Cỡ nền 16px, chiều cao dòng 1,45. Mục nội bộ và công khai có mô tả riêng. Trình sửa logo hiển thị logo đang dùng, xem trước và logo có thể khôi phục. Nhật ký ghi tối đa 20 thao tác mỗi mục, chỉ quay lại được một phiên bản liền trước.
- Tìm báo giá tách lịch sử khách khỏi kết quả. Kiểm kê tách đếm dữ liệu hiện hành khỏi 20 mục đối chiếu mã tham chiếu. Đường dẫn ảnh ngoài cần xác minh trực tiếp.

## PHP 1.8.3 · Ảnh và dữ liệu mẫu

Giữ hệ thống Shop light 1.8.2 và cách tách báo giá công khai với yêu cầu riêng theo mooz-test 0ce8aaa. Ảnh chờ báo giá nằm trong khung vuông tối đa 220px, hiển thị trọn ảnh. Khi thiếu ảnh, dùng thông báo ngắn. Trạng thái đang chờ giữ nguyên dù shop đã thêm ảnh. Bản cập nhật chỉ thay ô ảnh để giữ phần chi tiết đang mở. Admin có thể đối chiếu nguồn và tải tệp theo mã BG trong lưới tự xuống hàng. Vẫn có đường sửa ảnh đơn lẻ. [Trước](evidence/php-182/report.md) · [Sau và phép đo](evidence/php-183/report.md).

## PHP 1.8.4 · Giao diện khách và người bán

Đối chiếu [bản 1.8.3](evidence/php-183/report.md), các quy ước Refero đã ghi trong hồ sơ này và DESIGN.md của mooz-test 0ce8aaa. Chưa truy cập trực tiếp mẫu Refero. Hai hướng được cân nhắc gồm giữ bộ lọc trong banner để truy cập ngay, hoặc đặt bộ lọc cạnh lưới hàng để dễ hiểu phạm vi áp dụng. Chọn cách thứ hai. Giữ banner trên đầu trang, ô tìm và nút đặt theo link trong cùng vùng. Từ 900px ảnh ở bên phải, màn hình hẹp xếp ảnh trên tiêu đề. Bản tải lên giữ trọn nội dung. Giao diện dùng ảnh có sẵn của shop.

- Nền trắng, chữ #161618 và #54555e, nền phụ #f6f6f7. GT Standard khi có phép, tiếp đến Inter và system-ui. Nội dung 16px/1,5, chú thích 14px. Tên thẻ 18px và 16px, giá 24px và 20px ở desktop và 390px. Giữ ảnh vuông, thẻ hai dòng, lưới 4/3/2 và khoảng cách 12px. Khối chính dùng đệm 16–24px, bo 20–28px và bóng nhẹ.
- Nút chính đen, phụ trắng viền mảnh, nguy hiểm đỏ, nút khóa xám, vùng chạm tối thiểu 44px. Giữ điểm tím của thương hiệu và tìm kiếm trang chủ, viền focus rõ. Trình bày lại trạng thái trống, lỗi và đang gửi. Tab người bán đang mở có nền đậm. Phân biệt giá trị đơn với các số lượng cần xử lý.
- Giao diện khách bỏ hàng có nhãn nội bộ hoặc từ TEST, demo, placeholder độc lập trong tên. Admin có nhãn riêng. Giỏ cũ hiển thị yêu cầu bỏ món bằng hành động sẵn có. Không thay giá trị lưu, quyền mua hay công thức.
- Phạm vi nguồn gồm infinity/shop.css, infinity/views.php và bộ lọc hiển thị kết quả trong infinity/modules/forms.php. infinity/app.php chỉ đổi số phiên bản cài đặt. Giữ hợp đồng của listing, linkRows, quoteImage, basket, các đường dẫn và trường biểu mẫu. Không đổi bộ xử lý hành động, điểm cuối JSON, ghép ảnh hay dữ liệu.
- Phối hợp với phần luồng để thống nhất cờ nội bộ, chặn POST, số lượng giỏ, kiểm kê và nhật ký từng BG. Cần nguồn ảnh, trạng thái, lý do thiếu và thời điểm đồng bộ từ máy chủ để trình bày chính xác. Không suy diễn các trường này từ việc ảnh tải được.

[Xem các màn hình mới và kiểm thử](evidence/php-184/report.md).

## PHP 1.8.6 · Mua hộ theo mooz-test

Giữ màu, lưới, chữ và nút chính của 1.8.4 trên nền luồng 1.8.5. Dùng danh sách có thứ tự cho ba bước mua hộ, tách bốn khoản tham khảo khỏi biểu mẫu yêu cầu và giữ nguyên tỷ lệ banner. Ở 390px các bước xếp dọc, bốn khoản chia hai cột. Nhãn mô phỏng đặt cạnh thao tác, hướng dẫn ở chân trang dùng ba khối mở bằng phím hoặc chạm. Cảnh báo thanh toán không thay đổi việc gửi đơn cho shop.

[Đối chiếu từng màn hình và giới hạn tích hợp](mooz-ui-186.md) · [Bằng chứng 1.8.6](evidence/php-186/report.md)

## PHP 1.8.7 · Vòng đời ảnh banner

- Xét các vị trí đang bật theo thứ tự đã công bố, loại tiêu đề nội bộ. Vị trí chính có thể dùng ảnh thương hiệu MooZ đi kèm khi chưa đặt ảnh riêng. Các vị trí phụ phải có ảnh riêng. Nếu tắt hết banner, giữ bố cục nội dung hoặc ảnh sản phẩm sẵn có.
- Giữ vị trí đầu cho mỗi tệp giống hệt theo SHA-256, kể cả ảnh bìa được tải lại. URL so theo máy chủ, cổng, đường dẫn và truy vấn, bỏ fragment và tham số utm_. Giữ chữ ký, mã ảnh và cách cắt. Không tự tải URL phía PHP. Hai URL khác nhau trả cùng điểm ảnh hoặc hai bản nén khác nhau có thể chưa được nhận ra.
- Dành sẵn chiều cao khung chính ở cả trang chủ và Báo giá. Nền sáng có dòng “Đang tải ảnh…” từ HTML, tôn trọng tùy chọn giảm chuyển động. JavaScript chuyển sang ảnh đã tải hoặc thông báo lỗi trong cùng khung. Gỡ thẻ phụ lỗi thay vì thay bằng bìa. Không sửa dữ liệu hay lịch sử. Không có JavaScript thì vẫn lọc trùng phía PHP, trình duyệt không chuyển trạng thái lỗi động.
- Admin hiển thị lý do ẩn ảnh trống hoặc trùng theo bản công khai. Trình sửa vẫn cho xem từng ảnh đã lưu để đổi đúng vị trí. Nhập tay 1688 và nhãn mô phỏng Zalo, thanh toán giữ nguyên như bản 1.8.6.

[Kiểm tra desktop và 390px](evidence/php-187/report.md)
