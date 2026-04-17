"""DCA Bot API endpoints."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator

from src.services.dca_bot import DCABotConfig, dca_bot_service

router = APIRouter(prefix="/api/v1/dca-bot", tags=["dca-bot"])

VALID_INTERVALS = {"1h", "4h", "1d", "1w"}


# ------------------------------------------------------------------ #
# Request / Response models
# ------------------------------------------------------------------ #

class DCABotConfigRequest(BaseModel):
    symbol: str = Field(default="BTCUSDT", min_length=3, max_length=20)
    order_amount: float = Field(..., gt=0, description="USDT per order")
    interval: str = Field(default="1d", description="1h | 4h | 1d | 1w")
    deviation_threshold: float = Field(default=3.0, ge=0.5, le=50.0,
                                       description="% price drop to trigger safety order")
    deviation_multiplier: float = Field(default=2.0, ge=1.0, le=10.0,
                                        description="Multiply order_amount for safety orders")
    max_safety_orders: int = Field(default=3, ge=0, le=10)
    take_profit: float = Field(default=5.0, ge=0.1, le=500.0,
                               description="% above avg entry to take profit")
    stop_loss: Optional[float] = Field(default=None, gt=0, le=100.0)
    is_paper: bool = Field(default=True)

    @field_validator("interval")
    @classmethod
    def validate_interval(cls, v: str) -> str:
        if v not in VALID_INTERVALS:
            raise ValueError(f"interval must be one of {sorted(VALID_INTERVALS)}")
        return v

    def to_config(self) -> DCABotConfig:
        return DCABotConfig(
            symbol=self.symbol.upper().strip(),
            order_amount=self.order_amount,
            interval=self.interval,
            deviation_threshold=self.deviation_threshold,
            deviation_multiplier=self.deviation_multiplier,
            max_safety_orders=self.max_safety_orders,
            take_profit=self.take_profit,
            stop_loss=self.stop_loss,
            is_paper=self.is_paper,
        )


class DCABotCalculateRequest(DCABotConfigRequest):
    projection_days: int = Field(default=30, ge=1, le=365)


class DCABotStopRequest(BaseModel):
    bot_id: str


# ------------------------------------------------------------------ #
# Endpoints
# ------------------------------------------------------------------ #

@router.post("/calculate")
async def calculate_dca(body: DCABotCalculateRequest) -> dict:
    """Project DCA accumulation over projection_days without starting a bot."""
    config = body.to_config()
    projection = dca_bot_service.calculate_projection(config, body.projection_days)
    return {
        "symbol": config.symbol,
        "config": {
            "order_amount": config.order_amount,
            "interval": config.interval,
            "deviation_threshold": config.deviation_threshold,
            "deviation_multiplier": config.deviation_multiplier,
            "max_safety_orders": config.max_safety_orders,
            "take_profit": config.take_profit,
        },
        "projection": projection,
    }


@router.post("/start")
async def start_dca_bot(body: DCABotConfigRequest) -> dict:
    """Start a new DCA bot instance (paper or live)."""
    config = body.to_config()

    if config.order_amount < 5:
        raise HTTPException(status_code=422, detail="Minimum order amount is 5 USDT")

    state = dca_bot_service.start(config)
    return {
        "success": True,
        "bot_id": state.bot_id,
        "status": state.status,
        "is_paper": state.config.is_paper,
        "symbol": state.config.symbol,
        "interval": state.config.interval,
        "message": f"DCA bot started ({'paper' if config.is_paper else 'live'} mode)",
    }


@router.get("/status")
async def get_dca_bot_status(bot_id: Optional[str] = None) -> dict:
    """
    Get status of a specific DCA bot or list all.
    Pass ?bot_id=... for a specific bot.
    """
    if bot_id:
        result = dca_bot_service.get_status(bot_id)
        if result is None:
            raise HTTPException(status_code=404, detail=f"DCA bot '{bot_id}' not found")
        return result

    bots = dca_bot_service.list_all()
    return {"bots": bots, "count": len(bots)}


@router.post("/stop")
async def stop_dca_bot(body: DCABotStopRequest) -> dict:
    """Stop an active DCA bot."""
    state = dca_bot_service.stop(body.bot_id)
    if state is None:
        raise HTTPException(status_code=404, detail=f"DCA bot '{body.bot_id}' not found")

    return {
        "success": True,
        "bot_id": body.bot_id,
        "status": "stopped",
        "total_pnl": state.total_pnl,
        "cycles_completed": state.cycles_completed,
        "message": "DCA bot stopped",
    }
