-- 062: Add advanced backtest metrics columns (QuantStats-inspired)
-- Adds: calmar_ratio, sortino_ratio, var_95, expected_shortfall,
--        avg_win_pct, avg_loss_pct, payoff_ratio, recovery_factor,
--        max_consecutive_wins, max_consecutive_losses, monthly_returns

ALTER TABLE backtest_results
    ADD COLUMN IF NOT EXISTS calmar_ratio DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS sortino_ratio DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS var_95 DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS expected_shortfall DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS avg_win_pct DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS avg_loss_pct DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS payoff_ratio DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS recovery_factor DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS max_consecutive_wins INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS max_consecutive_losses INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS monthly_returns JSONB DEFAULT '[]'::jsonb;
