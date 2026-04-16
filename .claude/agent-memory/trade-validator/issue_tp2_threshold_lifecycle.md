---
name: issue_tp2_threshold_lifecycle
description: TP2 detection threshold 0.25 in lifecycle.py — math validation and edge cases
type: project
---

lifecycle.py `_verify_sl_tp_loop` detects TP2 fill with:
`pos_amt < trade._original_qty * 0.25 and trade.status == "tp1_hit"`

**TP plan:** TP1 closes 60% (build_tp_plan in order_placer.py), TP2 closes remaining 40% (= 40% of original).

**Post TP1:** remaining = 40% of original_qty. Threshold 0.55 triggers tp1_hit correctly (< 55% of original).

**Post TP2:** remaining = 0% (fully closed) to rounding residual. Expected remaining after TP2 = 0%. Threshold 0.25 (< 25%) provides a generous buffer.

**Edge case — partial fill:** If TP2 only partially fills (exchange partial), pos_amt could be anywhere from 1%-39% of original. With threshold 0.25, TP2 detection fires only if < 25% remains, meaning a TP2 fill of >= 60% of the TP2 slice triggers it. This is reasonable.

**Risk:** If TP1 fills 60% and TP2 fills only 10% (very partial), pos_amt = 30% > 25% → no tp2_hit. The SL stays at breakeven, not TP1. This is SAFE behavior (conservative — locks less profit but avoids false triggers).

**Conclusion:** 0.25 threshold is mathematically sound for the 60/40 TP plan. Status guard `trade.status == "tp1_hit"` prevents false triggers from non-TP2 position reductions.
