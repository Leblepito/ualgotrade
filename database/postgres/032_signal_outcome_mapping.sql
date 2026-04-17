-- 032: Signal-Trade outcome mapping
ALTER TABLE bot_trade ADD COLUMN IF NOT EXISTS signal_id BIGINT;
ALTER TABLE ualgo_signal ADD COLUMN IF NOT EXISTS realized_pnl DECIMAL;
ALTER TABLE ualgo_signal ADD COLUMN IF NOT EXISTS outcome TEXT;
