---
name: SL-Hedge Concept Validation
description: Full feasibility and trading logic validation of the SL-Hedge counter-position system (2026-03-19)
type: project
---

# SL-Hedge System Validation (2026-03-19)

Concept: replace or augment STOP_MARKET SL with a counter-position order placed slightly ahead of the SL price. Hedge size is dynamic based on funding rate. Platform: Binance Futures USDT-M, hedge mode enabled, 1x leverage.

## Key Findings

### Binance API Constraint (CRITICAL)
- Current SL uses `/fapi/v1/algoOrder` with `algoType=CONDITIONAL` and `type=STOP_MARKET` (binance_trading.py line 400-414)
- Algo orders do NOT support `STOP_LIMIT` type — Binance only allows `STOP_MARKET` and `TAKE_PROFIT_MARKET` via the algo endpoint
- A STOP_LIMIT hedge must go via `/fapi/v1/order` with `type=STOP` (regular endpoint) — verified by Binance Futures API docs
- The two co-exist on different endpoints; the system can manage both but must track IDs separately

### OrderSeal Conflict
- Seal covers: sl_order_id, tp1_order_id, tp2_order_id (order_seal.py line 42-68)
- A hedge order placed for SL defense is a NEW regular order on the SHORT side (or LONG for short pos), NOT captured in the seal
- Hedge order must live OUTSIDE the seal as a separate lifecycle with its own tracking field (e.g., `hedge_order_id`)
- SL is sealed and immutable; hedge is an additional, independent conditional order
- If both trigger: SL closes the LONG (via STOP_MARKET), hedge opens a SHORT position — net result is a new SHORT at a higher price

### Margin at 1x Leverage
- In Binance hedge mode, a pending STOP_LIMIT SHORT order against a LONG position: Binance holds initial margin for the pending order as if it will open a new SHORT
- At 1x: $1000 LONG + pending $700 SHORT hedge = both sides require full margin independently in ISOLATED mode
- In CROSS margin: portfolio covers the pending order; no additional isolated margin consumed
- Bot currently uses 1x leverage — margin requirement effectively equals notional; a pending $700 SHORT requires $700 additional margin in isolated mode
- Recommendation: use CROSS margin to avoid margin lockup doubling

### Race Condition Analysis
- Fast price drop: SL STOP_MARKET at $68,000 fires first (market fill, no price floor)
- Hedge STOP_LIMIT at $68,200 trigger price, limit $68,150: triggers first (higher price), opens SHORT
- Then SL at $68,000 fires: closes LONG
- Net result: SHORT position remains open with its own SL/TP — this is acceptable but must be tracked
- If price gaps below $68,150 (e.g., flash to $67,500): hedge STOP_LIMIT does NOT fill (limit not met), only SL fires
- This is the "fill quality" gap risk — STOP_LIMIT hedge provides no protection on gap moves

### Reconciler Impact (CRITICAL)
- reconciler.py line 143: classifies SL orders by "STOP" in type and "PROFIT" not in type
- A regular STOP hedge order (`type=STOP`) will be classified as an SL order by the reconciler
- With 1 SL (algo) + 1 hedge STOP (regular), reconciler sees 2 SL orders and calls cleanup_excess_orders which cancels the hedge order (order_placer.py line 87-96: keeps only sl_orders[:1])
- This is a hard blocker — the reconciler will delete the hedge every 15 seconds

### State Tracking Gap
- ActiveTrade dataclass has no `hedge_order_id` field (state.py lines 96-139)
- If the hedge order fills and opens a SHORT, the reconciler's orphan adoption logic (reconciler.py line 156-191) will adopt it as an unknown position and try to place new SL/TP on it
- The hedge-opened SHORT is conceptually a known position but the state doesn't link it to the parent LONG

**Why:** Raised during SL-Hedge feasibility review 2026-03-19.
**How to apply:** Any implementation of SL-Hedge must address all five points above before being buildable.
