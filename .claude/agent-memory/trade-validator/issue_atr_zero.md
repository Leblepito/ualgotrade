---
name: ATR==0 edge case in _calculate_sr and _dynamic_touch_threshold
type: project
description: ATR==0 bypasses range validity check and causes division by zero risk in threshold calculation
---

In _calculate_sr (hedge_bot.py line 459): `if resistance - support < atr` — when atr==0, any range passes
this check, including a degenerate case where resistance - support could be near-zero (though not exactly zero
because highs[-20:] max and lows[-20:] min are taken).

In _dynamic_touch_threshold (line 383): `atr = sum(trs[-14:]) / 14`. If all candles have zero TR (perfectly
flat market, e.g. halted trading or synthetic data), atr==0 and threshold becomes 0.0, then clamped to 0.001.
This is safe after clamping but the mid_price guard on line 385 only checks mid_price <= 0, not atr == 0.

Practical risk on real markets: extremely low but not impossible (stablecoin pairs, halted symbols).
Guard should be: `if atr == 0: return self.config.sr_touch_threshold`.
