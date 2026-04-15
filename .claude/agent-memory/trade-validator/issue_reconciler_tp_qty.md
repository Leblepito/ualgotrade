---
name: Reconciler retry TP1 uses current qty not original split qty
description: When TP1 order placement failed and reconciler retries, it calculates qty from current pos_qty which may already be partially filled
type: project
---

In _reconcile_positions (hedge_bot.py line 780):
```python
tp1_qty = self._trading_client.round_quantity(pos_qty * self.config.tp1_qty_pct / 100, info)
```

`pos_qty` is the CURRENT live position quantity fetched from Binance. If TP1 was partially filled
before the retry, pos_qty < original_qty. Multiplying by 60% means TP1 retry will be under-sized
relative to the original intent.

More critically: if TP1 filled partially (e.g. 30% of position gone), the reconciler sees
`pos_qty < h._original_qty * 0.55` (line 728), treats it as TP1 hit, moves SL to breakeven,
then the retry block at line 776 will also fire because tp_order_id was 0 — placing a new TP1
order for 60% of the REMAINING quantity on top of the partial original.

Fix: Track _tp1_original_qty separately at order time. In reconciler, only retry if
h.status == "open" (not already in tp1_hit state). Add a guard: skip TP retry if status is tp1_hit.
