# MooZ PHP 1.8.21 · JSON, SQLite hoặc MySQL

## 1.8.21 · Nâng cấp và quay lui giữ dữ liệu

**Trước khi cài.** Ghi lại phiên bản, kho lưu trữ và thời điểm sao lưu. Chọn lúc ít đơn, tránh chỉnh sửa đồng thời. Tải bản sao riêng của toàn bộ thư mục ứng dụng, gồm tệp ẩn, config.php, khóa, dữ liệu ảnh, kho JSON mã hóa hoặc SQLite nếu dùng. Với MySQL, xuất cả cơ sở dữ liệu riêng. Kiểm tra bản sao đọc được và giữ ở nơi ngoài thư mục công khai. Không gửi khóa, cookie, dữ liệu khách hay cấu hình qua chat. Lưu kết quả Kiểm kê ảnh BG, số đơn và tổng một đơn đã biết để so sánh.

**Cài bằng Admin.** Mở [Cập nhật](https://mooz.gt.tc/admin/updates/), chọn **Kiểm tra phiên bản**. Chỉ chọn **Cập nhật từ GitHub** khi đích là 1.8.21. Kiểm tra phiên bản và lịch sử sau khi tải lại. Nếu máy chủ không truy cập GitHub, kiểm tra hash ZIP trên máy tin cậy bằng `sha256sum MooZ-InfinityFree.zip` hoặc `Get-FileHash MooZ-InfinityFree.zip -Algorithm SHA256` và đối chiếu [hash phát hành](evidence/php-1821/results.txt). Giải nén cục bộ rồi tải đúng các tệp gói vào thư mục ứng dụng đang dùng. Không xóa thư mục, không ghi đè dữ liệu hoặc config.php và không chạy cài đặt lại. Nếu bản đang chạy do trình cập nhật quản lý, kiểm tra phiên bản đang hoạt động trước khi thao tác thủ công. Không tự xóa con trỏ phiên bản.

**Xác minh chỉ đọc.** Mở cửa hàng trong phiên mới, kiểm tra phiên bản, ba ảnh banner và các nút quản trị ở tài khoản Admin. Kiểm tra tài khoản thường không thấy các nút đó. Vào Ảnh BG → Kiểm tra ảnh hiển thị → Tải kết quả kiểm tra BG. So số ảnh mở được, ảnh khác nhau và dòng cần kiểm tra. So BG-16 trên trang Báo giá, trang chi tiết riêng của chủ yêu cầu và Admin. Nếu thiếu, mở Kiểm tra nguồn, xác nhận đúng mẫu, chủ và đơn trước khi quyết định có khôi phục. Kiểm tra phí dự kiến, hai chặng vận chuyển và thực thu trên đơn đã có. Không cần gửi đơn mới, xác nhận phí hoặc chuyển trạng thái đơn thật để thử giao diện.

**Quay lui.** Nếu có lỗi, dừng thao tác ghi. Nếu đã cập nhật bằng Admin, vào Cập nhật → **Quay lại bản trước**, kiểm tra phiên bản và lịch sử. Nếu đã thay tệp thủ công, chỉ phục hồi mã nguồn tương ứng của bản cũ đã sao lưu, giữ dữ liệu hiện hành, cấu hình, ảnh, khóa và các đơn phát sinh. Không nhập đè cơ sở dữ liệu cũ. Nếu có dấu hiệu lỗi dữ liệu, tạo thêm bản sao hiện trạng và kiểm tra phục hồi trên bản tách biệt trước. Đối chiếu lại số đơn, phí, banner và BG như trước khi cài. Giữ bản quay lui cho đến khi xác minh xong.

[Bằng chứng Chromium cục bộ và nhật ký kết nối](evidence/php-1821/report.md).

## 1.8.20 · Kiểm tra ảnh trên phiên Admin

1. Sao lưu trước khi cập nhật. Dùng [Admin cập nhật](https://mooz.gt.tc/admin/updates/) hoặc giải nén gói vào đúng thư mục ứng dụng, không xóa dữ liệu. Kiểm tra phiên bản ở chân trang sau khi tải lại.
2. Trong tài khoản có quyền quản trị, chọn **Vào Admin**, **Xử lý BG** hoặc **Ảnh BG** ngay dưới thanh đầu trang. [Mở thẳng kiểm kê](https://mooz.gt.tc/admin/?p=inventory#bg-status).
3. Chọn **Kiểm tra ảnh hiển thị**, tải kết quả trước và sau khi xử lý. Mở được 16 ảnh vẫn có thể có ảnh trùng. Khi một cặp trùng, cả hai mã cần kiểm tra. JSON chỉ lưu kết quả kỹ thuật, không gửi ra ngoài. Mã HTTP trong tệp là phản hồi trang Admin, trạng thái giải mã ảnh ghi riêng.
4. Dùng **Đối chiếu và ghi nhật ký BG** để tìm nguồn theo mã hàng. Với BG chưa có ảnh, mở **Kiểm tra nguồn BG-16** hoặc [trang ảnh BG-16](https://mooz.gt.tc/admin/?p=photo&request=16). So sánh ảnh lưu trong đơn với mẫu thật trước khi khôi phục. Nếu không có nguồn phù hợp, cần tệp hoặc URL đúng sản phẩm. Không dùng ảnh mẫu khác.
5. Kiểm tra lại cả [Báo giá](https://mooz.gt.tc/?p=quotes) và [BG-16](https://mooz.gt.tc/?p=links&q=BG-16) bằng phiên chủ yêu cầu. Không chia sẻ mật khẩu, cookie hay bản sao cơ sở dữ liệu. [Báo cáo thử cục bộ](evidence/php-1820/report.md).

## 1.8.19 · Khôi phục ảnh BG khi nguồn sản phẩm không còn ảnh

1. Sao lưu dữ liệu và cấu hình trước nâng cấp. Vào Tài khoản → Quản trị hoặc Kiểm kê ảnh BG. Mở phần đối chiếu theo mã, kiểm tra số ảnh mở được và số tệp khác nhau.
2. Mở [ảnh BG-16](https://mooz.gt.tc/admin/?p=photo&request=16). Đọc kết quả đối chiếu. Nếu có nút khôi phục, so ảnh xem trước với mẫu gốc trước khi bấm. Nếu thiếu tệp hoặc có nhiều ảnh, tải đúng tệp gốc. Không dùng ảnh của người khác. Kiểm tra dung lượng trước khi tải.
3. Kiểm tra lại trong Kiểm kê, mở danh sách báo giá và chi tiết bằng tài khoản sở hữu BG. Một phiên khách khác không được đọc ảnh riêng. Hạ phiên bản chỉ thay mã, giữ kho ảnh, dữ liệu và khóa hiện có.
4. Chỉ khi có dữ liệu thật mới có thể xác định nguyên nhân của từng mã. Cài bản mới không tự tạo tệp thiếu.

## 1.8.18 · Ảnh theo mã BG, phí và đơn hàng

Gộp luồng 1.8.17 tại d58fcef. Xem [kiểm thử cục bộ và nhật ký hosting](evidence/php-1818/report.md).

1. Sao lưu mã và dữ liệu riêng trước khi dùng Cập nhật trong Admin hoặc giải nén đè gói [PHP](../MooZ-InfinityFree.zip) vào đúng thư mục ứng dụng. Giữ config.php, khóa, cơ sở dữ liệu và tệp lưu ảnh. Không chạy cài đặt lại.
2. Trong Kiểm kê, mở **Đối chiếu ảnh, dịch và ship theo mã BG**. Bấm **Đối chiếu và ghi nhật ký BG** để lưu kết quả ghép duy nhất theo mã hàng. Hỗ trợ thêm link 1688 di động .htm và URL chứa &amp;amp;. Thao tác không cấp giá và không lấy ảnh từ BG khác.
3. Bấm **Kiểm tra ảnh hiển thị**. Mỗi mã được mở lần lượt bằng phiên Admin. So sánh số ảnh có thể mở với số ảnh nhúng khác nhau. Ảnh ngoài không được tính vào số tệp nhúng. Nếu thiếu, xem lý do ở dòng BG, kiểm tra đúng sản phẩm, mã nguồn, quyền và ảnh lưu. Không đổi ảnh chỉ vì trùng tên. Mở lại mã bằng phiên của chủ yêu cầu để kiểm tra phía khách.
4. Sau quay lui, kiểm tra lại các mã trước khi nâng lại. Không ghi đè dữ liệu mới bằng bản sao lưu cũ. Kiểm thử trên kho tạm không chứng minh tình trạng ảnh thật của hosting.

## 1.8.17 · Ảnh báo giá và phiên bản phí

Sao lưu dữ liệu và cấu hình. Sau cập nhật, mở Admin → Kiểm kê → Đối chiếu ảnh, dịch và ship theo mã BG. Chọn Đối chiếu và ghi nhật ký BG. Kiểm tra từng mã và số ảnh lưu không trùng. Nếu nguồn chưa có ảnh, mã không rõ hoặc ảnh trùng, tải tệp đúng cho từng BG. Không dùng ảnh thay thế. Với JSON gần đầy, kiểm tra dung lượng trước khi quét. Sau khi sửa phí, khách cần mở lại giỏ để kiểm tra và chốt. [Xem kiểm thử](evidence/php-1817/report.md).

## 1.8.16 · Đọc báo giá và đối chiếu đơn

Tích hợp bản luồng 1.8.15 (4e56462 và 5d91b62). Xem [báo cáo và ảnh](evidence/php-1816/report.md). Cập nhật bằng mục Cập nhật của Admin sau khi sao lưu cấu hình và dữ liệu. Nếu cập nhật thủ công, giải nén ZIP vào htdocs, giữ các tệp dữ liệu, ảnh và cấu hình hiện có. Mở lại trang trong phiên mới và kiểm tra phiên bản trước khi thử thay ảnh.

- Mở mã BG ở Dán link. Xem tiền hàng, dịch vụ, phí shop và hai chặng giao trước khi đặt. Phí nội địa nguồn là thông tin tham khảo. Tổng hiển thị theo số lượng báo giá. Đối chiếu lại trong giỏ sau khi đổi số lượng.
- Admin chọn Xử lý BG ở từng mã. Chỉnh phí hoặc từ chối cần lý do nội bộ. Từ chối BG không phải hủy đơn. Để báo lại, khách gửi yêu cầu mới.
- Tại Sản phẩm, chọn ảnh chi tiết đã duyệt. Khách có thể xem, phóng lớn, cuộn và chuyển ảnh. Không tự đưa ảnh nguồn bị thay bằng bìa lên trang khách. Xem trước bản sửa chưa lưu. Mở lại sản phẩm sau khi lưu để đối chiếu.
- Ba lựa chọn thanh toán đều mô phỏng. Với Trả đủ, đợt đầu bằng tổng, còn lại theo kế hoạch bằng 0. Xem thực thu ở dòng riêng. Không dùng QR đối chiếu để chuyển tiền.
- Với banner, kiểm tra cả ba ảnh trong bản nháp, xuất bản, sau đó kiểm tra lại trên trang khách. Khôi phục ảnh trong lịch sử banner rồi hoàn tác nếu cần. Lịch sử đơn và kiểm kê là nhật ký, không có nút phục hồi mọi thay đổi sản phẩm hay giá.

## 1.8.15 · Xử lý báo giá

Trong Admin → Dán link, mở Xử lý BG theo đúng mã khách. Xác nhận phí bằng VND hoặc từ chối kèm lý do nội bộ. Mỗi mã tính phí một lần cho các phân loại cùng BG. Xem [hợp đồng](bg-contract.md) và [kiểm thử](evidence/php-1815/report.md). Khi rollback về bản chưa có phí và từ chối BG, tạm ngừng nhận đơn cho tới khi cập nhật lại để tránh dùng logic cũ. Sao lưu dữ liệu và cấu hình trước khi nâng cấp.

## 1.8.14 · Từ giỏ đến giao hàng

Tích hợp 1.8.13 tại b62ea0c. Xem [kiểm thử, ảnh và giới hạn](evidence/php-1814/report.md). Để cập nhật, sao lưu cấu hình và dữ liệu, dùng mục Cập nhật trong Admin hoặc giải nén ZIP đè mã trong htdocs, giữ nguyên cấu hình và kho dữ liệu. Kiểm tra phiên bản, ba ảnh trên trang chủ và lịch sử banner. Trong giỏ có nhiều phân loại, chọn mẫu, sửa số lượng và nhấn **Cập nhật giỏ**. Ba phương thức dùng cùng trường plan. Đối chiếu số hiện tại và còn lại trước khi chốt. Không chuyển tiền thật. Admin xem hướng dẫn cạnh thao tác đơn, nhập lý do sửa phí và đối chiếu số mới.

Không kèm dữ liệu hosting hoặc tiện ích nhập hàng. Không tự động lấy sản phẩm từ liên kết. 1688 do Admin nhập tay. Zalo và thanh toán mô phỏng. Không thay tỷ giá 3.500, phí 5%, cọc 50%, đã thu thật 0.

## 1.8.13 · Giỏ hàng và thông báo đơn

Cập nhật từ 1.8.12, giữ nguyên dữ liệu. Trong giỏ, chọn phân loại và bấm Cập nhật số lượng. Dòng cùng phân loại, mã báo giá, mẫu và ghi chú sẽ cộng số lượng. Khách xem thay đổi trạng thái tại Chat trong shop. [Bằng chứng và giới hạn](evidence/php-1813/report.md).

## 1.8.12 · Giao diện trắng xám

Bản giao diện trên nền f4d6825. Xem [ảnh và kiểm thử](evidence/php-1812/report.md). CSS, liên kết và bố cục trong shop.css, views.php, helpers.php và app.php. Không đổi giá, MOQ, ghép ảnh, quyền truy cập hoặc xử lý đơn. Tỷ giá 3.500, phí 5%, cọc 50% và các giá trị 0 giữ nguyên. Nhập 1688 thủ công. Thanh toán và Zalo mô phỏng.

* Thẻ, trang chi tiết và phóng to đọc bìa của đúng sản phẩm. Bỏ điều kiện theo tên Kẹp cáp. Tên giống nhau không còn làm mất ảnh. Ảnh riêng của yêu cầu vẫn theo chủ sở hữu. Nếu chưa có bìa riêng thì ảnh sản phẩm có thể xuất hiện. Quản trị cần kiểm tra ảnh gốc và lưu bìa sạch cho đúng mã sản phẩm nếu ảnh còn chữ Trung. Không tự OCR hay sửa ảnh.
* Sản phẩm phía khách dùng `/?p=shop#shop`. Phía quản trị tiếp tục dùng `/admin/?p=products`. Khi hiển thị, một số đích banner cũ như `/products`, `/products.php`, `/san-pham/` và `/?p=products` chuyển tới danh mục. Không ghi đè lịch sử. Đường dẫn cũ đã lưu ngoài trang không được chuyển hướng ở máy chủ.
* Sao lưu trước khi cập nhật. Trong Admin → Cập nhật, kiểm tra rồi cập nhật từ GitHub. Khi cập nhật thủ công giữ cấu hình và kho dữ liệu. Sau khi tải lại hãy kiểm tra phiên bản, logo, mục Banner và mở từng ảnh. Mặc định giữ tệp gốc trong giới hạn 350 KB mỗi ảnh. Bản cập nhật không thể phục hồi tệp đã mất trước đó.

## 1.8.11 · Báo giá và nhật ký

[Xem kết quả và giới hạn kiểm thử](evidence/php-1811/report.md). Kiểm tra số phiên bản ở chân trang và Admin sau cập nhật hoặc hoàn tác. Giữ nguyên cấu hình và dữ liệu khi cập nhật.

## 1.8.10 · Giao diện cửa hàng

Kế thừa luồng 1.8.9 (9cbb8de). Phần hiển thị nằm ở shop.css, views.php, helpers.php, verify.js, modules/editor.php và app.php. Giữ nguyên hợp đồng nút mua, giỏ, yêu cầu Zalo, MOQ và quy tắc 3.500 / 5% / 50%. Không thêm dữ liệu bán hàng giả.

Sao lưu dữ liệu trước khi dùng Cập nhật trong Admin. Giữ nguyên cấu hình và kho ảnh khi nâng cấp thủ công. Mở Banner, chọn ba tệp khác nhau, giữ tùy chọn lưu gốc (tối đa 350 KB mỗi tệp), lưu và kiểm tra bản công khai trong cửa sổ riêng. Trước đây khi bật xử lý ảnh, trình duyệt có thể gửi bản cắt nén thay tệp gốc. Cập nhật không khôi phục được tệp gốc đã mất. Nếu ba ảnh vẫn lỗi, kiểm tra phản hồi HTTP của từng ảnh và bản ghi tham chiếu trên hosting.

Với sản phẩm có tên chuẩn hóa bắt đầu bằng “Kẹp cáp”, hãy lưu ảnh bìa sạch riêng. Giao diện thẻ và chi tiết bỏ ảnh nguồn bị phản ánh khi chưa có bìa khác. Đây là biện pháp theo tên, có thể ảnh hưởng mẫu cùng tên. Chưa có nhận diện chữ trên ảnh tự động. [Ảnh kiểm thử và giới hạn](evidence/php-1810/report.md).

Gói [MooZ-InfinityFree.zip](../MooZ-InfinityFree.zip) chạy riêng bằng PHP 8.1+ 64-bit, HTTPS và PDO SQLite hoặc PDO MySQL với InnoDB. Không cần Node hay Composer. Đã thử cục bộ trên PHP 8.4 và MariaDB 11.8. Chưa xác nhận trực tiếp trên InfinityFree. Dùng site thử và database mới. Không nhập đơn, mật khẩu hay dữ liệu thật khi thử.

## Bản 1.8.9 · Luồng mua và kiểm kê

Sao lưu cấu hình, khóa và kho dữ liệu. Cài ZIP hoặc dùng Admin → Cập nhật. Tải lại trang để nhận verify.js. Vào Kiểm kê, kiểm tra dung lượng JSON, chạy đối chiếu ảnh, xem danh sách thiếu và trùng, lọc Lịch sử thao tác theo mã. Chỉ bổ sung tệp đã đối chiếu đúng BG. Trong Sản phẩm, lưu tên shop và nơi gửi đã dịch rồi mở lại để xác nhận. Trong Đơn, xác nhận riêng hai chặng vận chuyển. [Kiểm kê Sprint 1, ảnh chụp và giới hạn](evidence/php-189/report.md).

## Bản 1.8.8 · Báo giá và vận chuyển

Sao lưu cấu hình, khóa và dữ liệu trước khi cài. Sau nâng cấp từ 1.8.7, vào Admin → Kiểm kê để đối chiếu ảnh từng BG, bổ sung bản dịch thủ công và xác nhận hai chặng phí trên đơn. Khôi phục banner ở mục Banner khi còn phiên bản và ảnh nguồn. Khách tra mã trong yêu cầu của mình. Zalo và thanh toán chỉ mô phỏng. [Đối chiếu và kiểm thử](evidence/php-188/report.md)

## Bản 1.8.7 · Banner và ảnh bìa

Kế thừa giao diện 1.8.6 và luồng 1.8.5. Trước đây banner phụ trống và banner lỗi cùng có thể lấy ảnh bìa mặc định. Nay vị trí phụ thiếu ảnh, ảnh lỗi hoặc trùng ảnh đã dùng được bỏ khỏi trang khách. Admin vẫn giữ bản gốc và có thể thay ảnh trong Banner. Trang chủ và Báo giá có lời báo khi ảnh đang tải hoặc không tải được.

Sao lưu cấu hình, khóa và dữ liệu. Vào Admin → Cập nhật, kiểm tra rồi cài 1.8.7. Tải lại trang để nhận CSS và JavaScript mới. Không cần lưu lại banner để kích hoạt. Mở Admin → Banner, so sánh mã ảnh ở ba vị trí và trạng thái bản đang áp dụng. Muốn hiện thêm một banner, chọn tệp riêng hoặc URL ảnh khác, xem trước rồi xuất bản. Đối chiếu lại trang khách trong cửa sổ riêng. Nếu hai máy chủ cấp URL khác nhau cho cùng nội dung, ưu tiên tải bản gốc lên để so sánh theo tệp.

[Ảnh tải chậm, lỗi và thử trùng banner](evidence/php-187/report.md) · [Quy tắc giao diện](mooz-design.md)

## Bản 1.8.6 · Giao diện mua hộ

Đã tích hợp bản luồng 1.8.5. Báo giá hiển thị banner, các bước, tỷ giá, phí, cọc và ship theo cấu hình. Admin kiểm tra và nhập tay 1688. Khách gửi đơn đến shop, Zalo và thanh toán chỉ mô phỏng. Ba mục hướng dẫn ở chân trang dùng thời gian giao và chính sách hiện hành.

Sao lưu dữ liệu, cấu hình và khóa trước khi vào Admin → Cập nhật → Kiểm tra phiên bản và cài 1.8.6. Tải lại trang rồi đối chiếu Báo giá, Giỏ hàng, Đơn hàng và Admin → Link khách. Không cần nhập lại giá hay đồng bộ thủ công để đổi giao diện. Bản này không thay đổi cơ chế ghép ảnh.

[Bảng đối chiếu](mooz-ui-186.md) · [Ảnh và kiểm thử](evidence/php-186/report.md)

## Bản 1.8.5 · Luồng đặt hàng

Sao lưu cấu hình, khóa và dữ liệu trước khi cập nhật. Bản này giữ giao diện 1.8.4. Khi shop gửi lại báo giá riêng cho cùng BG, giá cũ hết hiệu lực. Bỏ món cũ và thêm lại từ báo giá mới. Máy chủ chặn mua hàng nội bộ. Tìm báo giá hỗ trợ tên shop, thẻ trong mô tả và link mobile cùng mã hàng công khai. [Bằng chứng kiểm thử](evidence/php-185/report.md).

## Bản 1.8.4 · Giao diện

Trang chủ ghép banner và tìm kiếm trên desktop, đặt bộ lọc ở đầu danh mục. Thẻ giữ ảnh vuông và tên hai dòng. Trang chi tiết, báo giá, giỏ, đơn và Admin dùng chung cấp chữ, nhãn và nút. Trạng thái chờ có ảnh đặt mã yêu cầu cạnh ảnh. Nhãn “Nội bộ · TEST” giúp người bán nhận ra hàng mẫu trong Admin → Sản phẩm.

Bản này chỉ thay đổi trình bày. Hàng có từ TEST đứng riêng trong tên, nhãn demo hoặc placeholder bị loại khỏi phần hiển thị cho khách. Khi giỏ cũ chứa hàng đó, trang giỏ yêu cầu bỏ món trước khi hiển thị lại tổng và biểu mẫu thanh toán. Không xóa dữ liệu. Quyền mua qua POST, bộ đếm giỏ và thống kê của cơ sở dữ liệu vẫn theo luồng hiện hữu. Không dùng bộ lọc hiển thị thay cho kiểm soát truy cập. Hãy để hàng nội bộ ở trạng thái nháp.

Sao lưu cấu hình, khóa và dữ liệu. Mở Admin → Cập nhật, kiểm tra phiên bản rồi cài 1.8.4. Tải lại trang khách và Admin để nhận CSS mới. Kiểm tra ở 390px, mở Tất cả và so sánh với Admin → Sản phẩm, đối chiếu ảnh BG-16 với tệp đúng mẫu của shop. Không có migration dữ liệu hay thay đổi cách lấy ảnh trong gói giao diện này. Nếu hosting đã dùng bản cao hơn, không cài lùi.

[Ảnh và kiểm thử 1.8.4](evidence/php-184/report.md) · [Phạm vi phối hợp trong hồ sơ giao diện](mooz-design.md)

## Bản 1.8.3

Sao lưu tệp cấu hình, khóa máy chủ và dữ liệu trước khi nâng cấp. Trong Admin → Cập nhật, kiểm tra phiên bản, cài 1.8.3 và tải lại cả hai giao diện. Không thay đổi cơ sở dữ liệu nguồn hay công thức 3.500 ₫/CNY, phí 5%, cọc 50%.

**Ảnh yêu cầu.** Trang chờ báo giá có thể nhận ảnh trước khi nhận giá. Ưu tiên ảnh riêng đúng mã BG và ảnh sản phẩm được phép sử dụng. Khi thiếu, chỉ dùng ảnh từ một sản phẩm công khai duy nhất cùng sàn và cùng mã, với các dạng URL được hỗ trợ của 1688, Taobao và Tmall. Bỏ qua tham số theo dõi. Không tự cấp quyền xem giá riêng, không lấy ảnh yêu cầu của khách khác. Không tự tải dữ liệu từ trang nguồn.

**Bổ sung ảnh.** Mở Admin → Kiểm kê → Bổ sung ảnh theo mã, đối chiếu từng link rồi chọn đúng tệp JPEG, PNG hoặc WebP tối đa 350 KB mỗi ảnh. Bấm Lưu ảnh đã chọn. Tối đa 16 yêu cầu thiếu ảnh mỗi lượt, tùy giới hạn tải của hosting. Nếu kho JSON thử gần 1 MB, sao lưu trước khi chuyển sang kho lớn hơn. Khi URL đã lưu nhưng không tải được, mở Link khách → tìm BG-16 → Đổi ảnh hoặc Bổ sung ảnh. Đối chiếu với khách đã gửi yêu cầu. Số URL đã lưu chưa chứng minh máy khách tải thành công.

**Nội dung mẫu.** Loại nhãn mẫu rõ ràng khỏi danh mục công khai, giữ bản ghi để sửa. Mở Kiểm kê → Rà soát tên và ảnh, chọn mã sản phẩm, sửa tên và ảnh rồi lưu. Tên loại hàng ngắn như “Balo” cần người bán đối chiếu để tránh xóa nhầm sản phẩm thật. Bản này không có OCR tự động cho mọi ảnh.

**AI.** Vào Cấu hình AI, nhập khóa và model dịch, model sửa ảnh rồi lưu. Bấm Kiểm tra kết nối để xác minh quyền đọc hai model. Thử dịch và sửa một ảnh được phép sử dụng, đối chiếu kết quả trước khi đăng. Không gửi khóa qua tin nhắn hoặc kèm ảnh chụp.

[Kiểm thử 16 yêu cầu, bằng chứng và giới hạn](evidence/php-183/report.md)

## Bản 1.8.2

**Tìm báo giá.** Xếp tên khớp chính xác trước, sau đó đến tên bắt đầu bằng cụm từ rồi tên có chứa cụm từ. Không ghép lịch sử yêu cầu vào kết quả. Tìm “tai nghe” khi chưa có sản phẩm phù hợp sẽ thấy thông báo trống. Vẫn có liên kết riêng tới lịch sử.

**Công khai và nội bộ.** Vào Admin → Nội dung → Logo, chọn ảnh và xem trước. Lưu nháp chỉ ghi nội bộ. Xuất bản áp dụng cho mục đang mở. Quay lại bản trước khôi phục ngay một bước riêng mục đó. Nhật ký lưu tối đa 20 thao tác mỗi mục. Khi kho JSON thử gần 1 MB, lưu ảnh hoặc nháp có thể bị từ chối. Sao lưu trước khi chuyển sang cơ sở dữ liệu lớn hơn.

**Kiểm kê.** Vào Admin → Kiểm kê để xem số sản phẩm, sản phẩm đang bán, yêu cầu và banner đang bật có nguồn ảnh, số còn thiếu và số dùng URL ngoài. Mở mã thiếu ảnh để bổ sung đúng mẫu. Nếu BG-16 đã có URL nhưng không tải được, vào Link khách → BG-16 → Đổi ảnh hoặc Bổ sung ảnh và tải tệp đúng mẫu. So sánh tại tài khoản gửi yêu cầu. Tình trạng có khóa không chứng minh model hoạt động. Dùng Cấu hình AI để kiểm tra quyền đọc model, sau đó dịch và sửa ảnh kiểm chứng. Bảng 20 mục là đối chiếu mã, gồm cả phần chưa triển khai.

Trang chủ đặt ảnh cạnh tìm kiếm trên màn hình rộng, giữ nguyên ảnh banner tải lên và đưa hướng dẫn xuống sau danh mục. Báo giá hiển thị ảnh và giá ngay dưới mã. Nút Đặt ngay có nền đậm, Thêm vào giỏ dùng viền. Nút Chốt đơn nằm sau số tiền phải trả để tránh che trường nhập trên điện thoại. Admin có liên kết đến danh sách từ đầu trang Sản phẩm, từng dòng hiển thị ảnh, tên, giá và trạng thái.

Sao lưu cấu hình, tệp khóa và dữ liệu trước khi nâng cấp qua Admin → Cập nhật. Sau khi cập nhật, tải lại trang, kiểm tra ảnh riêng của shop, BG-16 và tóm tắt thanh toán. Không đổi dữ liệu hoặc công thức tính. [Ảnh hai kích thước và kiểm thử](evidence/php-182/report.md).

## Bản 1.8.1

**Khôi phục ảnh sau bản 1.8.0.** Bộ lọc văn bản từng loại luôn URL ảnh hợp lệ trên AliCDN. Bản này kiểm tra riêng URL ảnh HTTPS, giữ đường dẫn và tham số ảnh, đồng thời tiếp tục ẩn link trang nguồn trên giao diện khách. Nếu URL bìa lỗi, MooZ thử ảnh sản phẩm đã lưu khi có. Admin thấy ảnh thu nhỏ hoặc lý do thiếu ảnh và cách thay tệp. Đơn mới lưu tham chiếu ảnh theo từng dòng. Đơn cũ chỉ tra lại ảnh công khai khi khớp chính xác khóa dòng và tên hàng.

**Ảnh báo giá.** Ưu tiên ảnh riêng đúng yêu cầu, rồi bìa và ảnh sản phẩm. Báo giá riêng có thể lấy ảnh công khai của sản phẩm trùng URL nguồn. Không sao chép ảnh riêng giữa khách hàng. Sau cập nhật, mở Admin → Link khách và tìm BG-16. Nếu shop chưa lưu ảnh hoặc CDN từ chối tải, mở Bổ sung ảnh và chọn tệp đúng mẫu. Đối chiếu ở tài khoản khách đã gửi yêu cầu. Cập nhật phần mềm không tự tạo ảnh cho một báo giá thiếu dữ liệu.

**Shop, ship và MOQ.** Ưu tiên các trường đã nhập và phí riêng theo báo giá, kể cả mức 0 đã xác nhận. Đọc thêm thông tin có nhãn trong mô tả cũ, chẳng hạn `Shop nguồn: Sen | Ship nội địa: 2,50 CNY | MOQ: 2 cái`. Kiểm tra lại các trường trước khi lưu. Nếu chưa có dữ liệu, giao diện yêu cầu xác minh. PHP không tự đăng nhập sàn để thu thập thông tin. Ship nội địa vẫn là số tham khảo. MOQ của sản phẩm áp dụng riêng cho mỗi phân loại. Khi shop tăng MOQ, khách cần cập nhật giỏ trước khi chốt. Mặc định vẫn là 3.500 ₫/CNY, phí 5%, cọc 50%, không thêm số liệu giả.

**Cấu hình AI.** Vào Admin → Cấu hình → Cấu hình AI hoặc mở liên kết trong Sản phẩm. Nhập API key, model dịch và model sửa ảnh rồi bấm Lưu cấu hình AI. Để trống khóa khi chỉ đổi model. Khóa trong Admin được ưu tiên so với MOOZ_OPENAI_KEY và OPENAI_API_KEY. Có thể xóa khóa đã lưu để quay về cấu hình máy chủ.

- Bật HTTPS, OpenSSL và cURL. Hosting cần cho phép kết nối tới api.openai.com. Khóa lưu bằng AES-256-GCM trong dữ liệu shop. Giữ tệp bảo vệ `mz-ai-key.php` ở thư mục cài đặt, sao lưu an toàn riêng và không đưa vào Git. Tệp này thuộc từng bản cài, không có trong ZIP.
- Bấm **Kiểm tra kết nối** sau khi lưu. MooZ gọi API thông tin của cả hai model. Kết quả chỉ xác nhận khả năng truy cập model. Để kiểm tra xử lý thật có tính phí, chọn một sản phẩm có quyền sử dụng, thử dịch tên và SKU, rồi sửa chữ trên một ảnh. Kiểm tra tính chính xác và lưu thủ công. Không gửi khóa qua chat.
- Chỉ yêu cầu chỉnh ảnh khi đã xem và phát hiện chữ hoặc nguồn cần xử lý. Tệp tải lên trực tiếp phù hợp khi CDN chặn trình duyệt đọc nội dung. Không có cơ chế tự động che ảnh theo tên miền hoặc tự nhận ảnh đã sạch.

**Phát hành.** Sao lưu dữ liệu và cấu hình trước khi cập nhật qua Admin → Cập nhật. Sau khi chuyển bản, kiểm tra cả trang khách và Admin. Xem [ảnh và nhật ký 1.8.1](evidence/php-181/report.md). Chưa xác nhận phiên bản cài trên hosting, ảnh của đơn thật, kết quả OpenAI thật hoặc thiết bị vật lý.

## Bản 1.8.0

**Ảnh và báo giá.** Trong Admin → Link khách, tìm BG-16, mở Bổ sung ảnh và chọn đúng ảnh nhà cung cấp. Ảnh riêng đi theo báo giá đến trang chi tiết và giỏ hàng. Máy chủ kiểm tra chủ yêu cầu và mã sản phẩm trước khi dùng ảnh riêng. Ảnh bìa đã duyệt được ưu tiên khi không có ảnh riêng. Danh sách sản phẩm và báo giá đánh dấu mục thiếu ảnh. Banner chưa có ảnh dùng bìa MooZ mặc định. Không lấy ảnh của khách khác hay tự gán ảnh thử vào dữ liệu cửa hàng.

**Dịch và sửa bìa.** Mở Admin → Sản phẩm. Gợi ý dịch xử lý tên, mô tả, phân loại cách nhau bằng dấu phẩy và chú thích. Các nút Làm lại ảnh, Dịch chữ trên ảnh và Xóa chữ Trung dùng ảnh xem trước. Nên tải trực tiếp JPEG, PNG hoặc WebP. Nếu trình duyệt chặn đọc ảnh ngoài, hãy dùng tệp. Duyệt bản dịch, số SKU, màu sắc, chi tiết và chữ trên ảnh trước khi lưu. Ảnh kết quả được nén WebP tối đa 350 KB. Chỉ thao tác lưu mới áp dụng thay đổi.

**Cấu hình AI.** Cần PHP cURL, HTTPS ra api.openai.com và quyền dùng gpt-4.1-mini cùng gpt-image-1. Đặt OPENAI_API_KEY ở môi trường máy chủ. Trên hosting không hỗ trợ biến môi trường, có thể định nghĩa hằng MOOZ_OPENAI_KEY trong config.php nội bộ sau kiểm tra MOOZ_CONFIG và trước return. Không đưa khóa vào Git, JavaScript, ảnh chụp hay gói ZIP. Chỉ gửi dữ liệu được phép tới OpenAI. Thao tác có thể phát sinh phí. Khi thiếu khóa, Admin nhận thông báo và vẫn sửa tay được. Một số chú thích ngắn có từ điển cục bộ được ghi rõ.

**Giao diện.** Thẻ và chi tiết khách lọc chữ Hán và URL nguồn. Admin giữ đường dẫn để kiểm tra nhà cung cấp. Gửi liên hệ chuyển thông tin qua chat của shop. QR chỉ dùng đối chiếu mã đơn và khoản đến hạn. Shop xác nhận thu tiền thủ công. Mặc định vẫn là 3.500 ₫/CNY, phí 5%, cọc 50%. Không có thay đổi schema hoặc đặt lại cấu hình cửa hàng.

**Cập nhật.** Sao lưu cấu hình và dữ liệu, dùng mục cập nhật GitHub trong Admin hoặc gói ZIP cho cài mới. Đối chiếu [kết quả thử](evidence/php-180/report.md) và [phạm vi so với mooz-test](mooz-test-compare.md). Kiểm tra lại ảnh BG-16 trên dữ liệu thực, thiết bị thật và dịch vụ AI sau khi triển khai.

## Bản 1.7.6

- Vào Nội dung → Thông báo để bật hoặc tắt và **Xuất bản**. Nếu chưa cấu hình, cửa hàng hiển thị cảnh báo thử nghiệm. Khi tắt, văn bản vẫn còn để bật lại. Logo dùng tên cửa hàng khi chưa chọn ảnh.
- Vào Link khách → Bổ sung ảnh theo mã BG. Chọn file hoặc dán URL ảnh HTTPS đúng mẫu, nhập ship nội địa CNY nếu biết. Để trống ship để dùng thông tin sản phẩm. Chỉ nhập 0 nếu đã xác nhận miễn phí. Khoản này hiển thị tham khảo theo tỷ giá shop và chưa cộng vào tổng. Cập nhật không tự tạo số ship hoặc ảnh. Ưu tiên ảnh riêng của yêu cầu rồi đến bìa đã chọn trên thẻ, giữ ảnh gốc cho chi tiết.
- Kiểm kê → P1 → Mobile 390px. Thử bằng Chromium mô phỏng cảm ứng, chưa xác nhận trên thiết bị vật lý. Xem [log thử](evidence/php-176.txt). Chạy `python tests/php_release176.py MooZ-InfinityFree.zip /tmp/check176 ../mooz-test --touch` sau khi cài môi trường thử như bản 1.7.5.

## Bản 1.7.5

- Trong Sản phẩm, mở món cần sửa rồi tới **Ảnh bìa thẻ sản phẩm**. Chọn file JPEG, PNG, WebP tối đa 350 KB hoặc URL HTTPS, căn vùng ảnh và kiểm tra bản xem trước. Ảnh bìa độc lập với ảnh gốc. Chép chữ Trung để nhận gợi ý từ từ điển nhỏ hoặc Translator của trình duyệt nếu có. Shop duyệt chú thích trước khi lưu. Không tự OCR hay xóa chữ trong ảnh.
- Trong Nội dung, mở **Logo**, **Thông báo**, **Nội dung** hoặc **Banner**. Mỗi mục có nháp, xuất bản, quay lại và 20 dòng lịch sử riêng. Nhật ký cũ giữ tên nhóm cũ, không suy đoán tác giả riêng của từng trường.
- Ảnh báo giá ưu tiên ảnh riêng đúng mã, tiếp theo là ảnh sản phẩm được phép xem, cuối cùng là ảnh bìa sản phẩm đó. Nếu chưa có, vào Link khách → Bổ sung ảnh đúng mã. Không lấy ảnh riêng từ mã khác dù cùng URL.
- Kho JSON thử nghiệm giới hạn 950.000 byte cho toàn bộ bản ghi đã mã hóa. Nhiều ảnh lớn có thể khiến ghi tiếp bị từ chối. Dùng ảnh nhẹ và sao lưu, dùng SQLite hoặc MySQL cho kho nhiều ảnh. Cập nhật mã không chuyển dữ liệu sang kho khác.
- [Log kiểm thử](evidence/php-175.txt). Chạy python tests/php_cards175.py MooZ-InfinityFree.zip /tmp/cards ../mooz-test, python tests/php_sections175.py MooZ-InfinityFree.zip /tmp/sections và python tests/php_migrate175.py /tmp/original174.zip MooZ-InfinityFree.zip. Cần Playwright, Chromium, PHP 8.4 và ZIP gốc 1.7.4 để thử nâng cấp.

## Bản 1.7.4

Sao lưu mã, cấu hình và dữ liệu trước khi bấm Cập nhật từ GitHub. Bản mới không tự thêm ảnh vào yêu cầu cũ.

- Trong **Link khách**, lọc theo mã, chọn **Bổ sung ảnh BG-…** ngay dưới yêu cầu. Kiểm tra mã và link gốc, chọn tệp rồi lưu. Màn hình chỉ nhận ảnh gốc JPEG, PNG, WebP đến 350 KB, tối đa 16 megapixel. Xóa metadata nhạy cảm trước khi tải. Ảnh thuộc về yêu cầu này. Khách xem ở danh sách báo giá của mình và chi tiết mở từ đó. Trang danh mục chung không sử dụng ảnh riêng. Giá, hạn và trạng thái giữ nguyên. Nếu báo giá chưa có sản phẩm, ảnh xuất hiện trên dòng chờ.
- Trong **Banner**, mã IMG là 12 ký tự đầu của SHA-256 ảnh lưu, mã URL là dấu vân tay của địa chỉ và MOOZ-DEFAULT là ảnh mặc định. Chọn Giữ ảnh gốc nếu muốn giữ từng byte của tệp.
- Trong **Cấu hình**, nhập thông số và chọn Lưu nháp và xem trước. So sánh ví dụ ba món 1 CNY, chọn Xuất bản cấu hình khi đã kiểm tra. Quay lại bản trước chỉ đổi thông số của mục này. Lịch sử 20 lần gần nhất ghi người sửa, thời gian và các giá trị. Đơn đã tạo giữ bảng giá cũ. Giỏ cần xác nhận lại khi giá đã đổi.
- Trang chủ đang mở kiểm tra phiên bản sau mỗi 2,5 giây khi hiển thị và chưa nhập liệu. Đây là chu kỳ kiểm tra, thời gian thực tế còn phụ thuộc vào mạng và máy chủ. Chủ động tải lại sau khi nhập liệu nếu cần. Theo dõi giới hạn yêu cầu của hosting.
- **Kiểm kê** ở /admin/?p=inventory hiển thị 20 nhóm đối chiếu theo P0/P1/P2, đóng gói từ docs/mooz-test-compare.md và docs/evidence/mooz-173.txt. Xem [log thử](evidence/php-174.txt). Lệnh chạy cục bộ là `python tests/php_release174.py MooZ-InfinityFree.zip /tmp/mooz174 ../mooz-test`. Thêm `--touch` để kiểm tra thao tác chạm trong Chromium 390px. BG-16 và BG-17 trong phép thử được tạo ở dữ liệu tạm, không liên quan đến đơn hay yêu cầu trên hosting.

## Bản 1.7.3

Sao lưu trước khi cập nhật từ 1.7.2. Trang chủ đang mở kiểm tra bản công khai mỗi 10 giây khi hiển thị và chưa có nhập liệu. Khi đang điền form hoặc mở hộp thoại, hãy hoàn thành trước rồi tải lại. Khách tải trang mới nhận ngay nội dung đã xuất bản.

Tại Banner, bật **Giữ ảnh gốc** trước khi chọn từng tệp JPEG, PNG hoặc WebP dưới 350 KB. Chế độ này giữ cả metadata ảnh. Loại thông tin vị trí trước khi tải. Mặc định trình duyệt vẫn cắt và nén. Sau khi xuất bản, đối chiếu mã ảnh ở từng vị trí. Hai thẻ phụ ở dưới khối ba bước. Bản cập nhật không tự chèn banner thử vào shop.

Trong Link khách, mở sản phẩm theo mã yêu cầu. Chỉ thêm ảnh vào báo giá riêng đã gửi sẽ giữ hạn và quyền xem ban đầu. Nếu sửa giá hoặc sản phẩm, cần gửi lại báo giá. Không dùng ảnh minh họa cho mặt hàng thật.

Kiểm tra bằng `python tests/php_release173.py MooZ-InfinityFree.zip /tmp/review ../mooz-test` với Python Playwright, PHP 8.4 và Chromium. Hai ảnh mẫu lấy từ workflow/assets tại mooz-test 0ce8aaa. [Log thử](evidence/php-173.txt) · [Đối chiếu](mooz-test-compare.md).

## Nâng từ 1.7.1 lên 1.7.2

Sao lưu trước khi dùng /admin/updates/. Kiểm tra nhãn phiên bản sau khi cập nhật.

- Trong /admin/?p=banners chọn tệp bên dưới khung ảnh từng vị trí, kiểm tra xem trước, lưu nháp rồi xuất bản. Khi JavaScript tắt vẫn tải được tệp gốc JPEG, PNG hoặc WebP tối đa 350 KB và 16 megapixel bằng multipart. Ảnh gốc không được xóa metadata, nên loại bỏ thông tin vị trí trước khi tải. Ảnh được lưu trong kho dữ liệu hosting. Xem trước trực tiếp và cắt ảnh cần JavaScript.
- /admin/?p=content và Banner tách riêng nháp, xuất bản và quay lại. Quay lại áp dụng ngay cho mục đang xem và giữ bản nháp đã lưu. Thay đổi chưa lưu trên form sẽ mất khi chuyển trang. Lịch sử chung có người sửa, hành động và giờ Việt Nam. Không dựng lại lịch sử chưa được ghi. Khách thấy bản mới ở lần tải trang tiếp theo.
- /admin/?p=products nhận URL hoặc tệp ảnh tối đa 350 KB. Tệp được ưu tiên nếu nhập cả hai. Nhập thông tin nhà cung cấp đã kiểm chứng rồi lưu. Dữ liệu cũ thiếu thông tin cần shop bổ sung. Với báo giá riêng, gửi lại theo đúng yêu cầu nếu đổi sản phẩm. Ship nội địa và MOQ là thông tin tham khảo.
- [Kiểm kê mooz-test](mooz-test-compare.md) · [Log thử](evidence/php-172.txt). Chạy python tests/php_release172.py MooZ-InfinityFree.zip /tmp/mooz172 với PHP 8.4, Chromium và Playwright.

## Từ 1.7.0 lên 1.7.1

Sao lưu trước khi vào /admin/updates/ và chọn Cập nhật từ GitHub. Không cài lại. Kiểm tra phiên bản sau khi tải lại.

- /?p=quotes nhận từ khóa hoặc link. Tìm trong sản phẩm đã duyệt, có nút mở tìm kiếm 1688. Không tự lấy dữ liệu từ sàn. Link chưa khớp được điền sẵn vào form, khách cần bấm Gửi link. Thông tin shop, MOQ, nơi gửi và ship nội địa do shop xác nhận trong Sản phẩm. Ship nội địa là thông tin tham khảo, không tự cộng vào đơn.
- Giỏ hiển thị số còn lại sau cọc cho cả ba lựa chọn. Đơn hàng có nhãn phương thức riêng với trạng thái thu tiền. Xem chi tiết đơn để mở một đơn theo mã và tài khoản.
- /admin/?p=banners → Chọn ảnh tải lên → điều chỉnh cắt → Tải lên hosting và lưu nháp → Xuất bản. Ảnh WebP được lưu trong kho dữ liệu của shop. Không cần FTP. Ảnh bìa mặc định được nhúng vào CSS trong gói phát hành, dùng khi đợi tải banner.
- /admin/?p=content → chọn logo từ máy hoặc nhập URL, chỉnh riêng địa chỉ liên hệ và địa chỉ kho. Bấm Xuất bản và kiểm tra lịch sử bên dưới. Từ 1.7.2, nút quay lại nội dung có hiệu lực ngay.

Kiểm tra bằng python tests/php_release171.py MooZ-InfinityFree.zip /tmp/mooz171 với Chromium, Playwright và PHP 8.4. [Kết quả thử cục bộ](evidence/php-171.txt).

## Nâng từ 1.6.7 lên 1.7.0

Tạm dừng nhận đơn và sao lưu config.php, dữ liệu, mã và con trỏ phiên bản trước khi dùng **Cập nhật từ GitHub**. Sau cập nhật cần đăng nhập lại. Mở Cập nhật và kiểm tra phiên bản. Phiên cũ và giỏ tạm không được chuyển. Các đơn, link và chat cũ vẫn ở kho dữ liệu để shop đối soát quyền sở hữu. Khách chỉ thấy lịch sử mới theo tài khoản hoặc phiên riêng. Đăng nhập trước khi gửi yêu cầu để xem lại trên thiết bị khác. Quay về mã cũ có thể mở lại lỗi riêng tư, chỉ thử trên bản sao cách ly.

**Banner và nội dung.** Vào /admin/?p=banners để xem ảnh bìa hiện hành, đổi URL HTTPS hoặc chọn ảnh và chỉnh phóng. Trình duyệt cần JavaScript và WebP để cắt ảnh 1000 × 500, tối đa 65 KB sau nén. Nếu ảnh quá lớn, chọn ảnh ít chi tiết hơn hoặc dùng URL. Kéo tay nắm hoặc bấm mũi tên. Banner bật đầu tiên làm bìa, các banner tiếp theo hiển thị dưới dạng thẻ. Hai nút xem trước đổi chiều rộng và tỷ lệ minh họa. Kiểm tra cả đường dẫn nút trước khi xuất bản.

Từ 1.7.2 nội dung và banner có nháp riêng. Lịch sử nội bộ lưu 20 thao tác gần nhất kèm người sửa và giờ Việt Nam. Tỷ giá và phí tiếp tục nằm ở Cấu hình, có hiệu lực khi lưu và dùng chung cho giá công khai lẫn giỏ. Đơn đã chốt có bảng giá riêng.

**Báo giá và đơn.** Tìm trong danh mục đã duyệt. Không tự lấy thông tin sàn. Ở Link khách, mở mã BG, chọn Báo riêng, kiểm tra nguồn và gửi báo giá. Mỗi báo giá riêng tạo sản phẩm ẩn gắn với yêu cầu có thời hạn. Đăng bán qua Lưu sản phẩm sẽ công khai. Từ 1.8.0, shop nhận thông tin liên hệ qua chat và QR chứa mã đối chiếu đơn. Trả sau thu khi nhận, cọc làm tròn lên đến đồng và trả đủ yêu cầu toàn bộ ngay. Đổi lựa chọn chỉ cập nhật dự kiến. Chỉ nút Chốt đơn xác nhận đơn. Tạo mã khôi phục trước tại Hồ sơ và cất riêng.

**Mã nguồn.** Chạy python3 hosting/package_php.py để ghép các module và thư viện QR vào helpers.php trong ZIP và nguồn cập nhật. Chạy bản giải nén của ZIP. Dùng python tests/php_release170.py MooZ-InfinityFree.zip /tmp/mooz-proof với PHP 8.4, Chromium và Playwright để kiểm tra luồng chính. SQLite và MySQL thêm bảng mz_meta khi cần. JSON giữ metadata trong một bản ghi kỹ thuật ẩn của mz_banners. Hãy kiểm tra dung lượng trước khi tải ảnh.

## Giao diện 1.6.7

Bản 1.6.7 đánh dấu đúng mục đang xem, giữ kích thước ảnh bìa khi tải và cân lại khung sản phẩm chưa có ảnh. Kiểm tra bằng `python tests/php_header.py MooZ-InfinityFree.zip /tmp/mooz-header` với PHP 8.4, Playwright và Chromium.

Sau khi đối chiếu thành công với commit GitHub hoặc cài bản mới từ commit đã xác minh, trang hiện **Đã mới nhất** và ẩn nút cài trong 5 phút của phiên quản trị. Bấm **Kiểm tra phiên bản** bất kỳ lúc nào để tìm bản mới hoặc phát hiện file khác. Khi hết hạn, nút cài xuất hiện lại và vẫn kiểm tra trước khi ghi.

Bản 1.6.5 tách giá khỏi nút sửa giỏ, đồng bộ số lượng sau khi thêm và ghi rõ thanh toán sau khi shop liên hệ. Nếu chưa xác nhận được, mở giỏ kiểm tra trước khi thêm lại. Link có nháp vẫn chờ báo giá đến khi đăng bán.

**Từ 1.6.4**. Giờ đơn, tin nhắn và lịch sử cập nhật hiển thị theo Asia/Ho_Chi_Minh. Dữ liệu vẫn lưu UTC. Khi mở Dán link và còn chờ, trang kiểm tra lại sau mỗi 8 giây trong lúc tab hiển thị. Nếu tắt JavaScript, dùng Kiểm tra báo giá. Bấm Xem sản phẩm khi shop đã đăng bán đúng link.

**Một lần khi nâng cấp từ bản cũ**. Vào /admin/updates/ và chọn **Bật trang lỗi MooZ** để tạo admin/links/index.php. Gói cập nhật chỉ đổi mã trong thư mục phiên bản nên điểm vào này cần được tạo riêng. Nút chỉ hiện khi thiếu file và không ghi đè file cũ. ZIP cài mới có sẵn điểm vào. /admin/links/ trả HTTP 404 kèm lối đi đúng cho quản trị viên. Dùng /admin/?p=links để làm việc. Không cần sửa .htaccess. Đường dẫn vật lý khác chưa có điểm vào vẫn do hosting xử lý.


Hàng chờ nhóm theo URL giống hệt nhau. Mỗi khách chỉ thấy yêu cầu của mình. Mở **Tiếp tục nháp** để hoàn tất giá và phân loại. Sau khi shop duyệt, khách bấm **Kiểm tra báo giá** trong Dán link. Đường dẫn có tham số khác nhau vẫn được tách riêng.

Khách có thể gửi link tại trang chủ, tìm theo tên, lọc theo nguồn, sắp xếp giá và dùng nút + khi bật JavaScript. Nếu tắt JavaScript, mở chi tiết để thêm giỏ. Báo giá vẫn do shop duyệt.

Vào /admin/ để xem tổng giá trị đơn đã đặt (chưa đối soát thanh toán), mở hàng chờ báo giá, lọc trạng thái và tìm theo mã đơn, người nhận hoặc điện thoại. Danh sách phân trang 20 đơn. Nháp sản phẩm nằm trong Sản phẩm → Nháp → Tìm.

[Trang chủ](evidence/shop-desktop.png) · [Quản trị](evidence/php-admin.png) · [Quản trị trên điện thoại](evidence/seller-phone.png)

## Cập nhật trực tiếp từ GitHub từ bản PHP 1.5.0

**Lịch sử và dung lượng từ 1.5.3.** Trang quản trị hiển thị 4 lượt cập nhật hoặc quay lại gần nhất (giờ Việt Nam), gồm cả lỗi xử lý gói. Kiểm tra phiên bản không thêm dòng. Bản cũ chỉ cung cấp lần chuyển gần nhất. Sao lưu thêm mz-update-history.php để giữ lịch sử và tùy chọn. Dọn tự động mặc định tắt. Khi bật, sau khi cài thành công sẽ dọn như nút Dọn dẹp ngay. Dung lượng tính theo byte của mã tải về và file tạm của trình cập nhật. Giữ mã gốc, bản đang dùng và bản dự phòng gần nhất. Thư mục có file ngoài danh sách hoặc liên kết tượng trưng được bỏ qua. Bản đã dọn không thể khôi phục từ hosting.

**Nếu bản gốc 1.5.0 vẫn báo không có bản mới** và chưa từng chuyển bản (không có mz-release.json), sao lưu rồi giải nén [bản vá](../MooZ-Updater-Fix.zip) đè duy nhất htdocs/updater.php. Bấm kiểm tra và cập nhật lại. Không chạy trình cài.

**Một lần trên bản 1.3 hoặc 1.4.** Tạm dừng nhận đơn và sao lưu mã nguồn, config.php, dữ liệu (toàn bộ mz-json-*.php khi dùng JSON). Tải [ZIP PHP](https://raw.githubusercontent.com/mktminhqpbga-glitch/web-oder-trung/main/MooZ-InfinityFree.zip) rồi giải nén đè mã trong htdocs. Giữ file cấu hình và dữ liệu cũ, giữ các quy tắc hosting riêng trong .htaccess. Không vào /install/. Nếu hiện trình cài, dừng lại và kiểm tra config.php. Vào [trang cập nhật](https://mooz.gt.tc/admin/updates/) và kiểm tra phiên bản.

**Các lần sau.** Đăng nhập quản trị, sao lưu trước và bấm **Cập nhật từ GitHub**. Nút này tự kiểm tra, tải và chuyển bản nếu có bản mới. Nút **Kiểm tra phiên bản** chỉ xem thông tin. Trang không tự chạy cập nhật khi chưa bấm. Sau khi đổi, kiểm tra trang chủ, đơn cũ và đăng nhập. Nếu cần chọn **Quay lại bản trước**. Không khôi phục hoặc sửa dữ liệu khi đổi bản. Nếu hosting chặn HTTPS tới raw.githubusercontent.com, thiếu cURL lẫn allow_url_fopen, thiếu dung lượng hoặc quyền ghi, phải xử lý điều kiện đó trước.

**Khôi phục sự cố.** Giữ lại các thư mục mz-code-* và mz-release.json. Nếu phiên bản mới làm trang quản trị ngừng chạy, dùng File Manager sao lưu rồi đổi tên mz-release.json để quay về mã gốc đã giải nén, với điều kiện dữ liệu còn tương thích. Không xóa config.php, file dữ liệu hay thư mục bản cũ. Nếu cần cập nhật thủ công khi đã có mz-release.json, giải nén ZIP đầy đủ trước rồi đổi tên file trỏ phiên bản này. Bản cũ vẫn chiếm dung lượng. Chỉ dọn sau khi sao lưu và đối chiếu active, previous.

**Phát hành cho người viết mã.** PHP hỏi GitHub API lấy commit main rồi đọc hosting/php-release.json theo commit đó qua HTTPS. Nếu chỉ đọc được nhánh dự phòng thì chưa thể xác nhận commit mới nhất. Chỉ người tin cậy được ghi vào main. Nên bật bảo vệ nhánh và yêu cầu duyệt mã. SHA-256 trong cùng gói kiểm tra toàn vẹn file, không phải chữ ký độc lập. Khi phát hành, tăng phiên bản x.y.z trong infinity/version.txt và cập nhật thông tin trình cài, chạy python3 hosting/package_php.py, kiểm thử rồi đẩy ZIP, mã PHP và file phát hành lên main cùng commit. Chỉ thay mã trong danh sách cho phép. Thay đổi loader index.php, .htaccess, điểm vào admin/install, cấu trúc kho dữ liệu không tương thích hoặc định dạng gói cần quy trình riêng. Không nhận đường dẫn hay nội dung PHP qua trình duyệt. Không cần token GitHub cho repo công khai. Giới hạn 1,5 MB cho gói JSON.

[Ảnh giao diện](evidence/php-updates.png) · [Log kiểm thử](evidence/php-170.txt). Chạy python tests/infinity.py upgrade php /đường/dẫn/bản-1.4.0.zip. Bản 1.7.5 trong test là giả lập cục bộ.

## Nâng cấp 1.3.0 lên 1.4.0

Bản PHP chuyển một phần chức năng từ [bản Node 5f1348b](https://github.com/mktminhqpbga-glitch/web-oder-trung/commit/5f1348be22c35ee14ebca5aa8fce3e319ec0a1eb). Có ba vị trí banner nhập thủ công, kiểm tra nguồn và giá trước khi đăng sản phẩm có link, đếm và lọc đơn theo trạng thái, sửa số lượng giỏ. Chưa chuyển MCP, tạo banner bằng AI, tự cài cập nhật, báo phí theo cân nặng hoặc toàn bộ luồng vận hành Node. Các sản phẩm cũ vẫn giữ trạng thái đăng bán.

1. Tạm ngừng nhận đơn, sao lưu riêng toàn bộ mã, config.php và dữ liệu. Nếu dùng JSON, giữ cả bộ mz-json-*.php.
2. Chỉ tải MooZ-InfinityFree.zip. Giải nén đè mã vào htdocs. Giữ quy tắc hosting tùy chỉnh trong .htaccess nếu có. Không xóa file cũ và không cài lại.
3. Kiểm tra /admin/updates/ hiển thị 1.4.0, đối chiếu đơn cũ và tài khoản. Nếu thấy trang cài đặt, dừng lại, kiểm tra đúng thư mục và config.php. Vào /admin/?p=banners để đổi ảnh bìa. Tải lại trang chủ để kiểm tra. Nếu cần quay lại, dùng bản sao đồng bộ cả mã và dữ liệu trước khi nhận đơn trở lại.

[Log thử nâng cấp](evidence/php-140.txt). Dùng python tests/infinity.py upgrade php /đường/dẫn/gói-1.3.0.zip với gói cũ lấy từ commit ed53058.

## Cài mới bằng JSON (mặc định)

Học cách lưu file và khóa ghi từ [mooz-test, JsonStore](https://github.com/mktminhqpbga-glitch/mooz-test/blob/401979a2a3511b10080fa4a518c708d03cddc651/app/Store.php#L167). Định dạng dữ liệu riêng cho web order. Không dùng config.php, dữ liệu hay tài khoản mẫu của mooz-test.

1. Sao lưu riêng các file cũ. Giải nén **MooZ-InfinityFree.zip** trực tiếp vào htdocs đúng tên miền, ghi đè mã nguồn, giữ nguyên dữ liệu và config.php nếu có. Không dùng gói sửa 1.0.
2. Vào [trang cài JSON](https://mooz.gt.tc/install/?db=json), kiểm tra dòng JSON · 1.8.5. Nếu shop đã cài thì giữ nguyên cơ sở dữ liệu cũ, không chuyển đổi tự động.
3. Tạo file trống tên owner-…txt đúng như trên màn hình nếu chưa có. Giữ nguyên cửa sổ, nhập tên và mật khẩu quản trị riêng, bấm Cài đặt MooZ. Không cần JavaScript, MySQL hay kiểm tra HTTP 403.
4. Đăng nhập /admin/ và tạo sản phẩm thử.

Chỉ dùng cho cửa hàng thử ít dữ liệu. PHP dùng PDO SQLite trong RAM để chạy truy vấn và OpenSSL AES-256-GCM để lưu bản JSON mã hóa. Cần flock, quyền tạo file và đổi tên trong htdocs. Có giới hạn file 950.000 byte kể cả mã hóa. Mỗi lượt đọc nạp toàn bộ dữ liệu, các lượt ghi thực hiện tuần tự. Không dùng cho lưu lượng lớn. Khi sao lưu, tạm dừng ghi và sao chép riêng **config.php cùng tất cả mz-json-*.php**. Mất khóa trong config.php sẽ không đọc được dữ liệu. Không đưa các file này vào GitHub hoặc thư mục tải xuống. Máy chủ phải thực thi PHP an toàn. Không đổi sang hosting tĩnh.

[Kiểm thử JSON và hồi quy](evidence/json.txt). Chạy python tests/infinity.py json php với PHP 8.4, Playwright và Chromium.

## Hosting chặn ghi ngoài htdocs

Với cài mới, giải nén toàn bộ MooZ-InfinityFree.zip trực tiếp vào htdocs. Không xóa config.php hay thư mục dữ liệu hiện có. Mở [SQLite cho hosting giới hạn](https://mooz.gt.tc/install/?db=guard). Giữ tab, tạo file xác minh trống đúng tên đang hiển thị nếu chưa có. Bấm **Kiểm tra bảo vệ thư mục**, chờ xác nhận rồi đặt tên quản trị và mật khẩu 12–72 byte. Bấm **Cài đặt MooZ**.

Bản 1.2.2 cần Apache hỗ trợ Require và Files trong .htaccess. Nếu nâng từ 1.2.1 khi chưa cài xong, bấm lại Kiểm tra bảo vệ thư mục để tạo bộ thử mới. Sau xác minh chủ hosting, PHP tạo thư mục mz-store-… ngẫu nhiên và đặt quy tắc cấm truy cập. JavaScript kiểm tra control.txt phải đọc được đúng mã ngẫu nhiên do máy chủ kiểm lại khi gửi form. Ba file còn lại phải trả HTTP 403, không phụ thuộc nội dung trang lỗi. Nếu PHP thiếu PDO SQLite, hosting chặn cả file đối chứng, chặn JavaScript hoặc bỏ qua quy tắc, không tiếp tục. Không bỏ kiểm tra để ép cài.

Dữ liệu chế độ này nằm bên trong htdocs, phụ thuộc vào máy chủ luôn thực thi .htaccess. Không đổi máy chủ hay cấu hình mà chưa kiểm tra lại bảo vệ. Không xóa, đổi tên, chia sẻ hay công khai thư mục mz-store-… và config.php. Không đăng ZIP sao lưu trong web. Sao lưu riêng cả thư mục gồm file ẩn .htaccess và config.php khi không có ghi. Không dùng trên máy chủ tĩnh. Ưu tiên thư mục ngoài web nếu có quyền. Không dùng để chứa dữ liệu thật trước khi xác nhận bảo vệ trên hosting.

[Log Apache, PHP và Chromium](evidence/guard-122.txt). Chạy tests/infinity.py guard apache2 /đường/dẫn/modules với Apache 2.4, mod_php 8.4 và PDO SQLite. Chạy tests/infinity.py unsafe php với PHP server bỏ qua .htaccess để thử nhánh từ chối.

## Cài SQLite không cần MySQL

Sao lưu trước. Giải nén gói đầy đủ vào htdocs của tên miền, giữ nguyên config.php nếu có. Không để index.html cũ được ưu tiên hơn index.php. Mở [cài đặt SQLite](https://mooz.gt.tc/install/?db=sqlite). Nếu đã có config.php, hệ thống tiếp tục dùng cấu hình cũ. Bản này không tự chuyển dữ liệu.

Đối với cài mới, tạo file xác minh trống đúng tên đang hiện trong htdocs nếu chưa có. Chỉ nhập tên quản trị, mật khẩu riêng 12–72 byte rồi bấm **Cài đặt MooZ**. Đăng nhập tại /admin/. Tài khoản quản trị không phải tài khoản khách.

Chế độ lưu ngoài web yêu cầu PDO SQLite và quyền tạo thư mục riêng .mooz-private bên cạnh htdocs, ngoài vùng web công khai. Mỗi thư mục cha chỉ dùng cho một cửa hàng. Không đưa dữ liệu này vào htdocs. Khi sao lưu, tạm dừng ghi rồi sao lưu cả thư mục riêng và config.php. Không xóa hoặc ghi đè các file đó khi cập nhật. Nếu nhà cung cấp chặn, thử chế độ hosting giới hạn ở trên. Chưa kiểm chứng quyền trên InfinityFree thật.

[Log thử nghiệm SQLite và MySQL](evidence/storage.txt). Chạy tests/infinity.py sqlite php và tests/sqlite_limits.py php bằng Python có Playwright.

## Cài MySQL trong trình duyệt

1. Trong bảng điều khiển hosting, chọn đúng tên miền, bật HTTPS. Tạo database trống ở **MySQL Databases**. Ghi lại MySQL Hostname, Database Name, Username và mật khẩu database trong nơi riêng tư. Không gửi vào chat.
2. Sao lưu thư mục web và database trước khi đổi. Tốt nhất dùng thư mục gốc sạch. Chuyển mã nguồn cũ, các file ZIP, SQL, file cấu hình và bản sao ra ngoài vùng công khai. Đặc biệt tránh giữ index.html cũ. Nếu đã có .htaccess, sao lưu và gộp quy tắc DirectoryIndex thay vì ghi đè tùy tiện.
3. Tải riêng **MooZ-InfinityFree.zip**. Dùng **Upload & Unzip** vào htdocs của đúng tên miền. Phải có htdocs/index.php, admin/index.php, install/index.php, hero.webp và shop.css. Không giải nén toàn bộ repo. Nếu hosting báo 500 do cấm DirectoryIndex, dùng cấu hình mặc định của host với index.php duy nhất ở gốc và kiểm tra log.
4. Mở [trình cài MySQL](https://mooz.gt.tc/install/?db=mysql). Giữ nguyên cửa sổ. Dùng File Manager → htdocs → New File, tạo file **trống** đúng tên owner-…txt hiển thị. Tên gắn với phiên trình duyệt. Không tạo file theo tên người khác gửi. Trình cài kiểm tra quyền sở hữu, tạo bảng mz_ và ghi config.php, sau đó xóa file xác minh. Nếu còn file xác minh, bỏ file đó sau khi cài.
5. Điền thông tin database và tự tạo tên quản trị 4–32 ký tự không dấu, mật khẩu riêng 12–72 byte. Bấm **Cài đặt MooZ**. Đăng nhập [quản trị](https://mooz.gt.tc/admin/) → **Sản phẩm** → nhập tên, giá CNY, mẫu cách nhau bằng dấu phẩy, URL ảnh HTTPS tùy chọn, chọn đăng bán và lưu. Shop mới không có sản phẩm giả.
6. Ở cửa sổ riêng, mở [trang chủ](https://mooz.gt.tc/), chọn hàng và chốt thử. Đơn khách chưa đăng ký gắn với phiên trình duyệt. Đăng ký trong phiên đó để giữ lịch sử. Shop vào Đơn hàng để cập nhật trạng thái. Liên kết khách gửi được xử lý thủ công trong **Link khách → Nhập tay**, giữ nguyên URL để khách tra lại.
7. [Cập nhật](https://mooz.gt.tc/admin/updates/) theo hướng dẫn 1.5.0 ở trên.

## Phạm vi

Bản này độc lập với bản Node/PostgreSQL. Không tự chuyển dữ liệu giữa hai bản. Có tài khoản, sản phẩm, phân loại cùng giá, giỏ theo phiên, đơn trả sau, tính mức cọc dự kiến, trạng thái giao hàng, tin nhắn tải lại thủ công và cấu hình giá. Mức cọc không chứng minh đã thu tiền. Tỷ giá 3.500, phí 5%, cọc 50%, phí hai chặng 0 là giá trị tạm. Chưa có thanh toán QR/ví, xác nhận thu, hoàn tiền, kiểm hàng QR, AI, trích xuất tự động, nhập JSON extension, bảng giá sỉ hay tự cài cập nhật. Chưa dùng để vận hành thật.

## Kiểm thử

Tạo gói bằng `python3 hosting/package_php.py`. Chạy `python3 tests/infinity.py /đường/dẫn/socket-mariadb-thử php` với Playwright và Chromium ở /usr/bin/chromium, MariaDB thử cục bộ hỗ trợ đăng nhập socket bằng user hệ điều hành, được tạo database. Test giải nén ZIP vào thư mục tạm, tạo và dọn database ngẫu nhiên riêng. [Log](evidence/php.txt) · [Trang chủ](evidence/php-mobile.png) · [Quản trị](evidence/php-admin.png).
