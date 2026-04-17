"""
Trades API
===========
GET /api/v1/trades            — Açık pozisyonlar
GET /api/v1/trades/history    — Kapatılmış trade'ler
GET /api/v1/trades/{id}       — Tek trade detayı
POST /api/v1/trades/{id}/close — Manuel pozisyon kapat
"""

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Query, HTTPException

router = APIRouter(prefix="/trades")


def _get_paper_trader():
    from api.app import bot_manager
    if not bot_manager.bot or not bot_manager.bot.paper_trader:
        return None
    return bot_manager.bot.paper_trader


@router.get("")
async def list_open_trades(
    symbol: Optional[str] = None,
    limit: int = Query(20, ge=1, le=100),
):
    """Açık pozisyonları listele."""
    pt = _get_paper_trader()
    if not pt:
        return {"trades": [], "count": 0, "message": "Bot henüz başlamadı"}

    trades = []
    for pos in pt.positions:
        d = pos.to_dict()
        trades.append(d)

    if symbol:
        trades = [t for t in trades if t.get("symbol") == symbol]

    return {
        "trades": trades[:limit],
        "count": len(trades),
        "balance": pt.balance,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/history")
async def trade_history(
    limit: int = Query(50, ge=1, le=500),
):
    """Kapatılmış trade geçmişi."""
    pt = _get_paper_trader()
    if not pt:
        return {"history": [], "count": 0}

    history = []
    closed = getattr(pt, "closed_positions", [])
    for pos in closed:
        history.append(pos.to_dict())

    # En son kapatılan en başta
    history.reverse()

    return {
        "history": history[:limit],
        "count": len(closed),
    }


@router.get("/summary")
async def trade_summary():
    """Trade özet istatistikleri."""
    pt = _get_paper_trader()
    if not pt:
        return {"message": "Bot henüz başlamadı"}

    closed = getattr(pt, "closed_positions", [])
    winners = [p for p in closed if p.pnl > 0]
    losers = [p for p in closed if p.pnl <= 0]

    total_pnl = sum(p.pnl for p in closed)
    avg_win = sum(p.pnl for p in winners) / len(winners) if winners else 0
    avg_loss = sum(p.pnl for p in losers) / len(losers) if losers else 0

    return {
        "total_trades": len(closed),
        "open_positions": len(pt.positions),
        "winners": len(winners),
        "losers": len(losers),
        "win_rate": (len(winners) / len(closed) * 100) if closed else 0,
        "total_pnl": round(total_pnl, 2),
        "avg_win": round(avg_win, 2),
        "avg_loss": round(avg_loss, 2),
        "balance": pt.balance,
    }


@router.post("/{position_id}/close")
async def close_trade(position_id: str, reason: str = "MANUAL"):
    """Manuel pozisyon kapat."""
    pt = _get_paper_trader()
    if not pt:
        raise HTTPException(404, "Bot henüz başlamadı")

    success = pt.close_position_manual(position_id, reason)
    if not success:
        raise HTTPException(404, f"Pozisyon bulunamadı: {position_id}")

    return {"status": "closed", "position_id": position_id, "reason": reason}
