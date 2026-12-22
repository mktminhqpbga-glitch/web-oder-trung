BEGIN;

CREATE TABLE IF NOT EXISTS users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    email text NOT NULL UNIQUE,
    role text NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
    wallet_balance numeric(15, 0) NOT NULL DEFAULT 0 CHECK (wallet_balance >= 0),
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS login text UNIQUE,
    ADD COLUMN IF NOT EXISTS password_hash text;

CREATE TABLE IF NOT EXISTS revoked_sessions (
    session_id text PRIMARY KEY,
    expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS support_conversations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_key text NOT NULL UNIQUE,
    user_id uuid REFERENCES users(id) ON DELETE CASCADE,
    cookie_session_id text,
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL,
    expires_at timestamptz,
    CHECK (
        (user_id IS NULL AND cookie_session_id IS NOT NULL
         AND owner_key = 'cookie:' || cookie_session_id
         AND expires_at IS NOT NULL AND expires_at = created_at + interval '1 hour')
        OR (user_id IS NOT NULL AND cookie_session_id IS NULL
            AND owner_key = 'user:' || user_id::text AND expires_at IS NULL)
    )
);

CREATE TABLE IF NOT EXISTS support_messages (
    id uuid PRIMARY KEY,
    sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
    conversation_id uuid NOT NULL REFERENCES support_conversations(id) ON DELETE CASCADE,
    sender_role text NOT NULL CHECK (sender_role IN ('customer', 'admin')),
    sender_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
    body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 2000),
    created_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS support_conversations_expiry_idx ON support_conversations(expires_at)
    WHERE expires_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS support_conversations_updated_idx ON support_conversations(updated_at DESC, id);
CREATE INDEX IF NOT EXISTS support_messages_conversation_idx ON support_messages(conversation_id, sequence DESC);

CREATE TABLE IF NOT EXISTS catalog_categories (
    slug text PRIMARY KEY CHECK (slug ~ '^[a-z][a-z0-9_]{1,39}$'),
    name text NOT NULL,
    is_active boolean NOT NULL DEFAULT true
);

INSERT INTO catalog_categories (slug, name) VALUES
    ('general', 'Tổng hợp'), ('fashion', 'Thời trang'), ('home_living', 'Nhà cửa & đời sống'),
    ('accessories', 'Phụ kiện'), ('electronics', 'Điện tử'), ('mother_baby', 'Mẹ & bé')
ON CONFLICT (slug) DO NOTHING;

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

ALTER TABLE products
    ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'general'
    CHECK (category IN ('fashion', 'home_living', 'accessories', 'electronics', 'mother_baby', 'general'));

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'products'::regclass AND conname = 'products_images_urls_check'
    ) THEN
        ALTER TABLE products ADD CONSTRAINT products_images_urls_check CHECK (
            CASE WHEN jsonb_typeof(images_json) = 'array' THEN
                NOT jsonb_path_exists(
                    images_json,
                    'strict $[*] ? (@.type() != "string" || !(@ like_regex "^https?://[a-z0-9][a-z0-9.-]*(:[0-9]+)?/[^[:space:]<>]+$" flag "i"))'
                )
            ELSE false END
        );
    END IF;
END;
$$;

ALTER TABLE products
    ADD COLUMN IF NOT EXISTS description_cn text NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS description_vi text NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS skus_vi_json jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(skus_vi_json) = 'array'),
    ADD COLUMN IF NOT EXISTS image_cn_warnings_json jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(image_cn_warnings_json) = 'array'),
    ADD COLUMN IF NOT EXISTS localized_at timestamptz,
    ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'admin_catalog'
        CHECK (source_type IN ('admin_catalog', 'customer_link')),
    ADD COLUMN IF NOT EXISTS crawl_info_json jsonb NOT NULL DEFAULT '{}'::jsonb
        CHECK (jsonb_typeof(crawl_info_json) = 'object');

CREATE INDEX IF NOT EXISTS products_public_category_idx ON products(category, created_at DESC, id)
    WHERE is_active AND source_type = 'admin_catalog';

