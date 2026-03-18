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
