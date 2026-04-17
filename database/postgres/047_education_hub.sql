-- Migration 047: Education Hub — u2coin economy, academy progress, predictions, arena
-- Created: 2026-03-20

CREATE TABLE IF NOT EXISTS u2coin_balances (
  user_id TEXT PRIMARY KEY,
  balance DECIMAL(12,2) DEFAULT 1000,
  total_earned DECIMAL(12,2) DEFAULT 1000,
  total_spent DECIMAL(12,2) DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS u2coin_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  source VARCHAR(30) NOT NULL,
  reference_id UUID,
  balance_after DECIMAL(12,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type VARCHAR(30) NOT NULL,
  symbol VARCHAR(20) NOT NULL,
  question TEXT NOT NULL,
  reference_price DECIMAL(18,8) NOT NULL,
  target_price DECIMAL(18,8),
  resolve_at TIMESTAMPTZ NOT NULL,
  pool_yes DECIMAL(12,2) DEFAULT 0,
  pool_no DECIMAL(12,2) DEFAULT 0,
  status VARCHAR(10) DEFAULT 'open',
  result VARCHAR(3),
  actual_price DECIMAL(18,8),
  created_at TIMESTAMPTZ DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS prediction_bets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prediction_id UUID NOT NULL REFERENCES predictions(id),
  user_id TEXT NOT NULL,
  side VARCHAR(3) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  odds_at_bet DECIMAL(6,3) NOT NULL,
  payout DECIMAL(12,2),
  status VARCHAR(10) DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS academy_progress (
  user_id TEXT NOT NULL,
  lesson_slug VARCHAR(50) NOT NULL,
  completed BOOLEAN DEFAULT false,
  quiz_score INT,
  u2coin_earned DECIMAL(12,2) DEFAULT 0,
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, lesson_slug)
);

CREATE TABLE IF NOT EXISTS arena_leaderboard (
  user_id TEXT NOT NULL,
  period VARCHAR(10) NOT NULL,
  total_bets INT DEFAULT 0,
  total_won INT DEFAULT 0,
  net_profit DECIMAL(12,2) DEFAULT 0,
  win_rate DECIMAL(5,2) DEFAULT 0,
  rank INT,
  PRIMARY KEY (user_id, period)
);

CREATE INDEX IF NOT EXISTS idx_u2coin_tx_user ON u2coin_transactions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_predictions_status ON predictions(status, resolve_at);
CREATE INDEX IF NOT EXISTS idx_bets_prediction ON prediction_bets(prediction_id);
CREATE INDEX IF NOT EXISTS idx_bets_user ON prediction_bets(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leaderboard_period ON arena_leaderboard(period, net_profit DESC);
