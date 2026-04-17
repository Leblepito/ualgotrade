# Defensive Hedge System Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix and enhance the EW+SMC bot's defensive hedge system so it can automatically open counter-positions, safely cancel orders per-positionSide, sync SL/TP after reduces, and manage hedge lifecycle without order conflicts.

**Architecture:** All changes live inside `ai-engine/`. The `HedgeAgent` produces signals, `_hedge_loop` executes them (reduce, reduce_all, or open counter-position), and `_verify_sl_tp_loop` manages order lifecycle. A per-symbol `asyncio.Lock` prevents concurrent order operations. `live_pos_map` is re-keyed by `(symbol, positionSide)` to support two positions on the same symbol.

**Tech Stack:** Python 3.12, FastAPI, asyncio, httpx (Binance API), CCXT

**Spec:** `docs/superpowers/specs/2026-03-15-defensive-hedge-system-design.md`

**Implementation Order:** Task 1 → Task 2 → Task 3 → Task 4 → Task 5 → Task 6 → Task 7 (strict ordering — each task depends on prior)

---

## Chunk 1: Foundation (Tasks 1-3)

### Task 1: Add hedge fields to ActiveTrade and BotConfig

**Files:**
- Modify: `ai-engine/src/services/ew_smc_bot.py:74` (BotConfig)
- Modify: `ai-engine/src/services/ew_smc_bot.py:112-151` (ActiveTrade)

- [ ] **Step 1: Add hedge config fields to BotConfig**

In `ai-engine/src/services/ew_smc_bot.py`, after line 74 (`hedge_mode: bool = False`), add:

```python
    # Hedge defense config
    max_hedge_positions: int = 3          # Max simultaneous hedge positions
    hedge_sl_pct: float = 3.0            # Hedge position SL (±% from entry)
    hedge_tp_pct: float = 2.0            # Hedge position TP (±% from entry)
    hedge_cooldown_seconds: int = 300    # Cooldown between hedges on same symbol (5min)
```

- [ ] **Step 2: Add hedge fields to ActiveTrade**

In `ai-engine/src/services/ew_smc_bot.py`, after line 151 (`_tp_last_placed: float = 0.0`), add:

```python
    # Hedge defense fields
    _is_hedge: bool = False              # True if this is a hedge counter-position
    _hedge_parent_id: str = ""           # Parent trade's trade_id (if hedge)
```

- [ ] **Step 3: Add `_symbol_locks` and `_last_hedge_time` to EWSMCBot.__init__**

Find `self._hedge_agent = HedgeAgent()` in `__init__` and add after it:

```python
        self._symbol_locks: dict[str, asyncio.Lock] = {}
        self._last_hedge_time: dict[str, float] = {}
```

- [ ] **Step 4: Add `_get_symbol_lock` method**

Add this method to the `EWSMCBot` class (near `_hedge_agent` initialization area):

```python
    def _get_symbol_lock(self, symbol: str) -> asyncio.Lock:
        """Get or create a per-symbol asyncio.Lock for order operations."""
        if symbol not in self._symbol_locks:
            self._symbol_locks[symbol] = asyncio.Lock()
        return self._symbol_locks[symbol]
```

- [ ] **Step 5: Add hedge config fields to the patchable set**

In `_update_config` method (~line 696), add the new fields to the patchable set:

```python
            "max_hedge_positions", "hedge_sl_pct", "hedge_tp_pct", "hedge_cooldown_seconds",
```

- [ ] **Step 6: Add hedge config to status dict**

In the `status` property (search for `"hedge_mode": self.config.hedge_mode`), add after it:

```python
                    "max_hedge_positions": self.config.max_hedge_positions,
                    "hedge_sl_pct": self.config.hedge_sl_pct,
                    "hedge_tp_pct": self.config.hedge_tp_pct,
```

- [ ] **Step 7: Commit**

```bash
git add ai-engine/src/services/ew_smc_bot.py
git commit -m "feat(hedge): add hedge defense fields to ActiveTrade and BotConfig"
```

---

### Task 2: Fix `live_pos_map` for hedge mode (Module 0)

