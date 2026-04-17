-- 039: Grant admin + unlimited premium to utkucanuysall@gmail.com
DO $$
DECLARE
  target_email TEXT := 'utkucanuysall@gmail.com';
  target_user_id uuid;
  admin_role_id uuid;
BEGIN
  -- 1. Find the user
  SELECT id INTO target_user_id FROM app_user WHERE email = target_email;
  IF target_user_id IS NULL THEN
    RAISE NOTICE 'User % not found — skipping.', target_email;
    RETURN;
  END IF;

  -- 2. Assign admin role
  SELECT id INTO admin_role_id FROM app_role WHERE code = 'admin';
  IF admin_role_id IS NOT NULL THEN
    INSERT INTO user_role (user_id, role_id)
    VALUES (target_user_id, admin_role_id)
    ON CONFLICT DO NOTHING;
    RAISE NOTICE 'Admin role assigned to %', target_email;
  END IF;

  -- 3. Cancel existing subscriptions
  UPDATE user_subscription
  SET status = 'canceled'
  WHERE user_id = target_user_id
    AND status IN ('active', 'trialing', 'past_due');

  -- 4. Create unlimited premium subscription (NULL end = never expires)
  INSERT INTO user_subscription (
    user_id, plan_code, status,
    current_period_start, current_period_end,
    provider
  ) VALUES (
    target_user_id, 'premium', 'active',
    now(), NULL,
    'admin_grant'
  );
  RAISE NOTICE 'Premium subscription (unlimited) created for %', target_email;

  -- 5. Set unlimited overrides
  UPDATE app_user
  SET max_indicators_override = 9999,
      max_backtests_per_day_override = 9999,
      is_email_verified = true,
      status = 'active'
  WHERE id = target_user_id;
  RAISE NOTICE 'Unlimited overrides + verified + active for %', target_email;
END;
$$;
