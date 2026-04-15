---
name: TRANSITION regime still allows trades but position_scale=0.5 can yield dust qty
description: TRENDING blocked correctly but TRANSITION with position_scale=0.5 can produce quantities below min_notional
type: project
---

_get_scaled_position_pct returns `config.position_pct * regime.position_scale`.

For TRANSITION: 10% * 0.5 = 5% of balance. On a small testnet balance this may round to 0
after round_quantity, causing the order to silently skip (qty <= 0 check at line 594).

For TRENDING: position_scale=0.0 makes position_usdt=0, qty=0, skips at line 594 — this is
correct behavior but leaves no log that the trade was killed by regime (the REGIME SKIP log at
line 489 handles the TRENDING case before reaching _open_hedge, so this path is actually unreachable
in practice because TRENDING returns early at line 490).

The real concern is TRANSITION: a halved position may still fail min_notional on low-balance accounts
without any specific log message indicating why the trade was skipped.

Recommendation: Log explicitly when qty rounds to 0 due to scaled position size.
