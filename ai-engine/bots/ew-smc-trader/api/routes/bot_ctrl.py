"""
Bot Control API
================
GET  /api/v1/bot/status    — Bot durumu
POST /api/v1/bot/restart   — Yeniden başlat
POST /api/v1/bot/stop      — Durdur
POST /api/v1/bot/start     — Başlat
GET  /api/v1/bot/config    — Mevcut config
POST /api/v1/bot/config    — Config güncelle (risk parametreleri vb.)
"""

import os
from datetime import datetime, timezone

from fastapi import APIRouter
from pydantic import BaseModel, Field
from typing import Optional

router = APIRouter(prefix="/bot")


def _get_bot_manager():
    from api.app import bot_manager
    return bot_manager


@router.get("/status")
async def bot_status():
    """Bot durumunu getir."""
    bm = _get_bot_manager()
    return {
        **bm.status,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@router.post("/restart")
async def bot_restart():
    """Bot'u yeniden başlat."""
    bm = _get_bot_manager()
    await bm.restart()
    return {"status": "restarted", "timestamp": datetime.now(timezone.utc).isoformat()}


@router.post("/stop")
async def bot_stop():
    """Bot'u durdur."""
    bm = _get_bot_manager()
    await bm.stop()
    return {"status": "stopped"}


@router.post("/start")
async def bot_start():
    """Bot'u başlat."""
    bm = _get_bot_manager()
    await bm.start()
    return {"status": "started"}


@router.get("/config")
async def get_config():
    """Mevcut config'i getir (hassas bilgiler maskelenmiş)."""
    bm = _get_bot_manager()
    if not bm.bot:
        return {"config": None, "message": "Bot henüz başlamadı"}

    cfg = dict(bm.bot.config)
    # API key'leri maskele
    if "exchange" in cfg:
        exc = dict(cfg["exchange"])
        if "api_key" in exc:
            exc["api_key"] = "***masked***"
        if "api_secret" in exc:
            exc["api_secret"] = "***masked***"
        cfg["exchange"] = exc

    return {"config": cfg}


class RiskConfigUpdate(BaseModel):
    """Runtime risk parametre güncellemesi."""
    max_risk_per_trade_pct: Optional[float] = Field(None, ge=0.1, le=5.0)
    max_daily_loss_pct: Optional[float] = Field(None, ge=1.0, le=20.0)
    max_open_positions: Optional[int] = Field(None, ge=1, le=10)
    stop_loss_pct: Optional[float] = Field(None, ge=0.5, le=10.0)
    take_profit_pct: Optional[float] = Field(None, ge=1.0, le=30.0)


@router.post("/config/risk")
async def update_risk_config(update: RiskConfigUpdate):
    """Risk parametrelerini runtime'da güncelle."""
    bm = _get_bot_manager()
    if not bm.bot:
        return {"error": "Bot henüz başlamadı"}

    risk = bm.bot.config.get("risk", {})
    changes = {}

    for field, value in update.model_dump(exclude_none=True).items():
        if field in risk:
            old_val = risk[field]
            risk[field] = value
            changes[field] = {"old": old_val, "new": value}

    bm.bot.config["risk"] = risk

    return {
        "status": "updated",
        "changes": changes,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
