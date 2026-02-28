"""Elliott Wave + SMC Setup Scanner and Bot Management API endpoints.

Provides endpoints for:
- Scanning for new setups from live/historical candle data
- Saving profitable setups from backtest results
- Managing automated trading bots from saved setups
- Retrieving top-performing setups
"""

import logging

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from src.indicators.elliott_smc_setup import (
    estimate_monthly_return,
    scan_elliott_smc_setups,
)
from src.services.setup_manager import (
    activate_bot,
    deactivate_bot,
    get_active_bots,
    get_top_setups,
    save_backtest_winning_setups,
    save_setup,
)

logger = logging.getLogger(__name__)
router = APIRouter()


class ScanRequest(BaseModel):
    """Request to scan for Elliott Wave + SMC setups."""

    symbol: str = "BTCUSDT"
    timeframe: str = "1h"
    min_confidence: float = Field(default=0.55, ge=0.0, le=1.0)
    min_risk_reward: float = Field(default=1.5, ge=0.5)


class SaveSetupRequest(BaseModel):
    """Request to save a setup from backtest results."""

    setup: dict
    symbol: str = "BTCUSDT"
    timeframe: str = "1h"
    user_id: str | None = None
    backtest_result: dict | None = None


class SaveBacktestSetupsRequest(BaseModel):
    """Request to save winning setups from a completed backtest."""

    setups: list[dict]
    backtest_result: dict
    symbol: str = "BTCUSDT"
    timeframe: str = "1h"
    user_id: str | None = None


class BotActionRequest(BaseModel):
    """Request to activate/deactivate a bot."""

    setup_id: str


@router.get("/scan")
async def scan_setups(
    symbol: str = "BTCUSDT",
    timeframe: str = "1h",
    min_confidence: float = 0.55,
    min_risk_reward: float = 1.5,
):
    """Scan for Elliott Wave + SMC confluence setups using live candle data.

    Fetches recent candles from Binance and runs the setup scanner to find
    high-probability trade entries.
    """
    try:
        from src.services.binance_ws import get_recent_candles

        candles = await get_recent_candles(symbol, interval=timeframe, limit=150)

        if not candles or len(candles) < 60:
            return {
                "symbol": symbol,
                "timeframe": timeframe,
                "setups": [],
                "message": f"Insufficient candle data ({len(candles) if candles else 0} < 60 required)",
            }

        setups = scan_elliott_smc_setups(
            candles=candles,
            min_confidence=min_confidence,
            min_rr=min_risk_reward,
        )

        monthly_estimate = estimate_monthly_return(setups)

        return {
            "symbol": symbol,
            "timeframe": timeframe,
            "setups": setups,
            "setup_count": len(setups),
            "monthly_estimate": monthly_estimate,
        }

    except ImportError:
        raise HTTPException(
            status_code=503,
            detail="Binance WebSocket service not available",
        )
    except Exception as e:
        logger.error("Setup scan failed: %s", e)
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/scan")
async def scan_setups_with_candles(request: ScanRequest):
    """Scan for setups using provided candle data or fetching from Binance."""
    try:
        from src.services.binance_ws import get_recent_candles

        candles = await get_recent_candles(
            request.symbol, interval=request.timeframe, limit=150,
        )

        if not candles or len(candles) < 60:
            return {
                "symbol": request.symbol,
                "timeframe": request.timeframe,
                "setups": [],
                "message": "Insufficient candle data",
            }

        setups = scan_elliott_smc_setups(
            candles=candles,
            min_confidence=request.min_confidence,
            min_rr=request.min_risk_reward,
        )

        monthly_estimate = estimate_monthly_return(setups)

        return {
            "symbol": request.symbol,
            "timeframe": request.timeframe,
            "setups": setups,
            "setup_count": len(setups),
            "monthly_estimate": monthly_estimate,
        }

    except Exception as e:
        logger.error("Setup scan failed: %s", e)
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/save")
async def save_single_setup(request: SaveSetupRequest):
    """Save a single setup to the database."""
    setup = request.setup
    setup["symbol"] = request.symbol
    setup["timeframe"] = request.timeframe

    setup_id = await save_setup(
        setup=setup,
        user_id=request.user_id,
        backtest_result=request.backtest_result,
        source="manual",
    )

    if not setup_id:
        raise HTTPException(status_code=500, detail="Failed to save setup")

    return {
        "saved": True,
        "setup_id": setup_id,
        "setup_type": setup.get("setup_type"),
        "score": setup.get("score"),
    }


@router.post("/save-backtest")
async def save_backtest_setups(request: SaveBacktestSetupsRequest):
    """Save all winning setups from a completed backtest.

    This endpoint is called after a backtest completes. It saves setups
    that meet the monthly 5% USDT return target.
    """
    saved_ids = await save_backtest_winning_setups(
        setups=request.setups,
        backtest_result=request.backtest_result,
        symbol=request.symbol,
        timeframe=request.timeframe,
        user_id=request.user_id,
    )

    return {
        "saved_count": len(saved_ids),
        "total_setups": len(request.setups),
        "saved_ids": saved_ids,
        "target_monthly_return": 5.0,
    }


@router.get("/top")
async def get_top_performing_setups(
    min_monthly_return: float = 5.0,
    limit: int = 20,
):
    """Retrieve top-performing setups that meet the monthly return target."""
    setups = await get_top_setups(
        min_monthly_return=min_monthly_return,
        limit=limit,
    )

    return {
        "setups": setups,
        "count": len(setups),
        "min_monthly_return_filter": min_monthly_return,
    }


@router.post("/bot/activate")
async def activate_trading_bot(request: BotActionRequest):
    """Activate a saved setup as an automated trading bot."""
    result = await activate_bot(request.setup_id)

    if not result.get("activated"):
        raise HTTPException(
            status_code=400,
            detail=result.get("error", "Bot activation failed"),
        )

    return result


@router.post("/bot/deactivate")
async def deactivate_trading_bot(request: BotActionRequest):
    """Deactivate a running trading bot."""
    result = await deactivate_bot(request.setup_id)

    if not result.get("deactivated"):
        raise HTTPException(
            status_code=400,
            detail=result.get("error", "Bot deactivation failed"),
        )

    return result


@router.get("/bots/active")
async def list_active_bots():
    """List all currently active trading bots."""
    bots = await get_active_bots()
    return {
        "active_bots": bots,
        "count": len(bots),
    }
