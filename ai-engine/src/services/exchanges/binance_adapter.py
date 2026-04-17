"""Binance exchange adapter — HMAC-SHA256 signed requests via httpx."""

import hashlib
import hmac
import time
from urllib.parse import urlencode

import httpx
import structlog

from src.services.exchanges.base import ExchangeAdapter

logger = structlog.get_logger()

TESTNET_URL = "https://demo-fapi.binance.com"
LIVE_URL = "https://api.binance.com"


class BinanceAdapter(ExchangeAdapter):
    """Binance Spot adapter with HMAC-SHA256 signing."""

    def _get_base(self, testnet: bool) -> str:
        return TESTNET_URL if testnet else LIVE_URL

    def _sign(self, params: dict, secret: str) -> dict:
        params["timestamp"] = int(time.time() * 1000)
        query = urlencode(params)
        signature = hmac.new(
            secret.encode(), query.encode(), hashlib.sha256
        ).hexdigest()
        params["signature"] = signature
        return params

    def _headers(self, key: str) -> dict:
        return {"X-MBX-APIKEY": key}

    async def verify_api_key(self, key: str, secret: str, testnet: bool) -> dict:
        """Verify Binance API key and check permissions."""
        base = self._get_base(testnet)
        params = self._sign({}, secret)

        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(
                f"{base}/api/v3/account",
                params=params,
                headers=self._headers(key),
            )

            if resp.status_code != 200:
                error = resp.json().get("msg", "Invalid API key")
                logger.warning("binance_verify_failed", status=resp.status_code, error=error)
                return {"valid": False, "error": error}

            data = resp.json()
            permissions = data.get("permissions", [])
            can_trade = data.get("canTrade", False)
            can_withdraw = data.get("canWithdraw", False)

            # Parse balances
            balances = {}
            total_usdt = 0.0
            for asset in data.get("balances", []):
                free = float(asset.get("free", 0))
                locked = float(asset.get("locked", 0))
                if free + locked > 0:
                    balances[asset["asset"]] = free + locked
                    if asset["asset"] == "USDT":
                        total_usdt = free

            return {
                "valid": True,
                "permissions": permissions,
                "can_trade": can_trade,
                "can_withdraw": can_withdraw,
                "balances": balances,
                "total_usdt": total_usdt,
            }

    async def get_balance(self, key: str, secret: str, testnet: bool) -> dict:
        """Get account balance."""
        result = await self.verify_api_key(key, secret, testnet)
        if not result.get("valid"):
            return {"total_usdt": 0, "available_usdt": 0, "assets": []}
        return {
            "total_usdt": result.get("total_usdt", 0),
            "available_usdt": result.get("total_usdt", 0),
            "assets": [
                {"asset": k, "amount": v}
                for k, v in result.get("balances", {}).items()
            ],
        }

    async def place_order(
        self, key: str, secret: str, symbol: str, side: str,
        quantity: float, testnet: bool,
    ) -> dict:
        """Place a market order on Binance Spot."""
        base = self._get_base(testnet)
        params = self._sign({
            "symbol": symbol,
            "side": side.upper(),
            "type": "MARKET",
            "quantity": f"{quantity:.8f}",
        }, secret)

        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.post(
                f"{base}/api/v3/order",
                params=params,
                headers=self._headers(key),
            )

            if resp.status_code != 200:
                error = resp.json().get("msg", "Order failed")
                logger.error("binance_order_failed", error=error, symbol=symbol, side=side)
                return {"order_id": "", "status": "failed", "error": error}

            data = resp.json()
            fills = data.get("fills", [])
            avg_price = (
                sum(float(f["price"]) * float(f["qty"]) for f in fills)
                / sum(float(f["qty"]) for f in fills)
                if fills else 0
            )

            logger.info("binance_order_placed",
                order_id=data["orderId"], symbol=symbol, side=side,
                price=avg_price, quantity=quantity)

            return {
                "order_id": str(data["orderId"]),
                "fill_price": avg_price,
                "quantity": float(data.get("executedQty", quantity)),
                "status": data.get("status", "FILLED"),
            }

    async def close_position(
        self, key: str, secret: str, symbol: str, side: str,
        quantity: float, testnet: bool,
    ) -> dict:
        """Close position — place opposite side market order."""
        close_side = "SELL" if side.upper() == "BUY" else "BUY"
        return await self.place_order(key, secret, symbol, close_side, quantity, testnet)

    async def get_current_price(self, symbol: str) -> float:
        """Get current price from Binance public API."""
        async with httpx.AsyncClient(timeout=5) as client:
            resp = await client.get(
                f"https://api.binance.com/api/v3/ticker/price?symbol={symbol}"
            )
            resp.raise_for_status()
            return float(resp.json()["price"])
