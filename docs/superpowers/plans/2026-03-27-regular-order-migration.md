# Regular Order Migration — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate SL/TP orders from Binance algo endpoint to regular STOP_MARKET/TAKE_PROFIT_MARKET — fixing order visibility on Demo API.

**Architecture:** Replace `/fapi/v1/algoOrder` with `/fapi/v1/order` for futures SL/TP. Remove all algo order query/cancel paths. Simplify verify loop to only use `get_open_orders()`.

**Tech Stack:** Python 3.12, FastAPI, httpx, Binance Futures REST API

**Spec:** `docs/superpowers/specs/2026-03-27-regular-order-migration-design.md`

---

## Chunk 1: Order Creation — Regular STOP_MARKET & TAKE_PROFIT_MARKET

### Task 1: create_stop_loss_order() — Algo → Regular

**Files:**

- Modify: `ai-engine/src/services/binance_trading.py:397-466`

- [ ] **Step 1: Modify futures SL order creation**

Replace the futures branch (lines 410-433) with regular order:

```python
        if self.market_type == "futures":
            order_params: dict = {
                "symbol": symbol,
                "side": side.upper(),
                "type": "STOP_MARKET",
                "stopPrice": f"{stop_price:.{exchange_info['price_precision']}f}",
                "quantity": f"{quantity:.{exchange_info['quantity_precision']}f}",
                "newOrderRespType": "RESULT",
            }
            if self._hedge_mode:
                ps = position_side.upper() if position_side else ("LONG" if side.upper() == "BUY" else "SHORT")
                order_params["positionSide"] = ps
            params = self._sign(order_params)

            async with httpx.AsyncClient(timeout=10) as c:
                r = await c.post(
                    f"{self.base_url}{self._api_prefix}/order",
                    params=params,
                    headers=self._headers(),
                )
```

Key changes:

- `triggerPrice` → `stopPrice`
- `type: "STOP"` → `type: "STOP_MARKET"`
- Remove: `algoType`, `price` (sl_limit_price offset)
- Add: `newOrderRespType: "RESULT"`
- Endpoint: `/fapi/v1/algoOrder` → `/fapi/v1/order`
- Remove: `timeInForce` (STOP_MARKET does not accept it)

- [ ] **Step 2: Update SL log message**

```python
        order = r.json()
        oid = order.get("orderId", order.get("algoId", "?"))
        logger.info("SL_ORDER %s %s qty=%s trigger=%s → orderId=%s",
                    side, symbol, quantity, stop_price, oid)
        return order
```

- [ ] **Step 3: Update docstring**

```python
    async def create_stop_loss_order(
        self, symbol: str, side: str, quantity: float,
        stop_price: float, limit_price: float | None = None,
        position_side: str | None = None,
    ) -> dict:
        """Place a stop-loss order.

        Futures: STOP_MARKET via /fapi/v1/order (regular endpoint).
        Spot: STOP_LOSS_LIMIT via /api/v3/order.
        """
```

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/services/binance_trading.py
git commit -m "fix(ai-engine): SL create_stop_loss_order algo→regular STOP_MARKET"
```

### Task 2: create_take_profit_order() — Algo → Regular

**Files:**

- Modify: `ai-engine/src/services/binance_trading.py:468-527`

- [ ] **Step 1: Modify futures TP order creation**

Replace the futures branch (lines 480-499) with regular order:

```python
        if self.market_type == "futures":
            order_params: dict = {
                "symbol": symbol,
                "side": side.upper(),
                "type": "TAKE_PROFIT_MARKET",
                "stopPrice": f"{stop_price:.{exchange_info['price_precision']}f}",
                "quantity": f"{quantity:.{exchange_info['quantity_precision']}f}",
                "newOrderRespType": "RESULT",
            }
            if self._hedge_mode:
                ps = position_side.upper() if position_side else ("LONG" if side.upper() == "BUY" else "SHORT")
                order_params["positionSide"] = ps
            params = self._sign(order_params)

            async with httpx.AsyncClient(timeout=10) as c:
                r = await c.post(
                    f"{self.base_url}{self._api_prefix}/order",
                    params=params,
                    headers=self._headers(),
                )
```

Key changes:

- `triggerPrice` → `stopPrice`
- Remove: `algoType: "CONDITIONAL"`
- Endpoint: `/fapi/v1/algoOrder` → `/fapi/v1/order`
- Add: `newOrderRespType: "RESULT"`

- [ ] **Step 2: Update TP log message**

```python
        order = r.json()
        oid = order.get("orderId", order.get("algoId", "?"))
        logger.info("TP_ORDER %s %s qty=%s trigger=%s → orderId=%s",
                    side, symbol, quantity, stop_price, oid)
        return order
