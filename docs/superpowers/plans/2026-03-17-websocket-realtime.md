# WebSocket Real-Time — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace REST polling with WebSocket streams for instant price reading (<10ms), order fill detection (<200ms), and position tracking. REST kept as 60s fallback.

**Architecture:** Add `BinanceMarketStream` class for public market data (book ticker + mark price). Enhance existing `BinanceUserDataStream` callbacks to handle TP1 fill → SL breakeven instantly. Slow REST reconcile to 60s as safety net.

**Tech Stack:** Python 3.14, websockets, asyncio

**Spec:** `docs/superpowers/specs/2026-03-17-websocket-realtime-design.md`

---

## File Map

| File | Change | Responsibility |
|------|--------|---------------|
| `binance_user_stream.py` | Add `BinanceMarketStream` class | Book ticker + mark price WS |
| `bot/orchestrator.py` | Enhance WS callbacks, REST → 60s | TP1/SL fill handling via WS |
| `hedge_bot.py` | Use market stream for price | Real-time price for range checks |

---

## Task 1: BinanceMarketStream — Book Ticker + Mark Price

**Files:**
- Modify: `ai-engine/src/services/binance_user_stream.py`

- [ ] **Step 1: Add BinanceMarketStream class after BinanceUserDataStream**

```python
TESTNET_MARKET_WS = "wss://stream.binancefuture.com/ws/"
LIVE_MARKET_WS = "wss://fstream.binance.com/ws/"


class BinanceMarketStream:
    """Public market data via WebSocket — book ticker + mark price.

    No API key needed. Provides real-time prices for all symbols.
    """

    def __init__(self, testnet: bool = True):
        self.testnet = testnet
        self.ws_url = TESTNET_MARKET_WS if testnet else LIVE_MARKET_WS
        self._running = False
        self._tasks: list[asyncio.Task] = []

        # Price cache — updated by WS events
        self.prices: dict[str, dict] = {}  # symbol → {bid, ask, mark, funding, updated_at}
        self._on_price_update: list = []  # callbacks

    async def start(self):
        """Start book ticker + mark price streams."""
        self._running = True
        self._tasks.append(asyncio.create_task(self._book_ticker_loop()))
        self._tasks.append(asyncio.create_task(self._mark_price_loop()))
        logger.info("Market stream started (testnet=%s)", self.testnet)

    async def stop(self):
        self._running = False
        for task in self._tasks:
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                pass
        self._tasks.clear()

    async def _book_ticker_loop(self):
        """Book ticker — real-time best bid/ask for ALL symbols."""
        import websockets

        while self._running:
            try:
                url = f"{self.ws_url}!bookTicker"
                async with websockets.connect(url) as ws:
                    logger.info("Book ticker stream connected")
                    async for msg in ws:
                        try:
                            data = json.loads(msg)
                            sym = data.get("s", "")
                            if not sym:
                                continue
                            bid = float(data.get("b", 0))
                            ask = float(data.get("a", 0))
                            if sym not in self.prices:
                                self.prices[sym] = {}
                            self.prices[sym]["bid"] = bid
                            self.prices[sym]["ask"] = ask
                            self.prices[sym]["mid"] = (bid + ask) / 2
                            self.prices[sym]["updated_at"] = time.time()
                        except Exception:
                            pass
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.warning("Book ticker disconnected: %s — reconnecting in 3s", e)
                await asyncio.sleep(3)

    async def _mark_price_loop(self):
        """Mark price + funding rate for ALL symbols, every 1 second."""
        import websockets

        while self._running:
            try:
                url = f"{self.ws_url}!markPrice@arr@1s"
                async with websockets.connect(url) as ws:
                    logger.info("Mark price stream connected")
                    async for msg in ws:
                        try:
                            data_list = json.loads(msg)
                            if not isinstance(data_list, list):
                                continue
                            for data in data_list:
                                sym = data.get("s", "")
                                if not sym:
                                    continue
                                mark = float(data.get("p", 0))
                                funding = float(data.get("r", 0))
                                if sym not in self.prices:
                                    self.prices[sym] = {}
                                self.prices[sym]["mark"] = mark
                                self.prices[sym]["funding"] = funding
                                self.prices[sym]["mark_updated_at"] = time.time()
                        except Exception:
                            pass
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.warning("Mark price stream disconnected: %s — reconnecting in 3s", e)
                await asyncio.sleep(3)

    # ── Query Methods ──

    def get_price(self, symbol: str) -> float:
        """Best bid price (fastest real-time price available)."""
        return self.prices.get(symbol, {}).get("bid", 0)

    def get_ask(self, symbol: str) -> float:
        return self.prices.get(symbol, {}).get("ask", 0)

    def get_mid(self, symbol: str) -> float:
        return self.prices.get(symbol, {}).get("mid", 0)

    def get_mark_price(self, symbol: str) -> float:
        return self.prices.get(symbol, {}).get("mark", 0)

    def get_funding_rate(self, symbol: str) -> float:
        return self.prices.get(symbol, {}).get("funding", 0)

    def is_connected(self) -> bool:
        return self._running and len(self.prices) > 0


# ── Singleton ──
_market_stream: BinanceMarketStream | None = None


def get_market_stream() -> BinanceMarketStream | None:
    return _market_stream


async def start_market_stream(testnet: bool = True) -> BinanceMarketStream:
    global _market_stream
    if _market_stream:
        await _market_stream.stop()
    _market_stream = BinanceMarketStream(testnet=testnet)
    await _market_stream.start()
    return _market_stream


async def stop_market_stream():
    global _market_stream
    if _market_stream:
        await _market_stream.stop()
        _market_stream = None
```

