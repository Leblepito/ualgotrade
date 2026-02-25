-- ============================================================
-- Grant full Admin + Premium access to utkucanuysall@gmail.com
-- Idempotent — safe to run multiple times
-- ============================================================

DO $$
DECLARE
  target_user_id uuid;
  admin_role_id uuid;
BEGIN
  -- 1. Find the user
  SELECT id INTO target_user_id FROM app_user WHERE email = 'utkucanuysall@gmail.com';
  IF target_user_id IS NULL THEN
    RAISE NOTICE 'User utkucanuysall@gmail.com not found — skipping.';
    RETURN;
  END IF;

  -- 2. Assign admin role (if not already assigned)
  SELECT id INTO admin_role_id FROM app_role WHERE code = 'admin';
  IF admin_role_id IS NOT NULL THEN
    INSERT INTO user_role (user_id, role_id)
    VALUES (target_user_id, admin_role_id)
    ON CONFLICT DO NOTHING;
    RAISE NOTICE 'Admin role assigned to utkucanuysall@gmail.com';
  END IF;

  -- 3. Create premium subscription (unlimited — no expiry)
  --    Delete any existing active/trialing subscriptions first to avoid unique constraint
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
  RAISE NOTICE 'Premium subscription created (unlimited) for utkucanuysall@gmail.com';

  -- 4. Set custom overrides for truly unlimited access
  UPDATE app_user
  SET max_indicators_override = 9999,
      max_backtests_per_day_override = 9999
  WHERE id = target_user_id;
  RAISE NOTICE 'Custom overrides set (9999) for utkucanuysall@gmail.com';

  -- 5. Ensure email is verified and account is active
  UPDATE app_user
  SET is_email_verified = true,
      status = 'active'
  WHERE id = target_user_id;
  RAISE NOTICE 'Email verified + account active for utkucanuysall@gmail.com';
END;
$$;
