"""
Performance API
================
GET /api/v1/performance         — Performans özeti
GET /api/v1/performance/equity  — Equity curve (chart data)
GET /api/v1/performance/daily   — Günlük PnL breakdown
"""

from datetime import datetime, timezone

from fastapi import APIRouter

router = APIRouter(prefix="/performance")


def _get_paper_trader():
    from api.app import bot_manager
    if not bot_manager.bot or not bot_manager.bot.paper_trader:
        return None
    return bot_manager.bot.paper_trader


@router.get("")
async def performance_summary():
    """Tam performans özeti."""
    pt = _get_paper_trader()
    if not pt:
        return {
            "current_balance": 0,
            "initial_balance": 0,
            "total_pnl": 0,
            "total_return_pct": 0,
            "total_trades": 0,
            "win_rate": 0,
            "max_drawdown_pct": 0,
            "open_positions": 0,
            "message": "Bot henüz başlamadı",
        }

    perf = pt.get_performance_summary()

    from api.app import bot_manager
    perf["bot_uptime_seconds"] = bot_manager.uptime_seconds
    perf["cycle_count"] = bot_manager.cycle_count
    perf["timestamp"] = datetime.now(timezone.utc).isoformat()

    return perf


@router.get("/equity")
async def equity_curve():
    """Equity curve verisi — frontend chart için."""
    pt = _get_paper_trader()
    if not pt:
        return {"equity": [], "message": "Bot henüz başlamadı"}

    equity = []

    # Performance log varsa (CSV kayıtları)
    perf_log = getattr(pt, "performance_log", [])
    if perf_log:
        for entry in perf_log:
            equity.append({
                "timestamp": entry.get("timestamp"),
                "balance": entry.get("balance"),
                "pnl": entry.get("total_pnl", 0),
            })

    # Kapatılmış trade'lerden kümülatif equity
    if not equity:
        closed = getattr(pt, "closed_positions", [])
        running_balance = pt.initial_balance
        equity.append({
            "timestamp": None,
            "balance": running_balance,
            "pnl": 0,
        })
        for pos in closed:
            running_balance += pos.pnl
            equity.append({
                "timestamp": getattr(pos, "closed_at", None),
                "balance": round(running_balance, 2),
                "pnl": round(pos.pnl, 2),
            })

    return {
        "equity": equity,
        "current_balance": pt.balance,
        "initial_balance": pt.initial_balance,
    }


@router.get("/daily")
async def daily_pnl():
    """Günlük PnL breakdown."""
    pt = _get_paper_trader()
    if not pt:
        return {"daily": []}

    closed = getattr(pt, "closed_positions", [])
    daily: dict[str, float] = {}

    for pos in closed:
        closed_at = getattr(pos, "closed_at", None)
        if closed_at:
            day = closed_at[:10] if isinstance(closed_at, str) else str(closed_at)[:10]
        else:
            day = "unknown"
        daily[day] = daily.get(day, 0) + pos.pnl

    result = [
        {"date": d, "pnl": round(v, 2)}
        for d, v in sorted(daily.items())
    ]

    return {"daily": result}