**Files:**
- Modify: `ai-engine/src/services/ew_smc_bot.py:1293-1490` (_verify_sl_tp_loop)

- [ ] **Step 1: Change live_pos_map key to (symbol, positionSide) tuple**

In `_verify_sl_tp_loop` (~line 1295-1298), replace:

```python
                live_pos_map: dict[str, dict] = {}
                for p in (live_positions or []):
                    live_pos_map[p["symbol"]] = p
                live_symbols = set(live_pos_map.keys())
```

with:

```python
                live_pos_map: dict[tuple[str, str], dict] = {}
                for p in (live_positions or []):
                    pos_side_key = p.get("position_side", p.get("positionSide", ""))
                    live_pos_map[(p["symbol"], pos_side_key)] = p
                live_symbols = {k[0] for k in live_pos_map.keys()}
```

- [ ] **Step 2: Update stale detection to be positionSide-aware**

Replace the stale detection block (~line 1300-1306):

```python
                # ── 1. Remove stale trades (no Binance position) ──────
                stale = [t for t in self.state.active_trades if t.symbol not in live_symbols]
```

with:

```python
                # ── 1. Remove stale trades (no Binance position) ──────
                stale = []
                for t in self.state.active_trades:
                    if t.status == "pending_hedge":
                        continue  # Sentinel — skip stale check
                    if self.config.hedge_mode:
                        key = (t.symbol, t.position_side) if t.position_side else (t.symbol, "")
                        if key not in live_pos_map and (t.symbol, "BOTH") not in live_pos_map:
                            stale.append(t)
                    else:
                        if t.symbol not in live_symbols:
                            stale.append(t)
```

- [ ] **Step 3: Add hedge lifecycle cleanup to stale removal**

Replace the stale removal loop (~line 1302-1306):

```python
                if stale:
                    for s in stale:
                        self.state.active_trades.remove(s)
                        logger.info("[verify] Removed %s (no Binance position)", s.symbol)
                    self.save_state()
```

with:

```python
                if stale:
                    for s in stale:
                        self.state.active_trades.remove(s)
                        if s._is_hedge:
                            logger.info("[verify] Hedge closed %s (no exchange position)", s.symbol)
                            try:
                                await send_alert(
                                    f"⚠️ <b>HEDGE CLOSED: {s.symbol}</b>\n"
                                    f"Hedge position no longer exists on exchange (SL/TP hit or liquidated)"
                                )
                            except Exception:
                                pass
                        else:
                            logger.info("[verify] Removed %s (no Binance position)", s.symbol)
                            # Close hedge children when parent trade closes
                            hedge_children = [
                                t for t in self.state.active_trades
                                if t._hedge_parent_id == s.trade_id and t.status == "open"
                            ]
                            for child in hedge_children:
                                try:
                                    close_side = "SELL" if child.direction == "LONG" else "BUY"
                                    pos_side = child.position_side or None
                                    info = await self._trading_client.get_exchange_info(child.symbol)
                                    qty = self._trading_client.round_quantity(child.quantity, info)
                                    if qty > 0:
                                        await self._trading_client.create_market_order(
                                            symbol=child.symbol, side=close_side,
                                            quantity=qty, position_side=pos_side,
                                        )
                                    child.status = "closed"
                                    child.exit_time = time.time()
                                    logger.info("[verify] Closed hedge child %s (parent %s stale)",
                                                child.symbol, s.trade_id)
                                    await send_alert(
                                        f"🛡️ <b>HEDGE AUTO-CLOSED: {child.symbol}</b>\n"
                                        f"Parent position closed — hedge no longer needed"
                                    )
                                except Exception as e:
                                    logger.error("[verify] Failed to close hedge child %s: %s",
                                                 child.symbol, e)
                    self.save_state()
```

- [ ] **Step 4: Update pos_data lookup to use (symbol, positionSide) key**

Replace the pos_data lookup (~line 1319):

```python
                        pos_data = live_pos_map.get(trade.symbol, {})
```

with:

```python
                        pos_key = (trade.symbol, trade.position_side) if trade.position_side else (trade.symbol, "")
                        pos_data = live_pos_map.get(pos_key, {})
```

