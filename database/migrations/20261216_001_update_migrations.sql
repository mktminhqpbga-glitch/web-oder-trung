-- Additive metadata only. Application/customer records are never reseeded by the updater.
CREATE TABLE IF NOT EXISTS system_update_migrations (
  id text PRIMARY KEY,
  checksum text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now()
);
