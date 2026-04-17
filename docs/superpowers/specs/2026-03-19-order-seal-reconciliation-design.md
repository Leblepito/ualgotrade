# Order Seal & Reconciliation — Immutable Signal Orders with Parallel Agent Team

**Date:** 2026-03-19
**Status:** Approved (Rev 2 — all critical review issues resolved)
**Author:** Claude + User consensus

---

## Problem

Current system allows TP1/TP2/SL orders to be replaced after placement via `replace_orders_for_trade()`. When multiple bots run in parallel, the same position can receive duplicate or conflicting orders. There is no mechanism to "lock" orders once consensus is reached.

## Solution

Three interconnected components:

1. **Order Seal** — immutable lock on orders after placement
2. **Reconciliation Service** — independent 30s cycle monitoring exchange vs DB consistency (replaces existing OrderReconciler for sealed trades)
3. **Parallel Signal Agent Team** — restructured consensus pipeline with sub-agents

---

## 1. Order Seal (Emir Mühürleme)

### Database Schema

```sql
-- New migration: 044_order_seal.sql

CREATE TABLE IF NOT EXISTS order_seal (
    id BIGSERIAL PRIMARY KEY,
    trade_id TEXT NOT NULL UNIQUE REFERENCES bot_trade(trade_id),
    symbol TEXT NOT NULL,
    position_side TEXT NOT NULL DEFAULT 'BOTH',  -- LONG, SHORT, or BOTH (one-way mode)
    sealed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sealed_by TEXT NOT NULL DEFAULT 'consensus'
        CHECK (sealed_by IN ('consensus', 'manual', 'reconciliation')),
    entry_price NUMERIC(20,8) NOT NULL,
    stop_loss NUMERIC(20,8) NOT NULL,
    take_profit_1 NUMERIC(20,8) NOT NULL,
    take_profit_2 NUMERIC(20,8) NOT NULL,
    sl_order_id TEXT,
    tp1_order_id TEXT,
    tp2_order_id TEXT,
    sl_quantity NUMERIC(20,8) NOT NULL,
    tp1_quantity NUMERIC(20,8) NOT NULL,
    tp2_quantity NUMERIC(20,8) NOT NULL,
    tp1_filled BOOLEAN NOT NULL DEFAULT FALSE,
    tp2_filled BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Atomic uniqueness: only ONE active seal per symbol+position_side at a time
CREATE UNIQUE INDEX idx_order_seal_symbol_side_active
    ON order_seal(symbol, position_side) WHERE is_active = TRUE;

CREATE INDEX idx_order_seal_trade_id ON order_seal(trade_id);

CREATE TABLE IF NOT EXISTS reconciliation_log (
    id BIGSERIAL PRIMARY KEY,
    seal_id BIGINT NOT NULL REFERENCES order_seal(id),
    action TEXT NOT NULL,
    details JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reconciliation_log_seal ON reconciliation_log(seal_id);
CREATE INDEX idx_reconciliation_log_created ON reconciliation_log(created_at);

-- Retention: auto-delete logs older than 90 days (run via pg_cron or app-level cron)
-- DELETE FROM reconciliation_log WHERE created_at < NOW() - INTERVAL '90 days';
```

**Key schema fixes (from review):**
- `UNIQUE INDEX ON (symbol, position_side) WHERE is_active = TRUE` — prevents race condition where two concurrent cycles both pass `can_place_orders()` (C-3)
- `position_side` column — prevents hedge mode conflict where LONG seal cancels SHORT orders (W-4)
- `tp1_filled` / `tp2_filled` flags — tracks partial fills so SL quantity adjusts correctly (W-1)
- `CHECK` constraint on `sealed_by` — prevents invalid seal sources (S-4)

### OrderSealGuard

```python
class OrderSealGuard:
    async def can_place_orders(self, symbol: str, position_side: str = "BOTH") -> bool:
        """Check if symbol+side has an active seal — if yes, block new orders."""
        existing = await db.get_active_seal_by_symbol_side(symbol, position_side)
        return existing is None

    async def can_modify_orders(self, trade_id: str) -> bool:
        """Always returns False for sealed trades."""
        seal = await db.get_seal_by_trade(trade_id)
        if seal and seal.is_active:
            return False
        return True
```

### OrderSealService

