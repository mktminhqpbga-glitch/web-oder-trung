BEGIN;

INSERT INTO users (id, name, email, role, wallet_balance)
VALUES
    ('00000000-0000-4000-8000-000000000001', 'Khách mẫu', 'customer@example.test', 'customer', 500000),
    ('00000000-0000-4000-8000-000000000002', 'Quản trị mẫu', 'admin@example.test', 'admin', 0)
ON CONFLICT (email) DO NOTHING;

INSERT INTO products (source_url, platform, title_cn, title_vi, price_cny, skus_json)
VALUES (
    'https://detail.1688.com/offer/123456789.html',
    '1688',
    '帆布购物袋',
    'Túi vải canvas',
    29.90,
    '[{"name": "Màu kem"}, {"name": "Màu đen"}]'
)
ON CONFLICT (source_url) DO NOTHING;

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

COMMIT;
