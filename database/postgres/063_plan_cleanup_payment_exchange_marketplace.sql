-- 063: Plan cleanup (remove Free), payment first-purchase tracking,
--      multi-exchange support, marketplace transactions
-- Date: 2026-04-09

-- ============================================================
-- PART 1: Plan Cleanup — Remove Free plan, keep only Pro & Premium
-- ============================================================

-- 1a. Migrate existing free/starter users to expired state
--     (they keep their accounts but lose active subscription benefits)
UPDATE user_subscription
SET    status = 'expired',
       updated_at = now()
WHERE  plan_code IN ('free', 'starter')
  AND  status IN ('active', 'trialing');

-- 1b. Update subscription_plan catalog
--     Remove 'free' plan, ensure Pro and Premium exist with correct limits
DELETE FROM subscription_plan WHERE code IN ('free', 'starter');

INSERT INTO subscription_plan (code, name, max_indicators)
VALUES
  ('pro',     'Pro',     5),
  ('premium', 'Premium', 999)
ON CONFLICT (code) DO UPDATE
SET name           = EXCLUDED.name,
    max_indicators = EXCLUDED.max_indicators;

-- 1c. Add pricing columns to subscription_plan for backend reference
ALTER TABLE subscription_plan ADD COLUMN IF NOT EXISTS price_monthly  NUMERIC(10,2);
ALTER TABLE subscription_plan ADD COLUMN IF NOT EXISTS price_yearly   NUMERIC(10,2);
ALTER TABLE subscription_plan ADD COLUMN IF NOT EXISTS description    TEXT;
ALTER TABLE subscription_plan ADD COLUMN IF NOT EXISTS features_json  JSONB DEFAULT '[]';
ALTER TABLE subscription_plan ADD COLUMN IF NOT EXISTS is_active      BOOLEAN NOT NULL DEFAULT true;

UPDATE subscription_plan SET
  price_monthly = 100.00,
  price_yearly  = 840.00,
  description   = 'Unlimited backtests, 5 live bots, paper trading',
  features_json = '["unlimited_backtests","paper_trade","5_live_bots","pro_indicators","email_support"]'::jsonb,
  is_active     = true
WHERE code = 'pro';

UPDATE subscription_plan SET
  price_monthly = 200.00,
  price_yearly  = 1680.00,
  description   = '10 live bots, real-time signals, copy trading, API access',
  features_json = '["unlimited_backtests","paper_trade","10_live_bots","all_indicators","realtime_signals","copy_trading","api_access","priority_support"]'::jsonb,
  is_active     = true
WHERE code = 'premium';

-- 1d. Update v_user_entitlement — users without active subscription get NULL, not 'free'
CREATE OR REPLACE VIEW v_user_entitlement AS
SELECT
  u.id AS user_id,
  u.email AS email,
  cur.plan_code AS plan_code,
  COALESCE(p.max_indicators, 0) AS max_indicators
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
LEFT JOIN subscription_plan p ON p.code = cur.plan_code;

-- 1e. Update v_user_account — no more free fallback
DROP VIEW IF EXISTS v_user_account;
CREATE OR REPLACE VIEW v_user_account AS
SELECT
  u.id AS user_id,
  u.email AS email,
  u.display_name AS display_name,
  u.created_at AS user_created_at,
  u.is_email_verified AS is_email_verified,
  u.email_verified_at AS email_verified_at,
  u.status AS user_status,
  ur.role_codes AS role_codes,
  active.plan_code AS plan_code,
  p.name AS plan_name,
  COALESCE(p.max_indicators, 0) AS max_indicators,
  active.id AS active_subscription_id,
  active.status AS active_subscription_status,
  active.created_at AS active_subscription_purchased_at,
  active.current_period_start AS active_current_period_start,
  active.current_period_end AS active_current_period_end,
  active.cancel_at AS active_cancel_at,
  active.provider AS active_provider,
  active.provider_customer_id AS active_provider_customer_id,
  active.provider_subscription_id AS active_provider_subscription_id,
  apm.type AS active_payment_method_type,
  apm.label AS active_payment_method_label,
  apm.provider AS active_payment_method_provider,
  apm.provider_payment_method_id AS active_payment_method_provider_id,
  apm.card_brand AS active_payment_method_card_brand,
  apm.card_last4 AS active_payment_method_card_last4,
  apm.card_exp_month AS active_payment_method_card_exp_month,
  apm.card_exp_year AS active_payment_method_card_exp_year,
  apm.crypto_network AS active_payment_method_crypto_network,
  apm.crypto_address AS active_payment_method_crypto_address,
  CASE
    WHEN active.current_period_end IS NULL THEN NULL
    WHEN active.current_period_end <= now() THEN interval '0 seconds'
    ELSE active.current_period_end - now()
  END AS active_time_remaining,
  CASE
    WHEN active.current_period_end IS NULL THEN NULL
    WHEN active.current_period_end <= now() THEN 0
    ELSE floor(extract(epoch from (active.current_period_end - now())))::bigint
  END AS active_time_remaining_seconds,
  last_sub.id AS last_subscription_id,
  last_sub.plan_code AS last_subscription_plan_code,
  last_sub.status AS last_subscription_status,
  last_sub.created_at AS last_subscription_purchased_at,
  last_sub.current_period_start AS last_current_period_start,
  last_sub.current_period_end AS last_current_period_end,
  last_sub.cancel_at AS last_cancel_at,
  last_sub.provider AS last_provider,
  last_sub.provider_customer_id AS last_provider_customer_id,
  last_sub.provider_subscription_id AS last_provider_subscription_id