```python
class OrderSealService:
    async def seal(self, trade_id, symbol, position_side, entry_price,
                   stop_loss, tp1, tp2,
                   sl_order_id, tp1_order_id, tp2_order_id,
                   actual_sl_qty, actual_tp1_qty, actual_tp2_qty) -> OrderSeal:
        """Create immutable seal record after orders are placed.

        IMPORTANT: Quantities must come from actual exchange order responses,
        NOT from pre-rounded signal quantities. This prevents reconciler
        quantity mismatch loops (C-4 fix).
        """
        seal = OrderSeal(
            trade_id=trade_id, symbol=symbol,
            position_side=position_side,
            entry_price=entry_price, stop_loss=stop_loss,
            take_profit_1=tp1, take_profit_2=tp2,
            sl_order_id=sl_order_id, tp1_order_id=tp1_order_id,
            tp2_order_id=tp2_order_id,
            sl_quantity=actual_sl_qty,
            tp1_quantity=actual_tp1_qty,
            tp2_quantity=actual_tp2_qty,
            sealed_by="consensus"
        )
        await db.insert_seal(seal)  # UNIQUE constraint enforces atomicity
        await bus.publish("order.sealed", seal)
        return seal

    async def mark_tp_filled(self, trade_id: str, tp_number: int, remaining_qty: float):
        """Called when TP1 or TP2 fills. Updates seal and adjusts SL quantity."""
        seal = await db.get_seal_by_trade(trade_id)
        if not seal or not seal.is_active:
            return
        if tp_number == 1:
            seal.tp1_filled = True
            seal.tp1_order_id = "FILLED"
            seal.sl_quantity = remaining_qty  # SL now covers only remaining position
        elif tp_number == 2:
            seal.tp2_filled = True
            seal.tp2_order_id = "FILLED"
            seal.sl_quantity = remaining_qty
        await db.update_seal(seal)

    async def deactivate(self, trade_id: str):
        """Called when position is fully closed."""
        await db.deactivate_seal(trade_id)
```

### Integration with existing OrderPlacer

`replace_orders_for_trade()` gets a seal guard that **routes to ReconciliationService** instead of silently returning:

```python
async def replace_orders_for_trade(self, trade, ...):
    if not await self.seal_guard.can_modify_orders(trade.trade_id):
        # C-1 FIX: Don't silently return — route to reconciliation
        logger.info(f"SEALED: {trade.trade_id} — delegating to ReconciliationService")
        await self.reconciliation_service.reconcile_single(trade.trade_id)
        return
    # ... existing logic (only runs for non-sealed trades)
```

---

## 2. Existing OrderReconciler Deprecation Plan

**Critical fix for C-1:** The existing `OrderReconciler` (15s loop in `reconciler.py`) conflicts with the new seal system.

### Strategy: Conditional routing

The existing `OrderReconciler` is NOT deleted. Instead, it checks for seals before acting:

```python
# In existing OrderReconciler._reconcile_trade()
async def _reconcile_trade(self, trade):
    seal = await db.get_seal_by_trade(trade.trade_id)
    if seal and seal.is_active:
        # SEALED TRADE: skip all reconciler logic for this trade
        # ReconciliationService (new, 30s) handles sealed trades exclusively
        return

    # NON-SEALED TRADE: existing logic runs as before
    # (for backwards compatibility with trades opened before seal system)
    ...
```

### Responsibility split

| Trade type | Reconciler | Responsibility |
|------------|-----------|----------------|
| Sealed (new system) | `ReconciliationService` (30s) | Sealed-value only fixes |
| Non-sealed (legacy) | `OrderReconciler` (15s) | Full existing logic |

This ensures zero downtime during migration. Legacy trades continue working.

---

## 3. Reconciliation Service

### Purpose

Independent service running every 30 seconds. Compares exchange open orders with sealed DB state. Fixes system-level issues only — never recalculates prices.

### Actions

| Condition | Action | Log |
|-----------|--------|-----|
| Sealed SL missing on exchange | Re-place with sealed price/qty | MISSING_ORDER_PLACED |
| Sealed TP1 missing (not FILLED) | Re-place with sealed price/qty | MISSING_ORDER_PLACED |
| Sealed TP2 missing (not FILLED) | Re-place with sealed price/qty | MISSING_ORDER_PLACED |
| Extra orders on exchange (no seal match, same position_side) | Cancel | EXCESS_ORDER_CANCELLED |
| Order quantity mismatch | Cancel + re-place correct qty | QUANTITY_FIXED |
| Position closed but orders remain | Cancel all + deactivate seal | POSITION_CLOSED |

