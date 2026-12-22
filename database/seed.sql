BEGIN;

INSERT INTO users (id, name, email, role, wallet_balance)
VALUES
    ('00000000-0000-4000-8000-000000000001', 'Khách mẫu', 'customer@example.test', 'customer', 500000),
    ('00000000-0000-4000-8000-000000000002', 'Quản trị mẫu', 'admin@example.test', 'admin', 0)
ON CONFLICT (email) DO NOTHING;

INSERT INTO recipient_profiles (
    owner_key, user_id, customer_name, phone, shipping_address, zalo_phone
)
SELECT 'user:' || id::text, id, 'Người nhận mẫu', '0900000000', 'Địa chỉ giao hàng mẫu, Hà Nội', '0900000000'
FROM users WHERE email = 'customer@example.test'
ON CONFLICT (owner_key) DO NOTHING;

INSERT INTO products (source_url, platform, category, title_cn, title_vi, price_cny, images_json, skus_json)
VALUES (
    'https://detail.1688.com/offer/123456789.html',
    '1688',
    'accessories',
    '帆布购物袋',
    'Túi vải canvas',
    29.90,
    '["https://cbu01.alicdn.com/tfs/TB1UDHOcwoQMeJjy0FpXXcTxpXa-286-118.png"]',
    '[{"name": "Màu kem"}, {"name": "Màu đen"}]'
)
ON CONFLICT (source_url) DO UPDATE SET
    category = EXCLUDED.category,
    images_json = EXCLUDED.images_json
WHERE products.category = 'general' AND products.images_json = '[]'::jsonb;

INSERT INTO products (source_url, platform, category, title_cn, title_vi, price_cny, created_at)
VALUES
    ('https://item.taobao.com/item.htm?id=74100002', 'taobao', 'home_living', '陶瓷杯', 'Cốc gốm men cát', 38, now() - interval '1 second'),
    ('https://detail.tmall.com/item.htm?id=74100003', 'tmall', 'electronics', '无线耳机', 'Tai nghe không dây', 129, now() - interval '2 seconds'),
    ('https://item.taobao.com/item.htm?id=74100004', 'taobao', 'fashion', '斜挎包', 'Túi đeo chéo màu rượu vang', 79, now() - interval '3 seconds')
ON CONFLICT (source_url) DO NOTHING;

INSERT INTO products (source_url, platform, category, title_cn, title_vi, price_cny, source_type)
VALUES ('https://item.taobao.com/item.htm?id=104', 'taobao', 'accessories',
        '帆布包', 'Túi canvas theo link mẫu', 27.90, 'customer_link')
ON CONFLICT (source_url) DO NOTHING;

INSERT INTO customer_link_access (product_id, owner_key, user_id)
SELECT p.id, 'user:' || u.id::text, u.id
FROM products p CROSS JOIN users u
WHERE p.source_url = 'https://item.taobao.com/item.htm?id=104'
  AND p.source_type = 'customer_link' AND u.email = 'customer@example.test'
ON CONFLICT (owner_key, product_id) DO NOTHING;

INSERT INTO orders (id, user_id, total_cny, exchange_rate, service_fee, total_vnd)
SELECT '00000000-0000-4000-8000-000000000003', id, 59.80, 3500, 10465, 219765
FROM users
WHERE email = 'customer@example.test'
ON CONFLICT (id) DO NOTHING;

INSERT INTO order_items (id, order_id, product_id, sku_name, quantity, unit_price_cny)
SELECT '00000000-0000-4000-8000-000000000004', o.id, p.id, 'Màu kem', 2, 29.90
FROM orders AS o
CROSS JOIN products AS p
WHERE o.id = '00000000-0000-4000-8000-000000000003'
  AND p.source_url = 'https://detail.1688.com/offer/123456789.html'
ON CONFLICT (id) DO NOTHING;

WITH sample_cart AS (
    INSERT INTO carts (id, user_id)
    SELECT '00000000-0000-4000-8000-000000000008', id
    FROM users WHERE email = 'customer@example.test'
    ON CONFLICT DO NOTHING
    RETURNING id
)
INSERT INTO cart_items (id, cart_id, product_id, sku_name, quantity, unit_price_cny, note)
SELECT '00000000-0000-4000-8000-000000000009', c.id, p.id, 'Màu kem', 1, p.price_cny, 'Giỏ tài khoản mẫu'
FROM sample_cart AS c
CROSS JOIN products AS p
WHERE p.source_url = 'https://detail.1688.com/offer/123456789.html';

-- Completed receipts must sum to orders.paid_amount_vnd; pending transfer
-- reports never count as money received. Keep this fixture valid for reconciliation.
WITH sample_order AS (
    INSERT INTO orders (
        id, user_id, total_cny, exchange_rate, service_fee, total_vnd, payment_status, paid_amount_vnd,
        payment_method_selected, customer_name, phone, shipping_address, zalo_phone,
        status, delivered_at, warranty_status, warranty_started_at, warranty_expires_at
    )
    SELECT '00000000-0000-4000-8000-000000000010', id, 29.90, 3500, 5233, 109883, 'partial', 50000,
        'bank_transfer', 'Người nhận mẫu', '0900000000', 'Địa chỉ giao hàng mẫu, Hà Nội', '0900000000',
        'delivered', now(), 'active', now(), now() + interval '360 hours'
    FROM users WHERE email = 'customer@example.test'
    ON CONFLICT (id) DO NOTHING
    RETURNING id, user_id
), sample_lines AS (
    INSERT INTO order_items (order_id, product_id, sku_name, quantity, unit_price_cny)
    SELECT o.id, p.id, 'Màu kem', 1, 29.90
    FROM sample_order AS o
    CROSS JOIN products AS p
    WHERE p.source_url = 'https://detail.1688.com/offer/123456789.html'
)
INSERT INTO payments (id, order_id, user_id, method, amount_vnd, status, reference_code, paid_at)
SELECT '00000000-0000-4000-8000-000000000011', id, user_id, 'bank_transfer', 50000,
    'completed', 'seed-bank-deposit-00000000-0000-4000-8000-000000000011', now()
