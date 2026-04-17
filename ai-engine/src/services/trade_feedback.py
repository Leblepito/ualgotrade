"""Trade Feedback Service — listens for trade.closed events, records outcomes,
and publishes signal.outcome events so agents can learn from results."""

import logging
from datetime import datetime, timezone

from src.core.message_bus import (
    AgentMessage,
    TOPIC_SIGNAL_OUTCOME,
    TOPIC_TRADE_CLOSED,
    message_bus,
)
from src.services.db import db_pool

logger = logging.getLogger(__name__)


async def _on_trade_closed(msg: AgentMessage):
    """Handle a trade.closed event from the bot.

    Expected payload keys:
        symbol, side, entry_price, exit_price, quantity,
        realized_pnl, realized_pnl_pct, fees,
        entry_time, exit_time, duration_seconds,
        signal_id (optional), strategy_id (optional)
    """
    p = msg.payload
    signal_id = p.get("signal_id")
    realized_pnl = p.get("realized_pnl", 0.0)

    # 1. Persist to trade history
    try:
        await db_pool.insert_trade_history({
            "user_id": None,
            "symbol": p["symbol"],
            "side": p["side"],
            "entry_price": p["entry_price"],
            "exit_price": p["exit_price"],
            "quantity": p.get("quantity", 0),
            "realized_pnl": realized_pnl,
            "realized_pnl_pct": p.get("realized_pnl_pct"),
            "fees": p.get("fees", 0),
            "strategy_id": p.get("strategy_id", "default"),
            "entry_time": p.get("entry_time", datetime.now(timezone.utc)),
            "exit_time": p.get("exit_time", datetime.now(timezone.utc)),
            "duration_seconds": p.get("duration_seconds"),
            "signal_id": signal_id,
            # Technical snapshot fields (nullable, added by migration 045)
            "exit_reason": p.get("exit_reason"),
            "entry_rsi": p.get("entry_rsi"),
            "entry_ew_wave": p.get("entry_ew_wave"),
            "entry_smc_zone": p.get("entry_smc_zone"),
            "entry_market_regime": p.get("entry_market_regime"),
            "entry_funding_rate": p.get("entry_funding_rate"),
            "entry_volume_ratio": p.get("entry_volume_ratio"),
            "entry_atr_pct": p.get("entry_atr_pct"),
            "exit_rsi": p.get("exit_rsi"),
            "exit_price_vs_entry_atr": p.get("exit_price_vs_entry_atr"),
        })
    except Exception as e:
        logger.error("Failed to insert trade history: %s", e)

    # 2. Update signal outcome (won/lost)
    outcome = "won" if realized_pnl > 0 else "lost"
    if signal_id:
        try:
            await update_signal_outcome(signal_id, outcome, realized_pnl)
        except Exception as e:
            logger.error("Failed to update signal outcome: %s", e)

    # 3. Publish signal.outcome so agents (Quant Lab) can react
    await message_bus.broadcast(
        sender="trade_feedback",
        topic=TOPIC_SIGNAL_OUTCOME,
        payload={
            "signal_id": signal_id,
            "symbol": p["symbol"],
            "outcome": outcome,
            "realized_pnl": realized_pnl,
            "realized_pnl_pct": p.get("realized_pnl_pct", 0),
            "side": p["side"],
        },
    )

    logger.info(
        "Trade feedback processed: %s %s → %s (PnL=$%.2f)",
        p["symbol"], p["side"], outcome, realized_pnl,
    )


async def update_signal_outcome(signal_id: int, outcome: str, realized_pnl: float):
    """Update a signal's status to won/lost with realized PnL."""
    await db_pool.execute(
        "UPDATE ualgo_signal SET status = $1 WHERE id = $2",
        outcome, signal_id,
    )


def register_trade_feedback_handlers():
    """Subscribe feedback handlers to the message bus. Call at startup."""
    message_bus.subscribe(TOPIC_TRADE_CLOSED, _on_trade_closed)
    logger.info("Trade feedback handlers registered")
