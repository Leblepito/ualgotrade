---
name: detect_regime kline format mismatch
description: hedge_bot passes raw Binance kline arrays to detect_regime which expects dict-keyed candles
type: project
---

detect_regime (market_regime.py line 50-52) reads candles as dicts: `c["high"]`, `c["low"]`, `c["close"]`.

Binance klines REST API returns arrays: `[open_time, open, high, low, close, ...]` (index 2=high, 3=low, 4=close).

hedge_bot.py line 487 passes raw klines directly: `detect_regime(regime_klines)` — no dict conversion.

This causes a `TypeError: string indices must be integers` at runtime, making regime detection always fall into the except block on line 493, which logs a warning and proceeds without the filter entirely.

**Why:** _check_symbol fetches regime_klines via _fetch_klines which returns raw Binance arrays, but detect_regime was written for the candle dict format used by SMC indicators.

**Fix required:** Convert klines before calling detect_regime:
```python
regime_candles = [
    {"open": float(k[1]), "high": float(k[2]), "low": float(k[3]), "close": float(k[4])}
    for k in regime_klines
]
regime = detect_regime(regime_candles)
```
