-- u2Coin virtual wallet system
-- Migration: 024_u2coin_wallet.sql

-- u2Coin wallet — one per user
CREATE TABLE IF NOT EXISTS u2coin_wallet (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES app_user(id) ON DELETE CASCADE,
    balance BIGINT NOT NULL DEFAULT 10000,
    total_earned BIGINT NOT NULL DEFAULT 10000,
    total_spent BIGINT NOT NULL DEFAULT 0,
    last_daily_bonus TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Transaction audit trail
CREATE TABLE IF NOT EXISTS u2coin_transaction (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN (
        'signup_bonus','daily_bonus',
        'bet_place','bet_win','bet_loss',
        'tournament_entry','tournament_prize',
        'refund'
    )),
    amount BIGINT NOT NULL,
    balance_after BIGINT NOT NULL,
    reference_id TEXT,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_u2coin_tx_user ON u2coin_transaction(user_id, created_at DESC);

-- Price prediction bets
CREATE TABLE IF NOT EXISTS u2coin_prediction (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    symbol TEXT NOT NULL,
    direction TEXT NOT NULL CHECK (direction IN ('UP','DOWN')),
    amount BIGINT NOT NULL,
    duration_minutes INT NOT NULL,
    entry_price NUMERIC(20,8),
    exit_price NUMERIC(20,8),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','won','lost','expired','cancelled')),
    payout_multiplier NUMERIC(4,2) DEFAULT 1.85,
    payout_amount BIGINT DEFAULT 0,
    placed_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    settled_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_prediction_active ON u2coin_prediction(status, expires_at) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_prediction_user ON u2coin_prediction(user_id, placed_at DESC);

-- Bot trade bets
CREATE TABLE IF NOT EXISTS u2coin_bot_bet (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    trade_id TEXT NOT NULL,
    prediction TEXT NOT NULL CHECK (prediction IN ('WIN','LOSS')),
    amount BIGINT NOT NULL,
    payout_multiplier NUMERIC(4,2) DEFAULT 2.00,
    payout_amount BIGINT DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','won','lost','cancelled')),
    placed_at TIMESTAMPTZ DEFAULT NOW(),
    settled_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_bot_bet_active ON u2coin_bot_bet(status) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_bot_bet_user ON u2coin_bot_bet(user_id, placed_at DESC);
