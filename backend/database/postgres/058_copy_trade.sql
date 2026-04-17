-- 058: Copy-Trade Matching Engine
-- Allows pro+ users to subscribe and copy a leader's trades
-- with configurable risk multiplier and max position size.

CREATE TABLE IF NOT EXISTS copy_trade_subscriptions (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    follower_id         UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    leader_id           UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    risk_multiplier     DECIMAL(5,2) NOT NULL DEFAULT 1.00 CHECK (risk_multiplier BETWEEN 0.10 AND 3.00),
    max_position_size   DECIMAL(18,8) NOT NULL DEFAULT 100 CHECK (max_position_size > 0),
    is_active           BOOLEAN NOT NULL DEFAULT true,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    unsubscribed_at     TIMESTAMPTZ,
    CONSTRAINT chk_no_self_copy CHECK (follower_id != leader_id)
);

-- Only one active subscription per follower→leader pair
CREATE UNIQUE INDEX IF NOT EXISTS uix_copy_sub_active
    ON copy_trade_subscriptions(follower_id, leader_id) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_copy_sub_leader
    ON copy_trade_subscriptions(leader_id) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_copy_sub_follower
    ON copy_trade_subscriptions(follower_id) WHERE is_active = true;

CREATE TABLE IF NOT EXISTS copy_trade_executions (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id     UUID NOT NULL REFERENCES copy_trade_subscriptions(id) ON DELETE CASCADE,
    original_trade_id   UUID NOT NULL,
    copy_trade_id       UUID,
    symbol              VARCHAR(20) NOT NULL,
    side                VARCHAR(4) NOT NULL CHECK (side IN ('BUY', 'SELL')),
    original_quantity   DECIMAL(18,8) NOT NULL,
    copied_quantity     DECIMAL(18,8) NOT NULL,
    slippage            DECIMAL(10,6),
    status              VARCHAR(20) NOT NULL DEFAULT 'Pending'
                        CHECK (status IN ('Pending', 'Executed', 'PartialFill', 'Failed', 'RiskRejected', 'Skipped')),
    fail_reason         TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_copy_exec_sub
    ON copy_trade_executions(subscription_id);

CREATE INDEX IF NOT EXISTS idx_copy_exec_original
    ON copy_trade_executions(original_trade_id);

CREATE INDEX IF NOT EXISTS idx_copy_exec_status
    ON copy_trade_executions(status) WHERE status = 'Pending';

-- Auto-update updated_at on subscriptions
CREATE OR REPLACE FUNCTION trg_copy_sub_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger WHERE tgname = 'set_copy_sub_updated_at'
    ) THEN
        CREATE TRIGGER set_copy_sub_updated_at
            BEFORE UPDATE ON copy_trade_subscriptions
            FOR EACH ROW EXECUTE FUNCTION trg_copy_sub_updated_at();
    END IF;
END;
$$;
