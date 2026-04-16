---
name: tighten_action_unhandled
description: hedge_agent emits action="tighten" for funding 0.03-0.05% but _hedge_loop has no handler for it — signal silently dropped
type: project
---

HedgeAgent.analyze_positions emits HedgeSignal(action="tighten") when fr > 0.03% (Proactive B, line 152-162). The urgency is "medium". _hedge_loop only executes on urgency=="high" (hedge_coord.py line 54), and within that block only handles "hedge", "reduce", "reduce_all". action="tighten" has no execution branch anywhere in hedge_coord.py.

**Why:** The "tighten" action implies modifying existing TP/SL orders on the parent trade. No _execute_hedge_tighten method exists. The signal is logged via Telegram only if urgency were "high", but since it is "medium" even the alert is skipped.

**How to apply:** Either implement _execute_hedge_tighten that cancels and replaces TP orders with tighter prices, or change action to "warn" (which is also unhandled but at least honest). As-is, the feature is described in the docstring, tested in test_hedge_proactive.py, but produces zero observable effect.
