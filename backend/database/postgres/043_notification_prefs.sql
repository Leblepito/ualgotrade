-- 043: User notification preferences
CREATE TABLE IF NOT EXISTS user_notification_pref (
    user_id         UUID PRIMARY KEY REFERENCES app_user(id) ON DELETE CASCADE,
    email_signals   BOOLEAN NOT NULL DEFAULT true,
    email_weekly    BOOLEAN NOT NULL DEFAULT true,
    telegram_signals BOOLEAN NOT NULL DEFAULT false,
    telegram_chat_id TEXT NULL,
    push_browser    BOOLEAN NOT NULL DEFAULT false,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
