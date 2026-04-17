# Universal Seal + Path Consolidation — Design Spec

**Date**: 2026-03-24
**Status**: Approved
**Approach**: B — Strengthen seal universally, remove redundant paths

---

## Problem

The bot has **20 unique order placement paths** across 4 independent systems. Each decides independently whether to place/replace SL/TP orders. This causes duplicate SL/TP orders on Binance demo (demo-fapi.binance.com), because:

1. `_verify_sl_tp_loop` (60s) had no seal check before "no orders → place" path
2. `OrderReconciler` (15s) is imported but never instantiated — dead code with partial seal checks
3. `ReconciliationService` (30s) only handles sealed trades
4. **HedgeBot** (30s) has 6 order paths with **zero seal integration**
5. In-memory DB fallback bypassed all seal operations (returning None)

## Solution

### 1. Remove Dead Code: OrderReconciler

`ai-engine/src/services/bot/reconciler.py` — `OrderReconciler` class is imported in `orchestrator_core.py` but never instantiated. Remove the import and the file (or mark deprecated).

**Files**: `orchestrator_core.py` (remove import line 52)

### 2. Seal Check in _verify_sl_tp_loop (DONE)

Already fixed in commit `bb7a35e`:
- Added `_sealed` + `seal_guard.can_modify_orders()` check before ALL order operations
- Restored `_sealed` flags from DB on bot startup

**Files**: `lifecycle.py` (lines 478-486)

### 3. In-Memory Seal Store (DONE)

Already fixed in commit `bb7a35e`:
- `_mem_seals` dict in DatabasePool
- `get_active_seal_by_symbol_side`, `get_seal_by_trade`, `insert_seal`, `deactivate_seal` all work in-memory

**Files**: `db.py`

### 4. HedgeBot Seal Integration (NEW)

HedgeBot currently places orders directly without seal checks. Changes:

#### 4a. Inject seal_guard + seal_service into HedgeBot

In `hedge_bot.py` constructor or `start_hedge_bot()`:
```python
from src.services.order_seal import OrderSealGuard, OrderSealService
from src.services.db import db_pool
from src.core.message_bus import message_bus

self._seal_guard = OrderSealGuard(db_pool)
self._seal_service = OrderSealService(db_pool, message_bus)
```

#### 4b. Auto-seal after hedge SL/TP placement

In `_open_hedge()`, after SL + TP orders are placed on Binance:
```python
# After successful SL/TP placement:
if self._seal_service and trade.sl_order_id:
    try:
        await self._seal_service.seal(
            trade_id=trade.trade_id,
            symbol=trade.symbol,
            position_side=trade.position_side or "BOTH",
            entry_price=trade.entry_price,
            stop_loss=trade.stop_loss,
            tp1=trade.take_profit_1,
            tp2=trade.take_profit_2 or trade.take_profit_1,
            sl_order_id=str(trade.sl_order_id),
            tp1_order_id=str(trade.tp1_order_id),
            tp2_order_id=str(trade.tp2_order_id or trade.tp1_order_id),
            actual_sl_qty=qty,
            actual_tp1_qty=qty,
            actual_tp2_qty=qty,
        )
        trade._sealed = True
    except Exception as e:
        logger.warning("[hedge] seal failed: %s", e)
        trade._sealed = True  # In-memory protection anyway
```

#### 4c. Seal guard in _reconcile_positions()

At the start of each trade iteration in `_reconcile_positions()`:
```python
if getattr(trade, '_sealed', False):
    continue  # Sealed: skip reconciliation
if self._seal_guard and trade.trade_id:
    if not await self._seal_guard.can_modify_orders(trade.trade_id):
        trade._sealed = True
        continue
```

#### 4d. Restore _sealed on hedge bot startup

Same pattern as lifecycle.py — query DB for active seals matching hedge trades.

### 5. _orders_placed_once + _sealed Double Guard

In `orchestrator_core.py` `_replace_orders_for_trade()`, strengthen the existing guard:

Current (line 1011-1017):
```python
if seal_guard and not can_modify_orders(trade_id):
    return  # delegate to reconciliation
```

Add before seal_guard check:
```python
if getattr(trade, '_orders_placed_once', False) and getattr(trade, '_sealed', False):
    logger.debug("IMMUTABLE: %s — orders placed and sealed, skipping", trade.symbol)
    return
```

This is a fast in-memory check that avoids DB query entirely for already-sealed trades.

### 6. Startup Seal Restoration (DONE)

Already in commit `bb7a35e` — lifecycle.py restores `_sealed` from DB on start.

HedgeBot needs the same pattern (see 4d).

---

## Reconciliation Loop Responsibility Matrix (After Changes)

| Loop | Interval | Scope | Can Place Orders? |
|------|----------|-------|-------------------|
| `_verify_sl_tp_loop` | 60s | Unsealed EW-SMC trades only | YES — adopt, fallback SL/TP, trailing |
| `ReconciliationService` | 30s | Sealed trades only | YES — restore missing, fix qty mismatch |
| HedgeBot `_reconcile` | 30s | Unsealed hedge trades only | YES — retry missing SL/TP |
| HedgeBot (post-seal) | — | Sealed hedge trades | NO — skip entirely |

**Key invariant**: A sealed trade is ONLY touched by ReconciliationService.

---

## Files to Modify

| File | Change | Risk |
|------|--------|------|
| `hedge_bot.py` | Add seal_guard, seal_service, auto-seal, startup restore | Medium — hedge bot is production |
| `orchestrator_core.py` | Add `_orders_placed_once + _sealed` fast guard, remove dead import | Low |
| `reconciler.py` | Delete or deprecate (dead code) | Low |

## Files Already Modified (commit bb7a35e)

| File | Change |
|------|--------|
| `lifecycle.py` | Seal check in `_verify_sl_tp_loop`, startup `_sealed` restore |
| `db.py` | In-memory `_mem_seals` store |

---

## Testing Strategy

1. Start bot on demo-fapi with a position
2. Verify SL/TP placed ONCE
3. Wait 3+ cycles (180s) — verify NO duplicate orders
4. Kill bot, restart — verify `_sealed` restored, NO re-placement
5. Open hedge position — verify sealed after SL/TP
6. Check logs: `SEALED`, `IMMUTABLE`, `SKIP` messages confirm guards active

## Non-Goals

- OrderGateway service (Approach A) — future
- Event-driven single writer (Approach C) — future
- Changing ReconciliationService intervals
- Modifying consensus/signal flow
