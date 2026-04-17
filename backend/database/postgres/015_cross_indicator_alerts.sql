-- 015: Cross-indicator intersection alerts
-- Allows alerts when multiple indicators agree/intersect

-- Composite alert rules
CREATE TABLE IF NOT EXISTS composite_alert_rule (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  symbol          TEXT NOT NULL,
  timeframe       TEXT NOT NULL DEFAULT '1h',
  is_active       BOOLEAN NOT NULL DEFAULT true,
  -- Conditions: AND/OR logic for indicator signals
  logic_operator  TEXT NOT NULL DEFAULT 'AND',  -- 'AND' (all must fire), 'OR' (any fires)
  conditions_json JSONB NOT NULL DEFAULT '[]',
  -- Example conditions_json:
  -- [
  --   {"indicator": "elliott-wave", "signal": "wave_5_complete", "weight": 1.0},
  --   {"indicator": "market-structure", "signal": "order_block_touch", "weight": 1.0},
  --   {"indicator": "support-resistance", "signal": "sr_bounce", "weight": 0.5}
  -- ]
  min_confidence  NUMERIC(4,3) DEFAULT 0.7,  -- Minimum weighted confidence to trigger
  frequency       TEXT NOT NULL DEFAULT 'OnlyOnce',
  expiration_time TIMESTAMPTZ,
  notification_channels JSONB DEFAULT '["app"]',  -- ["app", "telegram", "email"]
  status          TEXT NOT NULL DEFAULT 'active',  -- active, triggered, expired, disabled
  trigger_count   INTEGER NOT NULL DEFAULT 0,
  last_triggered_at TIMESTAMPTZ,
  last_checked_at TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Composite alert trigger history
CREATE TABLE IF NOT EXISTS composite_alert_trigger (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_id         UUID NOT NULL REFERENCES composite_alert_rule(id) ON DELETE CASCADE,
  symbol          TEXT NOT NULL,
  timeframe       TEXT NOT NULL,
  triggered_signals JSONB NOT NULL,  -- Which signals actually fired
  confidence_score NUMERIC(4,3) NOT NULL,
  price_at_trigger NUMERIC(20,8),
  market_context  JSONB,  -- Additional market data at trigger time
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Daily analysis results (premium feature)
CREATE TABLE IF NOT EXISTS daily_analysis (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  symbol          TEXT NOT NULL,
  timeframe       TEXT NOT NULL DEFAULT '4h',
  analysis_date   DATE NOT NULL,
  -- SMC Analysis
  smc_bias        TEXT,  -- 'bullish', 'bearish', 'neutral'
  order_blocks    JSONB DEFAULT '[]',
  breaker_blocks  JSONB DEFAULT '[]',
  fair_value_gaps JSONB DEFAULT '[]',
  liquidity_pools JSONB DEFAULT '[]',
  -- Elliott Wave Analysis
  elliott_wave_count JSONB,  -- Current wave position
  elliott_trend   TEXT,  -- 'impulse_up', 'impulse_down', 'corrective'
  -- Entry Zones (generated, NOT investment advice)
  entry_zones     JSONB DEFAULT '[]',
  -- [{type: "long", price_low: 95000, price_high: 95500, confidence: 0.82,
  --   reasons: ["OB touch", "Wave 4 support"], stop_loss: 94500, targets: [96000, 97500]}]
  risk_level      TEXT DEFAULT 'medium',  -- 'low', 'medium', 'high'
  summary_json    JSONB,  -- {en: "...", tr: "..."}
  ai_commentary   TEXT,
  is_published    BOOLEAN NOT NULL DEFAULT false,
  required_plan   TEXT DEFAULT 'premium',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(symbol, timeframe, analysis_date)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_composite_alert_user ON composite_alert_rule(user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_composite_alert_symbol ON composite_alert_rule(symbol, is_active);
CREATE INDEX IF NOT EXISTS idx_composite_trigger_rule ON composite_alert_trigger(rule_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_daily_analysis_date ON daily_analysis(symbol, analysis_date DESC);
CREATE INDEX IF NOT EXISTS idx_daily_analysis_published ON daily_analysis(is_published, analysis_date DESC);

-- Trigger
DROP TRIGGER IF EXISTS trg_composite_alert_updated ON composite_alert_rule;
CREATE TRIGGER trg_composite_alert_updated
  BEFORE UPDATE ON composite_alert_rule
  FOR EACH ROW EXECUTE FUNCTION update_education_timestamp();
