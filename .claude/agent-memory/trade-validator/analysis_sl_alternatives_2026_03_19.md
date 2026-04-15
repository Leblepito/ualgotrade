---
name: SL Improvement Alternatives Comparison (2026-03-19)
description: Ranked comparison of SL-Hedge vs. four simpler alternatives; recommendation is trailing SL to TP1 after TP2 fills
type: project
---

# SL Improvement Alternatives: Risk-Adjusted Comparison (2026-03-19)

## Baseline (from code)
- Account: implied ~$500, usable = 50% ($250) due to reserved_balance_pct=50 (executor.py line 424)
- Max risk per trade: 2% of usable = $5
- Effective position size at 2.86% SL: $175 notional at 1x leverage
- STOP_MARKET slippage: 0.08-0.15% normal, 0.3-0.5% stop-hunt/volatile

## Final Ranking

| Rank | Alternative | Expected Value | Lines | Files | Implement? |
|------|-------------|---------------|-------|-------|------------|
| 1 | Trailing SL → TP1 after TP2 fills | +$3.00 protected per winning trade | 15-20 | 1 (lifecycle.py) | Yes — now |
| 2 | Partial Close at SL zone (40% limit) | +$1.05 per losing trade | 60-80 | 3 | Yes — after reconciler state flag |
| 3 | Time-Based SL Tightening | +$0.875 slow losers only | 20-30 | 2 | Yes — with protected replace |
| 4 | Tighter SL (-2.5%) | +$0.63 but increases false stops | 0 | 0 | No |
| 5 | SL-Hedge System | $0 effective (5 hard blockers) | 125+ | 5 | No — blockers must be resolved first |

## Key Findings

### Trailing SL (winner)
- Follow the TP1→BE pattern already in orchestrator_core.py lines 1151-1187
- Add: after TP2 fills, move SL from breakeven to TP1 price
- Locks 60% of total profit range with zero new order types
- lifecycle.py is the right file (already handles TP1→BE in reconcile path)

### SL-Hedge (rejected)
All five blockers from issue_sl_hedge_concept.md remain unresolved:
1. Reconciler at line 143 will classify hedge STOP order as duplicate SL, cancel it every 15s
2. STOP_LIMIT does not fill on gap moves (the exact stop-hunt scenario it is meant to prevent)
3. ISOLATED margin doubles margin requirement ($350 locked for $175 hedge)
4. No hedge_order_id field in ActiveTrade — reconciler adopts filled hedge as orphan
5. OrderSeal does not cover hedge_order_id

### Partial Close risk
Reconciler at lines 200-202 syncs quantity automatically. After partial close, TP orders are still sized to original quantity. Reconciler will attempt to replace them, which runs cancel-replace (order_placer.py lines 155-168), cancelling the resting partial-close limit order if still open. Needs a "partial_close_in_progress" state flag.

### Time-Based SL risk
replace_orders_for_trade has a 1-second unprotected window (asyncio.sleep(1) at line 175). For an already-losing trade close to SL, this 1-second gap is highest-risk moment to cancel-replace. Use targeted SL update (not full cancel-replace) to avoid this.

**Why:** SL-Hedge feasibility review requested 2026-03-19.
**How to apply:** If SL-Hedge is raised again, cite the five blockers. Trailing SL to TP1 is the approved first-step implementation.
