-- 044_order_seal.sql
-- Order Seal: immutable lock on TP1/TP2/SL orders after consensus placement
-- Reconciliation Log: audit trail for system-level order fixes

CREATE TABLE IF NOT EXISTS order_seal (
    id BIGSERIAL PRIMARY KEY,
    trade_id TEXT NOT NULL UNIQUE,
    symbol TEXT NOT NULL,
    position_side TEXT NOT NULL DEFAULT 'BOTH',
    sealed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sealed_by TEXT NOT NULL DEFAULT 'consensus'
        CHECK (sealed_by IN ('consensus', 'manual', 'reconciliation')),
    entry_price NUMERIC(20,8) NOT NULL,
    stop_loss NUMERIC(20,8) NOT NULL,
    take_profit_1 NUMERIC(20,8) NOT NULL,
    take_profit_2 NUMERIC(20,8) NOT NULL,
    sl_order_id TEXT,
    tp1_order_id TEXT,
    tp2_order_id TEXT,
    sl_quantity NUMERIC(20,8) NOT NULL,
    tp1_quantity NUMERIC(20,8) NOT NULL,
    tp2_quantity NUMERIC(20,8) NOT NULL,
    tp1_filled BOOLEAN NOT NULL DEFAULT FALSE,
    tp2_filled BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Atomic uniqueness: only ONE active seal per symbol+position_side
CREATE UNIQUE INDEX idx_order_seal_symbol_side_active
    ON order_seal(symbol, position_side) WHERE is_active = TRUE;

CREATE INDEX idx_order_seal_trade_id ON order_seal(trade_id);

CREATE TABLE IF NOT EXISTS reconciliation_log (
    id BIGSERIAL PRIMARY KEY,
    seal_id BIGINT NOT NULL REFERENCES order_seal(id),
    action TEXT NOT NULL,
    details JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reconciliation_log_seal ON reconciliation_log(seal_id);
CREATE INDEX idx_reconciliation_log_created ON reconciliation_log(created_at);
