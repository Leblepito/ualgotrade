# EW+SMC Combined Backtest Engine

## Context
combined_backtest.py is a skeleton returning zero data. Users need real EW+SMC backtest with selectable algorithms, confluence modes, and real Binance data. Existing `scan_elliott_smc_setups()` already handles detection — this engine wraps it in a simulation harness.

## Architecture

### Data Flow
```
POST /strategies/ew-smc-backtest
  → fetch_binance_ohlcv_strict(symbol, timeframe, start, end)
  → for each bar: sliding window → scan_elliott_smc_setups()
  → if setup found: open trade (position sizing, SL/TP from setup)
  → simulate: 3-stage exit (TP1→TP2→TP3)
  → return: metrics + per-setup breakdown + equity curve + trade log
```

### Key Design Decisions

**1. Use setup's pre-computed SL/TP (not re-derived)**
`scan_elliott_smc_setups()` already computes ATR-based SL/TP inside each setup type. Backtest uses these verbatim to match live bot behavior.

**2. 3-Stage Exit (matches live bot)**
- TP1 hit: close 50%, SL → entry_price (breakeven)
- TP2 hit: close remaining, SL → TP1 price
- TP3: optional trailing stop target
- SL hit: close all remaining

**3. Look-Ahead Bias Prevention**
Scan at bar `i` using `candles[max(0, i-window_size):i+1]`. Entry at bar `i+1`'s open price (with slippage), NOT at setup's `entry_price`.

**4. Scan Interval**
- Timeframes >= 1h: scan every bar
- Timeframes < 1h: scan every 5 bars (performance guard)

**5. Sliding Window Size**
`window = max(100, min(200, available_candles))` — respects MIN_CANDLES=60 requirement.

## Parameters (Pydantic Request Model)

```python
class EWSMCBacktestRequest(BaseModel):
    symbol: str
    timeframe: str  # 1m to 1w
    start_date: str
    end_date: str
    initial_capital: float = 10000.0
    risk_per_trade_pct: float = 2.0  # max 2% hard cap
    enabled_setups: list[str] = ["wave3_ob_entry", "wave5_reversal", "corrective_fvg", "breaker_wave"]
    confluence_mode: str = "THRESHOLD"  # AND | OR | THRESHOLD
    min_confluence: int = 2
    min_confidence: float = 0.55
    min_risk_reward: float = 1.5
    max_daily_trades: int = 10
    entry_mode: str = "long_short"  # long_only | short_only | long_short
```

## Safety Invariants Enforced
- 2% max risk per trade (hard cap, not configurable above 2%)
- 25% max exposure per asset (per-symbol accumulator)
- Max 10 trades per day (UTC midnight reset)
- Max 5000 candle cap (reject larger requests)
- asyncio.to_thread() + semaphore(2) for CPU protection

## Response Format

```python
{
    "symbol": "BTCUSDT",
    "timeframe": "4h",
    "period": "2025-01-01 → 2025-12-31",
    "data_source": "binance_real",
    "candle_count": 540,

    # Metrics
    "initial_capital": 10000,
    "final_equity": 12450.50,
    "total_return": 24.505,
    "total_trades": 35,
    "win_rate": 68.57,
    "sharpe_ratio": 1.85,
    "sortino_ratio": 2.31,
    "max_drawdown": 8.2,
    "profit_factor": 2.15,

    # Per-setup breakdown (unique to EW+SMC)
    "setup_breakdown": {
        "wave3_ob_entry": {"trades": 18, "win_rate": 72.2, "avg_pnl": 145.3, "profit_factor": 2.8},
        "wave5_reversal": {"trades": 8, "win_rate": 62.5, "avg_pnl": 95.1, "profit_factor": 1.6},
        "corrective_fvg": {"trades": 7, "win_rate": 71.4, "avg_pnl": 120.0, "profit_factor": 2.2},
        "breaker_wave": {"trades": 2, "win_rate": 50.0, "avg_pnl": 80.0, "profit_factor": 1.1}
    },

    # Confidence calibration
    "confidence_calibration": {
        "0.55-0.65": {"trades": 12, "actual_win_rate": 58.3},
        "0.65-0.75": {"trades": 15, "actual_win_rate": 73.3},
        "0.75+": {"trades": 8, "actual_win_rate": 87.5}
    },

    # Equity curve + trade log
    "equity_curve": [{"i": 0, "equity": 10000}, ...],
    "trade_log": [{
        "date": "2025-03-15T12:00:00Z",
        "symbol": "BTCUSDT",
        "side": "LONG",
        "setup_type": "wave3_ob_entry",
        "setup_confidence": 0.78,
        "setup_score": 72.5,
        "entry": 65200.0,
        "exit": 67800.0,
        "sl": 64100.0,
        "tp1": 66500.0, "tp2": 67800.0,
        "pnl": 340.50,
        "pnl_pct": 3.4,
        "exit_reason": "tp2",
        "duration_bars": 12,
        "confirming_indicators": ["rsi_oversold", "bullish_ob", "fvg_fill"]
    }],

    "statistically_low_sample": false,  # true if < 20 trades
    "execution_time_ms": 2700
}
```

## Files Changed
- `ai-engine/src/services/combined_backtest.py` — full rewrite
- `ai-engine/src/api/endpoints/strategies.py` — new endpoint + request model
- `ai-engine/tests/test_ew_smc_backtest.py` — new test file

## Testing
- Existing 55 backtest tests must pass
- New: test setup detection on known candle patterns
- New: test 3-stage exit (TP1→TP2→SL)
- New: test daily trade cap
- New: test max exposure per asset
- New: performance test (540 candles < 5s)
