-- 017_crypto_payments.sql
-- Support for crypto payments via NOWPayments (USDT) and one-time Stripe payments
-- The user_subscription table already has a provider column; we ensure no constraint blocks new values.

ALTER TABLE user_subscription
  DROP CONSTRAINT IF EXISTS user_subscription_provider_check;

-- Allow provider values: 'stripe', 'stripe_onetime', 'nowpayments', 'manual'
-- No constraint needed — the column is VARCHAR and the app controls valid values.

COMMENT ON TABLE user_subscription IS 'Tracks user subscriptions. provider can be: stripe, stripe_onetime, nowpayments, manual';
