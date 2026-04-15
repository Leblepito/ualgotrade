---
name: ADX Wilder's smoothing validated pattern
description: Confirmed-correct ADX implementation details for reference in future validations
type: project
---

market_regime.py implements Wilder's smoothing correctly with one known approximation:

CORRECT:
- TR, +DM, -DM computed per bar from index 1 onward (requires prev candle)
- First smoothed value = simple average of first `period` values (standard Wilder seed)
- Subsequent bars: smooth = (smooth * (p-1) + new_value) / p — correct Wilder formula
- DX = abs(+DI - -DI) / (+DI + -DI) * 100 — standard formula
- ADX = Wilder-smoothed DX over period values — correct

APPROXIMATION (acceptable):
- Wilder's original method seeds ATR/+DM/-DM as a SUM for the first period, then subtracts
  1/p and adds new value: `smooth = smooth - smooth/p + new_value`. The implementation uses
  the equivalent algebraic form `(smooth * (p-1) + new_value) / p` which is mathematically
  identical. No issue.

MINIMUM CANDLE REQUIREMENT:
- Need n >= adx_period + 1 candles to produce at least one DX value
- Need n >= 2 * adx_period + 1 to produce a properly seeded ADX (full Wilder warmup)
- The code handles the under-seeded case (line 112) with simple average fallback — acceptable
  but ADX values with fewer than 2*period candles are less reliable
- With Binance default limit=100, the 4h timeframe gives 100 candles — fully adequate for period=14