```

- [ ] **Step 3: Update docstring to match SL pattern**

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/services/binance_trading.py
git commit -m "fix(ai-engine): TP create_take_profit_order algo→regular TAKE_PROFIT_MARKET"
```

---

## Chunk 2: Cancel Operations — Remove Algo Paths

### Task 3: cancel_order() — Remove algo fallback

**Files:**

- Modify: `ai-engine/src/services/binance_trading.py:529-574`

- [ ] **Step 1: Simplify to regular-only cancel**

Replace the two-pass (regular + algo) with regular-only:

```python
    async def cancel_order(self, symbol: str, order_id: int) -> dict:
        """Cancel an open order via regular endpoint."""
        await self._ensure_connectivity()

        params = self._sign({"symbol": symbol, "orderId": order_id})
        async with httpx.AsyncClient(timeout=10) as c:
            r = await c.delete(
                f"{self.base_url}{self._api_prefix}/order",
                params=params,
                headers=self._headers(),
            )
            if r.is_success:
                logger.info("Cancelled order %s on %s", order_id, symbol)
                return r.json()

            error_body = r.text
            try:
                ej = r.json()
                error_body = f"code={ej.get('code')} msg={ej.get('msg')}"
            except Exception:
                pass

            # -2011 = already cancelled/filled — benign
            if "2011" in str(error_body):
                logger.debug("Cancel skipped %s %s (already done): %s", symbol, order_id, error_body)
                return {"status": "already_done", "orderId": order_id}

            raise Exception(f"Failed to cancel order {order_id} on {symbol}: {error_body}")
```

- [ ] **Step 2: Commit**

```bash
git add ai-engine/src/services/binance_trading.py
git commit -m "fix(ai-engine): cancel_order remove algo fallback — regular only"
```

### Task 4: cancel_all_symbol_orders() — Remove algo pass

**Files:**

- Modify: `ai-engine/src/services/binance_trading.py:705-774`

- [ ] **Step 1: Remove algo cancel pass (lines 729-772)**

Keep only the `DELETE /fapi/v1/allOpenOrders` first pass. Remove the entire "Cancel each algo order individually" section. Regular STOP_MARKET orders are covered by `allOpenOrders`.

```python
    async def cancel_all_symbol_orders(self, symbol: str) -> int:
        """Cancel ALL orders for a symbol via allOpenOrders. Returns count cancelled."""
        cancelled = 0
        try:
            params = self._sign({"symbol": symbol})
            async with httpx.AsyncClient(timeout=15) as c:
                r = await c.delete(
                    f"{self.base_url}{self._api_prefix}/allOpenOrders",
                    params=params,
                    headers=self._headers(),
                )
                if r.is_success:
                    data = r.json() if r.content else []
                    count = len(data) if isinstance(data, list) else 1
                    if count > 0:
                        logger.info("Cancelled %d orders for %s", count, symbol)
                    else:
                        logger.debug("No orders to cancel for %s", symbol)
                    cancelled += count
        except Exception as e:
            logger.warning("allOpenOrders cancel failed for %s: %s", symbol, e)

        return cancelled
```

- [ ] **Step 2: Commit**

```bash
git add ai-engine/src/services/binance_trading.py
git commit -m "fix(ai-engine): cancel_all_symbol_orders remove algo pass"
```

### Task 5: cancel_orders_for_position_side() — Remove algo passes

**Files:**

- Modify: `ai-engine/src/services/binance_trading.py:776-876`

- [ ] **Step 1: Remove algo cancel pass (lines 803-827) and algo retry (lines 848-873)**

Keep regular order cancel (pass 1) and regular retry (pass 3). Remove all algo references.

```python
    async def cancel_orders_for_position_side(
        self, symbol: str, position_side: str
    ) -> int:
        """Cancel only orders matching a specific positionSide (hedge mode)."""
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
                        logger.warning("cancel_orders_for_position_side %s/%s: %s",
                                       symbol, order_id, e)
        except Exception as e:
            logger.warning("Failed to list regular orders for %s: %s", symbol, e)

        # 2. Post-cancel verification — retry stragglers
        await asyncio.sleep(0.5)
        try:
            remaining = await self.get_open_orders(symbol)
            for order in remaining:
                if order.get("positionSide", "") == position_side:
                    order_id = order.get("orderId")
                    if order_id:
                        try:
                            await self.cancel_order(symbol, int(order_id))
                            cancelled += 1
                            logger.info("Retry-cancelled order %s for %s/%s",
                                        order_id, symbol, position_side)
                        except Exception as e:
                            logger.warning("Retry cancel %s/%s failed: %s",
                                           symbol, order_id, e)
        except Exception as e:
            logger.warning("Post-cancel check failed for %s: %s", symbol, e)

        logger.info("Cancelled %d orders for %s positionSide=%s", cancelled, symbol, position_side)
        return cancelled
```

