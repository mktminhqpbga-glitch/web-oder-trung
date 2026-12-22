ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_title text;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS source_url text;
