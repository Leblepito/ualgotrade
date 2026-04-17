"""Binance User Data Stream — real-time position & order tracking via WebSocket.

Listens to ACCOUNT_UPDATE and ORDER_TRADE_UPDATE events.
Maintains a live snapshot of positions and orders in memory.
No file-based state needed — truth comes from Binance.
"""

import asyncio
import hashlib
import hmac
import json
import logging
import time
from dataclasses import dataclass, field
from urllib.parse import urlencode

import httpx

logger = logging.getLogger(__name__)

TESTNET_WS = "wss://stream.binancefuture.com/ws/"
LIVE_WS = "wss://fstream.binance.com/ws/"


@dataclass
class LivePosition:
    symbol: str
    side: str  # LONG or SHORT
    quantity: float
    entry_price: float
    unrealized_pnl: float = 0.0
    position_side: str = ""  # LONG, SHORT, or BOTH (hedge vs one-way)


@dataclass
class LiveOrder:
    order_id: int
    algo_id: int
    symbol: str
    side: str
    order_type: str  # STOP_MARKET, TAKE_PROFIT_MARKET, etc.
    quantity: float
    price: float
    trigger_price: float
    status: str  # NEW, FILLED, CANCELED, EXPIRED
    timestamp: float = 0.0
    position_side: str = ""  # LONG, SHORT, or BOTH (hedge vs one-way)