CREATE TABLE IF NOT EXISTS customer_link_access (
    product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    owner_key text NOT NULL,
    user_id uuid REFERENCES users(id) ON DELETE CASCADE,
    cookie_session_id text,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (owner_key, product_id),
    CHECK ((user_id IS NULL) <> (cookie_session_id IS NULL))
);

CREATE TABLE IF NOT EXISTS localization_drafts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id uuid REFERENCES products(id) ON DELETE SET NULL,
    source_url text NOT NULL,
    platform text NOT NULL CHECK (platform IN ('1688', 'taobao', 'tmall')),
    category text NOT NULL DEFAULT 'general'
        CHECK (category IN ('fashion', 'home_living', 'accessories', 'electronics', 'mother_baby', 'general')),
    price_cny numeric(15, 2) NOT NULL CHECK (price_cny >= 0),
    title_cn text NOT NULL,
    description_cn text NOT NULL DEFAULT '',
    skus_json jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(skus_json) = 'array'),
    title_vi text,
    description_vi text,
    skus_vi_json jsonb CHECK (jsonb_typeof(skus_vi_json) = 'array'),
    images_json jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (
        CASE WHEN jsonb_typeof(images_json) = 'array' THEN
            NOT jsonb_path_exists(
                images_json,
                'strict $[*] ? (@.type() != "string" || !(@ like_regex "^https://([a-z0-9-]+[.])*alicdn[.]com/[^[:space:]<>]+$"))'
            )
        ELSE false END
    ),
    image_ocr_json jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(image_ocr_json) = 'object'),
    image_cn_warnings_json jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(image_cn_warnings_json) = 'array'),
    remaining_fields_json jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(remaining_fields_json) = 'array'),
    draft_status text NOT NULL DEFAULT 'pending_draft'
        CHECK (draft_status IN ('pending_draft', 'processing', 'rescanning', 'published', 'retry_queued', 'failed')),
    attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    max_attempts integer NOT NULL DEFAULT 2 CHECK (max_attempts > 0),
    has_remaining_chinese boolean NOT NULL DEFAULT true,
    last_error text,
    updated_at timestamptz NOT NULL DEFAULT now(),
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE localization_drafts DROP CONSTRAINT IF EXISTS localization_drafts_draft_status_check;
ALTER TABLE localization_drafts ADD CONSTRAINT localization_drafts_draft_status_check
    CHECK (draft_status IN ('pending_draft','processing','rescanning','review','published','retry_queued','failed'));
CREATE TABLE IF NOT EXISTS customer_link_inbox (
    source_url text PRIMARY KEY, submitted_at timestamptz NOT NULL DEFAULT now()
);
DROP INDEX IF EXISTS localization_drafts_active_source_idx;
CREATE UNIQUE INDEX IF NOT EXISTS localization_drafts_active_source_idx ON localization_drafts(source_url)
    WHERE draft_status IN ('pending_draft', 'processing', 'rescanning', 'retry_queued', 'review');
CREATE INDEX IF NOT EXISTS localization_drafts_status_idx ON localization_drafts(draft_status, updated_at, id);
ALTER TABLE localization_drafts ADD COLUMN IF NOT EXISTS retry_generation integer NOT NULL DEFAULT 0;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'products'::regclass AND conname = 'products_category_fk') THEN
        ALTER TABLE products DROP CONSTRAINT IF EXISTS products_category_check,
            ADD CONSTRAINT products_category_fk FOREIGN KEY (category) REFERENCES catalog_categories(slug);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'localization_drafts'::regclass AND conname = 'drafts_category_fk') THEN
        ALTER TABLE localization_drafts DROP CONSTRAINT IF EXISTS localization_drafts_category_check,
            ADD CONSTRAINT drafts_category_fk FOREIGN KEY (category) REFERENCES catalog_categories(slug);
    END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS payment_config (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    settings jsonb NOT NULL CHECK (jsonb_typeof(settings) = 'object'),
    updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO payment_config (settings) VALUES (
    '{"pay_later":true,"bank_transfer":false,"order_prefix":"WD","order_format":"{prefix}-{seq}",
      "order_padding":6,"bank_bin":"","bank_name":"","account_number":"","account_name":"",
      "transfer_content_template":"{order_code}","customer_custom_link_enabled":true}'
)
ON CONFLICT (singleton) DO NOTHING;

