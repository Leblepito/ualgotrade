"""Signal scanning and retrieval endpoints."""

import json
from datetime import datetime, timezone

from fastapi import APIRouter, Query, Request
from pydantic import BaseModel

from src.api.rate_limit import limiter
from src.models.signal import Signal, SignalDirection, SignalStatus
from src.services.db import db_pool

router = APIRouter()


class ScanRequest(BaseModel):
    symbols: list[str] | None = None
    strategy_id: str = "default"


@router.post("/scan")
@limiter.limit("10/minute")
async def scan_signals(request: Request, body: ScanRequest | None = None):
    """Trigger a full agent scan cycle for given symbols (parallel, max 4 concurrent)."""
    import asyncio
    from src.agents.orchestrator import orchestrator

    target_symbols = (body.symbols if body else None) or ["BTCUSDT", "ETHUSDT"]
    strategy_id = body.strategy_id if body else "default"
    results = []
    semaphore = asyncio.Semaphore(4)  # Max 4 concurrent scans

    async def scan_one(symbol: str):
        async with semaphore:
            try:
                return await asyncio.wait_for(
                    orchestrator.run_scan_cycle(symbol, strategy_id),
                    timeout=20.0,  # 20s per symbol max
                )
            except asyncio.TimeoutError:
                return {"symbol": symbol, "status": "timeout"}
            except Exception as e:
                return {"symbol": symbol, "status": "error", "error": str(e)[:200]}

    tasks = [scan_one(s) for s in target_symbols]
    results = await asyncio.gather(*tasks)

    return {"scanned": len(results), "results": list(results)}


@router.get("/recent")
async def get_recent_signals(
    limit: int = Query(20, ge=1, le=100),
    symbol: str | None = None,
    status: str | None = Query(None, pattern="^(pending|approved|rejected|executed)$"),
):
    """Retrieve recent signals from the database."""
    query = "SELECT * FROM ualgo_signal WHERE 1=1"
    params = []
    idx = 1

    if symbol:
        query += f" AND symbol = ${idx}"
        params.append(symbol)
        idx += 1

    if status:
        query += f" AND status = ${idx}"
        params.append(status)
        idx += 1

    query += f" ORDER BY created_at DESC LIMIT ${idx}"
    params.append(limit)

    rows = await db_pool.fetch(query, *params)

    signals = []
    for row in rows:
        signals.append({
            "id": row["id"],
            "symbol": row["symbol"],
            "direction": row["direction"],
            "confidence": float(row["confidence"]) if row["confidence"] else None,
            "source_agent": row["source_agent"],
            "status": row["status"],
            "entry_price": float(row["entry_price"]) if row.get("entry_price") else None,
            "stop_loss": float(row["stop_loss"]) if row.get("stop_loss") else None,
            "take_profit": float(row["take_profit"]) if row.get("take_profit") else None,
            "timeframe": row.get("timeframe", "1h"),
            "created_at": row["created_at"].isoformat() if row["created_at"] else None,
        })

    return {"signals": signals, "count": len(signals)}


@router.get("/active")
async def get_active_signals(
    timeframe: str | None = Query(default=None, description="Filter by timeframe e.g. 1h, 4h"),
    symbol: str | None = Query(default=None, description="Filter by trading pair e.g. BTCUSDT"),
    limit: int = Query(default=50, ge=1, le=200),
):
    """Get currently active (unexecuted / pending / approved) signals with optional filters.

    Active means the signal has not yet been executed or expired.  Sorted by
    most recent first.
    """
    query = "SELECT * FROM ualgo_signal WHERE status IN ('pending', 'approved')"
    params: list = []
    idx = 1

    if symbol:
        query += f" AND symbol = ${idx}"
        params.append(symbol)
        idx += 1

    if timeframe:
        query += f" AND timeframe = ${idx}"
        params.append(timeframe)
        idx += 1

    query += f" ORDER BY created_at DESC LIMIT ${idx}"
    params.append(limit)

    rows = await db_pool.fetch(query, *params)

    active_signals = []
    for row in rows:
        active_signals.append(
            {
                "id": row["id"],
                "symbol": row["symbol"],
                "direction": row["direction"],
                "confidence": float(row["confidence"]) if row["confidence"] else None,
                "source_agent": row["source_agent"],
                "status": row["status"],
                "entry_price": float(row["entry_price"]) if row.get("entry_price") else None,
                "stop_loss": float(row["stop_loss"]) if row.get("stop_loss") else None,
                "take_profit": float(row["take_profit"]) if row.get("take_profit") else None,
                "risk_reward": float(row["risk_reward"]) if row.get("risk_reward") else None,
                "timeframe": row.get("timeframe", "1h"),
                "strategy_id": row.get("strategy_id", "default"),
                "created_at": row["created_at"].isoformat() if row["created_at"] else None,
            }
        )

    return {
        "signals": active_signals,
        "count": len(active_signals),
        "filters": {"timeframe": timeframe, "symbol": symbol},
    }


class ManualSignalRequest(BaseModel):
    symbol: str
    direction: str = "LONG"      # LONG | SHORT
    confidence: float = 0.75
    entry_price: float | None = None
    stop_loss: float | None = None
    take_profit: float | None = None
    timeframe: str = "1h"
    strategy_id: str = "manual"
    reasoning: dict = {}


@router.post("/manual")
async def create_manual_signal(body: ManualSignalRequest):
    """Allow an admin or operator to inject a manual signal for testing or overrides.

    The signal is stored with ``source_agent = 'manual'`` and ``status = 'pending'``.
    It can then be dispatched via the signal engine's dispatch flow.
    """
    direction = body.direction.upper()
    if direction not in ("LONG", "SHORT"):
        from fastapi import HTTPException
        raise HTTPException(
            status_code=422,
            detail="direction must be LONG or SHORT",
        )

    risk_reward: float | None = None
    if body.entry_price and body.stop_loss and body.take_profit:
        risk = abs(body.entry_price - body.stop_loss)
        reward = abs(body.take_profit - body.entry_price)
        risk_reward = round(reward / risk, 3) if risk > 0 else None

    signal_id = await db_pool.fetchval(
        """INSERT INTO ualgo_signal
           (symbol, direction, confidence, source_agent,
            reasoning, status, strategy_id, timeframe,
            entry_price, stop_loss, take_profit, risk_reward)
           VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11, $12)
           RETURNING id""",
        body.symbol.upper(),
        direction,
        body.confidence,
        "manual",
        json.dumps(body.reasoning),
        "pending",
        body.strategy_id,
        body.timeframe,
        body.entry_price,
        body.stop_loss,
        body.take_profit,
        risk_reward,
    )

    signal = {
        "id": signal_id,
        "symbol": body.symbol.upper(),
        "direction": direction,
        "confidence": body.confidence,
        "source_agent": "manual",
        "status": "pending",
        "strategy_id": body.strategy_id,
        "timeframe": body.timeframe,
        "entry_price": body.entry_price,
        "stop_loss": body.stop_loss,
        "take_profit": body.take_profit,
        "risk_reward": risk_reward,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }

    return {"signal": signal, "message": "Manual signal created successfully"}
