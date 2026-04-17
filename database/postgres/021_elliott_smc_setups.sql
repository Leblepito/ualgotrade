-- 021_elliott_smc_setups.sql
-- Elliott Wave + SMC confluence setups for automated trading.
-- Stores profitable setups that meet the monthly 5% USDT return target.
-- Successful backtest results are copied here to generate trade bot configurations.

-- ============================================================================
-- 1. Profitable Setup Store
-- ============================================================================
CREATE TABLE IF NOT EXISTS elliott_smc_setup (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid REFERENCES app_user(id) ON DELETE SET NULL,

  -- Setup identification
  setup_type        text NOT NULL,                     -- wave3_ob_entry, wave5_reversal, corrective_fvg, breaker_wave
  direction         text NOT NULL,                     -- LONG, SHORT
  symbol            text NOT NULL,
  timeframe         text NOT NULL,

  -- Entry / exit levels
  entry_price       numeric(20,8) NOT NULL,
  stop_loss         numeric(20,8) NOT NULL,
  take_profit_1     numeric(20,8) NOT NULL,
  take_profit_2     numeric(20,8),
  take_profit_3     numeric(20,8),

  -- Quality metrics
  confidence        numeric(6,4) NOT NULL,             -- 0.0000 - 1.0000
  risk_reward       numeric(8,2) NOT NULL,
  score             numeric(8,2) NOT NULL,             -- composite quality score 0-100

  -- Performance from backtest
  backtest_pnl_pct      numeric(10,4),                 -- backtest PnL %
  backtest_win_rate     numeric(6,2),                  -- backtest win rate
  backtest_trades       int,                           -- total trades in backtest
  backtest_sharpe       numeric(10,4),
  backtest_max_dd_pct   numeric(10,4),
  backtest_monthly_return numeric(10,4),               -- estimated monthly return %

  -- Setup context (full indicator snapshot)
  wave_context      jsonb NOT NULL DEFAULT '{}',       -- Elliott Wave state
  smc_context       jsonb NOT NULL DEFAULT '{}',       -- SMC zones used
  indicator_snapshot jsonb NOT NULL DEFAULT '{}',      -- all indicator values at setup time
  reasoning         jsonb NOT NULL DEFAULT '[]',       -- human-readable reasoning list

  -- Bot automation
  is_active_bot     boolean NOT NULL DEFAULT false,    -- whether this setup is running as a bot
  bot_id            uuid,                              -- link to algo bot if active
  last_signal_at    timestamptz,                       -- last time this setup generated a signal

  -- Metadata
  source            text NOT NULL DEFAULT 'backtest',  -- backtest, live_scan, manual
  status            text NOT NULL DEFAULT 'pending',   -- pending, approved, active, paused, expired
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  expires_at        timestamptz                        -- optional expiry for time-sensitive setups
);