FROM app_user u
LEFT JOIN LATERAL (
  SELECT us.*
  FROM user_subscription us
  WHERE us.user_id = u.id
    AND us.status IN ('active', 'trialing', 'past_due')
    AND (us.current_period_end IS NULL OR us.current_period_end > now())
  ORDER BY us.current_period_start DESC
  LIMIT 1
) active ON true
LEFT JOIN v_user_roles ur ON ur.user_id = u.id
LEFT JOIN subscription_plan p ON p.code = active.plan_code
LEFT JOIN payment_method apm ON apm.id = active.payment_method_id
LEFT JOIN LATERAL (
  SELECT us.*
  FROM user_subscription us
  WHERE us.user_id = u.id
  ORDER BY us.created_at DESC
  LIMIT 1
) last_sub ON true;


-- ============================================================
-- PART 2: Payment — First Purchase Discount Tracking
-- ============================================================

ALTER TABLE payment_transaction
  ADD COLUMN IF NOT EXISTS is_first_purchase  BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS discount_applied   NUMERIC(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_pct       NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS original_amount    NUMERIC(30,12);

-- Index for analytics: find all first-purchase transactions
CREATE INDEX IF NOT EXISTS idx_payment_tx_first_purchase
  ON payment_transaction(user_id)
  WHERE is_first_purchase = true;

-- Helper function: check if user has any successful payment
CREATE OR REPLACE FUNCTION is_user_first_purchase(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT NOT EXISTS (
    SELECT 1
    FROM payment_transaction
    WHERE user_id = p_user_id
      AND status = 'succeeded'
  );
$$;


-- ============================================================
-- PART 3: Exchange Connections — Multi-Exchange Support
-- ============================================================

-- Add columns for multi-exchange (Bybit, OKX, etc.)
ALTER TABLE exchange_connections
  ADD COLUMN IF NOT EXISTS label           VARCHAR(100),
  ADD COLUMN IF NOT EXISTS passphrase_encrypted TEXT,
  ADD COLUMN IF NOT EXISTS subaccount      VARCHAR(100),
  ADD COLUMN IF NOT EXISTS status          VARCHAR(20) NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS ip_whitelist    TEXT[],
  ADD COLUMN IF NOT EXISTS supported_features JSONB DEFAULT '{}';

-- Add CHECK constraint for supported exchanges
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ck_exchange_connections_exchange'
  ) THEN
    ALTER TABLE exchange_connections
      ADD CONSTRAINT ck_exchange_connections_exchange
      CHECK (exchange IN ('binance', 'bybit', 'okx', 'kucoin', 'bitget', 'mexc'));
  END IF;
END;
$$;

-- Add CHECK constraint for connection status
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ck_exchange_connections_status'
  ) THEN
    ALTER TABLE exchange_connections
      ADD CONSTRAINT ck_exchange_connections_status
      CHECK (status IN ('active', 'disabled', 'invalid_key', 'expired'));
  END IF;
END;
$$;

-- Unique constraint: one connection per exchange+subaccount per user
CREATE UNIQUE INDEX IF NOT EXISTS ux_exchange_conn_user_exchange_sub
  ON exchange_connections(user_id, exchange, COALESCE(subaccount, ''))
  WHERE status = 'active';

-- Index for quick lookup by exchange type
CREATE INDEX IF NOT EXISTS idx_exchange_conn_exchange
  ON exchange_connections(exchange);

-- IMPORTANT: All api_key_encrypted and api_secret_encrypted values
-- MUST be encrypted with Fernet AES-256. passphrase_encrypted follows
-- the same pattern. This is enforced at application layer (EncryptionService).
COMMENT ON COLUMN exchange_connections.api_key_encrypted IS 'Fernet AES-256 encrypted API key';
COMMENT ON COLUMN exchange_connections.api_secret_encrypted IS 'Fernet AES-256 encrypted API secret';
COMMENT ON COLUMN exchange_connections.passphrase_encrypted IS 'Fernet AES-256 encrypted passphrase (OKX, Kucoin)';


-- ============================================================
-- PART 4: Marketplace Transactions — Buy & Rent Tracking
-- ============================================================

CREATE TABLE IF NOT EXISTS marketplace_transactions (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id         UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  seller_id        UUID REFERENCES app_user(id) ON DELETE SET NULL,
  listing_type     TEXT NOT NULL CHECK (listing_type IN ('indicator', 'bot', 'strategy')),
  listing_id       UUID NOT NULL,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('buy', 'rent')),
  amount_usd       NUMERIC(10,2) NOT NULL CHECK (amount_usd >= 0),
  platform_fee_usd NUMERIC(10,2) NOT NULL DEFAULT 0,
  seller_payout_usd NUMERIC(10,2) NOT NULL DEFAULT 0,
  fee_pct          NUMERIC(5,2) NOT NULL DEFAULT 20.00,
  payment_ref      TEXT,
  status           TEXT NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending', 'completed', 'refunded', 'failed')),
  rent_expires_at  TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_marketplace_tx_updated_at ON marketplace_transactions;
CREATE TRIGGER trg_marketplace_tx_updated_at
BEFORE UPDATE ON marketplace_transactions
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE INDEX IF NOT EXISTS idx_marketplace_tx_buyer ON marketplace_transactions(buyer_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_tx_seller ON marketplace_transactions(seller_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_tx_listing ON marketplace_transactions(listing_type, listing_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_tx_status ON marketplace_transactions(status)
  WHERE status IN ('pending', 'completed');

-- Prevent duplicate active purchases (same user, same listing, same type)
CREATE UNIQUE INDEX IF NOT EXISTS ux_marketplace_tx_active
  ON marketplace_transactions(buyer_id, listing_type, listing_id, transaction_type)
  WHERE status IN ('pending', 'completed');