### Implementation

```python
class ReconciliationService:
    INTERVAL = 30  # seconds

    async def start(self):
        """Startup: immediately reconcile all active seals, then loop."""
        logger.info("ReconciliationService starting — running initial recovery cycle")
        await self.run_cycle()  # W-5 FIX: startup recovery
        while True:
            try:
                await asyncio.sleep(self.INTERVAL)
                await self.run_cycle()
            except Exception as e:
                logger.error(f"Reconciliation cycle failed: {e}")
                await bus.publish("reconciliation.error", {"error": str(e)})

    async def run_cycle(self):
        active_seals = await db.get_active_seals()
        stats = {"checked": 0, "fixes": 0}
        for seal in active_seals:
            async with self.order_placer.get_symbol_lock(seal.symbol):
                exchange_orders = await client.get_open_orders(seal.symbol)
                position = await client.get_position(seal.symbol)

                if not position or position.quantity == 0:
                    await self._cleanup_closed(seal, exchange_orders)
                    stats["fixes"] += 1
                    continue

                fixes = await self._reconcile_orders(seal, exchange_orders)
                stats["fixes"] += fixes
                stats["checked"] += 1

        await bus.publish("reconciliation.cycle_complete", stats)

    async def reconcile_single(self, trade_id: str):
        """Called by OrderPlacer when sealed trade needs reconciliation (C-1 fix)."""
        seal = await db.get_seal_by_trade(trade_id)
        if not seal or not seal.is_active:
            return
        async with self.order_placer.get_symbol_lock(seal.symbol):
            exchange_orders = await client.get_open_orders(seal.symbol)
            await self._reconcile_orders(seal, exchange_orders)

    async def _reconcile_orders(self, seal, exchange_orders) -> int:
        """Returns number of fixes applied."""
        fixes = 0

        # W-4 FIX: Filter by position_side to avoid cross-hedge cancellation
        side_orders = [
            o for o in exchange_orders
            if self._matches_position_side(o, seal.position_side)
        ]

        exchange_map = self._categorize(side_orders, seal)

        for purpose, sealed_price, sealed_qty, sealed_oid in [
            ("STOP_LOSS", seal.stop_loss, seal.sl_quantity, seal.sl_order_id),
            ("TAKE_PROFIT_1", seal.take_profit_1, seal.tp1_quantity, seal.tp1_order_id),
            ("TAKE_PROFIT_2", seal.take_profit_2, seal.tp2_quantity, seal.tp2_order_id),
        ]:
            if sealed_oid == "FILLED":
                continue

            exchange_order = exchange_map.get(purpose)
            if not exchange_order:
                new_oid = await self._place_order(seal, purpose, sealed_price, sealed_qty)
                await self._update_seal_oid(seal, purpose, new_oid)
                await self._log(seal.id, "MISSING_ORDER_PLACED", {
                    "purpose": purpose, "price": str(sealed_price), "new_order_id": new_oid
                })
                fixes += 1
            elif abs(float(exchange_order.quantity) - float(sealed_qty)) > 0.0001:
                await client.cancel_order(seal.symbol, exchange_order.order_id)
                new_oid = await self._place_order(seal, purpose, sealed_price, sealed_qty)
                await self._update_seal_oid(seal, purpose, new_oid)
                await self._log(seal.id, "QUANTITY_FIXED", {
                    "purpose": purpose, "old_qty": str(exchange_order.quantity),
                    "correct_qty": str(sealed_qty)
                })
                fixes += 1

        # Excess orders (only same position_side)
        seal_oids = {seal.sl_order_id, seal.tp1_order_id, seal.tp2_order_id}
        for order in side_orders:
            if str(order.order_id) not in seal_oids:
                await client.cancel_order(seal.symbol, order.order_id)
                await self._log(seal.id, "EXCESS_ORDER_CANCELLED", {
                    "order_id": str(order.order_id), "type": order.type
                })
                fixes += 1

        return fixes

    def _categorize(self, exchange_orders, seal) -> dict:
        """W-3 FIX: Map exchange orders to purpose using seal order IDs.

        Primary: match by order_id stored in seal.
        Fallback: match by order type (STOP_MARKET → SL, TAKE_PROFIT_MARKET → TP)
        and price proximity to sealed price.
        """
        result = {}
        oid_map = {
            seal.sl_order_id: "STOP_LOSS",
            seal.tp1_order_id: "TAKE_PROFIT_1",
            seal.tp2_order_id: "TAKE_PROFIT_2",
        }

        # Pass 1: exact order_id match
        unmatched = []
        for order in exchange_orders:
            purpose = oid_map.get(str(order.order_id))
            if purpose:
                result[purpose] = order
            else:
                unmatched.append(order)

        # Pass 2: type + price proximity fallback (for orders re-placed by exchange)
        for order in unmatched:
            if order.type in ("STOP_MARKET", "STOP") and "STOP_LOSS" not in result:
                if abs(float(order.stop_price) - float(seal.stop_loss)) < 0.01:
                    result["STOP_LOSS"] = order
            elif order.type in ("TAKE_PROFIT_MARKET", "TAKE_PROFIT"):
                if "TAKE_PROFIT_1" not in result:
                    if abs(float(order.stop_price) - float(seal.take_profit_1)) < 0.01:
                        result["TAKE_PROFIT_1"] = order
                elif "TAKE_PROFIT_2" not in result:
                    if abs(float(order.stop_price) - float(seal.take_profit_2)) < 0.01:
                        result["TAKE_PROFIT_2"] = order

        return result

    def _matches_position_side(self, order, seal_position_side: str) -> bool:
        """W-4 FIX: Filter orders by position side for hedge mode."""
        if seal_position_side == "BOTH":
            return True  # One-way mode: all orders belong to us
        return getattr(order, 'positionSide', 'BOTH') == seal_position_side

    async def _cleanup_closed(self, seal, exchange_orders):
        # Filter by position_side before cancelling
        side_orders = [
            o for o in exchange_orders
            if self._matches_position_side(o, seal.position_side)
        ]
        for order in side_orders:
            await client.cancel_order(seal.symbol, order.order_id)
        await self.seal_service.deactivate(seal.trade_id)
        await self._log(seal.id, "POSITION_CLOSED", {
            "remaining_orders_cancelled": len(side_orders)
        })
```