CREATE INDEX IF NOT EXISTS ix_ew_smc_setup_symbol    ON elliott_smc_setup(symbol, timeframe);
CREATE INDEX IF NOT EXISTS ix_ew_smc_setup_type      ON elliott_smc_setup(setup_type);
CREATE INDEX IF NOT EXISTS ix_ew_smc_setup_score     ON elliott_smc_setup(score DESC);
CREATE INDEX IF NOT EXISTS ix_ew_smc_setup_monthly   ON elliott_smc_setup(backtest_monthly_return DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS ix_ew_smc_setup_active    ON elliott_smc_setup(is_active_bot) WHERE is_active_bot = true;
CREATE INDEX IF NOT EXISTS ix_ew_smc_setup_status    ON elliott_smc_setup(status);
CREATE INDEX IF NOT EXISTS ix_ew_smc_setup_user      ON elliott_smc_setup(user_id, created_at DESC);

COMMENT ON TABLE elliott_smc_setup IS
  'Elliott Wave + SMC confluence setups. Stores profitable setups from backtests and live scans for automated bot trading. Target: >= 5% monthly USDT return.';

-- ============================================================================
-- 2. Bot Trade Execution Log — trades executed by setups running as bots
-- ============================================================================
CREATE TABLE IF NOT EXISTS elliott_smc_bot_trade (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setup_id        uuid NOT NULL REFERENCES elliott_smc_setup(id) ON DELETE CASCADE,
  signal_id       bigint REFERENCES ualgo_signal(id),

  symbol          text NOT NULL,
  direction       text NOT NULL,
  entry_price     numeric(20,8) NOT NULL,
  exit_price      numeric(20,8),
  quantity        numeric(20,8) NOT NULL,
  stop_loss       numeric(20,8) NOT NULL,
  take_profit     numeric(20,8) NOT NULL,

  pnl             numeric(20,8),
  pnl_pct         numeric(10,4),
  fees            numeric(20,8) DEFAULT 0,
  exit_reason     text,                               -- TP, SL, signal, manual, expired

  status          text NOT NULL DEFAULT 'open',       -- open, closed, cancelled
  opened_at       timestamptz NOT NULL DEFAULT now(),
  closed_at       timestamptz
);

CREATE INDEX IF NOT EXISTS ix_ew_smc_bot_trade_setup  ON elliott_smc_bot_trade(setup_id, opened_at DESC);
CREATE INDEX IF NOT EXISTS ix_ew_smc_bot_trade_status ON elliott_smc_bot_trade(status);
CREATE INDEX IF NOT EXISTS ix_ew_smc_bot_trade_symbol ON elliott_smc_bot_trade(symbol, opened_at DESC);

-- ============================================================================
-- 3. Bot Performance Snapshots — daily aggregates per active bot
-- ============================================================================
CREATE TABLE IF NOT EXISTS elliott_smc_bot_performance (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setup_id        uuid NOT NULL REFERENCES elliott_smc_setup(id) ON DELETE CASCADE,
  snapshot_date   date NOT NULL,

  total_trades    int NOT NULL DEFAULT 0,
  winning_trades  int NOT NULL DEFAULT 0,
  losing_trades   int NOT NULL DEFAULT 0,
  win_rate        numeric(6,2),
  daily_pnl       numeric(20,8) DEFAULT 0,
  daily_pnl_pct   numeric(10,4) DEFAULT 0,
  cumulative_pnl  numeric(20,8) DEFAULT 0,
  cumulative_pnl_pct numeric(10,4) DEFAULT 0,
  max_drawdown_pct   numeric(10,4) DEFAULT 0,
  sharpe_ratio    numeric(10,4),

  UNIQUE(setup_id, snapshot_date)
);

CREATE INDEX IF NOT EXISTS ix_ew_smc_bot_perf_date ON elliott_smc_bot_performance(snapshot_date DESC);

-- ============================================================================
-- 4. View: Top performing setups meeting the monthly 5% target
-- ============================================================================
CREATE OR REPLACE VIEW v_top_elliott_smc_setups AS
SELECT
  s.id,
  s.setup_type,
  s.direction,
  s.symbol,
  s.timeframe,
  s.confidence,
  s.risk_reward,
  s.score,
  s.backtest_monthly_return,
  s.backtest_win_rate,
  s.backtest_sharpe,
  s.backtest_max_dd_pct,
  s.is_active_bot,
  s.status,
  s.created_at,
  COALESCE(
    (SELECT SUM(bt.pnl) FROM elliott_smc_bot_trade bt WHERE bt.setup_id = s.id AND bt.status = 'closed'),
    0
  ) AS live_total_pnl,
  COALESCE(
    (SELECT COUNT(*) FROM elliott_smc_bot_trade bt WHERE bt.setup_id = s.id AND bt.status = 'closed'),
    0
  ) AS live_total_trades
FROM elliott_smc_setup s
WHERE s.backtest_monthly_return >= 5.0
  AND s.backtest_win_rate >= 45
  AND s.score >= 55
ORDER BY s.backtest_monthly_return DESC, s.score DESC;

COMMENT ON VIEW v_top_elliott_smc_setups IS
  'Filtered view of setups meeting >= 5% monthly return target with decent win rate and score.';
