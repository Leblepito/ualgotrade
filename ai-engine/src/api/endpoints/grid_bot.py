"""Grid Bot API endpoints."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator

from src.services.grid_bot import GridBotConfig, grid_bot_service

router = APIRouter(prefix="/api/v1/grid-bot", tags=["grid-bot"])


# ------------------------------------------------------------------ #
# Request / Response models
# ------------------------------------------------------------------ #

class GridBotConfigRequest(BaseModel):
    symbol: str = Field(default="BTCUSDT", min_length=3, max_length=20)
    lower_price: float = Field(..., gt=0, description="Grid lower bound price (USDT)")
    upper_price: float = Field(..., gt=0, description="Grid upper bound price (USDT)")
    grid_count: int = Field(default=10, ge=2, le=100)
    total_investment: float = Field(..., gt=0, description="Total USDT to invest")
    leverage: int = Field(default=1, ge=1, le=20)
    stop_loss: Optional[float] = Field(default=None, gt=0)
    take_profit: Optional[float] = Field(default=None, gt=0)
    is_paper: bool = Field(default=True)

    @field_validator("upper_price")
    @classmethod
    def upper_must_exceed_lower(cls, v: float, info) -> float:
        lower = info.data.get("lower_price")
        if lower is not None and v <= lower:
            raise ValueError("upper_price must be greater than lower_price")
        return v

    def to_config(self) -> GridBotConfig:
        return GridBotConfig(
            symbol=self.symbol.upper().strip(),
            lower_price=self.lower_price,
            upper_price=self.upper_price,
            grid_count=self.grid_count,
            total_investment=self.total_investment,
            leverage=self.leverage,
            stop_loss=self.stop_loss,
            take_profit=self.take_profit,
            is_paper=self.is_paper,
        )


class GridBotStopRequest(BaseModel):
    bot_id: str


# ------------------------------------------------------------------ #
# Endpoints
# ------------------------------------------------------------------ #

@router.post("/calculate")
async def calculate_grid(body: GridBotConfigRequest) -> dict:
    """Calculate grid levels and expected profit without starting a bot."""
    config = body.to_config()
    return grid_bot_service.calculate(config)


@router.post("/start")
async def start_grid_bot(body: GridBotConfigRequest) -> dict:
    """Start a new grid bot instance (paper or live)."""
    config = body.to_config()

    if config.lower_price >= config.upper_price:
        raise HTTPException(status_code=422, detail="upper_price must exceed lower_price")
    if config.total_investment < 10:
        raise HTTPException(status_code=422, detail="Minimum investment is 10 USDT")

    state = grid_bot_service.start(config)
    return {
        "success": True,
        "bot_id": state.bot_id,
        "status": state.status,
        "is_paper": state.config.is_paper,
        "grid_count": state.config.grid_count,
        "grid_levels_count": len(state.grid_levels),
        "message": f"Grid bot started ({'paper' if config.is_paper else 'live'} mode)",
    }


@router.get("/status")
async def get_grid_bot_status(bot_id: Optional[str] = None) -> dict:
    """
    Get status of a specific bot or list all grid bots.
    Pass ?bot_id=... for a specific bot.
    """
    if bot_id:
        result = grid_bot_service.get_status(bot_id)
        if result is None:
            raise HTTPException(status_code=404, detail=f"Grid bot '{bot_id}' not found")
        return result

    bots = grid_bot_service.list_all()
    return {"bots": bots, "count": len(bots)}


@router.post("/stop")
async def stop_grid_bot(body: GridBotStopRequest) -> dict:
    """Stop an active grid bot."""
    state = grid_bot_service.stop(body.bot_id)
    if state is None:
        raise HTTPException(status_code=404, detail=f"Grid bot '{body.bot_id}' not found")

    return {
        "success": True,
        "bot_id": body.bot_id,
        "status": "stopped",
        "total_pnl": state.total_pnl,
        "triggered_count": state.triggered_count,
        "message": "Grid bot stopped",
    }
