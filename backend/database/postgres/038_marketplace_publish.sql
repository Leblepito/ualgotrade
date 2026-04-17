-- 038: Marketplace publish support
ALTER TABLE indicator_catalog ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';
-- status: 'pending_review' | 'active' | 'rejected'
ALTER TABLE indicator_catalog ADD COLUMN IF NOT EXISTS creator_id UUID REFERENCES app_user(id);
