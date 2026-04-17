# Bot Modular Refactor — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split `ew_smc_bot.py` (4500 lines) into 8 focused modules with single responsibilities, eliminating duplicate order paths.

**Architecture:** Extract functions group-by-group from the monolith into `ai-engine/src/services/bot/` modules. Each task extracts one module, updates imports, and verifies 70/70 tests pass. Original `ew_smc_bot.py` becomes a backward-compat re-export shim so 78 existing imports don't break.

**Tech Stack:** Python 3.14, FastAPI, asyncio, pytest

**Spec:** `docs/superpowers/specs/2026-03-16-bot-modular-refactor-design.md`

**CRITICAL RULE:** After every task, run `python -m pytest tests/ --tb=short` — must be 70/70 PASS. If any test fails, fix before proceeding.

---

## File Map

| New File | Source Lines (approx) | Responsibility |
|----------|----------------------|----------------|
| `bot/__init__.py` | — | Package init |
| `bot/state.py` | 40-210, 340-600 | Dataclasses + save/load + DB |
| `bot/notifier.py` | scattered alerts | Telegram message formatting |
| `bot/order_placer.py` | 268-347, 1341-1366, 1983-2010 | SL/TP placement, TP plan, cleanup |
| `bot/position_manager.py` | 3561-3710 | Close, partial close, PnL |
| `bot/executor.py` | 2724-3200, 3381-3500 | Trade opening (bot + manual) |
| `bot/reconciler.py` | 1467-1737 | Positions vs orders reconcile |
| `bot/scanner.py` | 2008-2156, 920-1000 | EW+SMC scan, signals |
| `bot/orchestrator.py` | 214-267, 621-720, 1395-1465 | Coordination, config, start/stop |
| `ew_smc_bot.py` (modified) | — | Re-export shim |

---

## Chunk 1: Foundation (state + package)

### Task 1: Create bot/ package and state.py

**Files:**
- Create: `ai-engine/src/services/bot/__init__.py`
- Create: `ai-engine/src/services/bot/state.py`
- Modify: `ai-engine/src/services/ew_smc_bot.py` (import from state.py)

**What to extract into `state.py`:**
- `BotMode` enum (lines 42-44)
- `BotConfig` dataclass (lines 48-98)
- `DEFAULT_CONFIG` (line 100)
- `TradeEntry` dataclass (lines 106-116)
- `ActiveTrade` dataclass (lines 119-162)
- `PendingOrder` dataclass (lines 165-184)
- `BotState` dataclass (lines 187-210)
- `STATE_FILE` constant (line 37)
- `save_state()` method → standalone function that takes state + path
- `load_state()` method → standalone function
- `_save_trade_to_db()` → standalone async function
- `_load_trades_from_db()` → standalone async function

- [ ] **Step 1: Create `bot/__init__.py`**

```python
"""Bot trading engine — modular architecture."""
```

- [ ] **Step 2: Create `bot/state.py` — extract all dataclasses**

Copy BotMode, BotConfig, DEFAULT_CONFIG, TradeEntry, ActiveTrade, PendingOrder, BotState from ew_smc_bot.py lines 37-210. Copy save_state (lines 343-430), load_state (lines 432-600), _save_trade_to_db (lines 270-297), _load_trades_from_db (lines 299-339) — convert from methods to standalone functions that accept state/config parameters.

- [ ] **Step 3: Update `ew_smc_bot.py` to import from state.py**

Replace the dataclass definitions in ew_smc_bot.py with:
```python
from src.services.bot.state import (
    BotMode, BotConfig, DEFAULT_CONFIG, TradeEntry, ActiveTrade,
    PendingOrder, BotState, STATE_FILE,
    save_bot_state, load_bot_state, save_trade_to_db, load_trades_from_db,
)
```

Keep the `EWSMCBot` class but have it call `save_bot_state(self.state, STATE_FILE)` instead of internal `self.save_state()`.

- [ ] **Step 4: Run tests**

```bash
cd ai-engine && python -m pytest tests/ --tb=short
```
Expected: 70/70 PASS

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/services/bot/
git add ai-engine/src/services/ew_smc_bot.py
git commit -m "refactor: extract state.py — dataclasses, save/load, DB persistence"
```

---

### Task 2: Extract notifier.py

**Files:**
- Create: `ai-engine/src/services/bot/notifier.py`
- Modify: `ai-engine/src/services/ew_smc_bot.py`

**What to extract:** All `send_alert(f"...")` blocks scattered across the file. Each becomes a named function.

- [ ] **Step 1: Create `bot/notifier.py` with all alert builders**

Extract every `await send_alert(...)` call into named functions:
```python
from src.services.telegram_notifier import send_alert
from src.config import settings