---

## 4. Parallel Signal Agent Team

### SignalTeamCoordinator

Replaces current sequential orchestrator with parallel execution.

```python
class SignalTeamCoordinator:
    def __init__(self, technical, alpha, risk, consensus,
                 seal_guard, seal_service, execution, order_placer):
        self.technical = technical
        self.alpha = alpha
        self.risk = risk
        self.consensus = consensus
        self.seal_guard = seal_guard
        self.seal_service = seal_service
        self.execution = execution
        self.order_placer = order_placer

    async def run_cycle(self, symbol: str, candles: list, position_side: str = "BOTH"):
        # STEP 1: Seal guard — skip if already sealed
        if not await self.seal_guard.can_place_orders(symbol, position_side):
            logger.info(f"SEALED: {symbol}/{position_side} already has active position, skipping")
            return None

        # STEP 2: Run all agents in PARALLEL (each can spawn sub-agents)
        results_raw = await asyncio.gather(
            self.technical.analyze(symbol, candles),
            self.alpha.analyze(symbol),
            self.risk.evaluate(symbol),
            return_exceptions=True
        )

        # STEP 3: Handle agent failures (S-3 FIX: alert on all-failure)
        results = self._handle_failures(*results_raw)
        if not results:
            logger.error(f"ALL_AGENTS_FAILED: {symbol} — no analysis available")
            await bus.publish("signal.all_agents_failed", {
                "symbol": symbol,
                "errors": [str(r) for r in results_raw if isinstance(r, Exception)]
            })
            return None

        # STEP 4: Build signal + consensus vote
        signal = self._build_signal(symbol, results)
        consensus = await self.consensus.vote(signal, results)

        if not consensus.approved:
            logger.info(f"REJECTED: {symbol} consensus={consensus.weighted_confidence:.2f}")
            return consensus

        # STEP 5: Execute trade + seal ATOMICALLY under symbol lock (C-3 FIX)
        async with self.order_placer.get_symbol_lock(symbol):
            # Double-check seal after acquiring lock
            if not await self.seal_guard.can_place_orders(symbol, position_side):
                logger.info(f"SEALED: {symbol} sealed by concurrent cycle, skipping")
                return consensus

            trade = await self.execution.execute(signal)
            if trade and trade.status == "open":
                # C-4 FIX: Use actual quantities from exchange order responses
                await self.seal_service.seal(
                    trade_id=trade.trade_id,
                    symbol=symbol,
                    position_side=position_side,
                    entry_price=trade.entry_price,
                    stop_loss=signal.stop_loss,
                    tp1=signal.take_profit,
                    tp2=signal.tp2,
                    sl_order_id=trade.sl_order_id,
                    tp1_order_id=trade.tp1_order_id,
                    tp2_order_id=trade.tp2_order_id,
                    actual_sl_qty=trade.actual_sl_quantity,
                    actual_tp1_qty=trade.actual_tp1_quantity,
                    actual_tp2_qty=trade.actual_tp2_quantity,
                )

        return consensus

    def _handle_failures(self, tech, alpha, risk):
        """Gracefully handle agent failures. Minimum 2 of 3 must succeed."""
        successful = {}
        for name, result in [("technical", tech), ("alpha", alpha), ("risk", risk)]:
            if isinstance(result, Exception):
                logger.warning(f"Agent {name} failed: {result}")
            else:
                successful[name] = result

        if len(successful) < 2:
            return None  # Not enough agents for consensus

        # If risk failed, default to cautious (reject-leaning) risk assessment
        if "risk" not in successful:
            successful["risk"] = RiskResult(vote="reject", confidence=0.3, reason="agent_failure_fallback")

        return successful
```

