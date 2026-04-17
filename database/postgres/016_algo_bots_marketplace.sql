-- 016: Algorithmic trading bots as digital products
-- Adds bot catalog, user bot subscriptions, and bot performance tracking

-- Bot catalog (extends indicator_catalog pattern)
CREATE TABLE IF NOT EXISTS bot_catalog (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  description     TEXT,
  strategy_type   TEXT NOT NULL,  -- 'scalper', 'swing', 'dca', 'grid', 'confluence'
  price_usd       NUMERIC(10,2) NOT NULL DEFAULT 0,
  is_subscription BOOLEAN NOT NULL DEFAULT true,
  min_plan        TEXT DEFAULT 'premium',  -- minimum plan to purchase
  icon_emoji      TEXT DEFAULT '🤖',
  features_json   JSONB DEFAULT '[]',
  risk_level      TEXT DEFAULT 'medium',   -- 'low', 'medium', 'high'
  supported_pairs JSONB DEFAULT '["BTCUSDT", "ETHUSDT"]',
  backtest_results JSONB,  -- {winRate: 0.65, sharpe: 1.8, maxDrawdown: 0.12, ...}
  rating_avg      NUMERIC(3,2) DEFAULT 0,
  rating_count    INTEGER DEFAULT 0,
  subscriber_count INTEGER DEFAULT 0,
  is_published    BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- User bot subscriptions
CREATE TABLE IF NOT EXISTS user_bot_subscription (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  bot_id          UUID NOT NULL REFERENCES bot_catalog(id) ON DELETE CASCADE,
  status          TEXT NOT NULL DEFAULT 'active',  -- active, paused, cancelled, expired
  api_key_hash    TEXT,  -- Hashed exchange API key (never store plaintext)
  config_json     JSONB DEFAULT '{}',  -- User's custom config for this bot
  amount_usd      NUMERIC(10,2) NOT NULL DEFAULT 0,
  started_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at      TIMESTAMPTZ,
  paused_at       TIMESTAMPTZ,
  UNIQUE(user_id, bot_id)
);

-- Bot performance tracking (per user)
CREATE TABLE IF NOT EXISTS bot_performance (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  bot_id          UUID NOT NULL REFERENCES bot_catalog(id) ON DELETE CASCADE,
  period_date     DATE NOT NULL,
  trades_count    INTEGER NOT NULL DEFAULT 0,
  wins            INTEGER NOT NULL DEFAULT 0,
  losses          INTEGER NOT NULL DEFAULT 0,
  pnl_usd         NUMERIC(20,8) NOT NULL DEFAULT 0,
  pnl_pct         NUMERIC(10,4) NOT NULL DEFAULT 0,
  max_drawdown    NUMERIC(10,4),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, bot_id, period_date)
);

-- Seed default bots
INSERT INTO bot_catalog (slug, name, description, strategy_type, price_usd, min_plan, icon_emoji, risk_level, features_json, supported_pairs, backtest_results)
VALUES
  ('smc-scalper', 'SMC Scalper Bot', 'Automated scalping strategy based on Order Block touches and Fair Value Gap fills. Targets 1-3% per trade with tight stop losses.',
   'scalper', 79.99, 'premium', '🤖', 'high',
   '["Auto OB entry", "FVG fill detection", "Dynamic SL/TP", "Binance integration", "Max 10 trades/day", "Kill switch"]'::jsonb,
   '["BTCUSDT", "ETHUSDT", "SOLUSDT"]'::jsonb,
   '{"winRate": 0.58, "sharpe": 1.4, "maxDrawdown": 0.08, "avgTrade": 1.2, "totalTrades": 450}'::jsonb),

  ('elliott-swing', 'Elliott Wave Swing Bot', 'Swing trading bot that identifies Elliott Wave 3 entries and rides impulse waves. Holds positions 2-7 days with trailing stops.',
   'swing', 99.99, 'premium', '🌊', 'medium',
   '["Wave 3 detection", "Fibonacci targets", "Trailing stop", "Multi-pair", "Risk sentinel integration", "Telegram alerts"]'::jsonb,
   '["BTCUSDT", "ETHUSDT", "SOLUSDT", "XRPUSDT"]'::jsonb,
   '{"winRate": 0.52, "sharpe": 1.9, "maxDrawdown": 0.15, "avgTrade": 4.5, "totalTrades": 120}'::jsonb),

  ('confluence-sniper', 'Confluence Sniper Bot', 'Waits for SMC + Elliott Wave + S/R confluence zones, then enters with high-probability setups. Low frequency, high accuracy.',
   'confluence', 149.99, 'premium', '🎯', 'low',
   '["3-indicator confluence", "Auto risk/reward calc", "Telegram signals", "Kill switch", "Performance dashboard", "Smart sizing"]'::jsonb,
   '["BTCUSDT", "ETHUSDT"]'::jsonb,
   '{"winRate": 0.72, "sharpe": 2.5, "maxDrawdown": 0.06, "avgTrade": 6.8, "totalTrades": 65}'::jsonb),

  ('dca-grid', 'Smart DCA Grid Bot', 'Dollar-cost averaging with SMC-aware grid placement. Places buy orders at Order Block zones instead of fixed intervals.',
   'dca', 49.99, 'pro', '📐', 'low',
   '["SMC-aware grids", "Auto rebalance", "Multiple pairs", "Low risk mode", "Spot only (no leverage)", "Weekly reports"]'::jsonb,
   '["BTCUSDT", "ETHUSDT", "SOLUSDT", "XRPUSDT", "AVAXUSDT"]'::jsonb,
   '{"winRate": 0.85, "sharpe": 1.1, "maxDrawdown": 0.04, "avgTrade": 0.8, "totalTrades": 890}'::jsonb)

ON CONFLICT (slug) DO NOTHING;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_bot_catalog_strategy ON bot_catalog(strategy_type);
CREATE INDEX IF NOT EXISTS idx_user_bot_sub ON user_bot_subscription(user_id, status);
CREATE INDEX IF NOT EXISTS idx_bot_performance ON bot_performance(user_id, bot_id, period_date DESC);