FROM sample_order;

INSERT INTO order_inspection_reports (id, order_id, user_id, checklist_items_json, has_issue)
SELECT '00000000-0000-4000-8000-000000000012', o.id, o.user_id,
    jsonb_build_array(jsonb_build_object(
        'order_item_id', i.id, 'product_id', i.product_id, 'sku_name', i.sku_name, 'quantity', 1,
        'status', 'issue', 'issue_type', 'Đường may lỗi', 'note', 'Báo cáo kiểm hàng mẫu'
    )), true
FROM orders o JOIN order_items i ON i.order_id = o.id
WHERE o.id = '00000000-0000-4000-8000-000000000010' AND o.status = 'delivered'
ON CONFLICT (id) DO NOTHING;

INSERT INTO return_requests (
    id, order_id, order_item_id, user_id, quantity, reason, inspection_report_id, inspection_item_index
)
SELECT '00000000-0000-4000-8000-000000000013', o.id, i.id, o.user_id, 1, 'Đường may lỗi',
    '00000000-0000-4000-8000-000000000012', 0
FROM orders o JOIN order_items i ON i.order_id = o.id
WHERE o.id = '00000000-0000-4000-8000-000000000010' AND o.status = 'delivered'
ON CONFLICT (id) DO NOTHING;

INSERT INTO localization_drafts (
    id, source_url, platform, category, price_cny, title_cn, description_cn, skus_json, images_json,
    image_ocr_json, image_cn_warnings_json, remaining_fields_json, draft_status, attempt_count, last_error
)
VALUES (
    '00000000-0000-4000-8000-000000000005', 'https://item.taobao.com/item.htm?id=101', 'taobao', 'fashion',
    39.90, '纯棉T恤', '柔软透气，适合日常穿着。', '[{"name":"白色","code":"W-01"}]', '[]',
    '{}', '[]', '["title","description","skus"]', 'pending_draft', 0, NULL
), (
    '00000000-0000-4000-8000-000000000006', 'https://item.taobao.com/item.htm?id=102', 'taobao', 'accessories',
    29.90, '帆布购物袋', '加厚帆布，可重复使用。', '[{"name":"米色"}]',
    '["https://cbu01.alicdn.com/demo/localization-cn-102.jpg"]',
    '{"https://cbu01.alicdn.com/demo/localization-cn-102.jpg":"购物袋"}',
    '[{"url":"https://cbu01.alicdn.com/demo/localization-cn-102.jpg","status":"contains_chinese","origin":"mock_ocr","text":"购物袋"}]',
    '["title","description","skus"]', 'pending_draft', 0, NULL
), (
    '00000000-0000-4000-8000-000000000007', 'https://detail.1688.com/offer/103.html', '1688', 'electronics',
    90.00, '未识别的测试商品', '', '[]', '[]',
    '{}', '[]', '["title"]', 'retry_queued', 2, 'Còn chữ Hán trong trường title sau lượt xử lý thứ hai.'
)
ON CONFLICT DO NOTHING;

-- A quote is visible to the customer but does not change the order until accepted.
INSERT INTO order_charge_quotes (id,order_id,reference_code,weight_kg,domestic_shipping_cny,
    rate_per_kg_vnd,other_fee_vnd,exchange_rate,amount_vnd,reason,admin_user_id)
SELECT '00000000-0000-4000-8000-000000000014',o.id,'seed-shipping-quote',1.2,10,30000,5000,
    o.exchange_rate,round(10*o.exchange_rate)+36000+5000,'Báo phí vận chuyển mẫu, cần khách xác nhận',u.id
FROM orders o CROSS JOIN users u
WHERE o.id='00000000-0000-4000-8000-000000000003' AND u.email='admin@example.test'
ON CONFLICT DO NOTHING;

INSERT INTO order_events (order_id,event_key,type,message,created_at)
SELECT id,'created','order_created','Đơn mẫu đã được tạo để kiểm tra quy trình.',created_at
FROM orders WHERE id IN ('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000010')
ON CONFLICT DO NOTHING;


-- Banner examples stay draft; never publish an unvalidated image or start billable AI work on seed.
INSERT INTO banners (id,title,label,description,placement,sort_order,status,action_type)
VALUES
  ('00000000-0000-4000-8000-000000009001','Khám phá cùng MooZ','Bộ sưu tập mới','Chọn nền ảnh, duyệt nội dung rồi bật banner.','hero',10,'draft','catalog'),
  ('00000000-0000-4000-8000-000000009002','Mua sắm thuận tiện','Cách thức & Cam kết','Xem hướng dẫn và quyền lợi khi nhận hàng.','promo_strip',20,'draft','guide')
ON CONFLICT (id) DO NOTHING;

COMMIT;
