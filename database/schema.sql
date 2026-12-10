BEGIN;

CREATE TABLE IF NOT EXISTS users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    email text NOT NULL UNIQUE,
    role text NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
    wallet_balance numeric(15, 0) NOT NULL DEFAULT 0 CHECK (wallet_balance >= 0),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    source_url text NOT NULL UNIQUE,
    platform text NOT NULL CHECK (platform IN ('1688', 'taobao', 'tmall')),
    title_cn text NOT NULL,
    title_vi text NOT NULL,
    price_cny numeric(15, 2) NOT NULL CHECK (price_cny >= 0),
    images_json jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(images_json) = 'array'),
    skus_json jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(skus_json) = 'array'),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id),
    total_cny numeric(15, 2) NOT NULL CHECK (total_cny >= 0),
    exchange_rate numeric(12, 4) NOT NULL CHECK (exchange_rate > 0),
    service_fee numeric(15, 0) NOT NULL CHECK (service_fee >= 0),
    total_vnd numeric(15, 0) NOT NULL CHECK (total_vnd >= 0),
    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'ordered', 'shipping', 'completed', 'cancelled')),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id uuid NOT NULL REFERENCES products(id),
    sku_name text,
    quantity integer NOT NULL CHECK (quantity > 0),
    unit_price_cny numeric(15, 2) NOT NULL CHECK (unit_price_cny >= 0)
);

CREATE INDEX IF NOT EXISTS orders_user_id_idx ON orders(user_id);
CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON order_items(order_id);
CREATE INDEX IF NOT EXISTS order_items_product_id_idx ON order_items(product_id);

COMMIT;
