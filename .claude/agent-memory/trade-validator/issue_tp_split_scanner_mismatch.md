---
name: TP split scanner vs hedge_bot mismatch — narrow range TP1 uses 50% not 100% in paper mode
description: scanner.py check_open_positions always closes 50% at TP1 regardless of the range-width split that hedge_bot calculates
type: project
---

scanner.py paper-mode TP1 handler (line 660) hardcodes 50%:
```python
partial_pnl = trade.position_size_usdt * 0.5 * (current_price - trade.entry_price) / trade.entry_price
```

But hedge_bot._calculate_tp_split returns 100% for narrow ranges (<2%). A narrow-range trade
entered through the scanner paper path will only close 50% at TP1, leaving 50% open with no TP2
target (since tp2 was not configured for narrow ranges). The remaining half then rides to SL or TP3.

**Why:** scanner.py's check_open_positions was written before the smart TP split existed. The
50/30/20 split at TP2/TP3 (lines 698, implied) also does not match the hedge_bot wide-range 50/30/20
split because TP2 pnl uses 0.3 (30%) but TP3 calculate_pnl uses the full trade which double-counts
the already-closed portions.

**How to apply:** Flag any paper-mode PnL numbers as unreliable when narrow-range trades are involved.
The live path is correct because Binance fills the actual TP orders at the exchange level.