- [ ] **Step 2: Commit**

```bash
git add ai-engine/src/services/binance_trading.py
git commit -m "fix(ai-engine): cancel_orders_for_position_side remove algo passes"
```

### Task 6: get_order() — Remove algo fallback

**Files:**

- Modify: `ai-engine/src/services/binance_trading.py:576-610` (approx)

- [ ] **Step 1: Simplify get_order to regular-only**

Remove the algo order query fallback. Regular orders use `orderId`.

- [ ] **Step 2: Commit**

```bash
git add ai-engine/src/services/binance_trading.py
git commit -m "fix(ai-engine): get_order remove algo fallback"
```

---

## Chunk 3: Verify Loop & Reconciliation — Remove Algo Queries

### Task 7: Verify loop — Remove algo order queries

**Files:**

- Modify: `ai-engine/src/services/bot/lifecycle.py`

- [ ] **Step 1: Find and remove `get_open_algo_orders()` calls**

In `_verify_sl_tp_loop()`: remove the call to `get_open_algo_orders()` and the merge logic. Only use `get_open_orders()`.

- [ ] **Step 2: Remove `_algo_api_available` flag and related fallback logic**

- [ ] **Step 3: Strengthen seal guard — sealed + _orders_placed_once skip SL/TP check entirely**

When `_orders_placed_once == True` and trade is sealed: skip order existence check, only monitor position close.

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/services/bot/lifecycle.py
git commit -m "fix(ai-engine): verify loop remove algo queries — regular orders only"
```

### Task 8: Reconciliation — Remove algo references

**Files:**

- Modify: `ai-engine/src/services/reconciliation.py`

- [ ] **Step 1: Remove `get_open_algo_orders()` calls and merge logic**

- [ ] **Step 2: Ensure sealed trade + missing order → Telegram alert only, no re-place**

- [ ] **Step 3: Commit**

```bash
git add ai-engine/src/services/reconciliation.py
git commit -m "fix(ai-engine): reconciliation remove algo references"
```

### Task 9a: get_all_open_orders() — Remove algo merge

**Files:**

- Modify: `ai-engine/src/services/binance_trading.py:667-688` (approx)

- [ ] **Step 1: Simplify get_all_open_orders() to only call get_open_orders()**

Remove the `get_open_algo_orders()` call and the algoId→orderId normalization. Just return `get_open_orders()` directly.

- [ ] **Step 2: Commit**

```bash
git add ai-engine/src/services/binance_trading.py
git commit -m "fix(ai-engine): get_all_open_orders remove algo merge"
```

### Task 9b: get_open_algo_orders() — Keep but deprecate

**Files:**

- Modify: `ai-engine/src/services/binance_trading.py`

- [ ] **Step 1: Add deprecation notice to get_open_algo_orders()**

Don't remove yet — other code might reference it. Add docstring warning.

```python
    async def get_open_algo_orders(self, symbol: str | None = None) -> list:
        """DEPRECATED: Algo orders migrated to regular orders.
        Kept for backward compatibility — will return empty list for futures."""
```

- [ ] **Step 2: Commit**

```bash
git add ai-engine/src/services/binance_trading.py
git commit -m "refactor(ai-engine): deprecate get_open_algo_orders"
```

---

## Chunk 4: Verification & Deploy

### Task 10: End-to-end verification

- [ ] **Step 1: Start bot in demo mode**

```bash
# Verify bot starts without errors
curl http://localhost:8000/setups/bot/start -X POST -H "Content-Type: application/json" -d '{"mode": "demo"}'
```

- [ ] **Step 2: Wait for position open, verify SL/TP in openOrders**

```bash
# After position opens, check regular orders
curl http://localhost:8000/setups/bot/open-orders
# Expected: SL (STOP_MARKET) + TP (TAKE_PROFIT_MARKET) visible
# NOT in openAlgoOrders
```

- [ ] **Step 3: Wait 10 minutes — verify same order IDs (no cancel+re-place)**

Check logs for any "Cancelled" or "SL_ORDER" after initial placement. Should be ZERO.

- [ ] **Step 4: Verify dashboard shows Open Orders > 0**

Open `http://localhost:3000/bot` — positions should show SEALED badge.

- [ ] **Step 5: Final commit and push**

```bash
git add -A
git commit -m "fix(ai-engine): regular orders instead of algo + permanent seal

Root cause: Binance Demo API openAlgoOrders inconsistent.
Solution: STOP_MARKET/TAKE_PROFIT_MARKET via /fapi/v1/order.
Verify loop simplified to only use get_open_orders()."
git push origin main
```
