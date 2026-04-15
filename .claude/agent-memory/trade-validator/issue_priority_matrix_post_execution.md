---
name: priority_matrix_post_execution
description: resolve_hedge_conflicts is defined and tested but never called in _hedge_loop — all signals from analyze_positions are iterated raw without conflict resolution
type: project
---

resolve_hedge_conflicts (hedge_agent.py line 33) correctly implements the priority matrix: kill_switch(1) > wave5_protective(2) > range_break(3) > correlation(4) > funding_drag(5). However, _hedge_loop (hedge_coord.py line 46-66) calls analyze_positions, iterates the raw signal list, and executes all "high" urgency signals without calling resolve_hedge_conflicts first.

**Why:** This means if a position simultaneously triggers wave5_protective (urgency=high) and a funding_drag hedge (urgency=high at >0.10%), both will attempt execution for the same symbol. Both will call _execute_hedge_open. The second call will be blocked by the "already have hedge" guard (line 218-224), but only because the first succeeds — if the first fails mid-way, the second may create a duplicate.

**How to apply:** Insert `hedge_signals = resolve_hedge_conflicts(hedge_signals)` after line 51 in hedge_coord.py before the iteration loop. The function already handles multi-signal deduplication correctly.
