---
name: Wide-range TP3 order ID not tracked in HedgePosition
description: hedge_bot._open_hedge places TP3 order for wide ranges but HedgePosition has no tp3_order_id field, making reconciler retry impossible
type: project
---

hedge_bot.py line 705:
```python
# tp3 order id not tracked in HedgePosition (no field)
```

HedgePosition dataclass has sl_order_id, tp_order_id, tp2_order_id but no tp3_order_id.

If the TP3 order placement fails at line 707, the reconciler (_reconcile_positions) has no way to
detect the missing order and retry it. The position will remain open indefinitely after TP2 hits,
with no exit order protecting the final 20% slice.

**Why:** Wide-range (>5%) TP split was added after the dataclass was designed for 2-TP model.

**Fix required:** Add tp3_order_id: int = 0 to HedgePosition dataclass and add a retry block in
_reconcile_positions mirroring the TP2 retry block (lines 840-852), using tp_split percentages
(20% of remaining qty after TP1+TP2 fills).
