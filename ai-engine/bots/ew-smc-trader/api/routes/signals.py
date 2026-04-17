"""
Signals API
============
GET /api/v1/signals          — Son üretilen sinyaller
GET /api/v1/signals/active   — Aktif (entry bekleyen) sinyaller
GET /api/v1/signals/history  — DB'den geçmiş sinyaller (FAZ 2)
"""

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Query

router = APIRouter(prefix="/signals")


def _get_bot_manager():
    from api.app import bot_manager
    return bot_manager


@router.get("")
async def list_signals(
    symbol: Optional[str] = Query(None, description="Filtre: BTC/USDT"),
    limit: int = Query(20, ge=1, le=100),
):
    """Son üretilen sinyaller."""
    bm = _get_bot_manager()
    signals = bm.last_signals

    if symbol:
        signals = [s for s in signals if s.get("symbol") == symbol]

    return {
        "signals": signals[:limit],
        "count": len(signals),
        "cycle": bm.cycle_count,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/active")
async def active_signals():
    """Entry bekleyen aktif sinyaller."""
    bm = _get_bot_manager()
    active = [
        s for s in bm.last_signals
        if s.get("signal") not in ("NEUTRAL", None)
    ]
    return {
        "active_signals": active,
        "count": len(active),
    }


@router.get("/latest")
async def latest_signal():
    """En son üretilen sinyal."""
    bm = _get_bot_manager()
    signals = bm.last_signals
    if not signals:
        return {"signal": None, "message": "Henüz sinyal yok"}
    return {"signal": signals[-1]}
