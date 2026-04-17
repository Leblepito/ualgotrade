-- Trade history for completed trades
CREATE TABLE IF NOT EXISTS ualgo_trade_history (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID,
    symbol TEXT NOT NULL,
    side TEXT NOT NULL CHECK (side IN ('LONG', 'SHORT')),
    entry_price NUMERIC(20,8) NOT NULL,
    exit_price NUMERIC(20,8) NOT NULL,
    quantity NUMERIC(20,8) NOT NULL,
    realized_pnl NUMERIC(20,8) NOT NULL,
    realized_pnl_pct NUMERIC(10,4),
    fees NUMERIC(20,8) DEFAULT 0,
    strategy_id TEXT DEFAULT 'default',
    entry_time TIMESTAMPTZ NOT NULL,
    exit_time TIMESTAMPTZ NOT NULL,
    duration_seconds INTEGER,
    signal_id BIGINT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_trade_history_user_exit
    ON ualgo_trade_history(user_id, exit_time DESC);
CREATE INDEX IF NOT EXISTS idx_trade_history_symbol
    ON ualgo_trade_history(symbol, exit_time DESC);

-- Extend existing portfolio snapshot with Sortino and daily PnL
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='ualgo_portfolio_snapshot' AND column_name='sortino_ratio') THEN
        ALTER TABLE ualgo_portfolio_snapshot ADD COLUMN sortino_ratio NUMERIC(8,4);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='ualgo_portfolio_snapshot' AND column_name='daily_pnl') THEN
        ALTER TABLE ualgo_portfolio_snapshot ADD COLUMN daily_pnl NUMERIC(20,8);
    END IF;
END $$;