UPDATE payment_config
SET settings = settings || '{"customer_custom_link_enabled":true}'::jsonb
WHERE NOT (settings ? 'customer_custom_link_enabled');

CREATE TABLE IF NOT EXISTS recipient_profiles (
    owner_key text PRIMARY KEY,
    user_id uuid REFERENCES users(id) ON DELETE CASCADE,
    cookie_session_id text,
    customer_name text NOT NULL,
    phone text NOT NULL,
    shipping_address text NOT NULL,
    zalo_phone text,
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((user_id IS NULL) <> (cookie_session_id IS NULL))
);

CREATE SEQUENCE IF NOT EXISTS order_code_seq;

CREATE TABLE IF NOT EXISTS orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id),
    total_cny numeric(15, 2) NOT NULL CHECK (total_cny >= 0),
    exchange_rate numeric(12, 4) NOT NULL CHECK (exchange_rate > 0),
    service_fee numeric(15, 0) NOT NULL CHECK (service_fee >= 0),
    total_vnd numeric(15, 0) NOT NULL CHECK (total_vnd >= 0),
    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'ordered', 'warehouse', 'shipping', 'delivered', 'completed', 'cancelled')),
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE orders
    DROP CONSTRAINT IF EXISTS orders_status_check,
    ALTER COLUMN user_id DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS order_code text,
    ADD COLUMN IF NOT EXISTS customer_name text,
    ADD COLUMN IF NOT EXISTS phone text,
    ADD COLUMN IF NOT EXISTS shipping_address text,
    ADD COLUMN IF NOT EXISTS zalo_phone text,
    ADD COLUMN IF NOT EXISTS payment_method_selected text,
    ADD COLUMN IF NOT EXISTS transfer_status text
        CHECK (transfer_status IN ('awaiting_transfer', 'pending_verification', 'expired', 'confirmed', 'cancelled')),
    ADD COLUMN IF NOT EXISTS cookie_session_id text CHECK (user_id IS NOT NULL OR cookie_session_id IS NOT NULL),
    ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'unpaid'
        CHECK (payment_status IN ('unpaid', 'partial', 'paid', 'refunded')),
    ADD COLUMN IF NOT EXISTS paid_amount_vnd numeric(15, 0) NOT NULL DEFAULT 0
        CHECK (paid_amount_vnd >= 0 AND paid_amount_vnd <= total_vnd),
    ADD COLUMN IF NOT EXISTS refunded_amount_vnd numeric(15, 0) NOT NULL DEFAULT 0
        CHECK (refunded_amount_vnd >= 0 AND refunded_amount_vnd <= paid_amount_vnd),
    ADD COLUMN IF NOT EXISTS qr_check_token uuid NOT NULL DEFAULT gen_random_uuid(),
    ADD COLUMN IF NOT EXISTS delivered_at timestamptz,
    ADD COLUMN IF NOT EXISTS warranty_status text NOT NULL DEFAULT 'not_started'
        CHECK (warranty_status IN ('not_started', 'active', 'expired')),
    ADD COLUMN IF NOT EXISTS warranty_started_at timestamptz,
    ADD COLUMN IF NOT EXISTS warranty_expires_at timestamptz;

ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_payment_method_selected_check;
ALTER TABLE orders ADD CONSTRAINT orders_payment_method_selected_check
    CHECK (payment_method_selected IN ('pay_later', 'bank_transfer', 'wallet'));

ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS warehouse_at timestamptz,
    ADD COLUMN IF NOT EXISTS china_shipping_vnd bigint NOT NULL DEFAULT 0 CHECK (china_shipping_vnd >= 0),
    ADD COLUMN IF NOT EXISTS local_shipping_vnd bigint NOT NULL DEFAULT 0 CHECK (local_shipping_vnd >= 0),
    ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'full' CHECK (plan IN ('full','deposit')),
    ADD COLUMN IF NOT EXISTS due_vnd bigint CHECK (due_vnd BETWEEN 0 AND total_vnd),
    DROP CONSTRAINT IF EXISTS orders_price_snapshot_check;

ALTER TABLE orders ADD CONSTRAINT orders_status_check
    CHECK (status IN ('pending', 'ordered', 'warehouse', 'shipping', 'delivered', 'completed', 'cancelled'));

