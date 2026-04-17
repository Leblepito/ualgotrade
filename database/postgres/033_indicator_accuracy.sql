-- 033: Indicator accuracy tracking
CREATE TABLE IF NOT EXISTS ualgo_indicator_accuracy (
    id SERIAL PRIMARY KEY,
    indicator_name TEXT NOT NULL,
    symbol TEXT,
    timeframe TEXT,
    accuracy DECIMAL NOT NULL,
    sample_size INT NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_indicator_acc
    ON ualgo_indicator_accuracy(indicator_name, COALESCE(symbol, ''), COALESCE(timeframe, ''));
