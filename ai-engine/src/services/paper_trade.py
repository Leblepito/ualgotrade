"""Paper trading engine — simulates orders without touching real exchange.

Uses live Binance prices with realistic slippage and commission.
No API keys required — users can start immediately.
"""

import uuid
from datetime import datetime, timezone

import httpx
import structlog

logger = structlog.get_logger()


class PaperTradeEngine:
    """Simulate trades using live Binance prices without API keys."""

    SLIPPAGE_PCT = 0.0005  # 0.05%
    COMMISSION_PCT = 0.001  # 0.1%

    async def get_live_price(self, symbol: str) -> float:
        """Fetch current price from Binance public API."""
        async with httpx.AsyncClient(timeout=5) as client:
            resp = await client.get(
                f"https://api.binance.com/api/v3/ticker/price?symbol={symbol}"
            )
            resp.raise_for_status()
            return float(resp.json()["price"])

    async def simulate_order(
        self, symbol: str, side: str, quantity: float
    ) -> dict:
        """
        Simulate market order with realistic slippage and commission.

        Returns:
            dict with order_id, fill_price, quantity, commission, status, is_paper
        """
        price = await self.get_live_price(symbol)
        slippage = price * self.SLIPPAGE_PCT
        fill_price = price + slippage if side == "BUY" else price - slippage
        commission = fill_price * quantity * self.COMMISSION_PCT

        order_id = f"PAPER-{uuid.uuid4().hex[:12]}"

        logger.info(
            "paper_trade_executed",
            order_id=order_id,
            symbol=symbol,
            side=side,
            price=round(fill_price, 8),
            quantity=quantity,
            commission=round(commission, 8),
        )

        return {
            "order_id": order_id,
            "symbol": symbol,
            "side": side,
            "fill_price": round(fill_price, 8),
            "quantity": round(quantity, 8),
            "commission": round(commission, 8),
            "status": "filled",
            "is_paper": True,
            "executed_at": datetime.now(timezone.utc).isoformat(),
        }

    async def simulate_close(
        self,
        symbol: str,
        side: str,
        quantity: float,
        entry_price: float,
    ) -> dict:
        """Close a paper position. side should be opposite of entry."""
        result = await self.simulate_order(symbol, side, quantity)
        close_price = result["fill_price"]

        if side == "SELL":  # Closing a LONG
            pnl = (close_price - entry_price) * quantity - result["commission"]
        else:  # Closing a SHORT
            pnl = (entry_price - close_price) * quantity - result["commission"]

        result["pnl"] = round(pnl, 2)
        result["pnl_pct"] = round((pnl / (entry_price * quantity)) * 100, 3)
        return result


paper_engine = PaperTradeEngine()
