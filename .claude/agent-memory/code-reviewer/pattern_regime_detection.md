---
name: pattern_regime_detection
description: Market regime detection (ADX) patterns, bugs, and integration issues found in 2026-03-19 review of market_regime.py + hedge_bot.py
type: project
---

Introduced in the market regime + hedge_bot integration. Key patterns and known issues:

**Critical: Binance kline format mismatch**
- `_fetch_klines` returns list-of-lists (Binance REST format: index 1=open,2=high,3=low,4=close)
- `detect_regime` expects list-of-dicts with keys "high","low","close"
- In `_check_symbol` the raw klines are passed directly to `detect_regime` → always raises `KeyError: 'high'`
- The `except Exception` block at line 493 silently swallows this → regime gate is **always off** in production
- Tests mock `_fetch_klines` to return dicts so the bug never surfaces in tests

**Critical: Wilder ADX smoothing initialization is wrong**
- `market_regime.py:80-82` divides first-period sums by `p` (SMA), then applies `(prev*(p-1)+new)/p` on subsequent bars
- Wilder's method requires raw sum as the initial value: `smooth = sum(values[:p])`, then `smooth = smooth - (smooth/p) + new_value`
- Current code produces ADX values that are ~1/14th of the correct Wilder ADX for early bars
- ADX reads systematically low → trending markets classified as RANGING → bot overtrading in trends
- Tests pass only because the synthetic candles use extreme artificial trends

**Integration: `_get_scaled_position_pct` with TRENDING regime returns 0.0**
- `position_scale=0.0` for TRENDING means `position_pct * 0.0 = 0.0`
- If the regime guard fails (exception path), bot calls `_open_hedge` with zero position size → silently skips
- No warning is logged for zero-size path; should be an explicit `return` with a warning

**`_calculate_sr_enhanced` type inconsistency**
- Returns `None` on one path and `(support, resistance)` tuple on another
- Currently dead code (never called in `_check_symbol`), but the `None` path is untested
- Any future caller without null check will crash with `TypeError: cannot unpack non-iterable NoneType`

**TP1 fill detection threshold mismatch**
- Threshold is hardcoded `h._original_qty * 0.55` but should derive from `config.tp1_qty_pct`
- For 60/40 split: remaining after TP1 is 40%, threshold 55% works; but at boundary (partial fills near 45%) premature SL cancellation occurs

**Why:** These bugs were introduced simultaneously — the regime gate integration and the ADX implementation were not cross-validated against a reference library (pandas-ta / TA-Lib).
**How to apply:** Any future indicator implementation must be validated by comparing output to a reference library on the same candle dataset. Integration with kline consumers must always account for Binance's list-of-lists format vs dict-keyed format.
