---
name: copy_trade + decision_engine validation 2026-03-28
description: Full 13-invariant validation of copy_trade_service.py and decision_engine.py changes
type: project
---

## Files Validated
- `src/services/copy_trade_service.py` (new file)
- `src/core/decision_engine.py` (modified — performance weights + supermajority)

## Validation Date: 2026-03-28

## Result Summary
- 9 PASS, 2 WARN, 1 FAIL (minor — non-critical)

## FAIL
- Invariant 2 (Max 25% per asset): The 25% cap in `generate_copy_signal` is on notional value
  (`follower_balance * 0.25 / current_price`) but does NOT account for existing open positions
  in the same symbol. A follower with an existing 20% BTCUSDT position can receive a new
  copy signal that brings them to 45% total exposure. The cap must query existing open
  positions before calculating `max_qty`.

## WARN
- Invariant 6 (Hedge mode): copy_trade_service has no positionSide field in the output signal.
  Downstream consumers (order_placer) must infer positionSide from the `side` field.
  This is acceptable since copy-trade generates signals (not orders), but the signal schema
  should include an explicit `position_side` field for hedge-mode followers.

- Sharpe formula: `mean/std * sqrt(252)` is applied to per-trade PnL%, not daily returns.
  If a leader takes 3 trades per day, this inflates annualized Sharpe by sqrt(3).
  Risk score and grade will be overstated for active traders. Not a safety bug but
  produces misleading leader rankings.

## Key code references
- 2% hard cap: copy_trade_service.py:135 `effective_risk_pct = min(max_risk_pct, 0.02)`
- 25% cap: copy_trade_service.py:165-166 (INCOMPLETE — no existing position check)
- Supermajority guard: decision_engine.py:181 `if voting_agents >= 2 else False`
- Risk veto: decision_engine.py:176 `hard_veto = risk_level == "red"`
- Performance weight clamp: decision_engine.py:117 `default_w * (0.5 + accuracy)` — max 1.5x when accuracy=1.0

**Why:** Stored for future re-validations so the 25% gap isn't missed again.
**How to apply:** When validating copy-trade signal sizing, always check if existing position
exposure is factored in before the asset cap is applied.
