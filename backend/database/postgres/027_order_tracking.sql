-- 027: Order tracking for Trade Execution Pipeline
-- Stores every order placed on the exchange with full audit trail.

CREATE TABLE IF NOT EXISTS ualgo_order (
    id            BIGSERIAL PRIMARY KEY,
    trade_id      VARCHAR(100) NOT NULL,
    signal_id     BIGINT,
    symbol        VARCHAR(20) NOT NULL,
    side          VARCHAR(10) NOT NULL,
    order_type    VARCHAR(30) NOT NULL,
    purpose       VARCHAR(20) NOT NULL,
    quantity      NUMERIC(20,8) NOT NULL,
    price         NUMERIC(20,8),
    trigger_price NUMERIC(20,8),
    exchange_order_id BIGINT,
    status        VARCHAR(20) NOT NULL DEFAULT 'pending',
    error_message TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    filled_at     TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_ualgo_order_trade_id ON ualgo_order(trade_id);
CREATE INDEX IF NOT EXISTS idx_ualgo_order_status ON ualgo_order(status);
CREATE INDEX IF NOT EXISTS idx_ualgo_order_symbol ON ualgo_order(symbol);
