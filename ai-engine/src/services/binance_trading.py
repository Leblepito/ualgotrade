"""Lightweight async Binance trading client using httpx + HMAC-SHA256.

Supports Binance Demo (https://demo-fapi.binance.com) and Live.
No external dependencies beyond httpx (already used for market data).
"""

import asyncio
import hashlib
import hmac
import logging
import time
from urllib.parse import urlencode

import httpx

logger = logging.getLogger(__name__)

DEMO_SPOT = "https://testnet.binance.vision"
DEMO_FUTURES = "https://demo-fapi.binance.com"
# Legacy aliases
TESTNET_SPOT = DEMO_SPOT
TESTNET_FUTURES = DEMO_FUTURES
LIVE_BASES = [
    "https://data-api.binance.vision",
    "https://api1.binance.com",
    "https://api2.binance.com",
    "https://api3.binance.com",
    "https://api.binance.com",
]


class BinanceTradingClient:
    """Async Binance trading client with HMAC signing.

    Supports Spot and Futures in demo (testnet) and live modes.
    Automatically detects region blocks (HTTP 451) and selects working endpoint.
    """

    def __init__(
        self,
        api_key: str,
        api_secret: str,
        *,
        testnet: bool = True,
        market_type: str = "spot",  # "spot" or "futures"
        hedge_mode: bool = False,
    ):
        self.api_key = api_key
        self.api_secret = api_secret
        self.testnet = testnet
        self.market_type = market_type
        self._hedge_mode = hedge_mode
        self._exchange_info_cache: dict[str, dict] = {}
        self._base_tested = False

        # Set initial base URL — config-driven for demo/testnet
        if testnet:
            if market_type == "futures":
                try:
                    from src.config import settings
                    self.base_url = settings.binance_testnet_base_url or DEMO_FUTURES
                except ImportError:
                    self.base_url = DEMO_FUTURES
                self._api_prefix = "/fapi/v1"
            else:
                self.base_url = DEMO_SPOT
                self._api_prefix = "/api/v3"
        else:
            self.base_url = LIVE_BASES[0]
            self._api_prefix = "/api/v3"

    async def _ensure_connectivity(self):
        """Test connectivity, detect hedge mode, switch to working endpoint if needed."""
        if self._base_tested:
            return

        async with httpx.AsyncClient(timeout=5) as c:
            # Try current base first
            try:
                r = await c.get(f"{self.base_url}{self._api_prefix}/ping")
                if r.status_code == 200:
                    self._base_tested = True
                    logger.info("Binance connectivity OK: %s", self.base_url)
                    # Auto-detect hedge mode from Binance account
                    if self.market_type == "futures":
                        try:
                            params = self._sign({})
                            r2 = await c.get(
                                f"{self.base_url}/fapi/v1/positionSide/dual",
                                params=params, headers=self._headers(),
                            )
                            if r2.is_success:
                                dual = r2.json().get("dualSidePosition", False)
                                if dual != self._hedge_mode:
                                    logger.info("Auto-detected hedge mode: %s (was %s)", dual, self._hedge_mode)
                                    self._hedge_mode = dual
                        except Exception as e:
                            logger.debug("Hedge mode detection failed: %s", e)
                    return
            except (ConnectionError, TimeoutError, httpx.ConnectError, httpx.TimeoutException) as e:
                logger.warning("Binance connection failed: %s", e)

            # If demo spot is blocked, try futures demo
            if self.testnet and self.market_type == "spot":
                try:
                    r = await c.get(f"{DEMO_FUTURES}/fapi/v1/ping")
                    if r.status_code == 200:
                        logger.info("Spot demo blocked, switching to Futures demo")
                        self.base_url = DEMO_FUTURES
                        self._api_prefix = "/fapi/v1"
                        self.market_type = "futures"
                        self._base_tested = True
                        return
                except (ConnectionError, TimeoutError, httpx.ConnectError, httpx.TimeoutException) as e:
                    logger.warning("Futures testnet connection failed: %s", e)

            # If testnet is fully blocked, try live endpoints
            if not self.testnet:
                for base in LIVE_BASES:
                    try:
                        r = await c.get(f"{base}/api/v3/ping")
                        if r.status_code == 200:
                            self.base_url = base
                            self._base_tested = True
                            logger.info("Using live endpoint: %s", base)
                            return
                    except Exception as e:
                        logger.debug("Live endpoint %s unreachable: %s", base, e)
                        continue

            logger.warning("No working Binance endpoint found from this region")

    def _sign(self, params: dict) -> dict:
        """Add timestamp and HMAC-SHA256 signature to params."""
        params["timestamp"] = int(time.time() * 1000)
        query = urlencode(params)
        signature = hmac.new(
            self.api_secret.encode(), query.encode(), hashlib.sha256
        ).hexdigest()
        params["signature"] = signature
        return params

    def _headers(self) -> dict:
        return {"X-MBX-APIKEY": self.api_key}

    # ── Account ──────────────────────────────────────────────────────

    async def get_account(self) -> dict:
        """Get account info and balances."""
        await self._ensure_connectivity()
        params = self._sign({})
        path = "/fapi/v2/account" if self.market_type == "futures" else f"{self._api_prefix}/account"
        async with httpx.AsyncClient(timeout=10) as c:
            r = await c.get(
                f"{self.base_url}{path}",
                params=params,
                headers=self._headers(),
            )
            r.raise_for_status()
            data = r.json()

            # Normalize futures response to match spot format
            if self.market_type == "futures":
                balances = []
                for asset_info in data.get("assets", []):
                    bal = float(asset_info.get("walletBalance", 0))
                    if bal > 0:
                        balances.append({
                            "asset": asset_info["asset"],
                            "free": str(asset_info.get("availableBalance", 0)),
                            "locked": str(float(asset_info.get("walletBalance", 0)) - float(asset_info.get("availableBalance", 0))),
                        })
                data["balances"] = balances
            return data

    async def get_balance(self, asset: str = "USDT") -> dict:
        """Get balance for a specific asset."""
        account = await self.get_account()
        for b in account.get("balances", []):
            if b["asset"] == asset:
                return {
                    "asset": asset,
                    "free": float(b["free"]),
                    "locked": float(b["locked"]),
                    "total": float(b["free"]) + float(b["locked"]),
                }
        return {"asset": asset, "free": 0, "locked": 0, "total": 0}

    # ── Exchange Info ────────────────────────────────────────────────

    async def get_exchange_info(self, symbol: str) -> dict:
        """Get trading rules (lot size, price precision) for a symbol."""
        if symbol in self._exchange_info_cache:
            return self._exchange_info_cache[symbol]

        await self._ensure_connectivity()
        path = f"{self._api_prefix}/exchangeInfo"
        async with httpx.AsyncClient(timeout=10) as c:
            r = await c.get(
                f"{self.base_url}{path}",
                params={"symbol": symbol},
            )
            r.raise_for_status()
            data = r.json()

        info = {"step_size": 0.001, "tick_size": 0.01, "min_notional": 10.0,
                "quantity_precision": 3, "price_precision": 2}

        for s in data.get("symbols", []):
            if s["symbol"] == symbol:
                info["price_precision"] = s.get("quotePrecision", 8)
                for f in s.get("filters", []):
                    if f["filterType"] == "LOT_SIZE":
                        info["step_size"] = float(f["stepSize"])
                        # Derive precision from step size
                        ss = f["stepSize"].rstrip("0")
                        info["quantity_precision"] = max(0, len(ss.split(".")[-1]) if "." in ss else 0)
                        info["min_qty"] = float(f["minQty"])
                    elif f["filterType"] == "PRICE_FILTER":
                        info["tick_size"] = float(f["tickSize"])
                        ts = f["tickSize"].rstrip("0")
                        info["price_precision"] = max(0, len(ts.split(".")[-1]) if "." in ts else 0)
                    elif f["filterType"] == "NOTIONAL" or f["filterType"] == "MIN_NOTIONAL":
                        info["min_notional"] = float(f.get("minNotional", 10))
                break

        # Evict oldest entry if cache exceeds max size (prevent unbounded growth)
        _MAX_EXCHANGE_INFO_CACHE = 200
        if len(self._exchange_info_cache) >= _MAX_EXCHANGE_INFO_CACHE:
            oldest_key = next(iter(self._exchange_info_cache))
            del self._exchange_info_cache[oldest_key]
        self._exchange_info_cache[symbol] = info
        return info

    # ── Futures-specific ──────────────────────────────────────────────

    async def set_leverage(self, symbol: str, leverage: int) -> dict:
        """Set leverage for a futures symbol. No-op for spot."""
        if self.market_type != "futures":
            return {"leverage": 1, "symbol": symbol}
        await self._ensure_connectivity()
        params = self._sign({"symbol": symbol, "leverage": leverage})
        async with httpx.AsyncClient(timeout=10) as c:
            r = await c.post(
                f"{self.base_url}/fapi/v1/leverage",
                params=params,
                headers=self._headers(),
            )
            r.raise_for_status()
            result = r.json()
            logger.info("Set leverage %sx for %s", leverage, symbol)
            return result

    async def set_margin_type(self, symbol: str, margin_type: str = "ISOLATED") -> dict:
        """Set margin type (ISOLATED or CROSSED) for a futures symbol."""
        if self.market_type != "futures":
            return {"symbol": symbol, "marginType": margin_type}
        await self._ensure_connectivity()
        params = self._sign({"symbol": symbol, "marginType": margin_type})
        async with httpx.AsyncClient(timeout=10) as c:
            r = await c.post(
                f"{self.base_url}/fapi/v1/marginType",
                params=params,
                headers=self._headers(),
            )
            # 400 means it's already set to the requested type
            if r.status_code == 400:
                return {"symbol": symbol, "marginType": margin_type, "already_set": True}
            r.raise_for_status()
            return r.json()

    async def set_position_mode(self, hedge: bool = True) -> dict:
        """Enable or disable hedge mode (dual position side) for futures.

        Hedge mode allows simultaneous LONG and SHORT positions on the same symbol.
        No-op for spot. Returns silently if already in the requested mode.
        """
        if self.market_type != "futures":
            return {"dualSidePosition": False}
        await self._ensure_connectivity()
        params = self._sign({"dualSidePosition": "true" if hedge else "false"})
        async with httpx.AsyncClient(timeout=10) as c:
            r = await c.post(
                f"{self.base_url}/fapi/v1/positionSide/dual",
                params=params,
                headers=self._headers(),
            )
            if r.status_code == 400:
                # Already in the requested mode
                logger.info("Position mode already set to hedge=%s", hedge)
                return {"dualSidePosition": hedge, "already_set": True}
            r.raise_for_status()
            self._hedge_mode = hedge
            logger.info("Position mode set to hedge=%s", hedge)
            return r.json()

    async def get_position_mode(self) -> dict:
        """Query current position mode (one-way or hedge)."""
        if self.market_type != "futures":
            return {"dualSidePosition": False}
        await self._ensure_connectivity()
        params = self._sign({})
        async with httpx.AsyncClient(timeout=10) as c:
            r = await c.get(
                f"{self.base_url}/fapi/v1/positionSide/dual",
                params=params,
                headers=self._headers(),
            )
            r.raise_for_status()
            data = r.json()
            self._hedge_mode = data.get("dualSidePosition", False)
            return data

    # ── Orders ───────────────────────────────────────────────────────

    async def create_market_order(
        self, symbol: str, side: str, quantity: float,
        position_side: str | None = None,
    ) -> dict:
        """Place a MARKET order. side: BUY or SELL.

        position_side: "LONG" or "SHORT" for hedge mode, None for one-way.
        """
        await self._ensure_connectivity()

        # Auto-round quantity to exchange precision
        try:
            info = await self.get_exchange_info(symbol)
            quantity = self.round_quantity(quantity, info)
        except Exception as e:
            logger.debug("Exchange info fetch failed for %s, using raw quantity: %s", symbol, e)

        order_params: dict = {
            "symbol": symbol,
            "side": side.upper(),
            "type": "MARKET",
            "quantity": f"{quantity}",
        }
        # Hedge mode: must send positionSide. If not provided, infer from side.
        if self._hedge_mode and self.market_type == "futures":
            ps = position_side.upper() if position_side else ("LONG" if side.upper() == "BUY" else "SHORT")
            order_params["positionSide"] = ps
        params = self._sign(order_params)
        async with httpx.AsyncClient(timeout=10) as c:
            r = await c.post(
                f"{self.base_url}{self._api_prefix}/order",
                params=params,
                headers=self._headers(),
            )
            if not r.is_success:
                error_body = r.text[:300]
                logger.error("MARKET order failed %s %s qty=%s → %d: %s",
                             side, symbol, quantity, r.status_code, error_body)
                r.raise_for_status()
            order = r.json()
            logger.info("MARKET %s %s qty=%s → orderId=%s status=%s",
                        side, symbol, quantity, order.get("orderId"), order.get("status"))
            return order

    async def create_limit_order(
        self, symbol: str, side: str, quantity: float, price: float,
        time_in_force: str = "GTC",
        position_side: str | None = None,
        reduce_only: bool = False,
    ) -> dict:
        """Place a LIMIT order.

        position_side: "LONG" or "SHORT" for hedge mode, None for one-way.
        reduce_only: True for take-profit orders that close a position (futures only).
        """
        await self._ensure_connectivity()
        exchange_info = await self.get_exchange_info(symbol)
        order_params: dict = {
            "symbol": symbol,
            "side": side.upper(),
            "type": "LIMIT",
            "timeInForce": time_in_force,
            "quantity": f"{quantity:.{exchange_info['quantity_precision']}f}",
            "price": f"{price:.{exchange_info['price_precision']}f}",
        }
        if position_side and self._hedge_mode and self.market_type == "futures":
            order_params["positionSide"] = position_side.upper()
        # reduceOnly removed — causes 400 on Binance Futures testnet with quantity
        params = self._sign(order_params)
        async with httpx.AsyncClient(timeout=10) as c:
            r = await c.post(
                f"{self.base_url}{self._api_prefix}/order",
                params=params,
                headers=self._headers(),
            )
            r.raise_for_status()
            order = r.json()
            logger.info("LIMIT %s %s qty=%s price=%s → orderId=%s",
                        side, symbol, quantity, price, order.get("orderId"))
            return order

    async def create_stop_loss_order(
        self, symbol: str, side: str, quantity: float,
        stop_price: float, limit_price: float | None = None,
        position_side: str | None = None,
    ) -> dict:
        """Place a stop-loss via Binance Algo Order API (/fapi/v1/algoOrder).

        Since 2025-12-09, Binance requires conditional orders (STOP_MARKET etc.)
        to use the Algo Order endpoint instead of /fapi/v1/order.
        """
        await self._ensure_connectivity()
        exchange_info = await self.get_exchange_info(symbol)

        if self.market_type == "futures":
            # STOP (stop-limit) via Algo endpoint — 0.1% offset to avoid slippage
            offset = 1 - 0.001 if side.upper() == "SELL" else 1 + 0.001
            sl_limit_price = stop_price * offset
            order_params: dict = {
                "algoType": "CONDITIONAL",
                "symbol": symbol,
                "side": side.upper(),
                "type": "STOP",
                "quantity": f"{quantity:.{exchange_info['quantity_precision']}f}",
                "triggerPrice": f"{stop_price:.{exchange_info['price_precision']}f}",
                "price": f"{sl_limit_price:.{exchange_info['price_precision']}f}",
            }
            if self._hedge_mode:
                ps = position_side.upper() if position_side else ("LONG" if side.upper() == "BUY" else "SHORT")
                order_params["positionSide"] = ps
            params = self._sign(order_params)

            async with httpx.AsyncClient(timeout=10) as c:
                r = await c.post(
                    f"{self.base_url}/fapi/v1/algoOrder",
                    params=params,
                    headers=self._headers(),
                )
        else:
            # Spot — use regular endpoint
            if limit_price is None:
                offset = 1 - 0.001 if side.upper() == "SELL" else 1 + 0.001
                limit_price = stop_price * offset
            params = self._sign({
                "symbol": symbol, "side": side.upper(),
                "type": "STOP_LOSS_LIMIT", "timeInForce": "GTC",
                "quantity": f"{quantity:.{exchange_info['quantity_precision']}f}",
                "price": f"{limit_price:.{exchange_info['price_precision']}f}",
                "stopPrice": f"{stop_price:.{exchange_info['price_precision']}f}",
            })
            async with httpx.AsyncClient(timeout=10) as c:
                r = await c.post(
                    f"{self.base_url}{self._api_prefix}/order",
                    params=params,
                    headers=self._headers(),
                )

        if not r.is_success:
            error_body = r.text
            try:
                ej = r.json()
                error_body = f"code={ej.get('code')} msg={ej.get('msg')}"
            except Exception:
                pass
            error_msg = f"SL rejected: {symbol} {side} trigger={stop_price} → {r.status_code}: {error_body}"
            logger.error(error_msg)
            raise Exception(error_msg)
        order = r.json()
        logger.info("SL_ALGO %s %s qty=%s trigger=%s → algoId=%s",
                    side, symbol, quantity, stop_price, order.get("algoId", order.get("orderId")))
        return order

    async def create_take_profit_order(
        self, symbol: str, side: str, quantity: float,
        stop_price: float,
        position_side: str | None = None,
    ) -> dict:
        """Place a take-profit via Binance Algo Order API (/fapi/v1/algoOrder).

        Since 2025-12-09, Binance requires conditional orders to use Algo endpoint.
        """
        await self._ensure_connectivity()
        exchange_info = await self.get_exchange_info(symbol)

        if self.market_type == "futures":
            order_params: dict = {
                "algoType": "CONDITIONAL",
                "symbol": symbol,
                "side": side.upper(),
                "type": "TAKE_PROFIT_MARKET",
                "quantity": f"{quantity:.{exchange_info['quantity_precision']}f}",
                "triggerPrice": f"{stop_price:.{exchange_info['price_precision']}f}",
            }
            if self._hedge_mode:
                ps = position_side.upper() if position_side else ("LONG" if side.upper() == "BUY" else "SHORT")
                order_params["positionSide"] = ps
            params = self._sign(order_params)

            async with httpx.AsyncClient(timeout=10) as c:
                r = await c.post(
                    f"{self.base_url}/fapi/v1/algoOrder",
                    params=params,
                    headers=self._headers(),
                )
        else:
            params = self._sign({
                "symbol": symbol, "side": side.upper(),
                "type": "LIMIT", "timeInForce": "GTC",
                "quantity": f"{quantity:.{exchange_info['quantity_precision']}f}",
                "price": f"{stop_price:.{exchange_info['price_precision']}f}",
            })
            async with httpx.AsyncClient(timeout=10) as c:
                r = await c.post(
                    f"{self.base_url}{self._api_prefix}/order",
                    params=params,
                    headers=self._headers(),
                )

        if not r.is_success:
            error_body = r.text
            try:
                ej = r.json()
                error_body = f"code={ej.get('code')} msg={ej.get('msg')}"
            except Exception:
                pass
            error_msg = f"TP rejected: {symbol} {side} trigger={stop_price} → {r.status_code}: {error_body}"
            logger.error(error_msg)
            raise Exception(error_msg)
        order = r.json()
        logger.info("TP_ALGO %s %s qty=%s trigger=%s → algoId=%s",
                    side, symbol, quantity, stop_price, order.get("algoId", order.get("orderId")))
        return order

    async def cancel_order(self, symbol: str, order_id: int) -> dict:
        """Cancel an open order — tries regular endpoint first, then algo order."""
        await self._ensure_connectivity()

        # Try regular order cancel
        try:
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
        except Exception:
            pass

        # Try algo order cancel (SL/TP created via /fapi/v1/algoOrder)
        try:
            params = self._sign({"algoId": order_id})
            async with httpx.AsyncClient(timeout=10) as c:
                r = await c.delete(
                    f"{self.base_url}/fapi/v1/algoOrder",
                    params=params,
                    headers=self._headers(),
                )
                if r.is_success:
                    logger.info("Cancelled algo order %s on %s", order_id, symbol)
                    return r.json()
                error_body = r.text
                try:
                    ej = r.json()
                    error_body = f"code={ej.get('code')} msg={ej.get('msg')}"
                except Exception:
                    pass
                # -2011 = already cancelled/filled — benign, log at debug
                if "2011" in str(error_body):
                    logger.debug("Algo cancel skipped %s %s (already done): %s", symbol, order_id, error_body)
                else:
                    logger.warning("Algo cancel failed %s %s: %s", symbol, order_id, error_body)
        except Exception as e:
            logger.warning("Algo cancel exception %s %s: %s", symbol, order_id, e)

        raise Exception(f"Failed to cancel order {order_id} on {symbol}")

    async def get_order(self, symbol: str, order_id: int) -> dict:
        """Query an order's status — tries regular order first, then algo order."""
        await self._ensure_connectivity()
        # Try regular order
        try:
            params = self._sign({"symbol": symbol, "orderId": order_id})
            async with httpx.AsyncClient(timeout=10) as c:
                r = await c.get(
                    f"{self.base_url}{self._api_prefix}/order",
                    params=params,
                    headers=self._headers(),
                )
                if r.is_success:
                    return r.json()
        except Exception:
            pass

        # Try algo order
        try:
            params = self._sign({"algoId": order_id})
            async with httpx.AsyncClient(timeout=10) as c:
                r = await c.get(
                    f"{self.base_url}/fapi/v1/algoOrder",
                    params=params,
                    headers=self._headers(),
                )
                if r.is_success:
                    data = r.json()
                    # Normalize algo order status to match regular order format
                    algo_status = data.get("algoStatus", data.get("status", ""))
                    # Algo statuses: NEW, TRIGGERED, FILLED, CANCELED, EXPIRED, ERROR
                    status_map = {
                        "TRIGGERED": "FILLED",
                        "FILLED": "FILLED",
                        "CANCELED": "CANCELED",
                        "CANCELLED": "CANCELED",
                        "EXPIRED": "EXPIRED",
                        "ERROR": "EXPIRED",
                    }
                    data["status"] = status_map.get(algo_status, algo_status)
                    return data
        except Exception:
            pass

        return {"status": "UNKNOWN", "orderId": order_id}

    async def get_open_orders(self, symbol: str | None = None) -> list[dict]:
        """Get all open orders, optionally filtered by symbol."""
        await self._ensure_connectivity()
        p: dict = {}
        if symbol:
            p["symbol"] = symbol
        params = self._sign(p)
        async with httpx.AsyncClient(timeout=10) as c:
            r = await c.get(
                f"{self.base_url}{self._api_prefix}/openOrders",
                params=params,
                headers=self._headers(),
            )
            r.raise_for_status()
            return r.json()

    async def get_open_algo_orders(self, symbol: str | None = None) -> list[dict]:
        """Get all open algo orders (SL/TP conditional orders).

        Returns list of algo orders with algoId, symbol, side, type, triggerPrice etc.
        """
        await self._ensure_connectivity()
        p: dict = {}
        if symbol:
            p["symbol"] = symbol
        params = self._sign(p)
        try:
            async with httpx.AsyncClient(timeout=10) as c:
                r = await c.get(
                    f"{self.base_url}/fapi/v1/openAlgoOrders",
                    params=params,
                    headers=self._headers(),
                )
                if r.is_success:
                    raw = r.json()
                    # Binance returns {"orders": [...]} or just [...] depending on endpoint version
                    if isinstance(raw, list):
                        return raw
                    return raw.get("orders", []) if isinstance(raw, dict) else []
                logger.warning("get_open_algo_orders failed: %s %s", r.status_code, r.text[:100])
                return []
        except Exception as e:
            logger.warning("get_open_algo_orders exception: %s", e)
            return []

    async def get_all_open_orders(self, symbol: str | None = None) -> list[dict]:
        """Get ALL open orders (regular + algo) for a symbol.

        Returns unified list with 'order_id' and 'type' fields.
        Algo orders include algoId as order_id, type = STOP_MARKET / TAKE_PROFIT_MARKET.
        """
        regular = []
        algo = []
        try:
            regular = await self.get_open_orders(symbol)
        except Exception as e:
            logger.warning("get_open_orders failed (symbol=%s): %s", symbol, e)
        try:
            algo = await self.get_open_algo_orders(symbol)
        except Exception as e:
            logger.warning("get_open_algo_orders failed (symbol=%s): %s", symbol, e)

        # Normalize algo orders to have orderId field
        for ao in algo:
            if "orderId" not in ao and "algoId" in ao:
                ao["orderId"] = ao["algoId"]
        return regular + algo

    async def cancel_all_orders(self, symbol: str) -> list[dict]:
        """Cancel all open orders for a symbol."""
        await self._ensure_connectivity()
        params = self._sign({"symbol": symbol})
        async with httpx.AsyncClient(timeout=10) as c:
            r = await c.delete(
                f"{self.base_url}{self._api_prefix}/openOrders",
                params=params,
                headers=self._headers(),
            )
            if r.status_code == 400:
                return []
            r.raise_for_status()
            return r.json()

    async def cancel_all_symbol_orders(self, symbol: str) -> int:
        """Cancel ALL orders for a symbol — regular + algo. Returns count cancelled."""
        cancelled = 0

        # 1. DELETE /fapi/v1/allOpenOrders — cancels ALL regular orders for symbol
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
                        logger.info("Cancelled %d regular orders for %s", count, symbol)
                    else:
                        logger.debug("No regular orders to cancel for %s", symbol)
                    cancelled += count
        except Exception as e:
            logger.warning("allOpenOrders cancel failed for %s: %s", symbol, e)

        # 2. Cancel each algo order individually
        try:
            list_params = self._sign({"symbol": symbol})
            async with httpx.AsyncClient(timeout=15) as c:
                r = await c.get(
                    f"{self.base_url}/fapi/v1/openAlgoOrders",
                    params=list_params,
                    headers=self._headers(),
                )
                if not r.is_success:
                    logger.warning("Failed to list algo orders for %s: %s %s", symbol, r.status_code, r.text[:100])
                    return cancelled

                raw = r.json()
                algo_orders = raw.get("orders", []) if isinstance(raw, dict) else raw if isinstance(raw, list) else []
                if not algo_orders:
                    return cancelled

                logger.info("Found %d algo orders for %s to cancel", len(algo_orders), symbol)

                for ao in algo_orders:
                    algo_id = ao.get("algoId")
                    if not algo_id:
                        continue

                    # Try DELETE with algoId
                    try:
                        cp = self._sign({"algoId": int(algo_id)})
                        r2 = await c.delete(
                            f"{self.base_url}/fapi/v1/algoOrder",
                            params=cp,
                            headers=self._headers(),
                        )
                        if r2.is_success:
                            cancelled += 1
                        else:
                            # Log the exact error for debugging
                            logger.warning("Algo cancel %s status=%d body=%s",
                                           algo_id, r2.status_code, r2.text[:150])
                    except Exception as e:
                        logger.error("Algo cancel %s exception: %s", algo_id, e)

        except Exception as e:
            logger.error("cancel_all_symbol_orders failed for %s: %s", symbol, e)

        return cancelled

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

        # 3. Post-cancel verification — retry any stragglers
        await asyncio.sleep(0.5)
        try:
            remaining_regular = await self.get_open_orders(symbol)
            for order in remaining_regular:
                if order.get("positionSide", "") == position_side:
                    order_id = order.get("orderId")
                    if order_id:
                        try:
                            await self.cancel_order(symbol, int(order_id))
                            cancelled += 1
                            logger.info("Retry-cancelled regular order %s for %s/%s",
                                        order_id, symbol, position_side)
                        except Exception as e:
                            logger.warning("Retry cancel regular %s/%s failed: %s",
                                           symbol, order_id, e)
        except Exception as e:
            logger.warning("Post-cancel regular order check failed for %s: %s", symbol, e)

        try:
            remaining_algo = await self.get_open_algo_orders(symbol)
            for ao in remaining_algo:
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
                                logger.info("Retry-cancelled algo order %s for %s/%s",
                                            algo_id, symbol, position_side)
                            else:
                                logger.warning("Retry algo cancel %s/%s: %s %s",
                                               symbol, algo_id, r.status_code, r.text[:150])
                    except Exception as e:
                        logger.warning("Retry algo cancel %s/%s failed: %s", symbol, algo_id, e)
        except Exception as e:
            logger.warning("Post-cancel algo order check failed for %s: %s", symbol, e)

        logger.info("Cancelled %d orders for %s positionSide=%s", cancelled, symbol, position_side)
        return cancelled

    # ── Positions (Futures) ────────────────────────────────────────────

    async def get_positions(self) -> list[dict]:
        """Get open futures positions with unrealized PnL. Returns [] for spot."""
        if self.market_type != "futures":
            return []
        await self._ensure_connectivity()
        params = self._sign({})
        async with httpx.AsyncClient(timeout=10) as c:
            r = await c.get(
                f"{self.base_url}/fapi/v2/positionRisk",
                params=params,
                headers=self._headers(),
            )
            r.raise_for_status()
            data = r.json()

        positions = []
        for p in data:
            amt = float(p.get("positionAmt", 0))
            if amt == 0:
                continue
            # In hedge mode, use positionSide field directly
            if self._hedge_mode:
                side = p.get("positionSide", "LONG" if amt > 0 else "SHORT")
            else:
                side = "LONG" if amt > 0 else "SHORT"
            positions.append({
                "symbol": p["symbol"],
                "side": side,
                "position_side": p.get("positionSide", ""),
                "position_amt": abs(amt),
                "entry_price": float(p.get("entryPrice", 0)),
                "mark_price": float(p.get("markPrice", 0)),
                "unrealized_pnl": float(p.get("unRealizedProfit", 0)),
                "leverage": int(p.get("leverage", 1)),
                "margin_type": p.get("marginType", ""),
                "liquidation_price": float(p.get("liquidationPrice", 0)),
                "notional": abs(float(p.get("notional", 0))),
                "roe_pct": round(
                    float(p.get("unRealizedProfit", 0))
                    / max(0.01, abs(float(p.get("notional", 0))) / max(1, int(p.get("leverage", 1))))
                    * 100,
                    2,
                ),
            })
        return positions

    async def get_wallet_summary(self) -> dict:
        """Get comprehensive wallet summary: balances + positions + totals."""
        account = await self.get_account()

        # Extract balances (USDT, USDC, BNB etc.)
        balances = []
        total_balance = 0.0
        for b in account.get("balances", []):
            free = float(b["free"])
            locked = float(b["locked"])
            total = free + locked
            if total > 0:
                balances.append({
                    "asset": b["asset"],
                    "free": free,
                    "locked": locked,
                    "total": total,
                })
                if b["asset"] in ("USDT", "USDC", "BUSD"):
                    total_balance += total

        # Get open positions for futures
        positions = await self.get_positions()
        total_unrealized_pnl = sum(p["unrealized_pnl"] for p in positions)
        total_notional = sum(p["notional"] for p in positions)

        # Futures-specific fields
        available_balance = float(account.get("availableBalance", 0))
        total_wallet = float(account.get("totalWalletBalance", total_balance))
        total_margin = float(account.get("totalInitialMargin", 0))
        total_maint_margin = float(account.get("totalMaintMargin", 0))

        return {
            "balances": balances,
            "positions": positions,
            "total_wallet_balance": round(total_wallet, 4),
            "available_balance": round(available_balance, 4),
            "total_unrealized_pnl": round(total_unrealized_pnl, 4),
            "total_notional": round(total_notional, 4),
            "total_initial_margin": round(total_margin, 4),
            "total_maint_margin": round(total_maint_margin, 4),
            "position_count": len(positions),
        }

    # ── Helpers ──────────────────────────────────────────────────────

    def round_quantity(self, qty: float, info: dict) -> float:
        """Round quantity to match exchange lot size rules."""
        step = info.get("step_size", 0.001)
        precision = info.get("quantity_precision", 3)
        rounded = qty - (qty % step)
        return round(rounded, precision)

    def round_price(self, price: float, info: dict) -> float:
        """Round price to match exchange tick size rules."""
        tick = info.get("tick_size", 0.01)
        precision = info.get("price_precision", 2)
        rounded = price - (price % tick)
        return round(rounded, precision)

    async def close_position(self, symbol: str, side: str, quantity: float,
                              position_side: str | None = None) -> dict:
        """Close a position by placing a MARKET order in opposite direction."""
        close_side = "SELL" if side.upper() in ("LONG", "BUY") else "BUY"
        return await self.create_market_order(
            symbol=symbol, side=close_side, quantity=quantity,
            position_side=position_side,
        )

    async def close_all_positions(self) -> list[dict]:
        """Close ALL open positions and cancel ALL open orders.

        Uses rate-limit-aware approach with delays between API calls
        to avoid Binance 'Server is busy' (HTTP 503) errors.
        Retries failed calls up to 2 times with backoff.
        """
        import asyncio

        results = []
        positions = await self.get_positions()
        logger.info("close_all_positions: found %d positions", len(positions))

        if not positions:
            logger.info("No positions to close")
            return results

        # Step 1: Bulk cancel ALL algo orders (single call, no per-symbol loop)
        try:
            async with httpx.AsyncClient(timeout=15) as c:
                params = self._sign({})
                r = await c.delete(
                    f"{self.base_url}/fapi/v1/allOpenAlgoOrders",
                    params=params,
                    headers=self._headers(),
                )
                logger.info("Bulk algo cancel: %s", r.status_code)
        except Exception as e:
            logger.warning("Bulk algo cancel failed: %s", e)

        await asyncio.sleep(1)  # Rate limit pause

        # Step 2: Cancel regular orders per symbol (with delay)
        symbols_with_positions = {p["symbol"] for p in positions}
        for sym in symbols_with_positions:
            try:
                await self.cancel_all_orders(sym)
            except Exception as e:
                logger.warning("Cancel orders for %s failed: %s", sym, e)
            await asyncio.sleep(0.3)  # 300ms between symbols

        await asyncio.sleep(1)  # Pause before closing positions

        # Step 3: Close positions in batches of 3 with retry + delay
        batch_size = 3
        for batch_start in range(0, len(positions), batch_size):
            batch = positions[batch_start:batch_start + batch_size]

            for pos in batch:
                pos_side = pos.get("position_side") or None
                # Hedge mode: position_side must be set
                if self._hedge_mode and not pos_side:
                    pos_side = pos["side"]  # LONG or SHORT

                for attempt in range(3):
                    try:
                        info = await self.get_exchange_info(pos["symbol"])
                        qty = self.round_quantity(pos["position_amt"], info)
                        if qty <= 0:
                            break
                        logger.info("Closing %s %s ps=%s qty=%s (attempt %d)",
                                    pos["symbol"], pos["side"], pos_side, qty, attempt + 1)
                        await self.close_position(
                            symbol=pos["symbol"], side=pos["side"], quantity=qty,
                            position_side=pos_side,
                        )
                        results.append({"symbol": pos["symbol"], "side": pos["side"], "status": "closed"})
                        logger.info("Closed: %s %s", pos["symbol"], pos["side"])
                        break
                    except Exception as e:
                        error_str = str(e)
                        if ("busy" in error_str.lower() or "503" in error_str or "traffic" in error_str.lower()) and attempt < 2:
                            wait = 3 * (attempt + 1)  # 3s, 6s
                            logger.warning("Rate limited closing %s, retrying in %ds...", pos["symbol"], wait)
                            await asyncio.sleep(wait)
                            continue
                        results.append({"symbol": pos["symbol"], "side": pos["side"], "status": "error", "error": error_str})
                        logger.error("Failed to close %s: %s", pos["symbol"], e)
                        break
                await asyncio.sleep(1)  # 1s between positions in batch

            # Longer pause between batches
            if batch_start + batch_size < len(positions):
                logger.info("Batch %d/%d done, waiting 3s...",
                            batch_start // batch_size + 1,
                            (len(positions) + batch_size - 1) // batch_size)
                await asyncio.sleep(3)

        return results

    async def get_mark_price(self, symbol: str) -> float:
        """Get current mark price for a symbol."""
        await self._ensure_connectivity()
        async with httpx.AsyncClient(timeout=10) as c:
            r = await c.get(f"{self.base_url}/fapi/v1/premiumIndex", params={"symbol": symbol})
            if r.is_success:
                return float(r.json().get("markPrice", 0))
        return 0.0
