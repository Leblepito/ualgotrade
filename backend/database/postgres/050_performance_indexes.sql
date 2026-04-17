-- FAZ 8: Performance indexes for frequently queried tables

CREATE INDEX IF NOT EXISTS idx_strategies_user ON strategies(user_id);
CREATE INDEX IF NOT EXISTS idx_backtest_strategy ON backtest_results(strategy_id);
CREATE INDEX IF NOT EXISTS idx_predictions_status ON predictions(status, resolve_at);
CREATE INDEX IF NOT EXISTS idx_bets_prediction ON prediction_bets(prediction_id);
CREATE INDEX IF NOT EXISTS idx_u2coin_user ON u2coin_transactions(user_id, created_at);
