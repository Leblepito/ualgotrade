# Reconcile Optimization — Design Spec

## Goal

Simplify the reconcile loop to a pure position-vs-orders check. No re-analysis, no trailing profit, no periodic SL/TP updates. Orders are placed ONCE at entry and only modified when TP1 fills.

## Rules

1. **Entry:** Place 1 SL + 2 TP (TP1 60%, TP2 40%) — ONCE. Never touch again.
2. **TP1 filled:** Move SL to breakeven (near entry price). This is the ONLY modification.
3. **Reconcile:** Every 15s, count orders per position. Fix mismatches. Cancel orphans.
4. **No re-analysis.** No trailing profit. No periodic SL/TP updates.

## Reconcile Algorithm (pseudocode)

```
every 15 seconds:
  positions = binance.get_positions()
  orders = binance.get_all_open_orders()

  for each position:
    sl_orders = filter orders by STOP type
    tp_orders = filter orders by TAKE_PROFIT type

    if sl == 1 and tp == 2:
      # Check if TP1 was filled (position qty reduced)
      if position_qty < expected_qty * 0.8:
        # TP1 hit — move SL to breakeven
        cancel SL
        place new SL at entry_price (± small buffer)
      else:
        pass  # Everything correct — do nothing

    elif sl == 0 and tp == 0:
      place SL + TP1 + TP2  # Missing orders

    else:
      cancel all orders for symbol
      place SL + TP1 + TP2  # Wrong count — reset

  for each symbol with orders but no position:
    cancel all orders  # Orphan cleanup
```

## TP1 Fill Detection

When TP1 fills on Binance, position qty drops by 60%. We detect this by comparing:
- `position_qty` from Binance
- `trade.quantity` from bot state (original full qty)

If `position_qty < trade.quantity * 0.5` → TP1 was filled → move SL to breakeven.

New SL price = `entry_price * 1.001` (LONG) or `entry_price * 0.999` (SHORT) — tiny buffer above/below entry to avoid exact-price trigger issues.

## What Gets Removed

- `_reanalyze_position()` calls from reconcile loop
- Trailing profit logic (pnl >= 5% → move SL/TP)
- Timeframe-based re-analysis scheduling
- `_last_analysis_time` tracking
- `_TF_SECONDS` mapping (no longer needed in reconcile)

## Files to Modify

| File | Change |
|------|--------|
| `bot/orchestrator.py` | Rewrite `_verify_sl_tp_loop()` — simple 3-step reconcile |
| `bot/reconciler.py` | Already has the class — rewrite `run_loop()` method |
