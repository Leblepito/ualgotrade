---
name: order_seal_spec_review
description: Review findings for 2026-03-19 Order Seal & Reconciliation spec and implementation plan — critical gaps and integration conflicts
type: project
---

## Spec review findings (completed)
All spec review issues (C-1 through S-4) were resolved in Rev 2. Spec passed review.

## Plan review findings (2026-03-19)

### Critical plan gaps
- Task 13 (main.py wiring): `order_placer`, `trading_client`, and `reconciler` do not exist in `lifespan()` scope — they live inside `BotOrchestrator` (orchestrator_core.py). Wiring plan is non-executable as written; requires either module-level singletons or injection through `BotOrchestrator.__init__`.
- `_place_order()` in ReconciliationService hardcodes `side = "SELL"` — breaks SHORT sealed positions. Must derive side from `seal.position_side`.
- Missing task: no code path calls `seal_service.mark_tp_filled()` on TP fill WebSocket events. The method exists but is never triggered.

### Signature mismatches found in plan
- `run_scan_cycle` plan shows `(self, symbol, candles)` but actual signature is `(self, symbol, strategy_id, timeframe)`. `SignalTeamCoordinator.run_cycle` called with wrong args from orchestrator delegation.
- `_run_round_pipeline` plan shows `(self, symbol, candles)` but actual is `(self, symbol, timeframe)`.

### Model inconsistency
- `OrderSeal` and `ReconciliationLogEntry` added as `@dataclass` into a file (`signal.py`) that uses Pydantic `BaseModel` exclusively. Missing import lines in plan snippet.

### DB layer
- `_row_to_seal()` helper referenced in Task 14 query functions is never defined in the plan — will cause `NameError`.
- `db.py` confirmed at `ai-engine/src/services/db.py` with `DatabasePool` class.

**Why:** These gaps would cause runtime errors or silent incorrect order placement on a live system.
**How to apply:** When reviewing future trading system plans, always (1) trace every wiring step to its actual instantiation scope, (2) verify method signatures against live code, (3) check that fill events wire to fill handlers.