- [ ] **Step 2: Verify syntax**

```bash
python -m py_compile ai-engine/src/services/binance_user_stream.py
```

- [ ] **Step 3: Commit**

```bash
git commit -m "feat: add BinanceMarketStream — book ticker + mark price WebSocket"
```

---

## Task 2: Enhanced WS Order Fill Callbacks

**Files:**
- Modify: `ai-engine/src/services/bot/orchestrator.py`

- [ ] **Step 1: Rewrite _on_ws_order_update with TP1 fill → SL breakeven**

Replace the existing `_on_ws_order_update` (line ~2506) with:

```python
async def _on_ws_order_update(self, symbol: str, order):
    """Handle real-time order update from Binance WebSocket.

    Key action: When TP1 fills → cancel SL → place new SL at breakeven.
    This happens in <200ms instead of waiting for REST reconcile.
    """
    if order.status not in ("FILLED", "PARTIALLY_FILLED"):
        return

    for trade in self.state.active_trades:
        if trade.symbol != symbol:
            continue
        if trade.status not in ("open", "tp1_hit", "tp2_hit"):
            continue

        # ── SL FILLED → close trade ──
        if order.order_id == trade.sl_order_id or order.algo_id == trade.sl_order_id:
            logger.info("[WS] SL FILLED %s — closing trade", symbol)
            trade.exit_price = order.price or order.trigger_price or trade.stop_loss
            trade.exit_time = time.time()
            trade.status = "stopped"
            self._calculate_pnl(trade)
            self.state.active_trades.remove(trade)
            self.state.closed_trades.append(trade)
            self._update_portfolio(trade)
            self.save_state()
            # Cancel remaining TP orders
            for oid in (trade.tp1_order_id, trade.tp2_order_id):
                if oid and oid > 0:
                    try:
                        await self._trading_client.cancel_order(symbol, oid)
                    except Exception:
                        pass
            try:
                await send_alert(
                    f"🔴 <b>SL HIT {trade.direction} {symbol}</b>\n"
                    f"P&L: <code>${trade.pnl_usdt:+,.2f} ({trade.pnl_pct:+.2f}%)</code>"
                )
            except Exception:
                pass
            break

        # ── TP1 FILLED → move SL to breakeven ──
        if order.order_id == trade.tp1_order_id or order.algo_id == trade.tp1_order_id:
            logger.info("[WS] TP1 FILLED %s — moving SL to breakeven", symbol)
            trade.status = "tp1_hit"
            trade.tp1_order_id = 0  # Filled, clear ID

            # Cancel old SL
            if trade.sl_order_id and trade.sl_order_id > 0:
                try:
                    await self._trading_client.cancel_order(symbol, trade.sl_order_id)
                except Exception:
                    pass
                trade.sl_order_id = 0

            # Place new SL at breakeven (entry ±0.1%)
            try:
                info = await self._trading_client.get_exchange_info(symbol)
                be_price = trade.entry_price * (1.001 if trade.direction == "LONG" else 0.999)
                be_price = self._trading_client.round_price(be_price, info)
                sl_side = "SELL" if trade.direction == "LONG" else "BUY"
                pos_side = trade.position_side or None

                # Get remaining qty from position
                remaining_qty = self._trading_client.round_quantity(trade.quantity, info)

                await self._place_sl_tp_order(
                    trade, "SL", remaining_qty, be_price,
                    sl_side, pos_side, info, True, time.time(),
                )
                trade.stop_loss = be_price
                self.save_state()
                await send_alert(
                    f"🎯 <b>TP1 HIT {symbol}</b> — SL → breakeven\n"
                    f"New SL: <code>${be_price:,.4f}</code>"
                )
            except Exception as e:
                logger.error("[WS] Failed to move SL to BE for %s: %s", symbol, e)
            break

        # ── TP2 FILLED → fully closed ──
        if order.order_id == trade.tp2_order_id or order.algo_id == trade.tp2_order_id:
            logger.info("[WS] TP2 FILLED %s — trade fully closed", symbol)
            trade.exit_price = order.price or order.trigger_price or trade.take_profit_2
            trade.exit_time = time.time()
            trade.status = "closed"
            self._calculate_pnl(trade)
            self.state.active_trades.remove(trade)
            self.state.closed_trades.append(trade)
            self._update_portfolio(trade)
            self.save_state()
            # Cancel SL (position fully closed)
            if trade.sl_order_id and trade.sl_order_id > 0:
                try:
                    await self._trading_client.cancel_order(symbol, trade.sl_order_id)
                except Exception:
                    pass
            try:
                await send_alert(
                    f"✅ <b>TP2 HIT {trade.direction} {symbol}</b> — fully closed\n"
                    f"P&L: <code>${trade.pnl_usdt:+,.2f} ({trade.pnl_pct:+.2f}%)</code>"
                )
            except Exception:
                pass
            break
```

