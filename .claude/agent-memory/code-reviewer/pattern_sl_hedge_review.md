---
name: SL-Hedge Concept Review (2026-03-19)
description: Critical review of proposed SL-Hedge mechanism — hedge counter-position as SL replacement; agents missed existing hedge infrastructure and overstated EV/simplicity
type: project
---

Reviewed three agent reports proposing SL-Hedge (counter-position instead of STOP_MARKET before SL trigger). All three agents failed to read hedge_coord.py and hedge_agent.py — the existing hedge infrastructure — before producing estimates.

**Why:** SL-Hedge EV is likely negative when real taker fees (0.08% round-trip on hedge leg), slippage in volatile regimes, and stale funding-rate data are accounted for. Complexity is 3–5× the claimed "125 lines."

**Key findings to apply in future reviews:**

1. Existing hedge path: _execute_hedge_open in hedge_coord.py (380 lines) already opens counter-positions. Any SL-proximity trigger is a delta on top of this, not a new feature.

2. Reconciler safety: Reconciler correctly filters by positionSide so it will NOT cancel a properly formed counter-position on the opposite side. However, hedge counter-positions created by _execute_hedge_open have NO OrderSeal record, so their own SL/TP orders are unguarded and will not be restored by reconciliation if missing. This is an existing gap independent of SL-Hedge.

3. Funding rate signal is stale: get_funding_rate() fetches lastFundingRate (previous settlement, up to 8h ago). Using funding_rate × 300 in a hedge-sizing formula for a real-time SL-proximity event is a category error — the signal is stale by design.

4. 5-second loop too slow: _hedge_loop sleeps 5 seconds. BTC can traverse a 0.14% price window (the proposed trigger zone) in under 10 seconds during high volatility. SL-proximity triggering must be done in the WebSocket callback path (_on_ws_order_update), not the polling loop.

5. Rate limits unaddressed: binance_trading.py has no request-weight counter or 429-backoff beyond raise_for_status(). Correlated SL events across multiple positions can generate 50–80 requests in seconds.

6. Multi-position simultaneous SL: max_hedge_positions = 3, but max_open_positions = 999. In a broad selloff, most positions will not get hedged with no indication to the user of which were skipped.

7. Alternative: STOP_LIMIT with 0.1% limit offset below trigger gives price protection in orderly markets (majority of SL events) for ~10 lines of code. This should be EV-tested first before implementing SL-Hedge.

**How to apply:** When reviewing any hedge system changes, always check hedge_coord.py and hedge_agent.py first. Always ask whether hedge counter-positions have associated Seal records. Always verify that trigger logic is in the WS callback path, not polling loop, when sub-second latency matters.
