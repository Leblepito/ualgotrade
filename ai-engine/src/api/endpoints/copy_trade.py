"""Copy-Trade Signal Pipeline API endpoints."""

import logging

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

from src.api.rate_limit import limiter
from src.services.copy_trade_service import copy_trade_service

logger = logging.getLogger(__name__)

router = APIRouter()


class CopySignalRequest(BaseModel):
    leader_trade: dict = Field(..., description="Leader trade details: symbol, side, entry_price, stop_loss, take_profit, quantity, current_price")
    follower_balance: float = Field(gt=0, description="Follower account balance in USDT")
    risk_multiplier: float = Field(1.0, ge=0.1, le=3.0, description="Position size multiplier")
    slippage_tolerance: float = Field(0.005, ge=0.001, le=0.05, description="Max price deviation (0.5% default)")
    max_risk_pct: float = Field(0.02, ge=0.001, le=0.02, description="Max risk per trade (capped at 2%)")
    existing_exposure_usdt: float = Field(0.0, ge=0.0, description="Current exposure in same asset (for 25% cap)")


@router.post("/analyze-leader/{user_id}")
@limiter.limit("30/minute")
async def analyze_leader(
    request: Request,
    user_id: str,
    lookback_days: int = Query(90, ge=7, le=365, description="Analysis lookback period in days"),
) -> dict:
    """Analyze a leader trader's performance.

    Returns: win_rate, profit_factor, sharpe_ratio, max_drawdown, risk_score (1-10), grade (A-F).
    """
    try:
        result = await copy_trade_service.analyze_leader(user_id, lookback_days)
        return result
    except Exception as e:
        logger.error("Leader analysis failed for %s: %s", user_id, e)
        raise HTTPException(status_code=500, detail="Leader analysis failed")


@router.post("/generate-signal")
@limiter.limit("30/minute")
async def generate_copy_signal(request: Request, body: CopySignalRequest) -> dict:
    """Generate a copy-trade signal from a leader's trade.

    Applies follower position sizing with risk management:
    - Position size = risk_multiplier * calculated size
    - SL/TP ratios preserved from leader
    - Slippage tolerance check
    - Max 2% risk per trade (hard cap)
    - Max 25% of balance per asset
    """
    try:
        result = await copy_trade_service.generate_copy_signal(
            leader_trade=body.leader_trade,
            follower_balance=body.follower_balance,
            risk_multiplier=body.risk_multiplier,
            slippage_tolerance=body.slippage_tolerance,
            max_risk_pct=body.max_risk_pct,
            existing_exposure_usdt=body.existing_exposure_usdt,
        )
        return result
    except Exception as e:
        logger.error("Copy signal generation failed: %s", e)
        raise HTTPException(status_code=500, detail="Signal generation failed")
