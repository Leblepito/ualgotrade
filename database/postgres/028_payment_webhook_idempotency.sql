-- Payment webhook idempotency tracking
-- Prevents double-processing of webhook retries from Stripe, NOWPayments, PayTR, iyzico

CREATE TABLE IF NOT EXISTS payment_webhook_events (
    event_id     TEXT PRIMARY KEY,
    provider     TEXT NOT NULL,
    event_type   TEXT NOT NULL,
    status       TEXT NOT NULL DEFAULT 'processing',
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_payment_webhook_provider ON payment_webhook_events(provider);
CREATE INDEX IF NOT EXISTS idx_payment_webhook_stale ON payment_webhook_events(status, processed_at)
    WHERE status = 'processing';
