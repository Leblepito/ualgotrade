-- Post-roadmap optimization: query performance indexes
-- All IF NOT EXISTS — safe to re-run

-- Audit log: user activity lookup (admin dashboard)
CREATE INDEX IF NOT EXISTS idx_audit_log_user_created ON audit_log(user_id, created_at);

-- Newsletter: active subscriber queries
CREATE INDEX IF NOT EXISTS idx_newsletter_active ON newsletter_subscribers(subscribed_at) WHERE unsubscribed_at IS NULL;

-- Signals: recent signals feed (DESC for latest-first)
CREATE INDEX IF NOT EXISTS idx_signals_created ON signals(created_at DESC);

-- Trades: user trade history with status filter
CREATE INDEX IF NOT EXISTS idx_trades_user_status ON trades(user_id, status);
