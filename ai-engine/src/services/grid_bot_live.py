"""Grid Bot Live — Binance Testnet CCXT integration.

Gercek Binance Futures (testnet) uzerinde limit emirler yerlestirir.
sandbox=True ile SADECE testnet kullanilir; gercek para hareketi yoktur.
"""

from __future__ import annotations

import logging
from typing import Optional

import ccxt.async_support as ccxt

logger = logging.getLogger("grid_bot_live")


class GridBotLive:
    """Binance Futures Testnet'e gercek grid emirleri yerlestirir."""

    MIN_BTC_QTY = 0.001  # Binance minimum order qty for BTCUSDT futures

    def __init__(
        self,
        api_key: str,
        api_secret: str,
        symbol: str = "BTC/USDT:USDT",
        lower_price: float = 68000,
        upper_price: float = 80000,
        grid_count: int = 15,
        total_investment: float = 10000,
        leverage: int = 3,
        is_testnet: bool = True,
        testnet_base_url: Optional[str] = None,
    ):
        self.symbol = symbol
        self.lower_price = lower_price
        self.upper_price = upper_price
        self.grid_count = grid_count
        self.total_investment = total_investment
        self.leverage = leverage
        self.is_testnet = is_testnet

        exchange_config: dict = {
            "apiKey": api_key,
            "secret": api_secret,
            "enableRateLimit": True,
            "options": {"defaultType": "future"},
        }
        self.exchange = ccxt.binanceusdm(exchange_config)

        # Testnet: sandbox=True KULLANMA (fapiPublic URL eksik hatasi verir).
        # Bunun yerine URL'leri manuel override et.
        if is_testnet:
            base = (testnet_base_url or "https://testnet.binancefuture.com").rstrip("/")
            self.exchange.urls["api"]["fapiPublic"] = base + "/fapi/v1"
            self.exchange.urls["api"]["fapiPrivate"] = base + "/fapi/v1"
            self.exchange.urls["api"]["fapiPublicV2"] = base + "/fapi/v2"
            self.exchange.urls["api"]["fapiPrivateV2"] = base + "/fapi/v2"

        self.grid_levels: list[float] = []
        self.active_orders: dict[float, str] = {}  # {price_level: order_id}
        self.running = False
        self.total_pnl = 0.0

    # ------------------------------------------------------------------ #
    # Grid calculation
    # ------------------------------------------------------------------ #

    def calculate_grid_levels(self) -> list[float]:
        step = (self.upper_price - self.lower_price) / self.grid_count
        self.grid_levels = [
            round(self.lower_price + i * step, 2)
            for i in range(self.grid_count + 1)
        ]
        return self.grid_levels

    # ------------------------------------------------------------------ #
    # Setup
    # ------------------------------------------------------------------ #

    async def setup(self) -> dict:
        """Leverage ayarla, bakiye kontrol et."""
        try:
            await self.exchange.set_leverage(self.leverage, self.symbol)
        except Exception as e:
            logger.warning("set_leverage failed (may already be set): %s", e)

        try:
            balance = await self.exchange.fetch_balance()
            usdt_free = float(balance.get("USDT", {}).get("free", 0))
        except Exception as e:
            logger.error("fetch_balance failed: %s", e)
            usdt_free = 0.0

        logger.info(
            "Setup complete — balance: %.2f USDT, leverage: %dx, testnet: %s",
            usdt_free, self.leverage, self.is_testnet,
        )
        return {"balance_usdt": usdt_free, "leverage": self.leverage, "is_testnet": self.is_testnet}

    # ------------------------------------------------------------------ #
    # Order placement
    # ------------------------------------------------------------------ #

    async def place_grid_orders(self) -> dict:
        """Tum grid seviyelerine limit emirler yerlestirir."""
        self.calculate_grid_levels()

        try:
            ticker = await self.exchange.fetch_ticker(self.symbol)
            current_price = float(ticker["last"])
        except Exception as e:
            logger.error("fetch_ticker failed: %s", e)
            raise RuntimeError(f"Cannot fetch current price: {e}") from e

        order_value_usdt = self.total_investment / self.grid_count
        placed_buy = 0
        placed_sell = 0
        errors: list[dict] = []

        for level in self.grid_levels:
            # Skip the level closest to current price (no meaningful side)
            if abs(level - current_price) < 1.0:
                continue

            qty = round(order_value_usdt / level, 3)
            if qty < self.MIN_BTC_QTY:
                qty = self.MIN_BTC_QTY

            try:
                if level < current_price:
                    order = await self.exchange.create_limit_buy_order(
                        self.symbol, qty, level
                    )
                    self.active_orders[level] = order["id"]
                    placed_buy += 1
                    logger.info("BUY limit placed @ %.2f: %.3f BTC (id=%s)", level, qty, order["id"])
                else:
                    order = await self.exchange.create_limit_sell_order(
                        self.symbol, qty, level
                    )
                    self.active_orders[level] = order["id"]
                    placed_sell += 1
                    logger.info("SELL limit placed @ %.2f: %.3f BTC (id=%s)", level, qty, order["id"])
            except Exception as e:
                msg = str(e)[:120]
                errors.append({"level": level, "error": msg})
                logger.error("Order failed @ %.2f: %s", level, msg)

        return {
            "symbol": self.symbol,
            "current_price": current_price,
            "grid_levels": self.grid_levels,
            "placed_buy_orders": placed_buy,
            "placed_sell_orders": placed_sell,
            "total_orders": placed_buy + placed_sell,
            "order_value_usdt_each": round(order_value_usdt, 2),
            "errors": errors,
            "is_testnet": self.is_testnet,
        }

    # ------------------------------------------------------------------ #
    # Status
    # ------------------------------------------------------------------ #

    async def get_status(self) -> dict:
        """Aktif emirler ve pozisyon durumunu getir."""
        try:
            open_orders = await self.exchange.fetch_open_orders(self.symbol)
        except Exception as e:
            logger.error("fetch_open_orders failed: %s", e)
            open_orders = []

        active_position: Optional[dict] = None
        try:
            positions = await self.exchange.fetch_positions([self.symbol])
            for pos in positions:
                if float(pos.get("contracts", 0)) != 0:
                    active_position = {
                        "side": pos.get("side"),
                        "contracts": pos.get("contracts"),
                        "entry_price": pos.get("entryPrice"),
                        "unrealized_pnl": pos.get("unrealizedPnl"),
                        "leverage": pos.get("leverage"),
                    }
                    break
        except Exception as e:
            logger.error("fetch_positions failed: %s", e)

        return {
            "running": self.running,
            "is_testnet": self.is_testnet,
            "symbol": self.symbol,
            "open_orders_count": len(open_orders),
            "grid_levels_count": len(self.grid_levels),
            "tracked_orders_count": len(self.active_orders),
            "position": active_position,
            "total_pnl": self.total_pnl,
            "grid_range": {"lower": self.lower_price, "upper": self.upper_price, "count": self.grid_count},
        }

    # ------------------------------------------------------------------ #
    # Cancel / cleanup
    # ------------------------------------------------------------------ #

    async def cancel_all(self) -> dict:
        """Tum grid emirlerini iptal et."""
        try:
            result = await self.exchange.cancel_all_orders(self.symbol)
            cancelled = len(result) if isinstance(result, list) else 1
        except Exception as e:
            logger.error("cancel_all_orders failed: %s", e)
            cancelled = 0

        self.active_orders.clear()
        self.running = False
        logger.info("Cancelled all orders for %s — count: %d", self.symbol, cancelled)
        return {"cancelled_count": cancelled, "symbol": self.symbol}

    async def close(self) -> None:
        """CCXT exchange baglantisini kapat."""
        try:
            await self.exchange.close()
        except Exception as e:
            logger.warning("exchange.close() error: %s", e)
