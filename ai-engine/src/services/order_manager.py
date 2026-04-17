"""OrderManager — wraps exchange client with DB persistence and event emission."""

import logging

from src.core.message_bus import (
    TOPIC_ORDER_PLACED,
    TOPIC_ORDER_FAILED,
    message_bus,
)
from src.services.db import db_pool

logger = logging.getLogger(__name__)


def _get_trading_client():
    """Get trading client from the active bot instance (lazy resolution)."""
    try:
        from src.services.ew_smc_bot import _bot_instance
        if _bot_instance and _bot_instance._trading_client:
            return _bot_instance._trading_client
    except Exception:
        pass
    return None


class OrderManager:
    """Manages order lifecycle: create → place → fill/fail, with full audit trail."""

    def __init__(self, trading_client=None):
        self._client = trading_client

    def _resolve_client(self):
        """Get trading client — use injected or resolve from bot instance."""
        if self._client:
            return self._client
        self._client = _get_trading_client()
        return self._client

    async def place_entry_order(
        self,
        trade_id: str,
        signal_id: int | None,
        symbol: str,
        side: str,
        quantity: float,
        position_side: str | None = None,
    ) -> int:
        """Place a MARKET entry order. Returns the ualgo_order.id."""
        order_id = await db_pool.insert_order(
            trade_id=trade_id,
            signal_id=signal_id,
            symbol=symbol,
            side=side,
            order_type="MARKET",
            purpose="ENTRY",
            quantity=quantity,
        )

        client = self._resolve_client()
        if not client:
            logger.error("Entry order failed for %s: no trading client available", trade_id)
            await db_pool.update_order_status(order_id=order_id, status="failed", error_message="No trading client")
            return order_id

        try:
            result = await client.create_market_order(
                symbol=symbol, side=side, quantity=quantity,
                position_side=position_side,
            )
            exchange_id = result.get("orderId")
            await db_pool.update_order_status(
                order_id=order_id,
                status="filled",
                exchange_order_id=exchange_id,
            )
            await message_bus.broadcast(
                sender="order_manager",
                topic=TOPIC_ORDER_PLACED,
                payload={
                    "order_id": order_id,
                    "trade_id": trade_id,
                    "symbol": symbol,
                    "side": side,
                    "purpose": "ENTRY",
                    "exchange_order_id": exchange_id,
                },
            )
        except Exception as e:
            logger.error("Entry order failed for %s: %s", trade_id, e)
            await db_pool.update_order_status(
                order_id=order_id,
                status="failed",
                error_message=str(e),
            )
            await message_bus.broadcast(
                sender="order_manager",
                topic=TOPIC_ORDER_FAILED,
                payload={
                    "order_id": order_id,
                    "trade_id": trade_id,
                    "symbol": symbol,
                    "error": str(e),
                },
            )

        return order_id

    async def place_stop_loss(
        self,
        trade_id: str,
        signal_id: int | None,
        symbol: str,
        side: str,
        quantity: float,
        trigger_price: float,
        position_side: str | None = None,
    ) -> int:
        """Place a STOP_MARKET order. Returns the ualgo_order.id."""
        order_id = await db_pool.insert_order(
            trade_id=trade_id,
            signal_id=signal_id,
            symbol=symbol,
            side=side,
            order_type="STOP_MARKET",
            purpose="STOP_LOSS",
            quantity=quantity,
            trigger_price=trigger_price,
        )

        client = self._resolve_client()
        if not client:
            logger.error("Stop-loss order failed for %s: no trading client available", trade_id)
            await db_pool.update_order_status(order_id=order_id, status="failed", error_message="No trading client")
            return order_id

        try:
            result = await client.create_stop_loss_order(
                symbol=symbol, side=side, quantity=quantity,
                stop_price=trigger_price, position_side=position_side,
            )
            exchange_id = result.get("algoId", result.get("orderId"))
            await db_pool.update_order_status(
                order_id=order_id,
                status="placed",
                exchange_order_id=int(exchange_id) if exchange_id and str(exchange_id).isdigit() else None,
            )
            await message_bus.broadcast(
                sender="order_manager",
                topic=TOPIC_ORDER_PLACED,
                payload={
                    "order_id": order_id,
                    "trade_id": trade_id,
                    "symbol": symbol,
                    "side": side,
                    "purpose": "STOP_LOSS",
                    "trigger_price": trigger_price,
                },
            )
        except Exception as e:
            logger.error("Stop-loss order failed for %s: %s", trade_id, e)
            await db_pool.update_order_status(
                order_id=order_id,
                status="failed",
                error_message=str(e),
            )

        return order_id

    async def place_take_profit(
        self,
        trade_id: str,
        signal_id: int | None,
        symbol: str,
        side: str,
        quantity: float,
        trigger_price: float,
        purpose: str = "TAKE_PROFIT_1",
        position_side: str | None = None,
    ) -> int:
        """Place a TAKE_PROFIT_MARKET order. Returns the ualgo_order.id."""
        order_id = await db_pool.insert_order(
            trade_id=trade_id,
            signal_id=signal_id,
            symbol=symbol,
            side=side,
            order_type="TAKE_PROFIT_MARKET",
            purpose=purpose,
            quantity=quantity,
            trigger_price=trigger_price,
        )

        client = self._resolve_client()
        if not client:
            logger.error("Take-profit order failed for %s: no trading client available", trade_id)
            await db_pool.update_order_status(order_id=order_id, status="failed", error_message="No trading client")
            return order_id

        try:
            result = await client.create_take_profit_order(
                symbol=symbol, side=side, quantity=quantity,
                stop_price=trigger_price, position_side=position_side,
            )
            exchange_id = result.get("algoId", result.get("orderId"))
            await db_pool.update_order_status(
                order_id=order_id,
                status="placed",
                exchange_order_id=int(exchange_id) if exchange_id and str(exchange_id).isdigit() else None,
            )
        except Exception as e:
            logger.error("Take-profit order failed for %s: %s", trade_id, e)
            await db_pool.update_order_status(
                order_id=order_id,
                status="failed",
                error_message=str(e),
            )

        return order_id

    async def cancel_order(self, order_id: int, exchange_order_id: int, symbol: str) -> bool:
        """Cancel an order on the exchange, verify cancellation, then update DB."""
        client = self._resolve_client()
        if not client:
            logger.error("Cancel order %d failed: no trading client", order_id)
            return False
        try:
            await client.cancel_order(symbol=symbol, order_id=exchange_order_id)

            # Verify the order is actually cancelled on exchange
            verified = False
            try:
                order_info = await client.get_order(symbol=symbol, order_id=exchange_order_id)
                status = order_info.get("status", "")
                if status in ("CANCELED", "CANCELLED", "EXPIRED", "UNKNOWN"):
                    verified = True
                else:
                    logger.warning(
                        "Cancel order %d: exchange status is '%s', expected cancelled",
                        order_id, status,
                    )
            except Exception as verify_exc:
                # If we can't query the order, treat cancel as successful
                # (order may have already been removed from exchange)
                logger.debug(
                    "Cancel order %d: verification query failed (%s), assuming cancelled",
                    order_id, verify_exc,
                )
                verified = True

            if verified:
                await db_pool.update_order_status(order_id=order_id, status="cancelled")
                return True
            else:
                logger.error("Cancel order %d: exchange did not confirm cancellation", order_id)
                return False
        except Exception as e:
            logger.error("Cancel order %d failed: %s", order_id, e)
            return False
