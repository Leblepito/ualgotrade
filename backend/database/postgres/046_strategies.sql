CREATE TABLE IF NOT EXISTS strategies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  name VARCHAR(200) NOT NULL DEFAULT 'Untitled Strategy',
  prompt TEXT NOT NULL,
  generated_python TEXT,
  generated_js TEXT,
  parameters JSONB DEFAULT '{}',
  conversation_history JSONB DEFAULT '[]',
  status VARCHAR(20) DEFAULT 'draft',
  model_used VARCHAR(50),
  version INT DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS backtest_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  strategy_id UUID NOT NULL REFERENCES strategies(id) ON DELETE CASCADE,
  symbol VARCHAR(20) NOT NULL,
  timeframe VARCHAR(10) NOT NULL,
  start_date TIMESTAMPTZ NOT NULL,
  end_date TIMESTAMPTZ NOT NULL,
  total_return DECIMAL(10,4),
  sharpe_ratio DECIMAL(6,3),
  max_drawdown DECIMAL(6,3),
  win_rate DECIMAL(5,2),
  total_trades INT,
  profit_factor DECIMAL(6,3),
  equity_curve JSONB,
  trade_log JSONB,
  execution_time_ms INT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS strategy_usage_logs (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  action VARCHAR(30) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_strategy_usage ON strategy_usage_logs(user_id, action, created_at);
CREATE INDEX IF NOT EXISTS idx_strategies_user ON strategies(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_backtest_strategy ON backtest_results(strategy_id, created_at DESC);