- [ ] **Step 5: Update orphan adoption to use (symbol, positionSide) keys**

Replace the orphan adoption section (~line 1432):

```python
                trade_symbols = {t.symbol for t in self.state.active_trades if t.status == "open"}
                for symbol in live_symbols:
                    if symbol in trade_symbols:
                        continue
```

with:

```python
                trade_keys = {
                    (t.symbol, t.position_side or "")
                    for t in self.state.active_trades
                    if t.status in ("open", "pending_hedge")
                }
                for (symbol, pos_side_key), pos_data_orphan in live_pos_map.items():
                    if (symbol, pos_side_key) in trade_keys:
                        continue
                    pos_amt = float(pos_data_orphan.get("position_amt", 0))
                    if pos_amt == 0:
                        continue
```

Then update the orphan adoption body that follows. The existing code at ~line 1437-1440 fetches `pos_data` and checks `pos_amt` — replace those lines since we already have them from the loop:

Replace:
```python
                    try:
                        pos_data = live_pos_map[symbol]
                        pos_amt = float(pos_data.get("position_amt", 0))
                        if pos_amt == 0:
                            continue
                        direction = "LONG" if pos_amt > 0 else "SHORT"
                        entry_price = float(pos_data.get("entry_price", 0))
```

with:
```python
                    try:
                        direction = "LONG" if pos_amt > 0 else "SHORT"
                        entry_price = float(pos_data_orphan.get("entry_price", 0))
```

And set `position_side` on the adopted trade:
```python
                        adopted = ActiveTrade(
                            ...
                            position_side=pos_side_key if self.config.hedge_mode else "",
                            ...
                        )
```

- [ ] **Step 6: Verify no other references to old live_pos_map[symbol] pattern**

Search for any remaining `live_pos_map[` or `live_pos_map.get(` usages in the file and ensure they use the new tuple key.

- [ ] **Step 7: Commit**

```bash
git add ai-engine/src/services/ew_smc_bot.py
git commit -m "fix(hedge): re-key live_pos_map by (symbol, positionSide) for hedge mode"
```

---

### Task 3: Add `cancel_orders_for_position_side` to BinanceTradingClient (Module 2)

**Files:**
- Modify: `ai-engine/src/services/binance_trading.py:711` (after cancel_all_symbol_orders)
- Modify: `ai-engine/src/services/ew_smc_bot.py:1717-1734` (_replace_orders_for_trade)

- [ ] **Step 1: Add `cancel_orders_for_position_side` method**

In `ai-engine/src/services/binance_trading.py`, after `cancel_all_symbol_orders` (after line 711), add:

```python
    async def cancel_orders_for_position_side(
        self, symbol: str, position_side: str
    ) -> int:
        """Cancel only orders matching a specific positionSide (hedge mode).

        Fetches all open orders for the symbol, filters by positionSide client-side,
        and cancels only the matching ones. This prevents cancelling orders belonging
        to the counter-position in hedge mode.
        """
        cancelled = 0

        # 1. Cancel matching regular orders
        try:
            regular_orders = await self.get_open_orders(symbol)
            for order in regular_orders:
                if order.get("positionSide", "") == position_side:
                    try:
                        order_id = order.get("orderId")
                        if order_id:
                            await self.cancel_order(symbol, int(order_id))
                            cancelled += 1
                    except Exception as e:
                        logger.warning("cancel_orders_for_position_side regular %s/%s: %s",
                                       symbol, order_id, e)
        except Exception as e:
            logger.warning("Failed to list regular orders for %s: %s", symbol, e)

        # 2. Cancel matching algo orders (client-side positionSide filter)
        try:
            algo_orders = await self.get_open_algo_orders(symbol)
            for ao in algo_orders:
                if ao.get("positionSide", "") == position_side:
                    algo_id = ao.get("algoId")
                    if not algo_id:
                        continue
                    try:
                        cp = self._sign({"algoId": int(algo_id)})
                        async with httpx.AsyncClient(timeout=15) as c:
                            r = await c.delete(
                                f"{self.base_url}/fapi/v1/algoOrder",
                                params=cp,
                                headers=self._headers(),
                            )
                            if r.is_success:
                                cancelled += 1
                            else:
                                logger.warning("Algo cancel positionSide %s/%s: %s %s",
                                               symbol, algo_id, r.status_code, r.text[:150])
                    except Exception as e:
                        logger.error("Algo cancel positionSide %s/%s: %s", symbol, algo_id, e)
        except Exception as e:
            logger.warning("Failed to list algo orders for %s: %s", symbol, e)

        logger.info("Cancelled %d orders for %s positionSide=%s", cancelled, symbol, position_side)
        return cancelled
```

