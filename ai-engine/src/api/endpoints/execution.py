"""Execution pipeline API endpoints — order history and position status."""

from fastapi import APIRouter

from src.services.db import db_pool

router = APIRouter()


@router.get("/orders/recent")
async def get_recent_orders(limit: int = 50):
    """Get most recent orders across all trades."""
    rows = await db_pool.fetch(
        """SELECT * FROM ualgo_order
           ORDER BY created_at DESC LIMIT $1""",
        limit,
    )
    return {"orders": [dict(r) for r in rows]}


@router.get("/orders/{trade_id}")
async def get_orders_for_trade(trade_id: str):
    """Get all orders for a specific trade."""
    orders = await db_pool.get_orders_for_trade(trade_id)
    return {"trade_id": trade_id, "orders": [dict(o) for o in orders]}


@router.get("/positions/open")
async def get_open_positions():
    """Get all currently open positions from the bot state."""
    from src.services.ew_smc_bot import _bot_instance
    if not _bot_instance or not _bot_instance.state.active_trades:
        return {"positions": []}
    return {"positions": [
        {"trade_id": t.trade_id, "symbol": t.symbol, "direction": t.direction,
         "entry_price": t.entry_price, "quantity": t.quantity, "status": t.status}
        for t in _bot_instance.state.active_trades if t.status in ("open", "tp1_hit", "tp2_hit")
    ]}