async def notify_new_trade(trade, setup, config, sl_tp_ok, actual_sl, actual_tp1, actual_tp2): ...
async def notify_manual_trade(trade, direction, amount_usdt, actual_price, sl_auto, tp_auto, config): ...
async def notify_close(trade, fill_price): ...
async def notify_partial_close(trade, direction, symbol, filled_qty, remaining_qty, percent): ...
async def notify_reanalysis(trade, tf, old_sl, new_sl, old_tp1, new_tp1, best, config, mark_price): ...
async def notify_adopted(symbol, direction, entry_price, pos_amt, config): ...
async def notify_sl_tp_placed(trade, symbol, position_qty, sl_source): ...
async def notify_trailing(trade, pnl_pct): ...
async def notify_orders_reset(positions_count, orders_placed): ...
```

- [ ] **Step 2: Update ew_smc_bot.py to call notifier functions**

Replace inline `await send_alert(f"...")` blocks with `await notify_new_trade(...)`, etc.

- [ ] **Step 3: Run tests**

```bash
cd ai-engine && python -m pytest tests/ --tb=short
```
Expected: 70/70 PASS

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/services/bot/notifier.py ai-engine/src/services/ew_smc_bot.py
git commit -m "refactor: extract notifier.py — all Telegram alert builders"
```

---

## Chunk 2: Order Management

### Task 3: Extract order_placer.py

**Files:**
- Create: `ai-engine/src/services/bot/order_placer.py`
- Modify: `ai-engine/src/services/ew_smc_bot.py`

**What to extract:**
- `_count_exchange_protection_orders()` (lines 268-300)
- `_cleanup_excess_orders()` (lines 302-347)
- `_get_symbol_lock()` (lines 262-266) + `_symbol_locks` dict
- `_replace_orders_for_trade()` (lines 1983-2010)
- `_place_sl_tp_order()` (lines 2012-2060)
- `_build_tp_plan()` (lines 1341-1366)

All these become methods on an `OrderPlacer` class that takes `trading_client` in constructor.

- [ ] **Step 1: Create `bot/order_placer.py`**

```python
class OrderPlacer:
    def __init__(self, trading_client):
        self._client = trading_client
        self._symbol_locks: dict[str, asyncio.Lock] = {}

    def _get_symbol_lock(self, symbol): ...
    async def count_exchange_protection_orders(self, symbol, position_side, hedge_mode): ...
    async def cleanup_excess_orders(self, symbol, position_side, sl_orders, tp_orders, expected_tp_count): ...
    async def replace_orders_for_trade(self, trade, position_qty, sl_side, pos_side, info, now): ...
    async def place_sl_tp_order(self, trade, label, qty, price, side, pos_side, info, is_sl, now): ...
    def build_tp_plan(self, trade, total_qty, info): ...
```

- [ ] **Step 2: Update ew_smc_bot.py**

Replace `self._count_exchange_protection_orders(...)` → `self._order_placer.count_exchange_protection_orders(...)` etc.
Add `self._order_placer = OrderPlacer(self._trading_client)` in `__init__`.

- [ ] **Step 3: Run tests**

```bash
cd ai-engine && python -m pytest tests/ --tb=short
```
Expected: 70/70 PASS

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/services/bot/order_placer.py ai-engine/src/services/ew_smc_bot.py
git commit -m "refactor: extract order_placer.py — SL/TP placement, TP plan, cleanup"
```

---

### Task 4: Extract position_manager.py

**Files:**
- Create: `ai-engine/src/services/bot/position_manager.py`
- Modify: `ai-engine/src/services/ew_smc_bot.py`

**What to extract:**
- `close_trade()` method (lines 3561-3646)
- `close_partial()` method (lines 3648-3710)
- `_calculate_pnl()` method (lines 3850-3860)
- `_update_portfolio()` method (lines 3862-3900)

- [ ] **Step 1: Create `bot/position_manager.py`**

```python
class PositionManager:
    def __init__(self, trading_client, order_placer, state, config):
        self._client = trading_client
        self._order_placer = order_placer
        self._state = state
        self._config = config

    async def close_trade(self, symbol, position_side=""): ...
    async def close_partial(self, symbol, percent, position_side=""): ...
    def calculate_pnl(self, trade): ...
    def update_portfolio(self, trade): ...
```

- [ ] **Step 2: Update ew_smc_bot.py**

Replace `self.close_trade(...)` → `self._position_manager.close_trade(...)` etc.

- [ ] **Step 3: Run tests**

```bash
cd ai-engine && python -m pytest tests/ --tb=short
```
Expected: 70/70 PASS

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/services/bot/position_manager.py ai-engine/src/services/ew_smc_bot.py
git commit -m "refactor: extract position_manager.py — close, partial, PnL"
```

