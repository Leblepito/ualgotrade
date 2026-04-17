-- 040_fix_integrity.sql
-- Fix missing ON DELETE CASCADE, NOT NULL constraints, and CHECK constraints

-- 1. Missing ON DELETE CASCADE fixes
ALTER TABLE ualgo_position DROP CONSTRAINT IF EXISTS ualgo_position_user_id_fkey;
ALTER TABLE ualgo_position ADD CONSTRAINT ualgo_position_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES app_user(id) ON DELETE CASCADE;

ALTER TABLE ualgo_portfolio_snapshot DROP CONSTRAINT IF EXISTS ualgo_portfolio_snapshot_user_id_fkey;
ALTER TABLE ualgo_portfolio_snapshot ADD CONSTRAINT ualgo_portfolio_snapshot_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES app_user(id) ON DELETE CASCADE;

ALTER TABLE ualgo_strategy DROP CONSTRAINT IF EXISTS ualgo_strategy_user_id_fkey;
ALTER TABLE ualgo_strategy ADD CONSTRAINT ualgo_strategy_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES app_user(id) ON DELETE CASCADE;

-- 2. NOT NULL constraints where needed (clean up existing NULLs first)
DELETE FROM ualgo_trade_history WHERE user_id IS NULL;
ALTER TABLE ualgo_trade_history ALTER COLUMN user_id SET NOT NULL;

DELETE FROM ualgo_position WHERE user_id IS NULL;
ALTER TABLE ualgo_position ALTER COLUMN user_id SET NOT NULL;

-- 3. CHECK constraints for wallet
ALTER TABLE u2coin_wallet ADD CONSTRAINT chk_wallet_balance CHECK (balance >= 0);
