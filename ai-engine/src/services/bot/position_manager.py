"""Position management — close, partial close, PnL calculation.

Handles position lifecycle after opening: full close, partial close,
PnL tracking, portfolio updates, DB persistence.
"""

import asyncio
import logging
import time
from datetime import datetime

from src.services.bot.state import ActiveTrade
from src.services.telegram_notifier import send_alert

logger = logging.getLogger(__name__)


class PositionManager:
    """Manages position closing and PnL calculation."""

    def __init__(self, trading_client, order_placer, state, config):
        self._client = trading_client
        self._order_placer = order_placer
        self._state = state
        self._config = config

    async def close_trade(self, symbol: str, position_side: str = "") -> dict:
        """Close an entire position via market order. Cancel all SL/TP."""
        if not self._client:
            raise Exception("Trading client not initialized")

        trade = next(
            (t for t in self._state.active_trades
             if t.symbol == symbol and t.status in ("open", "tp1_hit", "tp2_hit")
             and (not position_side or t.position_side == position_side)),
            None,
        )
        if not trade:
            raise Exception(f"No open position for {symbol}")

        info = await self._client.get_exchange_info(symbol)
        close_side = "SELL" if trade.direction == "LONG" else "BUY"
        pos_side = trade.position_side or None
        qty = self._client.round_quantity(trade.quantity, info)

        # Cancel all SL/TP orders first
        try:
            if pos_side and self._config.hedge_mode:
                await self._client.cancel_orders_for_position_side(symbol, pos_side)
            else:
                await self._client.cancel_all_symbol_orders(symbol)
        except Exception as e:
            logger.warning("Cancel orders failed for %s: %s", symbol, e)

        # Place market close order
        order = await self._client.create_market_order(
            symbol=symbol, side=close_side, quantity=qty,
            position_side=pos_side,
        )

        fill_price = float(order.get("avgPrice", 0))
        if not fill_price:
            fills = order.get("fills", [])
            if fills:
                total_cost = sum(float(f["price"]) * float(f["qty"]) for f in fills)
                total_qty = sum(float(f["qty"]) for f in fills)
                fill_price = total_cost / total_qty if total_qty else trade.entry_price
            else:
                fill_price = trade.entry_price

        trade.exit_price = fill_price
        trade.exit_time = time.time()
        trade.status = "closed"
        self.calculate_pnl(trade)

        self._state.active_trades.remove(trade)
        self._state.closed_trades.append(trade)
        self.update_portfolio(trade)

        try:
            pnl_icon = "🟢" if trade.pnl_usdt >= 0 else "🔴"
            await send_alert(
                f"{pnl_icon} <b>MANUAL CLOSE {trade.direction} {symbol}</b>\n"
                f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${fill_price:,.4f}</code>\n"
                f"P&L: <code>${trade.pnl_usdt:+,.2f} ({trade.pnl_pct:+.2f}%)</code>"
            )
        except Exception:
            pass

        return {
            "ok": True, "symbol": symbol,
            "exit_price": fill_price,
            "pnl_usdt": round(trade.pnl_usdt, 2),
            "pnl_pct": round(trade.pnl_pct, 2),
        }

    async def close_partial(self, symbol: str, percent: int, position_side: str = "") -> dict:
        """Close a percentage of a position. Update SL/TP for remaining qty."""
        if not self._client:
            raise Exception("Trading client not initialized")
        if percent not in (25, 50, 75):
            raise Exception("Percent must be 25, 50, or 75")

        trade = next(
            (t for t in self._state.active_trades
             if t.symbol == symbol and t.status in ("open", "tp1_hit", "tp2_hit")
             and (not position_side or t.position_side == position_side)),
            None,
        )
        if not trade:
            raise Exception(f"No open position for {symbol}")

        info = await self._client.get_exchange_info(symbol)
        close_side = "SELL" if trade.direction == "LONG" else "BUY"
        pos_side = trade.position_side or None

        close_qty = self._client.round_quantity(trade.quantity * percent / 100, info)
        if close_qty <= 0:
            raise Exception("Close quantity too small")

        order = await self._client.create_market_order(
            symbol=symbol, side=close_side, quantity=close_qty,
            position_side=pos_side,
        )

        if order.get("status") not in ("FILLED", "PARTIALLY_FILLED"):
            raise Exception(f"Partial close not filled: {order.get('status')}")

        filled_qty = float(order.get("executedQty", close_qty))
        trade.quantity -= filled_qty
        remaining_qty = self._client.round_quantity(trade.quantity, info)

        if remaining_qty > 0 and self._order_placer:
            sl_side = close_side
            await self._order_placer.replace_orders_for_trade(
                trade, remaining_qty, sl_side, pos_side, info, time.time(),
            )
        else:
            trade.status = "closed"
            trade.exit_time = time.time()

        try:
            await send_alert(
                f"📊 <b>PARTIAL CLOSE {trade.direction} {symbol} ({percent}%)</b>\n"
                f"Closed: <code>{filled_qty:.4f}</code> | Remaining: <code>{remaining_qty:.4f}</code>"
            )
        except Exception:
            pass

        return {
            "ok": True, "symbol": symbol,
            "closed_quantity": filled_qty,
            "remaining_quantity": remaining_qty,
            "percent": percent,
        }

    @staticmethod
    def calculate_pnl(trade: ActiveTrade):
        """Calculate final PnL for a trade."""
        if trade.direction == "LONG":
            pnl_pct = (trade.exit_price - trade.entry_price) / trade.entry_price * 100
        else:
            pnl_pct = (trade.entry_price - trade.exit_price) / trade.entry_price * 100
        trade.pnl_pct = pnl_pct
        trade.pnl_usdt = trade.position_size_usdt * pnl_pct / 100

    def update_portfolio(self, trade: ActiveTrade):
        """Update portfolio value after closing a trade."""
        self._state.total_pnl += trade.pnl_usdt
        self._state.daily_pnl += trade.pnl_usdt
        self._state.monthly_pnl += trade.pnl_usdt
        self._state.portfolio_usdt += trade.pnl_usdt
        self._state.max_portfolio = max(self._state.max_portfolio, self._state.portfolio_usdt)

        # Persist closed status to DB
        from src.services.db import db_pool
        asyncio.create_task(db_pool.execute(
            """UPDATE bot_trade SET status = 'closed', pnl_usdt = $1, pnl_pct = $2,
               exit_price = $3, closed_at = NOW() WHERE trade_id = $4""",
            trade.pnl_usdt, trade.pnl_pct, trade.exit_price, trade.trade_id,
        ))

        # Publish trade.closed event for feedback loop
        from src.core.message_bus import message_bus, TOPIC_TRADE_CLOSED
        asyncio.create_task(message_bus.broadcast(
            sender="ew_smc_bot",
            topic=TOPIC_TRADE_CLOSED,
            payload={
                "symbol": trade.symbol,
                "side": trade.direction,
                "entry_price": trade.entry_price,
                "exit_price": trade.exit_price,
                "quantity": trade.quantity,
                "realized_pnl": trade.pnl_usdt,
                "realized_pnl_pct": trade.pnl_pct,
                "fees": 0,
                "entry_time": datetime.utcfromtimestamp(trade.entry_time),
                "exit_time": datetime.utcfromtimestamp(trade.exit_time),
                "duration_seconds": int(trade.exit_time - trade.entry_time),
                "signal_id": trade.signal_id,
                "outcome": "won" if trade.pnl_usdt > 0 else "lost",
                "strategy_id": trade.setup_type,
            },
        ))

        if trade.signal_id:
            outcome = "won" if trade.pnl_usdt > 0 else "lost"
            asyncio.create_task(self._write_signal_outcome(trade.signal_id, trade.pnl_usdt, outcome))

    async def _write_signal_outcome(self, signal_id: int, pnl: float, outcome: str):
        try:
            from src.services.db import db_pool
            await db_pool.execute(
                "UPDATE ualgo_signal SET realized_pnl = $1, outcome = $2 WHERE id = $3",
                pnl, outcome, signal_id
            )
        except Exception as e:
            logger.warning(f"Failed to update signal outcome: {e}")