---

## Chunk 3: Core Logic

### Task 5: Extract executor.py

**Files:**
- Create: `ai-engine/src/services/bot/executor.py`
- Modify: `ai-engine/src/services/ew_smc_bot.py`

**What to extract:**
- `_execute_trade()` (lines 2724-3200) — bot-generated trade
- `manual_open_trade()` (lines 3381-3500) — UI-generated trade
- `_add_to_position()` (lines ~3200-3380) — DCA logic
- `_is_top_volume_coin()` and volume cache logic

- [ ] **Step 1: Create `bot/executor.py`**

```python
class TradeExecutor:
    def __init__(self, trading_client, order_placer, state, config, notifier):
        ...

    async def execute_trade(self, setup, symbol, timeframe): ...
    async def manual_open_trade(self, symbol, direction, amount_usdt, ...): ...
    async def add_to_position(self, trade, setup, symbol, timeframe): ...
```

- [ ] **Step 2: Update ew_smc_bot.py**

- [ ] **Step 3: Run tests** → 70/70 PASS

- [ ] **Step 4: Commit**

```bash
git commit -m "refactor: extract executor.py — trade opening, manual trades, DCA"
```

---

### Task 6: Extract reconciler.py

**Files:**
- Create: `ai-engine/src/services/bot/reconciler.py`
- Modify: `ai-engine/src/services/ew_smc_bot.py`

**What to extract:**
- `_verify_sl_tp_loop()` (lines 1467-1737) — the entire reconcile loop
- `_reanalyze_position()` (lines ~1840-1940) — timeframe re-analysis

- [ ] **Step 1: Create `bot/reconciler.py`**

```python
class OrderReconciler:
    def __init__(self, trading_client, order_placer, state, config, notifier):
        ...

    async def reconcile_loop(self): ...
    async def reanalyze_position(self, trade, position_qty, sl_side, pos_side, info, now): ...
```

- [ ] **Step 2: Update ew_smc_bot.py**

Replace `self._verify_sl_tp_loop` → `self._reconciler.reconcile_loop`

- [ ] **Step 3: Run tests** → 70/70 PASS

- [ ] **Step 4: Commit**

```bash
git commit -m "refactor: extract reconciler.py — positions vs orders reconcile loop"
```

---

### Task 7: Extract scanner.py

**Files:**
- Create: `ai-engine/src/services/bot/scanner.py`
- Modify: `ai-engine/src/services/ew_smc_bot.py`

**What to extract:**
- `_scan_for_setups()` (lines 2008-2156)
- `_scan_loop()` (lines 1395-1460) — main scanning loop
- `_execute_approved_signals()` (lines 920-1000)
- `_resolve_best_pair()` (lines 2155-2200)
- `_is_top_volume_coin()` + volume cache
- `_check_open_positions()` (lines 3535-3700) — paper mode SL/TP checks
- `_check_pending_orders()` (lines ~3410-3530) — limit order fill detection

- [ ] **Step 1: Create `bot/scanner.py`**

```python
class SetupScanner:
    def __init__(self, executor, state, config, trading_client):
        ...

    async def scan_loop(self): ...
    async def scan_for_setups(self): ...
    async def execute_approved_signals(self): ...
    async def resolve_best_pair(self, symbol): ...
    async def check_pending_orders(self): ...
    async def check_open_positions(self): ...
```

- [ ] **Step 2: Update ew_smc_bot.py**

- [ ] **Step 3: Run tests** → 70/70 PASS

- [ ] **Step 4: Commit**

```bash
git commit -m "refactor: extract scanner.py — EW+SMC scanning, signal execution"
```

---

## Chunk 4: Orchestrator + Cleanup

### Task 8: Extract orchestrator.py and slim down ew_smc_bot.py

**Files:**
- Create: `ai-engine/src/services/bot/orchestrator.py`
- Modify: `ai-engine/src/services/ew_smc_bot.py` → re-export shim

**What goes to orchestrator.py:**
- `EWSMCBot.__init__()` — creates all sub-modules
- `start()` / `stop()` — starts all loops
- `_fetch_wallet()` — wallet cache management
- `_sync_binance_positions()` — startup sync
- `_reset_all_orders()` — startup order reset
- `_hedge_loop()` — hedge agent loop
- `_check_daily_reset()` / `_check_monthly_reset()` / `_check_kill_switch()`
- Public API functions: `start_bot()`, `stop_bot()`, `bot_status()`, etc.
- `_bot_instance` global

- [ ] **Step 1: Create `bot/orchestrator.py`**

