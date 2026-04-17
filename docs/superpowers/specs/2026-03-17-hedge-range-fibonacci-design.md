# Hedge Bot — Fibonacci Range Setup Design Spec

## Goal

Upgrade hedge bot's TP logic from fixed % to Fibonacci OTE (Optimal Trade Entry) levels within the range. TP1 = EQ (0.5), TP2 = opposite OTE (0.705/0.295). On TP1 hit, move SL to breakeven.

## Range Structure (Fibonacci Levels)

```
Resistance ──────── 1.0 ─── SHORT entry zone
                    0.705 ── SHORT OTE (LONG TP2)
EQ ──────────────── 0.5 ─── TP1 for both sides
                    0.295 ── LONG OTE (SHORT TP2)
Support ─────────── 0.0 ─── LONG entry zone
```

## Fibonacci Price Calculation

Given support (S) and resistance (R):
- `range = R - S`
- `EQ = S + range × 0.5`
- `LONG_OTE = S + range × 0.295` (Fib 0.705 from top = 0.295 from bottom)
- `SHORT_OTE = S + range × 0.705` (Fib 0.705 from bottom)

## Entry Rules

| Position | Trigger | Side | positionSide |
|----------|---------|------|-------------|
| LONG | price <= support × 1.005 | BUY | LONG |
| SHORT | price >= resistance × 0.995 | SELL | SHORT |

Entry logic unchanged from current code. Only TP/SL calculation changes.

## Order Rules Per Position

### LONG Position
| Order | Price | Qty |
|-------|-------|-----|
| SL | support - ATR × 0.5 | 100% |
| TP1 | EQ (0.5 level) | 60% |
| TP2 | SHORT_OTE (0.705 level) | 40% |

### SHORT Position
| Order | Price | Qty |
|-------|-------|-----|
| SL | resistance + ATR × 0.5 | 100% |
| TP1 | EQ (0.5 level) | 60% |
| TP2 | LONG_OTE (0.295 level) | 40% |

## TP1 Hit → SL to Breakeven

When TP1 fills (detected by WS callback or reconcile):
1. Cancel existing SL
2. Place new SL at entry price ± 0.1% (breakeven)
3. Remaining 40% runs risk-free toward TP2

## Scenarios

### Scenario 1: Price reaches EQ
- LONG TP1 fills at EQ → 60% closed at profit
- SHORT TP1 fills at EQ → 60% closed at profit
- Both SLs moved to breakeven
- Remaining 40% each runs toward TP2

### Scenario 2: Price continues to SHORT OTE (0.705)
- LONG TP2 fills → fully closed at maximum profit
- SHORT still has 40% open, SL at breakeven (safe)

### Scenario 3: Range breaks down
- LONG SL hits → LONG closed at loss
- SHORT TP1+TP2 fill → SHORT fully in profit
- Net: SHORT profit > LONG loss (asymmetric R:R)

### Scenario 4: Range breaks up
- SHORT SL hits → SHORT closed at loss
- LONG TP1+TP2 fill → LONG fully in profit
- Net: LONG profit > SHORT loss

## Risk/Reward Analysis

For a range of $1000 (e.g., BTC 84000-85000):
- Entry to EQ: $500 (TP1)
- Entry to opposite OTE: $705 (TP2)
- SL distance: ATR × 0.5 (typically 0.3-0.5× range)

Weighted R:R per position:
- TP1 (60%): $500 × 0.6 = $300
- TP2 (40%): $705 × 0.4 = $282
- Total expected gain: $582
- SL loss (if hit): range × 0.3-0.5 = $300-500
- **R:R ≈ 1.2-1.9x per position**

With both positions: if EQ reached, both profit. If range breaks, net is still positive due to asymmetric R:R.

## Implementation Changes

Only `hedge_bot.py` changes — specifically `_open_hedge()` method.

### Current (fixed % SL/TP):
```python
if direction == "LONG":
    sl = price * (1 - self.config.hedge_sl_pct / 100)  # e.g., -3%
    tp = price * (1 + self.config.hedge_tp_pct / 100)  # e.g., +2%
```

### New (Fibonacci range levels):
```python
sr = self._sr_cache.get(symbol)
support = sr["support"]
resistance = sr["resistance"]
range_size = resistance - support
eq = support + range_size * 0.5
atr = sr["atr"]

if direction == "LONG":
    sl = support - atr * 0.5
    tp1 = eq                          # 0.5 level
    tp2 = support + range_size * 0.705  # SHORT OTE
else:
    sl = resistance + atr * 0.5
    tp1 = eq                          # 0.5 level
    tp2 = support + range_size * 0.295  # LONG OTE
```

### Order Placement Changes:
Current: 1 SL + 1 TP per position
New: 1 SL + 2 TP per position (TP1 60%, TP2 40%)

### TP1 Fill Detection:
Handled by WS `_on_ws_order_update` callback (already implemented for EWSMCBot).
Hedge bot needs same callback wiring — or reconcile loop detects qty drop.

## Config Changes

Add to `HedgeBotConfig`:
```python
fib_ote_level: float = 0.705   # Fibonacci OTE level (0.618-0.786)
tp1_pct: float = 60.0          # TP1 qty percentage
tp2_pct: float = 40.0          # TP2 qty percentage
```

Remove (no longer used):
```python
hedge_tp_pct: float = 2.0      # REPLACED by Fibonacci levels
```

Keep:
```python
hedge_sl_pct: float = 3.0      # REPLACED by ATR-based SL, but keep as fallback
```

## Dataclass Changes

### HedgePosition (add fields):
```python
take_profit_2: float = 0.0      # TP2 price (opposite OTE)
tp2_order_id: int = 0           # TP2 order ID
_original_qty: float = 0.0      # Original qty for TP1 fill detection
```

### HedgeBotConfig (add/modify):
```python
fib_ote_level: float = 0.705    # Fibonacci OTE level
tp1_qty_pct: float = 60.0       # TP1 = 60% of position
tp2_qty_pct: float = 40.0       # TP2 = 40% of position
```

## TP1 Fill Detection (Hedge Bot's Own Reconcile)

WS callback only watches EWSMCBot trades. Hedge bot handles TP1 detection in its own `_reconcile_positions()`:

```python
# For each active hedge:
#   if position_qty < _original_qty * 0.55 and status == "open":
#     → TP1 filled
#     → Cancel old SL
#     → Place new SL at breakeven (entry ± 0.1%)
#     → Mark status = "tp1_hit"
```

This is self-contained — no dependency on EWSMCBot WS callbacks.

## Files to Modify

| File | Change |
|------|--------|
| `hedge_bot.py` | `HedgePosition`: add tp2 fields. `HedgeBotConfig`: add fib config. `_open_hedge()`: Fib TP1/TP2, 2 TP orders. `_reconcile_positions()`: TP1 fill → SL breakeven |
