-- 060: Subscription lookup indexes for Stripe webhook processing
-- provider_subscription_id: used by HandleSubscriptionUpdated/Deleted to find user
-- provider_customer_id: used by FindUserIdByStripeCustomerIdAsync

CREATE INDEX IF NOT EXISTS idx_user_sub_provider_sub_id
    ON user_subscription(provider_subscription_id)
    WHERE provider_subscription_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_user_sub_provider_customer_id
    ON user_subscription(provider_customer_id)
    WHERE provider_customer_id IS NOT NULL;

-- Composite index for active subscription lookup (most common query)
CREATE INDEX IF NOT EXISTS idx_user_sub_user_active
    ON user_subscription(user_id, status)
    WHERE status = 'active';

-- Webhook idempotency: faster lookup by event_id
CREATE INDEX IF NOT EXISTS idx_webhook_idemp_event_id
    ON webhook_idempotency(event_id)
    WHERE event_id IS NOT NULL;

-- Audit log: faster admin dashboard queries
CREATE INDEX IF NOT EXISTS idx_audit_log_created_at
    ON audit_log(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_log_user_action
    ON audit_log(user_id, action)
    WHERE user_id IS NOT NULL;
