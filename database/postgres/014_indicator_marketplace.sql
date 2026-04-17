-- 014: Indicator marketplace — purchasable indicators
-- Allows users to buy individual indicators instead of full subscription

-- Available indicators catalog
CREATE TABLE IF NOT EXISTS indicator_catalog (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  description     TEXT,
  category        TEXT NOT NULL,     -- 'overlay', 'pattern', 'structure', 'oscillator'
  provider        TEXT DEFAULT 'u2algo',  -- 'u2algo' or third-party
  price_usd       NUMERIC(10,2) NOT NULL DEFAULT 0,
  is_free         BOOLEAN NOT NULL DEFAULT false,
  is_subscription BOOLEAN NOT NULL DEFAULT false,  -- requires active plan vs one-time buy
  min_plan        TEXT DEFAULT 'free',              -- minimum plan to see/buy
  icon_emoji      TEXT DEFAULT '📊',
  preview_image   TEXT,
  features_json   JSONB DEFAULT '[]',  -- ["Real-time zones", "Multi-timeframe", ...]
  rating_avg      NUMERIC(3,2) DEFAULT 0,
  rating_count    INTEGER DEFAULT 0,
  download_count  INTEGER DEFAULT 0,
  is_published    BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- User purchased indicators
CREATE TABLE IF NOT EXISTS user_indicator_purchase (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  indicator_id    UUID NOT NULL REFERENCES indicator_catalog(id) ON DELETE CASCADE,
  purchase_type   TEXT NOT NULL DEFAULT 'one_time',  -- 'one_time', 'subscription', 'free_tier'
  amount_usd      NUMERIC(10,2) NOT NULL DEFAULT 0,
  payment_ref     TEXT,
  is_active       BOOLEAN NOT NULL DEFAULT true,
  expires_at      TIMESTAMPTZ,
  purchased_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, indicator_id)
);

-- Indicator ratings/reviews
CREATE TABLE IF NOT EXISTS indicator_review (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  indicator_id    UUID NOT NULL REFERENCES indicator_catalog(id) ON DELETE CASCADE,
  rating          INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review_text     TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, indicator_id)
);

-- Seed default indicators
INSERT INTO indicator_catalog (slug, name, description, category, price_usd, is_free, min_plan, icon_emoji, features_json)
VALUES
  ('support-resistance', 'Support / Resistance', 'AI-powered dynamic support and resistance zones using ATR-based clustering.', 'overlay', 0, true, 'free', '📏',
   '["Real-time zone detection", "Multi-timeframe analysis", "ATR-based clustering", "Auto strength scoring"]'::jsonb),

  ('market-structure', 'Market Structure (SMC)', 'Smart Money Concepts: Order Blocks, Breaker Blocks, MSB detection.', 'structure', 29.99, false, 'pro', '🏗️',
   '["Order Block detection", "Breaker Block identification", "Market Structure Break (MSB)", "Fair Value Gap zones", "Institutional flow tracking"]'::jsonb),

  ('elliott-wave', 'Elliott Wave Analysis', 'Automated Elliott Wave counting with impulse and corrective wave detection.', 'pattern', 29.99, false, 'pro', '🌊',
   '["Auto wave counting", "Impulse wave detection", "Corrective wave patterns", "Wave degree labeling", "Fibonacci extensions"]'::jsonb),

  ('rsi', 'RSI (Relative Strength Index)', 'Classic momentum oscillator with overbought/oversold signals.', 'oscillator', 0, true, 'free', '📈',
   '["14-period default", "Overbought/oversold zones", "Divergence detection"]'::jsonb),

  ('smc-order-flow', 'SMC Order Flow', 'Advanced order flow analysis with volume profile and liquidity mapping.', 'structure', 49.99, false, 'premium', '🔥',
   '["Volume profile", "Liquidity heatmap", "Institutional accumulation zones", "Stop hunt detection", "Session-based analysis"]'::jsonb),

  ('elliott-advanced', 'Elliott Wave Pro', 'Advanced Elliott Wave with degree analysis, wave rules validation, and targets.', 'pattern', 49.99, false, 'premium', '🌀',
   '["Multi-degree analysis", "Wave rules engine", "Fibonacci targets", "Invalidation levels", "Wave completion alerts"]'::jsonb),

  ('smc-elliott-confluence', 'SMC + Elliott Confluence', 'Cross-indicator confluence detector: finds zones where SMC and Elliott agree.', 'structure', 39.99, false, 'premium', '⚡',
   '["Confluence zone detection", "Multi-indicator scoring", "Entry zone generation", "Risk/reward calculator", "Alert integration"]'::jsonb)

ON CONFLICT (slug) DO NOTHING;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_indicator_catalog_category ON indicator_catalog(category);
CREATE INDEX IF NOT EXISTS idx_indicator_purchase_user ON user_indicator_purchase(user_id);
CREATE INDEX IF NOT EXISTS idx_indicator_review_indicator ON indicator_review(indicator_id);
