---
name: v4_review
description: Review findings for the v4 changes — coordination lock, idempotency, reconciliation, gateway, education leaderboard (2026-03-27)
type: project
---

Review completed 2026-03-27 covering: lifecycle.py, executor.py, order_placer.py, order_seal.py, reconciliation.py, binance_user_stream.py, telegram_bot.py, setups.py (API), orchestrator_core.py, EducationController.cs, 052_optimization_indexes.sql.

## Critical Bugs Found

1. **Signal idempotency incomplete in orchestrator_core.py (~line 748-751)**: The `executing` stamp happens at line 687 BEFORE the confidence/risk_reward filter at lines 748-751. Signals that fail the filter after being stamped are left with status='executing' and never reverted. The revert at line 740 only covers the missing entry_price/sl/tp case — not the confidence/rr early-continue paths.

2. **TP1 trail — record_placement outside atomic_update (lifecycle.py:593-594)**: `record_placement` is called AFTER `atomic_update` exits at line 594. If reconciliation polls between the end of atomic_update and the record_placement call, it will see no recent placement and place a duplicate SL. The record_placement should be inside the atomic_update block (inside `_atomic_tp1_trail`). Same issue for TP2 trail at line 672.

3. **_place_sl_tp_order still used for trail paths (lifecycle.py:558, 640)**: Trail paths call the legacy `self._place_sl_tp_order` wrapper, not `OrderPlacer.place_sl_tp_order`. This bypasses the gateway, exchange duplicate guard, and max-TP guard. Confirmed pattern from previous review — still not fixed in v4.

## Issues Resolved in v4 (Confirmed Fixed)

- Class-level asyncio.Lock bug: FIXED — `_coordination_lock` moved to `__init__` in OrderSealService.
- DCA missing record_placement: FIXED — `record_placement` called at executor.py:414 after DCA seal creation.
- reconciliation.py coordination lock: CONFIRMED USED — both `missing_order` and `qty_fix` paths acquire `self._seal_service.coordination()`.
- Double-fetch with targeted exception handling: FIXED — `ConnectionError, TimeoutError, OSError` caught on re-fetch, placement skipped to avoid duplicates.
- algo orders list/dict parsing: FIXED in binance_user_stream.py:146 — handles both `{"orders": [...]}` and `[...]` response formats.
- Daily trades reset on restart: FIXED — date comparison at lifecycle.py:54.

## New Issues Introduced in v4

1. **deleteWebhook with `drop_pending_updates: False` (telegram_bot.py:1013)**: Clearing the webhook does not discard pending updates. On first startup after a restart, the bot will process a burst of stale commands (including potentially /stop or /close_all). Should be `drop_pending_updates: true`.

2. **Leaderboard rank calculation off-by-one (EducationController.cs:421, 427)**: `rank` is initialized to `offset + 1` at line 421, but the display at line 427 uses `rank - 1` after the increment (`rank++`). When offset=20, first entry shows rank=20 ("Trader #20") but should show rank=21. The rank variable should be used before incrementing.

3. **Health check endpoint query reuse (EducationController.cs:447-452)**: The same `cmd` object is used to execute two sequential queries without resetting between them. This works with Npgsql but is fragile — if the first query opens a reader, the second assignment would throw. A new command object should be created for the lesson count.

## Patterns Observed (Good)

- Coordination lock added to reconciliation `missing_order` AND `qty_fix` paths consistently.
- Grace period check re-done inside lock body (lines 136-141 reconciliation.py) — correct double-check pattern.
- Gateway-aware `_place_order` in reconciliation routes through OrderGateway when available, falls back to direct client.
- Signal idempotency via `status='executing'` write before processing loop is the right pattern — just has the filter-ordering bug.

**Why:** These were the remaining gaps identified in the 2026-03-27 SL/TP duplicate fix review. v4 closed 3 of the 4 critical bugs but introduced 2 new minor issues and left 1 critical bug open.
**How to apply:** In future reviews of this area, verify: (1) record_placement is inside the atomic_update block for trail paths, (2) _place_sl_tp_order is replaced with OrderPlacer.place_sl_tp_order, (3) all early-continue paths in signal processing revert 'executing' status.