- [ ] **Step 2: Start market stream in orchestrator start()**

After the user data stream initialization (line ~517), add:

```python
# Start market data stream (public WS — book ticker + mark price)
try:
    from src.services.binance_user_stream import start_market_stream
    self._market_stream = await start_market_stream(testnet=settings.binance_testnet)
    logger.info("Market stream started")
except Exception as e:
    logger.warning("Market stream failed: %s", e)
    self._market_stream = None
```

- [ ] **Step 3: Slow REST reconcile to 60s, add WS disconnect failover**

Change the reconcile loop sleep:

```python
# At end of _verify_sl_tp_loop:
# If WS connected → slow poll (60s). If disconnected → fast poll (3s)
ws_connected = self._user_stream and self._user_stream._running
sleep_time = 60 if ws_connected else 3
await asyncio.sleep(sleep_time)
```

- [ ] **Step 4: Verify syntax + tests**

```bash
python -m py_compile ai-engine/src/services/bot/orchestrator.py
cd ai-engine && python -m pytest tests/ --tb=short
```
Expected: 70/70 PASS

- [ ] **Step 5: Commit**

```bash
git commit -m "feat: WS-driven TP1/SL fill handling, REST → 60s fallback"
```

---

## Task 3: Hedge Bot — Real-Time Price from Market Stream

**Files:**
- Modify: `ai-engine/src/services/hedge_bot.py`

- [ ] **Step 1: Add market stream reference and use it for price**

In `HedgeBot.__init__`, add `self._market_stream = None`.

In `start()`, after trading client init:
```python
from src.services.binance_user_stream import get_market_stream
self._market_stream = get_market_stream()
```

In `_check_symbol()`, replace kline-based price with WS price:

```python
async def _check_symbol(self, symbol: str):
    if not self._trading_client:
        return

    open_count = sum(1 for h in self.active_hedges if h.status == "open")
    if open_count >= self.config.max_hedge_positions:
        return

    open_for_symbol = [h for h in self.active_hedges if h.symbol == symbol and h.status == "open"]

    # Get real-time price from WS (fallback to klines if WS not available)
    price = 0
    if self._market_stream and self._market_stream.is_connected():
        price = self._market_stream.get_price(symbol)

    if price <= 0:
        # Fallback: fetch from klines
        klines = await self._fetch_klines(symbol, self.config.timeframe)
        sr = self._calculate_sr(klines)
        if not sr:
            return
        price = sr["current_price"]
        self._sr_cache[symbol] = {**sr, "updated_at": time.time()}
    else:
        # Still need S/R levels — recalculate every scan cycle
        if symbol not in self._sr_cache or time.time() - self._sr_cache[symbol].get("updated_at", 0) > self.config.scan_interval:
            klines = await self._fetch_klines(symbol, self.config.timeframe)
            sr = self._calculate_sr(klines)
            if sr:
                self._sr_cache[symbol] = {**sr, "updated_at": time.time()}

    sr = self._sr_cache.get(symbol)
    if not sr:
        return

    support = sr["support"]
    resistance = sr["resistance"]
    threshold = self.config.sr_touch_threshold

    has_long = any(h.direction == "LONG" for h in open_for_symbol)
    if not has_long and price <= support * (1 + threshold):
        await self._open_hedge(symbol, "LONG", price, support, resistance)

    has_short = any(h.direction == "SHORT" for h in open_for_symbol)
    if not has_short and price >= resistance * (1 - threshold):
        await self._open_hedge(symbol, "SHORT", price, resistance, support)
```

- [ ] **Step 2: Verify syntax**

```bash
python -m py_compile ai-engine/src/services/hedge_bot.py
```

- [ ] **Step 3: Commit**

```bash
git commit -m "feat: hedge bot uses WS book ticker for real-time price"
```

---

## Task 4: Stop market stream on shutdown

**Files:**
- Modify: `ai-engine/src/services/bot/orchestrator.py`

- [ ] **Step 1: Add market stream cleanup to stop()**

In the `stop()` method, after user stream cleanup:

```python
if self._market_stream:
    from src.services.binance_user_stream import stop_market_stream
    await stop_market_stream()
    self._market_stream = None
```

- [ ] **Step 2: Run all tests**

```bash
cd ai-engine && python -m pytest tests/ --tb=short
```
Expected: 70/70 PASS

- [ ] **Step 3: Commit + deploy**

```bash
git commit -m "feat: complete WebSocket real-time architecture"
git push origin main
railway up
```

---

## Verification

After all tasks:

1. **Test suite:** 70/70 PASS
2. **Deploy:** `railway up` → check logs for "Book ticker stream connected" + "Mark price stream connected"
3. **Latency check:** Open a position → verify TP1 fill triggers SL breakeven in <1s (check Telegram alert timestamps)
4. **Fallback check:** If WS disconnects, reconcile speeds up to 3s automatically
