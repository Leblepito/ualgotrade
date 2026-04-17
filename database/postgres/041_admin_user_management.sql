-- 041_admin_user_management.sql
-- Add ban/suspend support and admin management columns to app_user

ALTER TABLE app_user ADD COLUMN IF NOT EXISTS is_banned boolean NOT NULL DEFAULT false;
ALTER TABLE app_user ADD COLUMN IF NOT EXISTS banned_at timestamptz NULL;
ALTER TABLE app_user ADD COLUMN IF NOT EXISTS banned_reason text NULL;

-- Index for fast admin user listing/filtering
CREATE INDEX IF NOT EXISTS idx_app_user_is_banned ON app_user (is_banned) WHERE is_banned = true;
CREATE INDEX IF NOT EXISTS idx_app_user_created_at ON app_user (created_at DESC);