The `BotOrchestrator` class (renamed from `EWSMCBot`) instantiates:
```python
class BotOrchestrator:
    def __init__(self, config=None):
        self.config = config or DEFAULT_CONFIG
        self.state = BotState()
        self._trading_client = None
        self._order_placer = None
        self._reconciler = None
        self._executor = None
        self._scanner = None
        self._position_manager = None
        self._notifier = BotNotifier()
        ...

    async def start(self, portfolio_usdt=10000.0):
        # Initialize trading client
        # Create sub-modules with dependency injection
        self._order_placer = OrderPlacer(self._trading_client)
        self._executor = TradeExecutor(self._trading_client, self._order_placer, self.state, self.config, self._notifier)
        self._reconciler = OrderReconciler(self._trading_client, self._order_placer, self.state, self.config, self._notifier)
        self._position_manager = PositionManager(self._trading_client, self._order_placer, self.state, self.config)
        self._scanner = SetupScanner(self._executor, self.state, self.config, self._trading_client)
        ...
```

- [ ] **Step 2: Convert `ew_smc_bot.py` to re-export shim**

```python
"""Backward compatibility — re-exports from bot/ package.

78 existing imports across 7 files continue to work.
"""
from src.services.bot.state import (
    BotMode, BotConfig, DEFAULT_CONFIG, BotState,
    ActiveTrade, TradeEntry, PendingOrder, STATE_FILE,
)
from src.services.bot.orchestrator import (
    BotOrchestrator as EWSMCBot,
    _bot_instance, bot_instance,
    start_bot, stop_bot, bot_status, bot_trades, bot_config,
    update_bot_config, bot_close_all,
)
```

- [ ] **Step 3: Run tests** → 70/70 PASS

- [ ] **Step 4: Commit**

```bash
git commit -m "refactor: extract orchestrator.py, convert ew_smc_bot.py to re-export shim"
```

---

### Task 9: Disable trade_execution.py duplicate path

**Files:**
- Modify: `ai-engine/src/main.py` — remove trade_execution initialization
- Modify: `ai-engine/src/api/endpoints/execution.py` — read from bot state
- Modify: `ai-engine/src/services/trade_execution.py` — add deprecation notice

- [ ] **Step 1: Update main.py**

Remove or comment out the `TradeExecutionService` initialization.

- [ ] **Step 2: Update execution.py endpoint**

`GET /positions/open` reads from `_bot_instance.state.active_trades` instead of `trade_execution_service._tracker`.

- [ ] **Step 3: Add deprecation to trade_execution.py**

```python
"""DEPRECATED — Use bot/executor.py instead.
This file is kept for reference only. Signal execution now routes through BotOrchestrator.
"""
```

- [ ] **Step 4: Run tests** → 70/70 PASS

- [ ] **Step 5: Commit**

```bash
git commit -m "refactor: disable trade_execution.py duplicate order path"
```

---

### Task 10: Update bot/__init__.py with clean public API

**Files:**
- Modify: `ai-engine/src/services/bot/__init__.py`

- [ ] **Step 1: Define clean public API**

```python
"""Bot trading engine — modular architecture.

Public API:
    from src.services.bot import start_bot, stop_bot, bot_status, get_bot
"""
from src.services.bot.state import (
    BotMode, BotConfig, BotState, ActiveTrade, TradeEntry, PendingOrder,
)
from src.services.bot.orchestrator import (
    BotOrchestrator, start_bot, stop_bot, bot_status, bot_trades,
    bot_config, update_bot_config, bot_close_all, _bot_instance,
)

__all__ = [
    "BotOrchestrator", "BotMode", "BotConfig", "BotState",
    "ActiveTrade", "TradeEntry", "PendingOrder",
    "start_bot", "stop_bot", "bot_status", "bot_trades",
    "bot_config", "update_bot_config", "bot_close_all",
]
```

- [ ] **Step 2: Run ALL tests**

```bash
cd ai-engine && python -m pytest tests/ -v --tb=short
```
Expected: 70/70 PASS

- [ ] **Step 3: Final commit**

```bash
git commit -m "refactor: complete bot modular refactor — 8 modules, single responsibility"
```

---

## Verification

After all tasks:

1. **Test suite:** `python -m pytest tests/ -v` → 70/70 PASS
2. **Syntax check:** `python -m py_compile` on all 8 new files + shim
3. **Import check:** `python -c "from src.services.ew_smc_bot import EWSMCBot, start_bot, _bot_instance, BotConfig, ActiveTrade"` → no errors
4. **Line count comparison:**
   - Before: `ew_smc_bot.py` = 4500 lines
   - After: 8 files × ~250 avg = ~2000 lines + shim (~20 lines)
   - Reduction: ~55% less per-file complexity
5. **Deploy:** `railway up` → verify clean logs, no import errors
6. **Manual check:** Start bot from UI, verify positions load, orders reconcile
