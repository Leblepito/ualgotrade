-- FAZ 7: Bot Deploy Tables
-- Exchange connections (encrypted API keys), Trading bots, Bot trades

CREATE TABLE IF NOT EXISTS exchange_connections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    exchange VARCHAR(20) NOT NULL DEFAULT 'binance',
    api_key_encrypted TEXT NOT NULL,
    api_secret_encrypted TEXT NOT NULL,
    is_testnet BOOLEAN NOT NULL DEFAULT true,
    permissions JSONB DEFAULT '{}',
    balance_snapshot DECIMAL(18,2),
    last_verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trading_bots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    strategy_id UUID NOT NULL,
    connection_id UUID REFERENCES exchange_connections(id) ON DELETE SET NULL,
    name VARCHAR(100),
    symbol VARCHAR(20) NOT NULL,
    timeframe VARCHAR(10) NOT NULL DEFAULT '1h',
    is_paper BOOLEAN NOT NULL DEFAULT true,
    status VARCHAR(20) NOT NULL DEFAULT 'stopped',
    max_position_size DECIMAL(10,2) DEFAULT 50,
    stop_loss_pct DECIMAL(5,2) DEFAULT 2.00,
    take_profit_pct DECIMAL(5,2) DEFAULT 4.00,
    max_daily_loss DECIMAL(10,2) DEFAULT 50,
    max_open_positions INT DEFAULT 1,
    total_pnl DECIMAL(12,2) DEFAULT 0,
    total_trades INT DEFAULT 0,
    win_count INT DEFAULT 0,
    loss_count INT DEFAULT 0,
    paper_start_date TIMESTAMPTZ,
    last_signal_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bot_trades (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bot_id UUID NOT NULL REFERENCES trading_bots(id) ON DELETE CASCADE,
    symbol VARCHAR(20) NOT NULL,
    side VARCHAR(4) NOT NULL,
    entry_price DECIMAL(18,8),
    exit_price DECIMAL(18,8),
    quantity DECIMAL(18,8),
    pnl DECIMAL(12,2),
    pnl_pct DECIMAL(6,3),
    commission DECIMAL(12,8) DEFAULT 0,
    exchange_order_id VARCHAR(100),
    is_paper BOOLEAN NOT NULL DEFAULT false,
    status VARCHAR(20) NOT NULL DEFAULT 'open',
    opened_at TIMESTAMPTZ DEFAULT now(),
    closed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_exc_conn_user ON exchange_connections(user_id);
CREATE INDEX IF NOT EXISTS idx_trading_bots_user ON trading_bots(user_id);
CREATE INDEX IF NOT EXISTS idx_trading_bots_status ON trading_bots(status) WHERE status IN ('running', 'paused');
CREATE INDEX IF NOT EXISTS idx_bot_trades_bot ON bot_trades(bot_id);
CREATE INDEX IF NOT EXISTS idx_bot_trades_status ON bot_trades(status) WHERE status = 'open';
