# Bot Modular Refactor — Design Spec

## Goal

Split the monolithic `ew_smc_bot.py` (4500 lines) into focused modules with clear responsibilities. Eliminate duplicate order paths (`trade_execution.py`, `order_manager.py`). Single source of truth for every operation.

## Problem

1. `ew_smc_bot.py` does everything: scanning, order placement, position management, reconciliation, state persistence, Telegram alerts, hedge logic
2. `trade_execution.py` is a SEPARATE order path that caused orphan orders (positions without orders, orders without positions)
3. `order_manager.py` wraps the trading client but the bot doesn't use it — it calls `BinanceTradingClient` directly
4. 78 references to `_bot_instance` across 7 files — god object pattern

## Architecture

```
ai-engine/src/services/bot/
├── __init__.py          # Re-exports for backward compat (78 imports unchanged)
├── orchestrator.py      # Start/stop, loop coordination, config management
├── reconciler.py        # Positions vs Orders comparison (the simple algorithm)
├── executor.py          # Open trades (market/limit/manual), DCA
├── position_manager.py  # Close, partial close, PnL calculation
├── scanner.py           # EW+SMC scan, setup detection, volume filter
├── order_placer.py      # SL/TP placement, TP plan, cleanup, cancel
├── state.py             # Dataclasses, JSON save/load, DB persistence
└── notifier.py          # Telegram alert message builders
```

Old `ew_smc_bot.py` becomes a thin re-export shim so 78 existing imports don't break.

## Module Responsibilities

### orchestrator.py (~200 lines)
- `BotOrchestrator` class (replaces `EWSMCBot`)
- `start()` / `stop()` — starts scanner, reconciler, hedge loops
- Holds config, trading client, wallet cache
- Module injection: creates reconciler, executor, scanner, etc.
- `_bot_instance` global lives here
- Public API functions: `start_bot()`, `stop_bot()`, `bot_status()`, `bot_trades()`, `bot_config()`

### reconciler.py (~250 lines)
- `OrderReconciler` class
- Single method: `reconcile(positions, orders)` → returns actions
- The simple algorithm: positions vs orders → place/cancel/cleanup
- Trailing profit detection
- Orphan adoption
- Depends on: `order_placer`, `state`

### executor.py (~350 lines)
- `TradeExecutor` class
- `execute_setup(setup, symbol, timeframe)` — bot-generated trade
- `manual_open_trade(symbol, direction, amount, ...)` — UI-generated trade
- `_add_to_position()` — DCA logic
- Depends on: `order_placer`, `state`, `notifier`

### position_manager.py (~250 lines)
- `PositionManager` class
- `close_trade(symbol, position_side)` — full close
- `close_partial(symbol, percent, position_side)` — partial close
- `_calculate_pnl(trade)` — PnL calculation
- `_update_portfolio(trade)` — portfolio tracking
- Depends on: `order_placer`, `state`, `notifier`

### scanner.py (~350 lines)
- `SetupScanner` class
- `scan_for_setups()` — iterates symbols × timeframes
- `_is_top_volume_coin()` — volume filter
- `_resolve_best_pair()` — USDT vs USDC selection
- `_execute_approved_signals()` — AI Swarm signal execution
- Depends on: `executor`, `state`

### order_placer.py (~200 lines)
- `OrderPlacer` class
- `replace_orders_for_trade(trade, qty, ...)` — atomic cancel + place
- `place_sl_tp_order(trade, label, qty, price, ...)` — single order
- `build_tp_plan(trade, qty, info)` — TP1(60%) + TP2(40%)
- `cleanup_excess_orders(symbol, ...)` — enforce 1 SL + 2 TP
- `count_exchange_protection_orders(symbol, ...)` — read exchange orders
- Depends on: `BinanceTradingClient` only (no other bot modules)

### state.py (~250 lines)
- Dataclasses: `BotConfig`, `BotMode`, `BotState`, `ActiveTrade`, `TradeEntry`, `PendingOrder`
- `save_state()` / `load_state()` — JSON persistence (same format as current)
- `_save_trade_to_db()` / `_load_trades_from_db()` — PostgreSQL persistence
- No dependencies on other bot modules

### notifier.py (~200 lines)
- `BotNotifier` class
- `send_new_trade(trade, setup)` — detailed algorithm + reasoning alert
- `send_manual_trade(trade, sl_source, tp_source)` — manual trade alert
- `send_close(trade, pnl)` — close alert
- `send_reanalysis(trade, old_sl, new_sl, ...)` — re-analysis alert
- `send_adopted(trade)` — adopted position alert
- `send_sl_tp_placed(trade, source)` — SL/TP protection alert
- Depends on: `send_alert` from telegram_notifier only

## Dependency Graph (no circles)

```
state.py          ← no deps (pure data)
notifier.py       ← send_alert only
order_placer.py   ← BinanceTradingClient only
position_manager.py ← order_placer, state, notifier
executor.py       ← order_placer, state, notifier
reconciler.py     ← order_placer, state, notifier
scanner.py        ← executor, state
orchestrator.py   ← ALL modules (creates and coordinates)
```

No circular dependencies. Each module only imports "down" the chain.

## Backward Compatibility

### `ew_smc_bot.py` → Re-export Shim

```python
# ai-engine/src/services/ew_smc_bot.py (kept for backward compat)
from src.services.bot.state import (
    BotConfig, BotMode, BotState, ActiveTrade, TradeEntry, PendingOrder,
)
from src.services.bot.orchestrator import (
    EWSMCBot, _bot_instance, bot_instance,
    start_bot, stop_bot, bot_status, bot_trades, bot_config,
    update_bot_config, bot_close_all, STATE_FILE,
)
```

78 imports across 7 files continue to work without changes.

## What Gets Removed

1. **`trade_execution.py`** — Disabled. Signal approved → routed to `executor.py` instead.
2. **`order_manager.py`** — Replaced by `order_placer.py`. Kept as empty shim if needed.
3. **`execution.py` endpoint** — Updated to read from bot state instead of trade_execution tracker.

## Migration Strategy

1. Create `bot/` directory with all modules
2. Move code function-by-function (no rewrite — extract and relocate)
3. Update `ew_smc_bot.py` to re-export shim
4. Run all 70 tests — must pass
5. Deploy, verify logs clean
6. Remove `trade_execution.py` signal subscription
7. Final cleanup

## State Format

JSON save/load format stays IDENTICAL. No migration needed. Existing state files load correctly into new `state.py` module.
