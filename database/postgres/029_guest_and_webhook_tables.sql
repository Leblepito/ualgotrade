-- Guest AI question tracking (moved from runtime creation)
CREATE TABLE IF NOT EXISTS guest_ai_question (
    id BIGSERIAL PRIMARY KEY,
    ip_address TEXT NOT NULL,
    asked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_guest_ai_ip_date
    ON guest_ai_question (ip_address, asked_at);

-- Payment webhook idempotency (moved from runtime creation)
CREATE TABLE IF NOT EXISTS payment_webhook_events (
    event_id TEXT PRIMARY KEY,
    provider TEXT NOT NULL,
    event_type TEXT,
    status TEXT NOT NULL DEFAULT 'processing',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);
