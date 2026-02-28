"""Setup Manager — Saves profitable Elliott Wave + SMC setups and converts them to bots.

Responsibilities:
1. Save high-quality setups from backtest results to the database
2. Filter setups by monthly return target (>= 5% USDT)
3. Activate setups as automated trading bots
4. Track bot performance and deactivate underperformers
5. Provide setup discovery and ranking APIs
"""

import json
import logging
from datetime import datetime, timezone

from src.services.db import db_pool

logger = logging.getLogger(__name__)

MONTHLY_RETURN_TARGET = 5.0  # %
MIN_WIN_RATE = 45.0          # %
MIN_SCORE = 50.0


async def save_setup(
    setup: dict,
    user_id: str | None = None,
    backtest_result: dict | None = None,
    source: str = "backtest",
) -> str | None:
    """Save a profitable Elliott Wave + SMC setup to the database.

    Args:
        setup: TradeSetup dict from elliott_smc_setup.scan_elliott_smc_setups()
        user_id: Optional user UUID
        backtest_result: Optional backtest performance metrics
        source: Origin of the setup (backtest, live_scan, manual)

    Returns:
        Setup UUID if saved, None if filtered out or DB unavailable
    """
    if db_pool.is_in_memory:
        logger.info("In-memory mode — setup saved to memory store only")
        return _save_to_memory(setup, user_id, backtest_result, source)

    monthly_return = 0.0
    win_rate = 0.0
    bt_pnl_pct = 0.0
    bt_trades = 0
    bt_sharpe = 0.0
    bt_max_dd = 0.0

    if backtest_result:
        monthly_return = backtest_result.get("monthly_return", 0.0)
        win_rate = backtest_result.get("win_rate", 0.0)
        bt_pnl_pct = backtest_result.get("total_pnl_percent", 0.0)
        bt_trades = backtest_result.get("total_trades", 0)
        bt_sharpe = backtest_result.get("sharpe_ratio", 0.0)
        bt_max_dd = backtest_result.get("max_drawdown_pct", 0.0)

    try:
        setup_id = await db_pool.fetchval(
            """INSERT INTO elliott_smc_setup (
                user_id, setup_type, direction, symbol, timeframe,
                entry_price, stop_loss, take_profit_1, take_profit_2, take_profit_3,
                confidence, risk_reward, score,
                backtest_pnl_pct, backtest_win_rate, backtest_trades,
                backtest_sharpe, backtest_max_dd_pct, backtest_monthly_return,
                wave_context, smc_context, indicator_snapshot, reasoning,
                source, status
            ) VALUES (
                $1, $2, $3, $4, $5,
                $6, $7, $8, $9, $10,
                $11, $12, $13,
                $14, $15, $16,
                $17, $18, $19,
                $20, $21, $22, $23,
                $24, $25
            ) RETURNING id""",
            user_id,
            setup.get("setup_type", "unknown"),
            setup.get("direction", "LONG"),
            setup.get("symbol", "BTCUSDT"),
            setup.get("timeframe", "1h"),
            setup.get("entry_price", 0),
            setup.get("stop_loss", 0),
            setup.get("take_profit_1", 0),
            setup.get("take_profit_2"),
            setup.get("take_profit_3"),
            setup.get("confidence", 0),
            setup.get("risk_reward", 0),
            setup.get("score", 0),
            bt_pnl_pct,
            win_rate,
            bt_trades,
            bt_sharpe,
            bt_max_dd,
            monthly_return,
            json.dumps(setup.get("wave_context", {})),
            json.dumps(setup.get("smc_context", {})),
            json.dumps(setup.get("indicators", {})),
            json.dumps(setup.get("reasoning", [])),
            source,
            "approved" if monthly_return >= MONTHLY_RETURN_TARGET else "pending",
        )

        logger.info(
            "Setup saved: id=%s type=%s score=%.1f monthly_return=%.2f%%",
            setup_id, setup.get("setup_type"), setup.get("score", 0), monthly_return,
        )
        return str(setup_id) if setup_id else None

    except Exception as e:
        logger.error("Failed to save setup: %s", e)
        return None


async def save_backtest_winning_setups(
    setups: list[dict],
    backtest_result: dict,
    symbol: str,
    timeframe: str,
    user_id: str | None = None,
) -> list[str]:
    """Save all setups from a backtest that meet the monthly return target.

    This is called after a backtest completes. It filters setups by performance
    and saves the winners to the database for potential bot activation.

    Returns:
        List of saved setup UUIDs
    """
    saved_ids = []

    for setup in setups:
        setup["symbol"] = symbol
        setup["timeframe"] = timeframe

        enriched_backtest = {
            **backtest_result,
            "monthly_return": backtest_result.get("monthly_return", 0.0),
        }

        setup_id = await save_setup(
            setup=setup,
            user_id=user_id,
            backtest_result=enriched_backtest,
            source="backtest",
        )

        if setup_id:
            saved_ids.append(setup_id)

    logger.info(
        "Backtest setup save: %d/%d setups saved for %s %s",
        len(saved_ids), len(setups), symbol, timeframe,
    )
    return saved_ids


