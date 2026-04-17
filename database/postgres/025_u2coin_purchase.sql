-- u2Coin token purchase tracking
CREATE TABLE IF NOT EXISTS u2coin_purchase (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    coin_amount BIGINT NOT NULL,
    fiat_amount_cents BIGINT NOT NULL,
    currency TEXT NOT NULL DEFAULT 'usd',
    payment_method TEXT NOT NULL,            -- 'stripe' | 'crypto'
    payment_provider_id TEXT,               -- Stripe session ID or NowPayments invoice ID
    status TEXT NOT NULL DEFAULT 'pending',  -- pending | completed | failed | refunded
    created_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_u2coin_purchase_user ON u2coin_purchase(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_u2coin_purchase_provider ON u2coin_purchase(payment_provider_id);
