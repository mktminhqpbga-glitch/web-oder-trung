# Web Oder Trung

Backend Express nhận yêu cầu tạo đơn và gọi crawler FastAPI ở `crawler-tool/main.py` để lấy thông tin sản phẩm mẫu. Backend lưu sản phẩm và đơn hàng vào PostgreSQL theo `database/schema.sql`. Có thể chạy thử toàn bộ API với dữ liệu lưu trong bộ nhớ.

## Chạy thử

Cần Node.js 22+, Python 3.10+ và, nếu dùng cơ sở dữ liệu, PostgreSQL 13+ cùng công cụ `psql`.

Từ thư mục gốc, chạy `cp .env.example .env`. Để thử nhanh, đặt `DATABASE_URL=` trong `.env`. Chế độ này có sẵn người dùng mẫu và dữ liệu mất khi khởi động lại backend.

### PostgreSQL (tùy chọn)

Tạo cơ sở dữ liệu `web_order_trung` trên PostgreSQL cục bộ hoặc dùng cơ sở dữ liệu Supabase/Neon đã có. Đặt chuỗi kết nối của bạn trong `.env`, giữ nguyên các tham số TLS do nhà cung cấp chỉ định. Từ thư mục gốc, dùng cùng chuỗi kết nối trong terminal của bạn để chạy:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/schema.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/seed.sql
```

`psql` đọc biến đã đặt trong terminal. Backend tự đọc `.env`. Seed tạo khách hàng mẫu, quản trị viên, sản phẩm và đơn hàng trên cơ sở dữ liệu phát triển.

### Crawler và backend

Terminal 1, từ thư mục gốc:

```bash
cd crawler-tool
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 8001
```

Terminal 2, từ thư mục gốc:

```bash
cd backend
npm ci
npm start
```

Nếu cổng `8001` đang được dùng, đổi `--port` của crawler và cập nhật `CRAWLER_URL` trong `.env`. Backend mặc định dùng cổng `4000`. `GET /health` báo chế độ lưu trữ và trả HTTP 503 khi PostgreSQL đã được cấu hình nhưng chưa kết nối được.

### Thử luồng tạo đơn

Kiểm tra crawler, trạng thái backend và lấy sản phẩm:

```bash
curl -fsS http://localhost:8001/parse-url \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://detail.1688.com/offer/123456789.html"}'

curl -fsS http://localhost:4000/health

curl -fsS http://localhost:4000/api/products/crawl \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://detail.1688.com/offer/123456789.html"}'
```

Thay `ID_SAN_PHAM` bằng trường `id` trong phản hồi crawl:

```bash
curl -fsS http://localhost:4000/api/orders \
  -H 'Content-Type: application/json' \
  -d '{
    "user_id": "00000000-0000-4000-8000-000000000001",
    "items": [{"product_id": "ID_SAN_PHAM", "sku_name": "Màu kem", "quantity": 2}]
  }'

curl -fsS http://localhost:4000/api/orders
```

Crawler trả `unknown` cho tên miền ngoài 1688, Taobao và Tmall. Backend trả HTTP 422 cho nền tảng đó. Giá đơn lấy từ sản phẩm đã lưu. `sku_name` là nhãn tùy chọn. Backend cộng tiền hàng theo CNY, đổi tổng sang VND, tính phí phần trăm trên số tiền chưa làm tròn, rồi làm tròn tiền hàng và phí riêng đến đồng gần nhất. Cột `orders.service_fee` lưu `service_fee_vnd`. Hai sản phẩm mẫu giá 29,90 CNY mỗi chiếc cho tổng 219.765 VND ở tỷ giá 3.500 và phí 5%.

Bộ khung hiện phục vụ phát triển cục bộ với crawler mẫu và API chưa có xác thực.