### Round Pipeline Mode Fix (C-2)

The existing `_run_round_pipeline` in `orchestrator.py` must route through `SignalTeamCoordinator`:

```python
# In orchestrator.py
async def _run_round_pipeline(self, symbol, candles):
    # C-2 FIX: Round mode now delegates to SignalTeamCoordinator
    # instead of bypassing seal guard
    return await self.signal_team.run_cycle(symbol, candles)
```

### Sub-agent pattern per agent

Each agent decomposes work into sub-agents running in parallel:

```python
class TechnicalAnalystAgent:
    async def analyze(self, symbol, candles):
        indicators, patterns = await asyncio.gather(
            self._indicator_runner(candles),   # RSI, BB, SMC, FVG, Breaker
            self._pattern_detector(candles),   # Elliott Wave, S/R levels
        )
        return self._synthesize(indicators, patterns)

class AlphaScoutAgent:
    async def analyze(self, symbol):
        sentiment, regime = await asyncio.gather(
            self._sentiment_scraper(symbol),    # RSS + NLP
            self._regime_classifier(symbol),    # Market regime
        )
        return self._synthesize(sentiment, regime)

class RiskSentinelAgent:
    async def evaluate(self, symbol):
        portfolio_risk = await self._portfolio_risk_calculator(symbol)
        return self._assess(portfolio_risk)
```

---

## 5. TradeExecutionService Integration

The execution service must return actual exchange quantities for seal creation:

```python
# In trade_execution.py — _on_signal_approved()
async def execute(self, signal) -> TradeResult:
    # W-2 FIX: Hold symbol lock during entire multi-step placement
    async with self.order_placer.get_symbol_lock(signal.symbol):
        # 1. Place entry
        entry = await self.order_manager.place_entry_order(...)

        # 2. Verify position
        if not await self._verify_position(signal.symbol):
            return None

        # 3. Place SL + TP with actual quantities from exchange
        sl_result = await self.order_manager.place_stop_loss(...)
        tp1_result = await self.order_manager.place_take_profit_1(...)
        tp2_result = await self.order_manager.place_take_profit_2(...)

        return TradeResult(
            trade_id=trade.trade_id,
            status="open",
            entry_price=entry.avg_price,
            sl_order_id=sl_result.order_id,
            tp1_order_id=tp1_result.order_id,
            tp2_order_id=tp2_result.order_id,
            # C-4 FIX: actual quantities from exchange responses
            actual_sl_quantity=sl_result.quantity,
            actual_tp1_quantity=tp1_result.quantity,
            actual_tp2_quantity=tp2_result.quantity,
        )
```

---

