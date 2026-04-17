-- ============================================================
-- Grant full Admin + Premium access to the configured admin user.
-- Set ADMIN_EMAIL env variable before running, or pass via psql -v.
-- Usage:  psql -v admin_email="'user@example.com'" -f 020_admin_premium_grant.sql
-- Idempotent — safe to run multiple times
-- ============================================================

DO $$
DECLARE
  target_email TEXT := coalesce(
    current_setting('app.admin_email', true),
    current_setting('admin_email', true)
  );
  target_user_id uuid;
  admin_role_id uuid;
BEGIN
  IF target_email IS NULL OR target_email = '' THEN
    RAISE NOTICE 'No admin email configured (set app.admin_email) — skipping admin grant.';
    RETURN;
  END IF;

  -- 1. Find the user
  SELECT id INTO target_user_id FROM app_user WHERE email = target_email;
  IF target_user_id IS NULL THEN
    RAISE NOTICE 'User % not found — skipping.', target_email;
    RETURN;
  END IF;

  -- 2. Assign admin role (if not already assigned)
  SELECT id INTO admin_role_id FROM app_role WHERE code = 'admin';
  IF admin_role_id IS NOT NULL THEN
    INSERT INTO user_role (user_id, role_id)
    VALUES (target_user_id, admin_role_id)
    ON CONFLICT DO NOTHING;
    RAISE NOTICE 'Admin role assigned to %', target_email;
  END IF;

  -- 3. Create premium subscription (unlimited — no expiry)
  --    Cancel any existing active/trialing subscriptions first
  UPDATE user_subscription
  SET status = 'canceled'
  WHERE user_id = target_user_id
    AND status IN ('active', 'trialing', 'past_due');

  INSERT INTO user_subscription (
    user_id, plan_code, status,
    current_period_start, current_period_end,
    provider
  ) VALUES (
    target_user_id, 'premium', 'active',
    now(), NULL,  -- NULL = never expires
    'admin_grant'
  );
  RAISE NOTICE 'Premium subscription created (unlimited) for %', target_email;

  -- 4. Set custom overrides for unlimited access
  UPDATE app_user
  SET max_indicators_override = 9999,
      max_backtests_per_day_override = 9999
  WHERE id = target_user_id;
  RAISE NOTICE 'Custom overrides set (9999) for %', target_email;

  -- 5. Ensure email is verified and account is active
  UPDATE app_user
  SET is_email_verified = true,
      status = 'active'
  WHERE id = target_user_id;
  RAISE NOTICE 'Email verified + account active for %', target_email;
END;
$$;
