-- 018_turkish_payments.sql
-- Support for PayTR and iyzico Turkish payment gateways
-- The user_subscription table already has a VARCHAR provider column; no constraint blocks new values.

COMMENT ON TABLE user_subscription IS 'Tracks user subscriptions. provider can be: stripe, stripe_onetime, nowpayments, paytr, iyzico, manual';
