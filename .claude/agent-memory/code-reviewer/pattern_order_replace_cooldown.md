---
name: pattern_order_replace_cooldown
description: 60s cooldown on _replace_orders_for_trade in orchestrator_core.py and order_placer.py — instance-level dict, blocks close_partial and SL-moved-to-TP1 cases, import-inside-function anti-pattern
type: project
---

60-second cooldown added to `_replace_orders_for_trade` (orchestrator_core.py line 992) and `replace_orders_for_trade` (order_placer.py line 135) to stop order-replacement storms from 4 concurrent loops (_scan_loop, _verify_sl_tp_loop, _hedge_loop, reconciliation_service).

**Instance-level safety:** `_last_order_replace` dict is initialized in `__init__` on both classes — it is instance-level, not class-level. Safe across multiple bot instances.

**Known gaps discovered in this review:**
- `close_partial` (orchestrator_core.py line 2169) calls `_replace_orders_for_trade` immediately after a partial close. If the user runs two partial closes within 60s (e.g. TP1 hit and manual second partial), the second one is silently dropped and the trade runs without SL protection.
- `_reanalyze_position` (orchestrator_core.py line 966) calls `_replace_orders_for_trade` after updating SL/TP. If the reanalysis comes within 60s of a prior placement (e.g. manual open + immediate reanalysis), the order replacement is silently skipped even though the SL price has changed.
- `lifecycle.py` line 614 — `_verify_sl_tp_loop` calls `_replace_orders_for_trade` when sl_count==0 and tp_count==0. This "no orders" recovery path will be silently suppressed by the cooldown for up to 60s after any replacement, which is the exact scenario the reconciler is meant to fix.
- `import time as _time` inside the function body (both files) — should be a module-level import.
- `_ORDER_REPLACE_COOLDOWN = 60.0` is a class attribute on BotOrchestrator but instance state (`_last_order_replace`) is in `__init__`. If cooldown ever needs per-instance configuration this will be inconsistent.

**Frontend polling (same commit):**
- TradingContext.tsx bot-status poll: 3s (was 10-15s) — fires on every page including non-trading pages.
- TradingContext.tsx sealed-orders poll: 5s per selected symbol.
- BotDashboard.tsx trade refresh: 3s.
- Together these create ~3 concurrent 3s polling chains from a single user session hitting /api/bot.

**Why:** cooldown was added to prevent a documented "order replacement storm" from 4 concurrent loops all triggering on the same symbol simultaneously.

**How to apply:** when reviewing any future order-placement path, check whether it can be blocked by the cooldown and whether silent skip is safe for that code path. Also check that all callers of `replace_orders_for_trade` log a WARNING (not just DEBUG) when they are silently skipped.
