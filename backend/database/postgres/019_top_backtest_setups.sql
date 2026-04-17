-- 019_top_backtest_setups.sql
-- Auto-save backtest setups that yield >10% monthly USDT return.
-- The system copies winning configurations so they can be browsed, replicated, or shared.

CREATE TABLE IF NOT EXISTS top_backtest_setup (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,

  -- Setup config (full BacktestRequest JSON)
  symbol         text NOT NULL,
  timeframe      text NOT NULL,
  start_date     timestamptz NOT NULL,
  end_date       timestamptz NOT NULL,
  request_config jsonb NOT NULL,            -- entire BacktestRequest for replay

  -- Key metrics
  initial_balance   numeric(18,2) NOT NULL,
  final_balance     numeric(18,2) NOT NULL,
  total_pnl         numeric(18,2) NOT NULL,
  total_pnl_percent numeric(10,4) NOT NULL, -- overall % return
  monthly_return    numeric(10,4) NOT NULL,  -- annualised to monthly
  win_rate          numeric(6,2)  NOT NULL,
  total_trades      int           NOT NULL,
  max_drawdown_pct  numeric(10,4) NOT NULL,
  sharpe_ratio      numeric(10,4) NOT NULL DEFAULT 0,
  profit_factor     numeric(10,4) NOT NULL DEFAULT 0,
  strategy_used     text          NOT NULL,

  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_top_backtest_setup_monthly_return
  ON top_backtest_setup(monthly_return DESC);

CREATE INDEX IF NOT EXISTS ix_top_backtest_setup_user_id
  ON top_backtest_setup(user_id, created_at DESC);

COMMENT ON TABLE top_backtest_setup IS 'Auto-saved backtest setups with >10% monthly USDT return. request_config stores full BacktestRequest JSON for replay.';
