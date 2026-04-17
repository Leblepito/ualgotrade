-- 045: Trade learning — technical snapshots + AI lessons

ALTER TABLE ualgo_trade_history
  ADD COLUMN IF NOT EXISTS exit_reason VARCHAR(32) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS entry_rsi REAL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS entry_ew_wave VARCHAR(32) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS entry_smc_zone VARCHAR(32) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS entry_market_regime VARCHAR(32) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS entry_funding_rate REAL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS entry_volume_ratio REAL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS entry_atr_pct REAL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS exit_rsi REAL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS exit_price_vs_entry_atr REAL DEFAULT NULL;

CREATE TABLE IF NOT EXISTS ualgo_trade_lessons (
  id SERIAL PRIMARY KEY,
  symbol VARCHAR(20) NOT NULL,
  direction VARCHAR(10) NOT NULL,
  setup_type VARCHAR(64) DEFAULT NULL,
  stop_category VARCHAR(32) NOT NULL,
  market_regime VARCHAR(32) DEFAULT NULL,
  pattern JSONB NOT NULL DEFAULT '{}',
  recommendation TEXT NOT NULL DEFAULT '',
  trade_id VARCHAR(128) DEFAULT NULL,
  signal_id INTEGER DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  weight REAL NOT NULL DEFAULT 1.0
);

CREATE INDEX IF NOT EXISTS idx_trade_lessons_symbol ON ualgo_trade_lessons(symbol);
CREATE INDEX IF NOT EXISTS idx_trade_lessons_setup ON ualgo_trade_lessons(setup_type);
CREATE INDEX IF NOT EXISTS idx_trade_lessons_created ON ualgo_trade_lessons(created_at DESC);