class BinanceUserDataStream:
    """Manages Binance User Data Stream for real-time account updates."""

    def __init__(self, api_key: str, api_secret: str, testnet: bool = True):
        self.api_key = api_key
        self.api_secret = api_secret
        self.testnet = testnet
        self.base_url = "https://demo-fapi.binance.com" if testnet else "https://fapi.binance.com"
        self.ws_url = TESTNET_WS if testnet else LIVE_WS

        # Live state
        self.positions: dict[tuple[str, str], LivePosition] = {}  # (symbol, positionSide) → position
        self.orders: dict[str, list[LiveOrder]] = {}   # symbol → list of orders
        self._listen_key: str = ""
        self._ws_task: asyncio.Task | None = None
        self._keepalive_task: asyncio.Task | None = None
        self._running = False

        # Callbacks
        self._on_position_update: list = []
        self._on_order_update: list = []

    def _headers(self):
        return {"X-MBX-APIKEY": self.api_key}

    # ── Listen Key Management ─────────────────────────────────────

    async def _create_listen_key(self) -> str:
        async with httpx.AsyncClient(timeout=10) as c:
            r = await c.post(
                f"{self.base_url}/fapi/v1/listenKey",
                headers=self._headers(),
            )
            r.raise_for_status()
            key = r.json().get("listenKey", "")
            logger.info("Created listen key: %s...", key[:8])
            return key

    async def _keepalive_listen_key(self):
        """Ping listen key every 30 minutes to keep it alive."""
        while self._running:
            try:
                await asyncio.sleep(1800)  # 30 min
                async with httpx.AsyncClient(timeout=10) as c:
                    await c.put(
                        f"{self.base_url}/fapi/v1/listenKey",
                        headers=self._headers(),
                    )
                    logger.debug("Listen key keepalive sent")
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.warning("ListenKey keepalive failed: %s — retrying in 60s", e)
                await asyncio.sleep(60)  # Retry sooner after failure
                continue

    # ── Initial State Load (REST) ─────────────────────────────────

    async def load_initial_state(self):
        """Load current positions and open orders from REST API."""
        # Positions
        try:
            async with httpx.AsyncClient(timeout=10) as c:
                params = self._sign({})
                r = await c.get(
                    f"{self.base_url}/fapi/v2/positionRisk",
                    params=params, headers=self._headers(),
                )
                if r.is_success:
                    for p in r.json():
                        amt = abs(float(p.get("positionAmt", 0)))
                        if amt == 0:
                            continue
                        sym = p["symbol"]
                        pos_side = p.get("positionSide", "BOTH")
                        self.positions[(sym, pos_side)] = LivePosition(
                            symbol=sym,
                            side="LONG" if float(p["positionAmt"]) > 0 else "SHORT",
                            quantity=amt,
                            entry_price=float(p.get("entryPrice", 0)),
                            unrealized_pnl=float(p.get("unRealizedProfit", 0)),
                            position_side=pos_side,
                        )
                    logger.info("Loaded %d positions from REST", len(self.positions))
        except Exception as e:
            logger.error("Failed to load positions: %s", e)

        # Open orders (SL/TP now placed as regular STOP_MARKET/TAKE_PROFIT_MARKET)
        try:
            async with httpx.AsyncClient(timeout=10) as c:
                params = self._sign({})
                r = await c.get(
                    f"{self.base_url}/fapi/v1/openOrders",
                    params=params, headers=self._headers(),
                )
                if r.is_success:
                    order_list = r.json() if isinstance(r.json(), list) else []
                    for o in order_list:
                        sym = o.get("symbol", "")
                        order = LiveOrder(
                            order_id=o.get("orderId", 0),
                            algo_id=0,
                            symbol=sym,
                            side=o.get("side", ""),
                            order_type=o.get("type", ""),
                            quantity=float(o.get("origQty", 0)),
                            price=float(o.get("price", 0)),
                            trigger_price=float(o.get("stopPrice", 0)),
                            status=o.get("status", "NEW"),
                        )
                        if sym not in self.orders:
                            self.orders[sym] = []
                        self.orders[sym].append(order)

                    total = sum(len(v) for v in self.orders.values())
                    logger.info("Loaded %d open orders from REST", total)
        except Exception as e:
            logger.error("Failed to load open orders: %s", e)

    def _sign(self, params: dict) -> dict:
        params["timestamp"] = int(time.time() * 1000)
        query = urlencode(params)
        sig = hmac.new(
            self.api_secret.encode(), query.encode(), hashlib.sha256
        ).hexdigest()
        params["signature"] = sig
        return params

    # ── WebSocket Connection ──────────────────────────────────────

    async def start(self):
        """Start the User Data Stream."""
        self._running = True
        self._listen_key = await self._create_listen_key()
        await self.load_initial_state()
        self._ws_task = asyncio.create_task(self._ws_loop())
        self._keepalive_task = asyncio.create_task(self._keepalive_listen_key())
        logger.info("User Data Stream started")

    async def stop(self):
        self._running = False
        for task in (self._ws_task, self._keepalive_task):
            if task:
                task.cancel()
                try:
                    await task
                except asyncio.CancelledError:
                    pass

    async def _ws_loop(self):
        """WebSocket event loop with auto-reconnect."""
        import websockets

        while self._running:
            try:
                url = f"{self.ws_url}{self._listen_key}"
                async with websockets.connect(url) as ws:
                    logger.info("User Data Stream connected")
                    async for msg in ws:
                        try:
                            data = json.loads(msg)
                            event = data.get("e", "")

                            if event == "ACCOUNT_UPDATE":
                                await self._handle_account_update(data)
                            elif event in ("ORDER_TRADE_UPDATE", "CONDITIONAL_ORDER_TRADE_UPDATE"):
                                await self._handle_order_update(data)

                        except Exception as e:
                            logger.error("WS message parse error: %s", e)

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.warning("WS disconnected: %s — reconnecting in 5s", e)
                await asyncio.sleep(5)
                # Refresh listen key
                try:
                    self._listen_key = await self._create_listen_key()
                except Exception:
                    pass
                try:
                    await self.load_initial_state()
                    logger.info("Reloaded initial state after WebSocket reconnect")
                except Exception as reload_err:
                    logger.warning("Failed to reload initial state after reconnect: %s", reload_err)

    # ── Event Handlers ────────────────────────────────────────────

    async def _handle_account_update(self, data: dict):
        """Handle ACCOUNT_UPDATE — position changes."""
        account = data.get("a", {})
        for p in account.get("P", []):
            sym = p.get("s", "")
            amt = abs(float(p.get("pa", 0)))
            entry = float(p.get("ep", 0))
            pnl = float(p.get("up", 0))

            pos_side = p.get("ps", "BOTH")
            key = (sym, pos_side)

            if amt == 0:
                # Position closed
                if key in self.positions:
                    del self.positions[key]
                    logger.info("[WS] Position closed: %s %s", sym, pos_side)
                    for cb in self._on_position_update:
                        await cb(sym, None)
            else:
                side = "LONG" if float(p.get("pa", 0)) > 0 else "SHORT"
                pos = LivePosition(symbol=sym, side=side, quantity=amt,
                                   entry_price=entry, unrealized_pnl=pnl,
                                   position_side=pos_side)
                self.positions[key] = pos
                logger.info("[WS] Position update: %s %s %s qty=%.6f", sym, pos_side, side, amt)
                for cb in self._on_position_update:
                    await cb(sym, pos)

    async def _handle_order_update(self, data: dict):
        """Handle ORDER_TRADE_UPDATE / CONDITIONAL_ORDER_TRADE_UPDATE."""
        o = data.get("o", {})
        sym = o.get("s", "")
        status = o.get("X", o.get("os", ""))
        raw_oid = o.get("i", o.get("algoId", 0))
        raw_algo = o.get("algoId", 0)
        # Ensure int — Binance may send string or int depending on event type
        oid = int(raw_oid) if raw_oid else 0
        algo_id = int(raw_algo) if raw_algo else 0
        side = o.get("S", "")
        otype = o.get("o", o.get("ot", ""))
        qty = float(o.get("q", 0))
        price = float(o.get("p", 0))
        trigger = float(o.get("sp", o.get("tp", 0)))

        pos_side = o.get("ps", "")
        order = LiveOrder(
            order_id=oid, algo_id=algo_id,
            symbol=sym, side=side, order_type=otype,
            quantity=qty, price=price, trigger_price=trigger,
            status=status, timestamp=time.time(),
            position_side=pos_side,
        )

        if status in ("NEW", "PARTIALLY_FILLED"):
            if sym not in self.orders:
                self.orders[sym] = []
            # Avoid duplicates
            self.orders[sym] = [x for x in self.orders[sym] if x.order_id != oid]
            self.orders[sym].append(order)
        elif status in ("FILLED", "CANCELED", "CANCELLED", "EXPIRED"):
            if sym in self.orders:
                self.orders[sym] = [x for x in self.orders[sym] if x.order_id != oid]

        logger.info("[WS] Order %s: %s %s %s qty=%.6f status=%s",
                     oid, sym, side, otype, qty, status)

        for cb in self._on_order_update:
            await cb(sym, order)

    # ── Query Methods ─────────────────────────────────────────────

    def get_position(self, symbol: str, position_side: str = "") -> LivePosition | None:
        if position_side:
            return self.positions.get((symbol, position_side))
        # No position_side specified — search all keys for matching symbol
        for (sym, _ps), pos in self.positions.items():
            if sym == symbol:
                return pos
        return None

    def get_orders(self, symbol: str) -> list[LiveOrder]:
        return self.orders.get(symbol, [])

    def get_order_count(self, symbol: str) -> int:
        return len(self.orders.get(symbol, []))

    def has_sl_tp(self, symbol: str) -> bool:
        """Check if symbol has at least 1 SL + 1 TP order."""
        orders = self.get_orders(symbol)
        has_sl = any(o.order_type in ("STOP_MARKET", "STOP") for o in orders)
        has_tp = any(o.order_type in ("TAKE_PROFIT_MARKET", "TAKE_PROFIT") for o in orders)
        return has_sl and has_tp

    def get_all_positions(self) -> dict[tuple[str, str], LivePosition]:
        return dict(self.positions)

    def get_total_order_count(self) -> int:
        return sum(len(v) for v in self.orders.values())


# Singleton
_user_stream: BinanceUserDataStream | None = None


def get_user_stream() -> BinanceUserDataStream | None:
    return _user_stream


async def start_user_stream(api_key: str, api_secret: str, testnet: bool = True) -> BinanceUserDataStream:
    global _user_stream
    if _user_stream:
        await _user_stream.stop()
    _user_stream = BinanceUserDataStream(api_key, api_secret, testnet)
    await _user_stream.start()
    return _user_stream


async def stop_user_stream():
    global _user_stream
    if _user_stream:
        await _user_stream.stop()
        _user_stream = None


# ── Market Data Stream (Public WebSocket) ─────────────────────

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


# ── Market Stream Singleton ──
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
