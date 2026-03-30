# Indicator Computation O(n²) → O(n) Optimization

## Problem
`generate_indicator_signals()` in `indicator_backtest.py` calls `compute_rsi(closes[:i+1])`, `compute_macd(closes[:i+1])`, `compute_bollinger(closes[:i+1])` for every bar. Each call recomputes the full history from bar 0. For 2000 candles with 3 indicators: ~12M operations. Target: < 1s for 2000 candles.

## Approach: Numpy Vectorized Inline
Compute RSI/MACD/BB series once using numpy vectorized operations directly inside `generate_indicator_signals`. Do NOT modify existing `compute_rsi`, `compute_macd`, `compute_bollinger` functions — other callers depend on them.

### RSI Vectorized
```python
deltas = np.diff(closes, prepend=closes[0])
gains = np.where(deltas > 0, deltas, 0.0)
losses = np.where(deltas < 0, -deltas, 0.0)
# Wilder EMA
avg_gain = np.zeros(n); avg_loss = np.zeros(n)
avg_gain[period] = gains[1:period+1].mean()
avg_loss[period] = losses[1:period+1].mean()
for i in range(period+1, n):
    avg_gain[i] = (avg_gain[i-1]*(period-1) + gains[i]) / period
    avg_loss[i] = (avg_loss[i-1]*(period-1) + losses[i]) / period
rsi_series = 100 - 100 / (1 + avg_gain / np.maximum(avg_loss, 1e-10))
```

### MACD Vectorized
```python
ema_fast = _ema(closes, fast)
ema_slow = _ema(closes, slow)
macd_line = ema_fast - ema_slow
signal_line = _ema(macd_line, sig)
histogram = macd_line - signal_line
```

### Bollinger Vectorized
```python
sma = np.convolve(closes, np.ones(period)/period, 'full')[:n]
rolling_std = [np.std(closes[max(0,i-period+1):i+1]) for i in range(n)]  # or pd-free rolling
pct_b = (closes - (sma - std*rolling_std)) / (2*std*rolling_std)
```

## Files Changed
- `ai-engine/src/services/indicator_backtest.py` — replace 3 for-loops with vectorized series

## Testing
- Existing 54 backtest tests must pass
- New: `test_indicator_computation_under_5s_for_2000_candles`
- Verify signal output is identical (or very close) to previous implementation

## Constraints
- Do NOT modify `src/indicators/rsi.py`, `macd.py`, `bollinger.py`
- Maintain exact same function signature for `generate_indicator_signals`
- Output signals must have same schema: `{close, signal, signal_strength, indicator_detail, timestamp}`