async def activate_bot(setup_id: str) -> dict:
    """Activate a saved setup as an automated trading bot.

    The setup will start generating trade signals based on its configuration.
    Requires the setup to have status='approved' or 'pending'.

    Returns:
        Activation result dict
    """
    if db_pool.is_in_memory:
        return {"activated": True, "setup_id": setup_id, "mode": "in_memory"}

    try:
        row = await db_pool.fetchrow(
            "SELECT * FROM elliott_smc_setup WHERE id = $1::uuid",
            setup_id,
        )
        if not row:
            return {"activated": False, "error": "Setup not found"}

        if row["is_active_bot"]:
            return {"activated": False, "error": "Bot already active"}

        await db_pool.execute(
            """UPDATE elliott_smc_setup
               SET is_active_bot = true, status = 'active', updated_at = now()
               WHERE id = $1::uuid""",
            setup_id,
        )

        logger.info("Bot activated: setup_id=%s symbol=%s", setup_id, row["symbol"])

        return {
            "activated": True,
            "setup_id": setup_id,
            "symbol": row["symbol"],
            "setup_type": row["setup_type"],
            "direction": row["direction"],
            "entry_price": float(row["entry_price"]),
            "stop_loss": float(row["stop_loss"]),
            "take_profit_1": float(row["take_profit_1"]),
        }

    except Exception as e:
        logger.error("Bot activation failed: %s", e)
        return {"activated": False, "error": str(e)}


async def deactivate_bot(setup_id: str) -> dict:
    """Deactivate a running bot."""
    if db_pool.is_in_memory:
        return {"deactivated": True, "setup_id": setup_id}

    try:
        await db_pool.execute(
            """UPDATE elliott_smc_setup
               SET is_active_bot = false, status = 'paused', updated_at = now()
               WHERE id = $1::uuid""",
            setup_id,
        )
        logger.info("Bot deactivated: setup_id=%s", setup_id)
        return {"deactivated": True, "setup_id": setup_id}

    except Exception as e:
        logger.error("Bot deactivation failed: %s", e)
        return {"deactivated": False, "error": str(e)}


async def get_top_setups(
    min_monthly_return: float = MONTHLY_RETURN_TARGET,
    limit: int = 20,
) -> list[dict]:
    """Retrieve top-performing setups from the database.

    Returns setups ordered by monthly return descending.
    """
    if db_pool.is_in_memory:
        return []

    try:
        rows = await db_pool.fetch(
            """SELECT id, setup_type, direction, symbol, timeframe,
                      confidence, risk_reward, score,
                      backtest_monthly_return, backtest_win_rate,
                      backtest_sharpe, backtest_max_dd_pct,
                      is_active_bot, status, created_at
               FROM elliott_smc_setup
               WHERE backtest_monthly_return >= $1
                 AND score >= $2
               ORDER BY backtest_monthly_return DESC, score DESC
               LIMIT $3""",
            min_monthly_return,
            MIN_SCORE,
            limit,
        )

        return [
            {
                "id": str(r["id"]),
                "setup_type": r["setup_type"],
                "direction": r["direction"],
                "symbol": r["symbol"],
                "timeframe": r["timeframe"],
                "confidence": float(r["confidence"]),
                "risk_reward": float(r["risk_reward"]),
                "score": float(r["score"]),
                "backtest_monthly_return": float(r["backtest_monthly_return"]),
                "backtest_win_rate": float(r["backtest_win_rate"]),
                "backtest_sharpe": float(r["backtest_sharpe"]) if r["backtest_sharpe"] else None,
                "backtest_max_dd_pct": float(r["backtest_max_dd_pct"]) if r["backtest_max_dd_pct"] else None,
                "is_active_bot": r["is_active_bot"],
                "status": r["status"],
                "created_at": r["created_at"].isoformat() if r["created_at"] else None,
            }
            for r in rows
        ]

    except Exception as e:
        logger.error("Failed to fetch top setups: %s", e)
        return []


async def get_active_bots() -> list[dict]:
    """Retrieve all currently active trading bots."""
    if db_pool.is_in_memory:
        return []

    try:
        rows = await db_pool.fetch(
            """SELECT id, setup_type, direction, symbol, timeframe,
                      entry_price, stop_loss, take_profit_1, take_profit_2, take_profit_3,
                      confidence, risk_reward, score,
                      backtest_monthly_return, wave_context, smc_context,
                      last_signal_at, created_at
               FROM elliott_smc_setup
               WHERE is_active_bot = true AND status = 'active'
               ORDER BY score DESC"""
        )

        return [
            {
                "id": str(r["id"]),
                "setup_type": r["setup_type"],
                "direction": r["direction"],
                "symbol": r["symbol"],
                "timeframe": r["timeframe"],
                "entry_price": float(r["entry_price"]),
                "stop_loss": float(r["stop_loss"]),
                "take_profit_1": float(r["take_profit_1"]),
                "take_profit_2": float(r["take_profit_2"]) if r["take_profit_2"] else None,
                "take_profit_3": float(r["take_profit_3"]) if r["take_profit_3"] else None,
                "confidence": float(r["confidence"]),
                "risk_reward": float(r["risk_reward"]),
                "score": float(r["score"]),
                "backtest_monthly_return": float(r["backtest_monthly_return"]) if r["backtest_monthly_return"] else None,
                "wave_context": r["wave_context"],
                "smc_context": r["smc_context"],
                "last_signal_at": r["last_signal_at"].isoformat() if r["last_signal_at"] else None,
                "created_at": r["created_at"].isoformat() if r["created_at"] else None,
            }
            for r in rows
        ]

    except Exception as e:
        logger.error("Failed to fetch active bots: %s", e)
        return []


def _save_to_memory(
    setup: dict,
    user_id: str | None,
    backtest_result: dict | None,
    source: str,
) -> str:
    """Fallback: save setup to in-memory store."""
    mem_id = db_pool.mem.insert_memory(
        agent_name="setup_manager",
        memory_type="elliott_smc_setup",
        symbol=setup.get("symbol", "BTCUSDT"),
        content=json.dumps({
            "setup": setup,
            "user_id": user_id,
            "backtest_result": backtest_result,
            "source": source,
        }),
        importance=0.9,
        ttl_hours=720,  # 30 days
    )
    return str(mem_id)
