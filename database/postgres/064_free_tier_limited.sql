-- 064: Re-introduce limited Free tier for Product Hunt funnel
-- Free plan: 1 paper bot, 3 AI prompts/month, 10 backtests/month, 1h signal delay
-- No live trading, no marketplace buy/sell, no copy trading
-- Date: 2026-04-09

-- Add free plan back to subscription_plan (limited features)
INSERT INTO subscription_plan (code, name, max_indicators, price_monthly, price_yearly, description, features_json, is_active)
VALUES (
  'free',
  'Free',
  1,
  0,
  0,
  'Try u2Algo — 1 paper bot, 3 AI prompts/month, 10 backtests/month',
  '["1_paper_bot","3_prompts_per_month","10_backtests_per_month","1h_signal_delay","community_access"]'::jsonb,
  true
)
ON CONFLICT (code) DO UPDATE
SET name           = EXCLUDED.name,
    max_indicators = EXCLUDED.max_indicators,
    price_monthly  = EXCLUDED.price_monthly,
    price_yearly   = EXCLUDED.price_yearly,
    description    = EXCLUDED.description,
    features_json  = EXCLUDED.features_json,
    is_active      = EXCLUDED.is_active;

-- Add plan limits table for backend enforcement
CREATE TABLE IF NOT EXISTS plan_limits (
  plan_code        TEXT PRIMARY KEY REFERENCES subscription_plan(code),
  max_backtests_per_month  INTEGER NOT NULL DEFAULT 0,
  max_prompts_per_month    INTEGER NOT NULL DEFAULT 0,
  max_bots_paper           INTEGER NOT NULL DEFAULT 0,
  max_bots_live            INTEGER NOT NULL DEFAULT 0,
  signal_delay_minutes     INTEGER NOT NULL DEFAULT 60,
  can_marketplace_buy      BOOLEAN NOT NULL DEFAULT false,
  can_marketplace_sell     BOOLEAN NOT NULL DEFAULT false,
  can_copy_trade           BOOLEAN NOT NULL DEFAULT false,
  can_api_access           BOOLEAN NOT NULL DEFAULT false,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_plan_limits_updated_at ON plan_limits;
CREATE TRIGGER trg_plan_limits_updated_at
BEFORE UPDATE ON plan_limits
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

INSERT INTO plan_limits (plan_code, max_backtests_per_month, max_prompts_per_month, max_bots_paper, max_bots_live, signal_delay_minutes, can_marketplace_buy, can_marketplace_sell, can_copy_trade, can_api_access)
VALUES
  ('free',    10,  3,  1, 0, 60,  false, false, false, false),
  ('pro',     -1, -1,  5, 5,  5,  true,  true,  false, false),
  ('premium', -1, -1, 10, 10, 0,  true,  true,  true,  true)
ON CONFLICT (plan_code) DO UPDATE
SET max_backtests_per_month = EXCLUDED.max_backtests_per_month,
    max_prompts_per_month   = EXCLUDED.max_prompts_per_month,
    max_bots_paper          = EXCLUDED.max_bots_paper,
    max_bots_live           = EXCLUDED.max_bots_live,
    signal_delay_minutes    = EXCLUDED.signal_delay_minutes,
    can_marketplace_buy     = EXCLUDED.can_marketplace_buy,
    can_marketplace_sell    = EXCLUDED.can_marketplace_sell,
    can_copy_trade          = EXCLUDED.can_copy_trade,
    can_api_access          = EXCLUDED.can_api_access;

-- Update v_user_entitlement — users without active subscription get 'free'
CREATE OR REPLACE VIEW v_user_entitlement AS
SELECT
  u.id AS user_id,
  u.email AS email,
  COALESCE(cur.plan_code, 'free') AS plan_code,
  COALESCE(u.max_indicators_override, p.max_indicators, 1) AS max_indicators,
  COALESCE(u.max_backtests_per_day_override, p.max_backtests_per_day, 0) AS max_backtests_per_day
FROM app_user u
LEFT JOIN LATERAL (
  SELECT us.plan_code
  FROM user_subscription us
  WHERE us.user_id = u.id
    AND us.status IN ('active', 'trialing', 'past_due')
    AND (us.current_period_end IS NULL OR us.current_period_end > now())
  ORDER BY us.current_period_start DESC
  LIMIT 1
) cur ON true
LEFT JOIN subscription_plan p ON p.code = COALESCE(cur.plan_code, 'free');

-- ============================================================
-- PART 2: Add marketplace columns to strategies table
-- ============================================================
ALTER TABLE strategies ADD COLUMN IF NOT EXISTS slug VARCHAR(200);
ALTER TABLE strategies ADD COLUMN IF NOT EXISTS price_usd NUMERIC(10,2) NOT NULL DEFAULT 0;
ALTER TABLE strategies ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT false;

-- Back-fill slug from name (lowercase, spaces→hyphens, strip non-alnum)
UPDATE strategies
SET slug = lower(regexp_replace(regexp_replace(name, '[^a-zA-Z0-9 -]', '', 'g'), '\s+', '-', 'g'))
       || '-' || left(id::text, 8)
WHERE slug IS NULL;

-- Ensure slug is unique and not null going forward
ALTER TABLE strategies ALTER COLUMN slug SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_strategies_slug ON strategies (slug);