- [ ] **Step 2: Update `_replace_orders_for_trade` to use hedge-aware cancel**

In `ai-engine/src/services/ew_smc_bot.py`, in `_replace_orders_for_trade` (~line 1730-1734), replace:

```python
        # Also try bulk cancel (catches any orders not tracked in state)
        try:
            await self._trading_client.cancel_all_symbol_orders(trade.symbol)
        except Exception:
            pass
```

with:

```python
        # Bulk cancel — hedge-aware: only cancel orders for this positionSide
        try:
            if pos_side:
                await self._trading_client.cancel_orders_for_position_side(trade.symbol, pos_side)
            else:
                await self._trading_client.cancel_all_symbol_orders(trade.symbol)
        except Exception:
            pass
```

- [ ] **Step 3: Wrap `_replace_orders_for_trade` with per-symbol lock**

At the start of `_replace_orders_for_trade` method body (~line 1721), wrap the entire body with the lock:

```python
    async def _replace_orders_for_trade(
        self, trade: "ActiveTrade", position_qty: float,
        sl_side: str, pos_side: str | None, info: dict, now: float,
    ):
        """Cancel all orders for a symbol, then place correct SL/TP."""
        async with self._get_symbol_lock(trade.symbol):
            # ... existing body indented one level deeper ...
```

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/services/binance_trading.py ai-engine/src/services/ew_smc_bot.py
git commit -m "feat(hedge): add positionSide-aware order cancellation for hedge mode"
```

---

## Chunk 2: Reduce Fix + Hedge Execution (Tasks 4-5)

### Task 4: Fix `_execute_hedge_reduce` and `_execute_hedge_reduce_all` SL/TP sync (Module 1)

**Files:**
- Modify: `ai-engine/src/services/ew_smc_bot.py:2031-2070` (_execute_hedge_reduce)
- Modify: `ai-engine/src/services/ew_smc_bot.py:2072-2110` (_execute_hedge_reduce_all)

- [ ] **Step 1: Add SL/TP sync to `_execute_hedge_reduce`**

In `_execute_hedge_reduce` (~line 2056-2066), after `trade.quantity -= fill_qty` and `self.save_state()`, add SL/TP update. Replace:

```python
            if order.get("status") in ("FILLED", "PARTIALLY_FILLED"):
                fill_qty = float(order.get("executedQty", reduce_qty))
                trade.quantity -= fill_qty
                self.save_state()

                await send_alert(
```

with:

```python
            if order.get("status") in ("FILLED", "PARTIALLY_FILLED"):
                fill_qty = float(order.get("executedQty", reduce_qty))
                trade.quantity -= fill_qty
                self.save_state()

                # Sync SL/TP orders to new reduced quantity
                new_qty = self._trading_client.round_quantity(trade.quantity, info)
                if new_qty > 0:
                    await self._replace_orders_for_trade(
                        trade, new_qty, close_side, pos_side, info, time.time()
                    )
                else:
                    # Position fully closed
                    trade.status = "closed"
                    trade.exit_time = time.time()
                    self.save_state()

                await send_alert(
```

- [ ] **Step 2: Wrap `_execute_hedge_reduce` with per-symbol lock**

Wrap the `_execute_hedge_reduce` method body with the symbol lock:

```python
    async def _execute_hedge_reduce(self, hs):
        """Reduce a position by suggested percentage."""
        from src.agents.hedge_agent import HedgeSignal
        try:
            trade = next((t for t in self.state.active_trades
                          if t.symbol == hs.symbol and t.status == "open"), None)
            if not trade or not self._trading_client:
                return

            async with self._get_symbol_lock(hs.symbol):
                info = await self._trading_client.get_exchange_info(hs.symbol)
                # ... rest of existing body ...
```

- [ ] **Step 3: Add SL/TP sync to `_execute_hedge_reduce_all`**

In `_execute_hedge_reduce_all` (~line 2097-2100), after each successful reduce, add SL/TP sync. Replace:

```python
                if order.get("status") in ("FILLED", "PARTIALLY_FILLED"):
                    fill_qty = float(order.get("executedQty", reduce_qty))
                    trade.quantity -= fill_qty
                    reduced += 1
```

with:

```python
                if order.get("status") in ("FILLED", "PARTIALLY_FILLED"):
                    fill_qty = float(order.get("executedQty", reduce_qty))
                    trade.quantity -= fill_qty
                    reduced += 1

                    # Sync SL/TP orders to new reduced quantity
                    new_qty = self._trading_client.round_quantity(trade.quantity, info)
                    if new_qty > 0:
                        sl_side = "SELL" if trade.direction == "LONG" else "BUY"
                        pos_side_val = trade.position_side or None
                        await self._replace_orders_for_trade(
                            trade, new_qty, sl_side, pos_side_val, info, time.time()
                        )
                    else:
                        trade.status = "closed"
                        trade.exit_time = time.time()
```

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/services/ew_smc_bot.py
git commit -m "fix(hedge): sync SL/TP orders after position reduce"
```

---

### Task 5: Implement `_execute_hedge_open` (Module 3)

**Files:**
- Modify: `ai-engine/src/services/ew_smc_bot.py` (add new method after `_execute_hedge_reduce_all`)

- [ ] **Step 1: Add `_execute_hedge_open` method**

After `_execute_hedge_reduce_all` method, add:

```python
    async def _execute_hedge_open(self, hs):
        """Open a counter-position to hedge an existing trade.

        Uses sentinel pattern to prevent orphan adoption race condition:
        1. Add pending_hedge sentinel to active_trades before placing order
        2. Place market order
        3. Convert sentinel to real trade with SL/TP
        """
        from src.agents.hedge_agent import HedgeSignal

        if not self.config.hedge_mode or self.config.market_type != "futures":
            logger.warning("[hedge] Cannot open hedge — hedge_mode not enabled")
            return

        if not self._trading_client:
            return

        # Check hedge limits
        active_hedges = [t for t in self.state.active_trades
                         if t._is_hedge and t.status == "open"]
        if len(active_hedges) >= self.config.max_hedge_positions:
            logger.info("[hedge] Max hedge positions reached (%d/%d)",
                        len(active_hedges), self.config.max_hedge_positions)
            return

        # Check cooldown
        last_hedge = self._last_hedge_time.get(hs.symbol, 0)
        if time.time() - last_hedge < self.config.hedge_cooldown_seconds:
            logger.info("[hedge] Cooldown active for %s", hs.symbol)
            return

        # Check duplicate — already hedging this symbol+direction
        if any(t._is_hedge and t.symbol == hs.symbol and t.direction == hs.direction
               and t.status in ("open", "pending_hedge")
               for t in self.state.active_trades):
            logger.info("[hedge] Already have hedge for %s %s", hs.symbol, hs.direction)
            return

        # Find parent trade
        parent_trade = next(
            (t for t in self.state.active_trades
             if t.symbol == hs.symbol and t.status == "open" and not t._is_hedge),
            None
        )
        if not parent_trade:
            logger.warning("[hedge] No parent trade found for %s", hs.symbol)
            return

        sentinel = None
        try:
            info = await self._trading_client.get_exchange_info(hs.symbol)

            # Calculate hedge quantity
            hedge_qty = self._trading_client.round_quantity(
                parent_trade.quantity * (hs.suggested_size_pct / 100), info
            )
            if hedge_qty <= 0:
                return

            min_notional = info.get("min_notional", 5.0)
            mark_price = 0
            # Get current price for notional check
            try:
                mark_price = await self._trading_client.get_mark_price(hs.symbol)
            except Exception:
                pass
            if mark_price <= 0:
                mark_price = parent_trade.entry_price

            if hedge_qty * mark_price < min_notional:
                logger.info("[hedge] Hedge qty too small for min notional: %s", hs.symbol)
                return

            async with self._get_symbol_lock(hs.symbol):
                # 1. Create sentinel to prevent orphan adoption
                self._trade_counter += 1
                sentinel_id = f"HEDGE_{self._trade_counter}_{hs.symbol}_{int(time.time())}"
                sentinel = ActiveTrade(
                    trade_id=sentinel_id,
                    symbol=hs.symbol,
                    direction=hs.direction,
                    entry_price=0,
                    stop_loss=0,
                    take_profit_1=0,
                    take_profit_2=0,
                    take_profit_3=0,
                    position_size_usdt=0,
                    setup_type="hedge_defense",
                    confidence=0,
                    score=0,
                    entry_time=time.time(),
                    status="pending_hedge",
                    quantity=0,
                    position_side=hs.direction,
                    _is_hedge=True,
                    _hedge_parent_id=parent_trade.trade_id,
                )
                self.state.active_trades.append(sentinel)
                self.save_state()

                # 2. Place market order
                order_side = "BUY" if hs.direction == "LONG" else "SELL"
                order = await self._trading_client.create_market_order(
                    symbol=hs.symbol,
                    side=order_side,
                    quantity=hedge_qty,
                    position_side=hs.direction,
                )

                if not order or order.get("status") not in ("FILLED", "PARTIALLY_FILLED", "NEW"):
                    # Order failed — remove sentinel
                    self.state.active_trades.remove(sentinel)
                    self.save_state()
                    logger.error("[hedge] Market order failed for %s", hs.symbol)
                    return

                # 3. Convert sentinel to real trade
                fill_price = float(order.get("avgPrice", order.get("price", mark_price)))
                fill_qty = float(order.get("executedQty", hedge_qty))
                if fill_price <= 0:
                    fill_price = mark_price

                sentinel.entry_price = fill_price
                sentinel.quantity = fill_qty
                sentinel.position_size_usdt = fill_price * fill_qty
                sentinel.order_id = int(order.get("orderId", 0))
                sentinel.status = "open"

                # Calculate SL/TP for hedge
                if hs.direction == "LONG":
                    sentinel.stop_loss = self._trading_client.round_price(
                        fill_price * (1 - self.config.hedge_sl_pct / 100), info
                    )
                    sentinel.take_profit_1 = self._trading_client.round_price(
                        fill_price * (1 + self.config.hedge_tp_pct / 100), info
                    )
                else:  # SHORT
                    sentinel.stop_loss = self._trading_client.round_price(
                        fill_price * (1 + self.config.hedge_sl_pct / 100), info
                    )
                    sentinel.take_profit_1 = self._trading_client.round_price(
                        fill_price * (1 - self.config.hedge_tp_pct / 100), info
                    )
                sentinel.take_profit_2 = 0
                sentinel.take_profit_3 = 0

                self._last_hedge_time[hs.symbol] = time.time()
                self.save_state()

                # 4. Place SL/TP orders
                sl_side = "SELL" if hs.direction == "LONG" else "BUY"
                rounded_qty = self._trading_client.round_quantity(fill_qty, info)
                await self._replace_orders_for_trade(
                    sentinel, rounded_qty, sl_side, hs.direction, info, time.time()
                )

                await send_alert(
                    f"🛡️ <b>HEDGE OPENED: {hs.symbol}</b>\n"
                    f"━━━━━━━━━━━━━━━━━━━\n"
                    f"Direction: <code>{hs.direction}</code>\n"
                    f"Entry: <code>${fill_price:,.4f}</code>\n"
                    f"Qty: <code>{fill_qty:.6f}</code>\n"
                    f"SL: <code>${sentinel.stop_loss:,.4f}</code>\n"
                    f"TP: <code>${sentinel.take_profit_1:,.4f}</code>\n"
                    f"Reason: {hs.reason}\n"
                    f"Parent: <code>{parent_trade.trade_id}</code>"
                )
                logger.info("[hedge] OPENED %s %s: qty=%.6f entry=%.4f SL=%.4f TP=%.4f parent=%s",
                            hs.direction, hs.symbol, fill_qty, fill_price,
                            sentinel.stop_loss, sentinel.take_profit_1, parent_trade.trade_id)

        except Exception as e:
            logger.error("[hedge] Open hedge failed %s: %s", hs.symbol, e)
            # Clean up sentinel if it exists
            if sentinel and sentinel in self.state.active_trades and sentinel.status == "pending_hedge":
                self.state.active_trades.remove(sentinel)
                self.save_state()
```

- [ ] **Step 2: Commit**

```bash
git add ai-engine/src/services/ew_smc_bot.py
git commit -m "feat(hedge): implement _execute_hedge_open with sentinel pattern"
```

---

## Chunk 3: Loop Update + HedgeAgent Cleanup (Tasks 6-7)

### Task 6: Update `_hedge_loop` to handle all actions (Module 5)

**Files:**
- Modify: `ai-engine/src/services/ew_smc_bot.py:1795-1832` (_hedge_loop)

- [ ] **Step 1: Update `_hedge_loop` to call `_execute_hedge_open`**

Replace the `_hedge_loop` method body (~line 1795-1832):

```python
    async def _hedge_loop(self):
        """Every 5s: analyze positions for hedge signals and auto-execute."""
        await asyncio.sleep(10)  # Wait for first positions

        while self.state.is_running:
            try:
                if self.config.mode != BotMode.LIVE or not self._trading_client:
                    await asyncio.sleep(5)
                    continue

                if not self.state.active_trades and not (self._wallet_cache and self._wallet_cache.get("positions")):
                    await asyncio.sleep(5)
                    continue

                # Collect active hedges for duplicate prevention
                active_hedges = [
                    t for t in self.state.active_trades
                    if t._is_hedge and t.status in ("open", "pending_hedge")
                ]

                hedge_signals = await self._hedge_agent.analyze_positions(
                    self.state.active_trades,
                    self._wallet_cache,
                    self._funding_rates,
                    active_hedges=active_hedges,
                )

                for hs in hedge_signals:
                    if hs.urgency == "high":
                        await send_alert(
                            f"🛡️ <b>HEDGE: {hs.symbol}</b>\n"
                            f"Action: {hs.action}\n"
                            f"{hs.reason}"
                        )

                        if hs.action == "hedge" and hs.suggested_size_pct > 0:
                            await self._execute_hedge_open(hs)
                        elif hs.action == "reduce" and hs.suggested_size_pct > 0:
                            await self._execute_hedge_reduce(hs)
                        elif hs.action == "reduce_all":
                            await self._execute_hedge_reduce_all(hs)

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error("Hedge loop error: %s", e)

            await asyncio.sleep(5)
```

- [ ] **Step 2: Commit**

```bash
git add ai-engine/src/services/ew_smc_bot.py
git commit -m "feat(hedge): update _hedge_loop to execute hedge open actions"
```

---

### Task 7: Update HedgeAgent — remove arbitrage, add active_hedges param

**Files:**
- Modify: `ai-engine/src/agents/hedge_agent.py`

- [ ] **Step 1: Add `active_hedges` parameter to `analyze_positions`**

Update the method signature and add hedge duplicate check (~line 46):

```python
    async def analyze_positions(
        self,
        active_trades: list,
        wallet_cache: dict | None,
        funding_rates: dict,
        active_hedges: list | None = None,
    ) -> list[HedgeSignal]:
```

- [ ] **Step 2: Add hedge duplicate prevention in funding rate drag check**

After each `signals.append(HedgeSignal(action="hedge", ...))` call (lines ~80 and ~93), add a check before appending. Modify the funding rate drag section to skip hedge signal if already hedged:

In Check 1 (~line 78-102), wrap the signal creation:

```python
            # ── Check 1: Funding Rate Drag ──────────────────────────
            if side == "LONG" and fr > 0.05:
                urgency = "high" if fr > 0.10 else "medium"
                action = "hedge" if fr > 0.10 else "warn"

                # Downgrade to warn if already hedged on this symbol
                if action == "hedge" and active_hedges:
                    already_hedged = any(
                        h.symbol == symbol and h.direction == "SHORT"
                        for h in active_hedges
                        if hasattr(h, 'symbol')
                    )
                    if already_hedged:
                        action = "warn"

                signals.append(HedgeSignal(
                    symbol=symbol,
                    action=action,
                    direction="SHORT",
                    reason=f"LONG paying {fr:.4f}% funding — costly to hold",
                    urgency=urgency,
                    suggested_size_pct=50 if fr > 0.10 else 0,
                    funding_rate=fr,
                    unrealized_pnl_pct=pnl_pct,
                ))

            elif side == "SHORT" and fr < -0.05:
                urgency = "high" if fr < -0.10 else "medium"
                action = "hedge" if fr < -0.10 else "warn"

                if action == "hedge" and active_hedges:
                    already_hedged = any(
                        h.symbol == symbol and h.direction == "LONG"
                        for h in active_hedges
                        if hasattr(h, 'symbol')
                    )
                    if already_hedged:
                        action = "warn"

                signals.append(HedgeSignal(
                    symbol=symbol,
                    action=action,
                    direction="LONG",
                    reason=f"SHORT paying {abs(fr):.4f}% funding — costly to hold",
                    urgency=urgency,
                    suggested_size_pct=50 if fr < -0.10 else 0,
                    funding_rate=fr,
                    unrealized_pnl_pct=pnl_pct,
                ))
```

- [ ] **Step 3: Remove funding rate arbitrage section (Check 4)**

Delete the entire Check 4 block (~lines 143-173):

```python
        # ── Check 4: Funding Rate Arbitrage ─────────────────────────
        active_symbols = {t.symbol for t in active_trades}
        for symbol, fr_data in funding_rates.items():
            ...
```

Replace with a comment:

```python
        # Funding rate arbitrage disabled — arbitrage bot handles this separately
```

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/agents/hedge_agent.py
git commit -m "feat(hedge): add active_hedges param, remove arbitrage signals from HedgeAgent"
```

---

## Post-Implementation Verification

After all tasks are complete:

- [ ] **Verify bot starts successfully with hedge_mode=true**

```bash
cd ai-engine && python -c "
from src.services.ew_smc_bot import BotConfig, EWSMCBot
config = BotConfig(hedge_mode=True, market_type='futures')
print('Config OK:', config.hedge_mode, config.max_hedge_positions)
print('hedge_sl_pct:', config.hedge_sl_pct)
print('hedge_tp_pct:', config.hedge_tp_pct)
print('hedge_cooldown_seconds:', config.hedge_cooldown_seconds)
"
```

- [ ] **Verify HedgeAgent no longer produces arbitrage signals**

```bash
cd ai-engine && python -c "
import asyncio
from src.agents.hedge_agent import HedgeAgent
agent = HedgeAgent()
signals = asyncio.run(agent.analyze_positions([], None, {
    'BTCUSDT': {'rate_pct': 0.15},
    'ETHUSDT': {'rate_pct': -0.08},
}))
arb = [s for s in signals if s.action == 'funding_arb']
print('Arbitrage signals (should be 0):', len(arb))
"
```

- [ ] **Verify ActiveTrade has hedge fields**

```bash
cd ai-engine && python -c "
from src.services.ew_smc_bot import ActiveTrade
t = ActiveTrade(
    trade_id='test', symbol='BTCUSDT', direction='SHORT',
    entry_price=100000, stop_loss=103000,
    take_profit_1=98000, take_profit_2=0, take_profit_3=0,
    position_size_usdt=1000, setup_type='hedge_defense',
    confidence=0.5, score=0, entry_time=0,
    _is_hedge=True, _hedge_parent_id='parent_123',
)
print('is_hedge:', t._is_hedge)
print('parent_id:', t._hedge_parent_id)
"
```
