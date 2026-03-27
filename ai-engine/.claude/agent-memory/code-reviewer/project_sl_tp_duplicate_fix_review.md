---
name: sl_tp_duplicate_fix_review
description: Review findings for the SL/TP duplicate order fix (2026-03-27) — recurring patterns, critical bugs found
type: project
---

Review completed 2026-03-27 against: signal.py, order_seal.py, reconciliation.py, lifecycle.py, executor.py, order_placer.py, test_sl_tp_duplicate_fix.py.

## Critical Bugs Found

1. **Class-level asyncio.Lock** (`order_seal.py:131`): `_coordination_lock = asyncio.Lock()` is a class variable, shared across all instances and bound to the event loop at first await. Must be moved to `__init__`.

2. **coordination() lock not acquired by lifecycle** (`lifecycle.py`): The lock was added to `OrderSealService.coordination()` but `_verify_sl_tp_loop` never calls it. Grace period is the only barrier. The race condition the PR was designed to fix is still open.

3. **DCA missing record_placement** (`executor.py`): After DCA creates a new seal, `record_placement()` is never called, so `last_placed_at=0.0` and reconciliation can immediately double-place.

4. **lifecycle bypasses symbol lock**: `_verify_sl_tp_loop` calls `_replace_orders_for_trade` without holding `OrderPlacer.get_symbol_lock()`, allowing concurrent exchange calls with reconciliation.

## Recurring Patterns (Bad)
- "Place first, record after" pattern: `record_placement` called after exchange call in both lifecycle and reconciliation. The race window exists between exchange call and DB stamp. Should stamp optimistically before the exchange call.
- Bare `except: pass` on re-fetch guard in reconciliation — swallows rate-limit errors and allows placement to proceed.
- bot-internal `_place_sl_tp_order` wrapper used in trail paths instead of `OrderPlacer.place_sl_tp_order` — bypasses exchange duplicate guard.

## Dead Code
- `seq` field in `OrderSeal` is incremented but never read for optimistic locking anywhere.

## Test Coverage Gap
- Test 12 (race condition) tests the lock in isolation, not through the actual loop entry points. Passes even though lifecycle doesn't call coordination().

**Why:** Multi-layer duplicate prevention was added (coordination lock, grace period, exchange duplicate guard, cooldown dict) but the layers are not consistently applied across all placement paths (lifecycle trail paths and DCA path both have gaps).

**How to apply:** In future reviews of this area, verify that ALL placement paths (initial_placement, lifecycle trail, reconciliation missing, DCA) call both `coordination()` and `record_placement()` in the correct order (stamp before exchange call).
