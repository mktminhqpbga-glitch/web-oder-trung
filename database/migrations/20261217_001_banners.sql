CREATE TABLE IF NOT EXISTS banner_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  style text NOT NULL DEFAULT '' CHECK (char_length(style) <= 240),
  placement text NOT NULL CHECK (placement IN ('hero','promo_strip')),
  aspect_ratio text NOT NULL CHECK ((placement='hero' AND aspect_ratio='3:2') OR (placement='promo_strip' AND aspect_ratio='4:1')),
  image_count integer NOT NULL DEFAULT 1 CHECK (image_count BETWEEN 1 AND 4),
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','processing','retry_queued','ready','failed','applied')),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count BETWEEN 0 AND 2),
  max_attempts integer NOT NULL DEFAULT 2 CHECK (max_attempts=2),
  target_banner_id uuid,
  target_banner_version integer,
  auto_apply boolean NOT NULL DEFAULT false,
  images_json jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(images_json)='array'),
  applications_json jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(applications_json)='array'),
  fallback_used boolean NOT NULL DEFAULT false,
  last_error text,
  last_error_code text,
  lease_token uuid,
  lease_expires_at timestamptz,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT auto_apply OR (target_banner_id IS NOT NULL AND target_banner_version IS NOT NULL)),
  CHECK (jsonb_array_length(images_json)<=image_count)
);

CREATE TABLE IF NOT EXISTS banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id uuid REFERENCES banner_topics(id),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 60),
  label text NOT NULL DEFAULT '' CHECK (char_length(label)<=40),
  description text NOT NULL DEFAULT '' CHECK (char_length(description)<=160),
  cta_text text NOT NULL DEFAULT 'Khám phá ngay' CHECK (char_length(cta_text) BETWEEN 1 AND 32),
  placement text NOT NULL CHECK (placement IN ('hero','promo_strip')),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN 0 AND 9999),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','inactive')),
  action_type text NOT NULL DEFAULT 'catalog' CHECK (action_type IN ('catalog','category','custom_link','guide','internal')),
  action_value text NOT NULL DEFAULT '',
  starts_at timestamptz,
  ends_at timestamptz,
  allow_auto_update boolean NOT NULL DEFAULT false,
  image_url text,
  source_image_url text,
  image_width integer,
  image_height integer,
  image_text_status text NOT NULL DEFAULT 'needs_review' CHECK (image_text_status IN ('clear','contains_text','needs_review')),
  image_fit text NOT NULL DEFAULT 'cover' CHECK (image_fit IN ('cover','contain')),
  image_focus text NOT NULL DEFAULT 'center' CHECK (image_focus IN ('center','left','right','top','bottom')),
  theme text NOT NULL DEFAULT 'cream' CHECK (theme IN ('cream','wine','dark')),
  reviewed_at timestamptz,
  version integer NOT NULL DEFAULT 1 CHECK (version>=1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at>starts_at),
  CHECK (status<>'active' OR (
    image_url IS NOT NULL AND image_url ~ '^/media/banners/[0-9a-f]{64}\.webp$' AND
    reviewed_at IS NOT NULL AND image_width IS NOT NULL AND image_height IS NOT NULL AND
    image_width>=600 AND image_height>=200 AND image_width<=4096 AND image_height<=4096 AND
    ((placement='hero' AND image_width*2=image_height*3) OR (placement='promo_strip' AND image_width=image_height*4))
  ))
);

CREATE INDEX IF NOT EXISTS banners_display_idx ON banners(status,placement,sort_order,id);
CREATE INDEX IF NOT EXISTS banner_topics_queue_idx ON banner_topics(status,next_attempt_at,created_at);
