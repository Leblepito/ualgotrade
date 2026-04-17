-- 059: Per-channel per-event notification preference details
-- Extends 048_notification_preferences_full with granular control.
-- Channels: email, telegram, discord, push
-- Events: trade_opened, trade_closed, signal_fired, drawdown_warning,
--         bot_status, daily_summary, emergency_stop

CREATE TABLE IF NOT EXISTS notification_preference_details (
    user_id     UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    channel     VARCHAR(20) NOT NULL CHECK (channel IN ('email', 'telegram', 'discord', 'push')),
    event_type  VARCHAR(30) NOT NULL CHECK (event_type IN (
        'trade_opened', 'trade_closed', 'signal_fired', 'drawdown_warning',
        'bot_status', 'daily_summary', 'emergency_stop'
    )),
    enabled     BOOLEAN NOT NULL DEFAULT true,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, channel, event_type)
);

CREATE INDEX IF NOT EXISTS idx_notif_detail_user
    ON notification_preference_details(user_id);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION trg_notif_detail_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger WHERE tgname = 'set_notif_detail_updated_at'
    ) THEN
        CREATE TRIGGER set_notif_detail_updated_at
            BEFORE UPDATE ON notification_preference_details
            FOR EACH ROW EXECUTE FUNCTION trg_notif_detail_updated_at();
    END IF;
END;
$$;
