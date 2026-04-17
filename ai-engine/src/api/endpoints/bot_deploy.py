"""Bot deployment API — exchange connect, bot lifecycle, trade history.

SECURITY CRITICAL: Handles real exchange API keys and live trading.
"""

import json
import uuid
from datetime import datetime, timezone, timedelta

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

import structlog

from src.services.encryption import encrypt, decrypt, mask_key
from src.services.exchanges import get_adapter
from src.services.paper_trade import paper_engine
from src.services.db import db_pool as db

logger = structlog.get_logger()
router = APIRouter()

# ── Models ──────────────────────────────────────────────────────────


class ExchangeConnectRequest(BaseModel):
    api_key: str
    api_secret: str
    is_testnet: bool = True
    exchange: str = "binance"


class BotStartRequest(BaseModel):
    strategy_id: str
    connection_id: str | None = None
    is_paper: bool = True
    symbol: str = "BTCUSDT"
    timeframe: str = "1h"
    maxPositionSize: float = 50
    stopLossPct: float = 2.0
    takeProfitPct: float = 4.0
    maxDailyLoss: float = 50
    maxOpenPositions: int = 1


# ── Helpers ─────────────────────────────────────────────────────────


def _get_user_id(request: Request) -> str:
    """Extract user_id from request headers or state."""
    uid = request.headers.get("x-user-id", "")
    if not uid:
        uid = getattr(request.state, "user_id", None) or ""
    return uid


PAPER_MANDATORY_DAYS = 7


# ── Exchange Connect ────────────────────────────────────────────────


@router.post("/exchange/connect")
async def connect_exchange(req: ExchangeConnectRequest, request: Request):
    """Connect exchange API key — verify, check permissions, encrypt, store."""
    user_id = _get_user_id(request)

    adapter = get_adapter(req.exchange)
    result = await adapter.verify_api_key(req.api_key, req.api_secret, req.is_testnet)

    if not result.get("valid"):
        raise HTTPException(400, detail=result.get("error", "Invalid API key"))

    # SECURITY: Reject withdraw permission
    if result.get("can_withdraw"):
        logger.warning("withdraw_key_rejected", user_id=user_id)
        raise HTTPException(
            400,
            detail="Remove withdraw permission for security. We will NOT save keys with withdraw access.",
        )

    if not result.get("can_trade"):
        raise HTTPException(400, detail="Enable spot trading permission on your API key.")

    # Encrypt and store
    conn_id = str(uuid.uuid4())
    encrypted_key = encrypt(req.api_key)
    encrypted_secret = encrypt(req.api_secret)

    pool = db.pool
    if pool:
        async with pool.acquire() as conn:
            await conn.execute(
                """INSERT INTO exchange_connections
                   (id, user_id, exchange, api_key_encrypted, api_secret_encrypted,
                    is_testnet, permissions, balance_snapshot, last_verified_at)
                   VALUES ($1, $2::uuid, $3, $4, $5, $6, $7::jsonb, $8, now())""",
                uuid.UUID(conn_id),
                uuid.UUID(user_id) if user_id else uuid.uuid4(),
                req.exchange,
                encrypted_key,
                encrypted_secret,
                req.is_testnet,
                json.dumps(result.get("permissions", [])),
                result.get("total_usdt", 0),
            )

    logger.info("exchange_connected", user_id=user_id, exchange=req.exchange, testnet=req.is_testnet)

    return {
        "connection_id": conn_id,
        "balance": result.get("total_usdt", 0),
        "permissions": result.get("permissions", []),
        "can_withdraw": False,
        "masked_key": mask_key(req.api_key),
    }


@router.delete("/exchange/{connection_id}")
async def delete_connection(connection_id: str, request: Request):
    """Delete exchange connection."""
    user_id = _get_user_id(request)
    pool = db.pool
    if pool:
        async with pool.acquire() as conn:
            await conn.execute(
                "DELETE FROM exchange_connections WHERE id = $1 AND user_id = $2::uuid",
                uuid.UUID(connection_id),
                uuid.UUID(user_id) if user_id else uuid.uuid4(),
            )
    return {"deleted": True}


# ── Bot Lifecycle ───────────────────────────────────────────────────


@router.post("/bots/start")
async def start_bot(req: BotStartRequest, request: Request):
    """Start a new AI trading bot."""
    user_id = _get_user_id(request)
    bot_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)

    # Paper trade check for live connections
    if not req.is_paper and req.connection_id:
        pool = db.pool
        if pool:
            async with pool.acquire() as conn:
                row = await conn.fetchrow(
                    """SELECT paper_start_date FROM trading_bots
                       WHERE user_id = $1::uuid AND is_paper = true
                       ORDER BY created_at DESC LIMIT 1""",
                    uuid.UUID(user_id) if user_id else uuid.uuid4(),
                )
                if not row or not row["paper_start_date"]:
                    raise HTTPException(
                        400,
                        detail=f"Complete {PAPER_MANDATORY_DAYS} days of paper trading before live trading.",
                    )
                days_elapsed = (now - row["paper_start_date"]).days
                if days_elapsed < PAPER_MANDATORY_DAYS:
                    remaining = PAPER_MANDATORY_DAYS - days_elapsed
                    raise HTTPException(
                        400,
                        detail=f"Paper trading requirement: {remaining} days remaining.",
                    )

    # Create bot record
    pool = db.pool
    if pool:
        async with pool.acquire() as conn:
            await conn.execute(
                """INSERT INTO trading_bots
                   (id, user_id, strategy_id, connection_id, symbol, timeframe,
                    is_paper, status, max_position_size, stop_loss_pct,
                    take_profit_pct, max_daily_loss, max_open_positions,
                    paper_start_date)
                   VALUES ($1, $2::uuid, $3::uuid, $4, $5, $6, $7, 'running',
                           $8, $9, $10, $11, $12, $13)""",
                uuid.UUID(bot_id),
                uuid.UUID(user_id) if user_id else uuid.uuid4(),
                uuid.UUID(req.strategy_id),
                uuid.UUID(req.connection_id) if req.connection_id else None,
                req.symbol,
                req.timeframe,
                req.is_paper,
                req.maxPositionSize,
                req.stopLossPct,
                req.takeProfitPct,
                req.maxDailyLoss,
                req.maxOpenPositions,
                now if req.is_paper else None,
            )

    logger.info("bot_started", bot_id=bot_id, user_id=user_id,
                symbol=req.symbol, paper=req.is_paper)

    return {
        "bot_id": bot_id,
        "status": "running",
        "is_paper": req.is_paper,
        "symbol": req.symbol,
        "timeframe": req.timeframe,
    }


