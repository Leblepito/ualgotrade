---
name: pattern_order_seal
description: Order Seal & Reconciliation system patterns, schema divergences, and known gaps found in 2026-03-19 review (updated after Phase 1-3 cumulative review)
type: project
---

Introduced across Phase 1–3 commits. Key patterns and known issues:

**Schema divergence (db.py inline DDL vs 044_order_seal.sql):**
- `order_seal.id` is `SERIAL` in db.py inline DDL but `BIGSERIAL` in 044_order_seal.sql
- `reconciliation_log.seal_id` is `INT REFERENCES order_seal(id) ON DELETE CASCADE` in db.py but `BIGINT REFERENCES order_seal(id)` (no CASCADE) in 044_order_seal.sql
- The SQL migration file is the authoritative version for Railway; db.py inline DDL runs only for in-memory/fallback mode — divergence is low-risk but confusing

**Seal lifecycle gap — `actual_tpN_quantity` fields missing from `ActiveTrade`:**
- `signal_team.py` reads `trade.actual_sl_quantity`, `trade.actual_tp1_quantity`, `trade.actual_tp2_quantity` from the trade returned by `execution.execute()`
- `ActiveTrade` dataclass has no such fields; `executor.py` sets `sl_order_id`, `tp1_order_id` as integers, not these named quantity fields
- At runtime, will silently pass `0.0` in production — seal quantities will be zero

**`update_seal` query omits `tp2_quantity`:**
- The UPDATE in `db.py:update_seal` sets `sl_quantity`, `tp1_filled`, `tp2_filled` but NOT `tp1_quantity` or `tp2_quantity`
- If TP quantities ever need to change (partial fill correction), they cannot be persisted

**Reconciliation task not cancelled on bot stop (FIXED in Phase 3):**
- `_reconciliation_task` was added to the cancellation loop in `lifecycle.py` stop() — confirmed in Phase 3 diff

**`asyncio.ensure_future` in `_handle_failures`:**
- Used to publish `signal.all_agents_failed` event — deprecated pattern; prefer `asyncio.create_task()`
- The task is fire-and-forget with no error handling

**`_run_round_pipeline` return type mismatch:**
- When `_signal_team` is wired, returns `ConsensusResult | dict`; caller expects `dict`
- Upstream consumer may fail on `.get()` calls on a `ConsensusResult` object

**`position_side` always "BOTH" in `SignalTeamCoordinator`:**
- `run_cycle` defaults to `"BOTH"` and no caller passes a real hedge-mode side
- In hedge mode (LONG/SHORT), the seal guard will always query for "BOTH" and may miss LONG/SHORT conflicts

**Reconciliation `_place_order` side derivation is wrong for BOTH mode:**
- `_place_order` maps `position_side == "SHORT"` → `BUY`, else → `SELL`
- For `position_side == "BOTH"` (which is the current default), this silently uses `SELL` for all recovered SL/TP orders on both LONG and SHORT positions — will place orders on the wrong side

**`OrderSeal` model uses `float` for prices — should be `Decimal`:**
- Prices and quantities stored as Python `float` — rounding errors accumulate over reconciliation cycles
- The DB schema uses `NUMERIC(20,8)` correctly, but the Pydantic model discards that precision on load

**Telegram reconciliation buffer uses module-level mutable globals:**
- `_reconciliation_buffer` and `_reconciliation_flush_task` are module-level globals
- `asyncio.create_task` is called without holding a lock; simultaneous reconciliation events can race and produce double flush tasks

**Why:** Financial platform; precision and lifecycle correctness are critical.
**How to apply:** In future reviews, always verify that trade model fields referenced by new services actually exist, that background tasks are included in shutdown cancellation, and that hedge-mode side derivation is explicitly handled (never default to "BOTH" behavior in live-mode order placement).