## 6. Startup Recovery (W-5 Fix)

When ai-engine restarts with active seals in DB:

```python
# In app startup (main.py or service initialization)
async def startup():
    # 1. ReconciliationService runs immediate recovery cycle
    await reconciliation_service.run_cycle()

    # 2. Check for orphan positions (position on exchange, no seal in DB)
    positions = await client.get_all_positions()
    for pos in positions:
        if pos.quantity != 0:
            seal = await db.get_active_seal_by_symbol_side(pos.symbol, pos.position_side)
            if not seal:
                logger.warning(
                    f"ORPHAN_POSITION: {pos.symbol}/{pos.position_side} "
                    f"has no seal — existing OrderReconciler will handle"
                )

    # 3. Start reconciliation loop
    asyncio.create_task(reconciliation_service.start())
```

---

## 7. File Changes Summary

### Modified files (ai-engine/)
- `src/agents/orchestrator.py` → delegates to SignalTeamCoordinator, round pipeline fix (C-2)
- `src/services/trade_execution.py` → returns actual exchange quantities, holds symbol lock (W-2)
- `src/services/bot/order_placer.py` → seal guard routes to ReconciliationService (C-1)
- `src/services/bot/reconciler.py` → skips sealed trades, delegates to new service (C-1)
- `src/agents/technical_analyst.py` → sub-agent pattern (indicator_runner + pattern_detector)
- `src/agents/alpha_scout.py` → sub-agent pattern (sentiment_scraper + regime_classifier)
- `src/agents/risk_sentinel.py` → sub-agent pattern (portfolio_risk_calculator)
- `src/models/signal.py` → add OrderSeal, ReconciliationLog, TradeResult models

### New files
- `ai-engine/src/services/order_seal.py` — OrderSealService + OrderSealGuard
- `ai-engine/src/services/reconciliation.py` — ReconciliationService
- `ai-engine/src/agents/signal_team.py` — SignalTeamCoordinator
- `database/postgres/044_order_seal.sql` — DB migration

### Protected (no changes)
- `backend/**` — production backend untouched
- `ai-engine/src/services/order_manager.py` — existing DB persistence intact
- `ai-engine/src/services/bot/binance_ws.py` — WebSocket layer intact

---

## 8. Testing Strategy

- **Unit tests:** OrderSealGuard (block/allow), ReconciliationService (each action), _categorize() mapping
- **Integration tests:** Full cycle: signal → consensus → orders → seal → reconciliation detects missing order → re-places
- **Property tests:** Seal immutability — no code path can modify sealed prices
- **Edge cases:**
  - Concurrent seals on same symbol (UNIQUE constraint blocks second)
  - Partial fills (TP1 hit → SL quantity adjustment)
  - Exchange timeout during reconciliation
  - Hedge mode: LONG+SHORT on same symbol with separate seals
  - Process restart with active seals (startup recovery)
  - All agents fail (minimum 2/3 required)
  - Round pipeline mode uses seal guard

---

## 9. Review Issues Resolution Log

| ID | Severity | Fix |
|----|----------|-----|
| C-1 | CRITICAL | OrderPlacer routes sealed trades to ReconciliationService; existing reconciler skips sealed trades |
| C-2 | CRITICAL | Round pipeline delegates to SignalTeamCoordinator |
| C-3 | CRITICAL | UNIQUE constraint on (symbol, position_side) WHERE active + symbol lock wraps execute+seal |
| C-4 | CRITICAL | Seal quantities come from actual exchange order responses, not pre-rounded values |
| W-1 | WARNING | tp1_filled/tp2_filled flags + mark_tp_filled() updates SL quantity |
| W-2 | WARNING | TradeExecutionService holds symbol lock during multi-step placement |
| W-3 | WARNING | _categorize() fully defined with order_id match + price proximity fallback |
| W-4 | WARNING | position_side stored in seal; exchange orders filtered by side before processing |
| W-5 | WARNING | Startup recovery cycle + orphan position detection documented |
| S-1 | SUGGESTION | Acknowledged — will verify migration number at implementation time |
| S-2 | SUGGESTION | 90-day retention policy documented in schema |
| S-3 | SUGGESTION | All-agent-failure emits event + requires minimum 2/3 agents |
| S-4 | SUGGESTION | CHECK constraint added to sealed_by |