@router.post("/bots/{bot_id}/stop")
async def stop_bot(bot_id: str, request: Request):
    """Stop bot and close all open positions."""
    user_id = _get_user_id(request)
    pool = db.pool

    if pool:
        async with pool.acquire() as conn:
            # Update bot status
            await conn.execute(
                """UPDATE trading_bots SET status = 'stopped', updated_at = now()
                   WHERE id = $1 AND user_id = $2::uuid""",
                uuid.UUID(bot_id),
                uuid.UUID(user_id) if user_id else uuid.uuid4(),
            )
            # Close open trades
            await conn.execute(
                """UPDATE bot_trades SET status = 'closed', closed_at = now()
                   WHERE bot_id = $1 AND status = 'open'""",
                uuid.UUID(bot_id),
            )

    logger.info("bot_stopped", bot_id=bot_id, user_id=user_id)
    return {"bot_id": bot_id, "status": "stopped"}


@router.post("/bots/{bot_id}/pause")
async def pause_bot(bot_id: str, request: Request):
    """Pause bot — stop processing signals but keep positions open."""
    user_id = _get_user_id(request)
    pool = db.pool
    if pool:
        async with pool.acquire() as conn:
            await conn.execute(
                """UPDATE trading_bots SET status = 'paused', updated_at = now()
                   WHERE id = $1 AND user_id = $2::uuid""",
                uuid.UUID(bot_id),
                uuid.UUID(user_id) if user_id else uuid.uuid4(),
            )
    return {"bot_id": bot_id, "status": "paused"}


# ── Bot Queries ─────────────────────────────────────────────────────


@router.get("/bots")
async def list_bots(request: Request):
    """List user's AI bots."""
    user_id = _get_user_id(request)
    pool = db.pool
    bots = []

    if pool:
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                """SELECT id, name, symbol, timeframe, status, is_paper,
                          total_pnl, total_trades, win_count, loss_count
                   FROM trading_bots WHERE user_id = $1::uuid
                   ORDER BY created_at DESC""",
                uuid.UUID(user_id) if user_id else uuid.uuid4(),
            )
            bots = [dict(r) for r in rows]
            # Convert UUIDs to strings
            for b in bots:
                b["id"] = str(b["id"])

    return {"bots": bots}


@router.get("/bots/{bot_id}")
async def get_bot(bot_id: str, request: Request):
    """Get detailed bot info."""
    pool = db.pool
    if not pool:
        raise HTTPException(503, detail="Database unavailable")

    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            """SELECT * FROM trading_bots WHERE id = $1""",
            uuid.UUID(bot_id),
        )
        if not row:
            raise HTTPException(404, detail="Bot not found")

        # Get open positions from bot_trades
        positions = await conn.fetch(
            """SELECT * FROM bot_trades WHERE bot_id = $1 AND status = 'open'""",
            uuid.UUID(bot_id),
        )

    result = dict(row)
    result["id"] = str(result["id"])
    result["user_id"] = str(result["user_id"])
    result["strategy_id"] = str(result["strategy_id"])
    if result.get("connection_id"):
        result["connection_id"] = str(result["connection_id"])
    result["open_positions"] = [
        {
            "symbol": p["symbol"],
            "side": p["side"],
            "entry_price": float(p["entry_price"] or 0),
            "current_price": float(p["entry_price"] or 0),
            "quantity": float(p["quantity"] or 0),
            "unrealized_pnl": 0,
            "sl": 0,
            "tp": 0,
        }
        for p in positions
    ]
    return result


@router.get("/bots/{bot_id}/trades")
async def get_bot_trades(bot_id: str, limit: int = 20, offset: int = 0):
    """Get trade history for a bot."""
    pool = db.pool
    trades = []

    if pool:
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                """SELECT * FROM bot_trades WHERE bot_id = $1
                   ORDER BY created_at DESC LIMIT $2 OFFSET $3""",
                uuid.UUID(bot_id), limit, offset,
            )
            trades = [
                {
                    "id": str(r["id"]),
                    "side": r["side"],
                    "symbol": r["symbol"],
                    "entry_price": float(r["entry_price"] or 0),
                    "exit_price": float(r["exit_price"]) if r["exit_price"] else None,
                    "quantity": float(r["quantity"] or 0),
                    "pnl": float(r["pnl"]) if r["pnl"] else None,
                    "pnl_pct": float(r["pnl_pct"]) if r["pnl_pct"] else None,
                    "is_paper": r["is_paper"],
                    "status": r["status"],
                    "opened_at": r["opened_at"].isoformat() if r["opened_at"] else "",
                    "closed_at": r["closed_at"].isoformat() if r["closed_at"] else None,
                }
                for r in rows
            ]

    return {"trades": trades, "limit": limit, "offset": offset}
