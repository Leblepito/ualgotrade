-- 037: Slippage tracking
ALTER TABLE bot_trade ADD COLUMN IF NOT EXISTS slippage_pct DECIMAL;