ALTER TABLE orders ALTER COLUMN order_code SET DEFAULT ('LEG-' || nextval('order_code_seq')::text);
UPDATE orders SET order_code = DEFAULT WHERE order_code IS NULL;
ALTER TABLE orders ALTER COLUMN order_code SET NOT NULL;

CREATE TABLE IF NOT EXISTS order_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id uuid NOT NULL REFERENCES products(id),
    sku_name text,
    quantity integer NOT NULL CHECK (quantity > 0),
    unit_price_cny numeric(15, 2) NOT NULL CHECK (unit_price_cny >= 0)
);

CREATE TABLE IF NOT EXISTS carts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    cookie_session_id text,
    user_id uuid REFERENCES users(id),
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'merged', 'checked_out')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK (user_id IS NOT NULL OR cookie_session_id IS NOT NULL)
);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS cart_id uuid REFERENCES carts(id);
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS note text;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'admin_catalog'
    CHECK (source_type IN ('admin_catalog', 'customer_link'));

CREATE TABLE IF NOT EXISTS cart_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    cart_id uuid NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
    product_id uuid NOT NULL REFERENCES products(id),
    sku_name text,
    quantity integer NOT NULL CHECK (quantity > 0),
    unit_price_cny numeric(15, 2) NOT NULL CHECK (unit_price_cny >= 0),
    note text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL REFERENCES orders(id),
    user_id uuid REFERENCES users(id),
    cookie_session_id text,
    method text NOT NULL CHECK (method IN ('wallet', 'bank_transfer', 'manual')),
    amount_vnd numeric(15, 0) NOT NULL CHECK (amount_vnd > 0),
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
    reference_code text NOT NULL CHECK (length(reference_code) BETWEEN 1 AND 128),
    paid_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((status = 'completed') = (paid_at IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS transfer_intents (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL REFERENCES orders(id),
    order_code text NOT NULL,
    amount_vnd numeric(15, 0) NOT NULL CHECK (amount_vnd > 0),
    transfer_content text NOT NULL,
    qr_payload text NOT NULL,
    bank_info jsonb NOT NULL CHECK (jsonb_typeof(bank_info) = 'object'),
    status text NOT NULL DEFAULT 'awaiting_transfer'
        CHECK (status IN ('awaiting_transfer', 'pending_verification', 'expired', 'confirmed', 'cancelled')),
    reported_at timestamptz,
    payment_id uuid UNIQUE REFERENCES payments(id),
    created_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL CHECK (expires_at = created_at + interval '12 hours'),
    CHECK (reported_at IS NULL OR (reported_at >= created_at AND reported_at < expires_at)),
    CHECK (status NOT IN ('pending_verification', 'confirmed') OR reported_at IS NOT NULL),
    CHECK ((status = 'confirmed') = (payment_id IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS order_inspection_reports (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL REFERENCES orders(id),
    cookie_session_id text,
    user_id uuid REFERENCES users(id),
    checklist_items_json jsonb NOT NULL CHECK (jsonb_typeof(checklist_items_json) = 'array'),
    has_issue boolean NOT NULL,
    submitted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    admin_reviewed_at timestamptz,
    admin_note text
);

CREATE UNIQUE INDEX IF NOT EXISTS order_items_order_line_idx ON order_items(order_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS payments_order_payment_idx ON payments(order_id, id);

CREATE TABLE IF NOT EXISTS return_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL REFERENCES orders(id),
    order_item_id uuid NOT NULL,
    cookie_session_id text,
    user_id uuid REFERENCES users(id),
    quantity integer NOT NULL CHECK (quantity > 0),
    reason text NOT NULL,
    status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'rejected', 'refunded')),
    admin_note text,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    FOREIGN KEY (order_id, order_item_id) REFERENCES order_items(order_id, id)
);

CREATE UNIQUE INDEX IF NOT EXISTS return_requests_order_request_idx ON return_requests(order_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS inspections_order_report_idx ON order_inspection_reports(order_id, id);

ALTER TABLE return_requests
    ADD COLUMN IF NOT EXISTS inspection_report_id uuid,
    ADD COLUMN IF NOT EXISTS inspection_item_index integer;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conrelid = 'return_requests'::regclass
          AND conname = 'return_requests_inspection_link_check'
    ) THEN
        ALTER TABLE return_requests
            ADD CONSTRAINT return_requests_inspection_link_check CHECK (
                (inspection_report_id IS NULL AND inspection_item_index IS NULL)
                OR (inspection_report_id IS NOT NULL AND inspection_item_index IS NOT NULL AND inspection_item_index >= 0)
            ),
            ADD CONSTRAINT return_requests_inspection_order_fk FOREIGN KEY (order_id, inspection_report_id)
                REFERENCES order_inspection_reports(order_id, id);
    END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS returns_live_inspection_item_idx
    ON return_requests(inspection_report_id, inspection_item_index)
    WHERE inspection_report_id IS NOT NULL AND status <> 'rejected';

CREATE TABLE IF NOT EXISTS refunds (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    return_request_id uuid NOT NULL UNIQUE,
    order_id uuid NOT NULL REFERENCES orders(id),
    payment_id uuid NOT NULL,
    amount_vnd numeric(15, 0) NOT NULL CHECK (amount_vnd > 0),
    method text NOT NULL CHECK (method IN ('wallet', 'bank_transfer', 'manual')),
    reference_code text NOT NULL UNIQUE CHECK (length(reference_code) BETWEEN 1 AND 128),
    admin_user_id uuid NOT NULL REFERENCES users(id),
    refunded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    FOREIGN KEY (order_id, return_request_id) REFERENCES return_requests(order_id, id),
    FOREIGN KEY (order_id, payment_id) REFERENCES payments(order_id, id)
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'orders'::regclass AND conname = 'orders_warranty_period_check'
    ) THEN
        ALTER TABLE orders ADD CONSTRAINT orders_warranty_period_check CHECK (
            (warranty_status = 'not_started' AND warranty_started_at IS NULL AND warranty_expires_at IS NULL)
            OR (status IN ('delivered', 'completed') AND warranty_status IN ('active', 'expired') AND warranty_started_at IS NOT NULL
                AND warranty_expires_at IS NOT NULL AND warranty_expires_at = warranty_started_at + interval '360 hours')
        );
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'orders'::regclass AND conname = 'orders_payment_status_amount_check'
    ) THEN
        ALTER TABLE orders ADD CONSTRAINT orders_payment_status_amount_check CHECK (
            (payment_status = 'unpaid' AND paid_amount_vnd = 0) OR
            (payment_status = 'partial' AND paid_amount_vnd > 0 AND paid_amount_vnd < total_vnd) OR
            (payment_status = 'paid' AND paid_amount_vnd = total_vnd) OR
            payment_status = 'refunded'
        );
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'payments'::regclass AND conname = 'payments_wallet_user_check'
    ) THEN
        ALTER TABLE payments ADD CONSTRAINT payments_wallet_user_check CHECK (
            method <> 'wallet' OR user_id IS NOT NULL
        );
    END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS carts_active_user_idx ON carts(user_id)
    WHERE status = 'active' AND user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS carts_active_cookie_idx ON carts(cookie_session_id)
    WHERE status = 'active' AND user_id IS NULL;
ALTER TABLE cart_items ADD COLUMN IF NOT EXISTS via_link boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS cart_items_product_sku_idx
    ON cart_items(cart_id, product_id, COALESCE(sku_name, ''));
CREATE UNIQUE INDEX IF NOT EXISTS orders_cart_id_idx ON orders(cart_id) WHERE cart_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS orders_order_code_idx ON orders(order_code);
CREATE UNIQUE INDEX IF NOT EXISTS orders_qr_check_token_idx ON orders(qr_check_token);
CREATE INDEX IF NOT EXISTS order_inspection_reports_order_idx ON order_inspection_reports(order_id, submitted_at DESC);
CREATE INDEX IF NOT EXISTS return_requests_order_idx ON return_requests(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS refunds_payment_idx ON refunds(payment_id);
CREATE UNIQUE INDEX IF NOT EXISTS transfer_intents_active_order_idx ON transfer_intents(order_id)
    WHERE status IN ('awaiting_transfer', 'pending_verification');
CREATE INDEX IF NOT EXISTS transfer_intents_order_idx ON transfer_intents(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payments_order_id_idx ON payments(order_id);
CREATE UNIQUE INDEX IF NOT EXISTS payments_reference_idx ON payments(reference_code);
CREATE INDEX IF NOT EXISTS orders_cookie_session_id_idx ON orders(cookie_session_id);
CREATE INDEX IF NOT EXISTS orders_user_id_idx ON orders(user_id);
CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON order_items(order_id);
CREATE INDEX IF NOT EXISTS order_items_product_id_idx ON order_items(product_id);

-- PostgreSQL considers numeric NaN greater than ordinary numbers: >= 0 alone
-- does not reject it. Apply these guards to existing installations as well.
DO $money_guards$
DECLARE
    rule record;
BEGIN
    FOR rule IN SELECT * FROM (VALUES
        ('users', 'users_finite_money_check', $$wallet_balance <> 'NaN'::numeric$$),
        ('products', 'products_finite_money_check', $$price_cny <> 'NaN'::numeric$$),
        ('orders', 'orders_finite_money_check', $$total_cny <> 'NaN'::numeric AND exchange_rate <> 'NaN'::numeric
            AND service_fee <> 'NaN'::numeric AND total_vnd <> 'NaN'::numeric
            AND paid_amount_vnd <> 'NaN'::numeric AND refunded_amount_vnd <> 'NaN'::numeric$$),
        ('order_items', 'order_items_finite_money_check', $$unit_price_cny <> 'NaN'::numeric$$),
        ('cart_items', 'cart_items_finite_money_check', $$unit_price_cny <> 'NaN'::numeric$$),
        ('payments', 'payments_finite_money_check', $$amount_vnd <> 'NaN'::numeric$$),
        ('transfer_intents', 'transfer_intents_finite_money_check', $$amount_vnd <> 'NaN'::numeric$$),
        ('refunds', 'refunds_finite_money_check', $$amount_vnd <> 'NaN'::numeric$$),
        ('orders', 'orders_price_snapshot_check', $$total_vnd = round(total_cny * exchange_rate) + service_fee + china_shipping_vnd + local_shipping_vnd$$),
        ('orders', 'orders_refund_status_check', $$(payment_status = 'refunded') =
            (refunded_amount_vnd > 0 AND refunded_amount_vnd = paid_amount_vnd)$$),
        ('customer_link_access', 'customer_link_owner_check', $$owner_key = CASE WHEN user_id IS NULL
            THEN 'cookie:' || cookie_session_id ELSE 'user:' || user_id::text END$$),
        ('recipient_profiles', 'recipient_owner_check', $$owner_key = CASE WHEN user_id IS NULL
            THEN 'cookie:' || cookie_session_id ELSE 'user:' || user_id::text END$$)
    ) AS rules(table_name, constraint_name, predicate)
    LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = rule.table_name::regclass
                       AND conname = rule.constraint_name) THEN
            EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I CHECK (%s)',
                rule.table_name, rule.constraint_name, rule.predicate);
        END IF;
    END LOOP;
END;
$money_guards$;

CREATE UNIQUE INDEX IF NOT EXISTS payments_id_method_idx ON payments(id, method);
CREATE UNIQUE INDEX IF NOT EXISTS orders_id_code_idx ON orders(id, order_code);
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'transfer_intents'::regclass
                   AND conname = 'transfer_intents_order_payment_fk') THEN
        ALTER TABLE transfer_intents ADD CONSTRAINT transfer_intents_order_payment_fk
            FOREIGN KEY (order_id, payment_id) REFERENCES payments(order_id, id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'transfer_intents'::regclass
                   AND conname = 'transfer_intents_order_code_fk') THEN
        ALTER TABLE transfer_intents ADD CONSTRAINT transfer_intents_order_code_fk
            FOREIGN KEY (order_id, order_code) REFERENCES orders(id, order_code);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'refunds'::regclass
                   AND conname = 'refunds_payment_method_fk') THEN
        ALTER TABLE refunds ADD CONSTRAINT refunds_payment_method_fk
            FOREIGN KEY (payment_id, method) REFERENCES payments(id, method);
    END IF;
END;
$$;

COMMIT;
