-- 048: Extended notification preferences
-- Adds the full-featured notification_preferences table that the
-- NotificationService (ai-engine) reads to route events per channel.
-- Migration 043 created the minimal user_notification_pref table;
-- this adds a separate, richer table for the new notification system.

CREATE TABLE IF NOT EXISTS notification_preferences (
    user_id                  UUID PRIMARY KEY REFERENCES app_user(id) ON DELETE CASCADE,
    telegram_chat_id         VARCHAR(50),
    discord_webhook_url      TEXT,
    email_notifications      BOOLEAN NOT NULL DEFAULT true,
    notify_trade_executed    BOOLEAN NOT NULL DEFAULT true,
    notify_prediction_resolved BOOLEAN NOT NULL DEFAULT true,
    notify_bot_status        BOOLEAN NOT NULL DEFAULT true,
    notify_daily_summary     BOOLEAN NOT NULL DEFAULT true,
    notify_strategy_generated BOOLEAN NOT NULL DEFAULT false,
    notify_emergency_stop    BOOLEAN NOT NULL DEFAULT true,
    created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notif_prefs_telegram
    ON notification_preferences(telegram_chat_id)
    WHERE telegram_chat_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_notif_prefs_discord
    ON notification_preferences(discord_webhook_url)
    WHERE discord_webhook_url IS NOT NULL;

-- Auto-update updated_at on every row change
CREATE OR REPLACE FUNCTION trg_notif_prefs_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgname = 'set_notif_prefs_updated_at'
    ) THEN
        CREATE TRIGGER set_notif_prefs_updated_at
            BEFORE UPDATE ON notification_preferences
            FOR EACH ROW EXECUTE FUNCTION trg_notif_prefs_updated_at();
    END IF;
END;
$$;
