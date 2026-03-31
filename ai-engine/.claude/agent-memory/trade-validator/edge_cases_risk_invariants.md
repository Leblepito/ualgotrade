---
name: edge cases for core risk invariants
description: Documented edge cases discovered during invariant validation across bot pipeline
type: project
---

## 25% Asset Cap — Copy Trade Gap (2026-03-28)
The `generate_copy_signal` function caps qty at `balance * 0.25 / price` but does not
query existing open positions in the same symbol. The cap must be portfolio-aware.
Fix: fetch current symbol exposure from DB/state and subtract before computing max_qty.

## Sharpe Inflation in copy_trade_service (2026-03-28)
`mean(pnl_pct) / std(pnl_pct) * sqrt(252)` treats each trade return as a daily return.
High-frequency leaders (multiple trades/day) will have inflated Sharpe because the
scaling factor assumes one observation per trading day.
Mitigation: group by calendar day and compute daily_return = sum(pnl_pct per day),
then apply sqrt(252) on the daily series.

## Supermajority with exactly 2 voters — degenerate case
With 2 voters: 1 APPROVE + 1 REJECT = 50% approval rate, which is < 0.70.
Supermajority correctly returns False. But 2 APPROVE + 0 REJECT = 100% >= 0.70 → True.
This means a 2-agent unanimous approve passes supermajority. Acceptable by design
(spec requires >= 2 voters, not >= 3).

## Risk sentinel YELLOW veto
`risk_level == "yellow"` does NOT set hard_veto. A YELLOW sentinel rejection only
reduces weighted_confidence via the normal vote accumulation. The signal can still
be approved if the other agents provide enough weighted_approve. This is intentional
graduated risk design (decision_engine.py:176).

## Kill switch DB error → fail-closed
`_is_kill_switch_active()` in risk_manager.py:234 defaults to `return True` on DB error.
This is correct fail-closed behavior. The reconciler and order_seal paths do NOT have
this same fail-closed pattern — they silently skip on DB errors.
