"""Grid Bot Live — Binance Testnet emirleri API."""

from __future__ import annotations

import os

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/v1/grid-bot-live", tags=["grid-bot-live"])

# Singleton — bir bot instance aktif olabilir
_bot_instance = None


# ------------------------------------------------------------------ #
# Request models
# ------------------------------------------------------------------ #

class GridBotStartRequest(BaseModel):
    symbol: str = Field(default="BTC/USDT:USDT", min_length=5, max_length=25)
    lower_price: float = Field(default=68000, gt=0)
    upper_price: float = Field(default=80000, gt=0)
    grid_count: int = Field(default=15, ge=2, le=100)
    total_investment: float = Field(default=10000, gt=0)
    leverage: int = Field(default=3, ge=1, le=20)


# ------------------------------------------------------------------ #
# Endpoints
# ------------------------------------------------------------------ #

@router.post("/start")
async def start_grid_bot(req: GridBotStartRequest):
    """Grid bot'u baslatir ve Testnet'e emirleri yerlestirir."""
    global _bot_instance

    if req.upper_price <= req.lower_price:
        raise HTTPException(400, "upper_price must be greater than lower_price")

    api_key = os.getenv("BINANCE_TRADE_API_KEY") or os.getenv("U2ALGO_BINANCE_TRADE_API_KEY", "")
    api_secret = os.getenv("BINANCE_TRADE_API_SECRET") or os.getenv("U2ALGO_BINANCE_TRADE_API_SECRET", "")
    is_testnet = (os.getenv("BINANCE_TESTNET") or os.getenv("U2ALGO_BINANCE_TESTNET", "true")).lower() == "true"
    testnet_base_url = os.getenv("U2ALGO_BINANCE_TESTNET_BASE_URL") or os.getenv("BINANCE_TESTNET_BASE_URL")

    if not api_key or not api_secret:
        raise HTTPException(
            400,
            "BINANCE_TRADE_API_KEY / U2ALGO_BINANCE_TRADE_API_KEY environment variables not set",
        )

    if _bot_instance is not None and _bot_instance.running:
        raise HTTPException(409, "Grid bot already running. Call /stop first.")

    from src.services.grid_bot_live import GridBotLive

    _bot_instance = GridBotLive(
        api_key=api_key,
        api_secret=api_secret,
        symbol=req.symbol,
        lower_price=req.lower_price,
        upper_price=req.upper_price,
        grid_count=req.grid_count,
        total_investment=req.total_investment,
        leverage=req.leverage,
        is_testnet=is_testnet,
        testnet_base_url=testnet_base_url,
    )

    try:
        setup_info = await _bot_instance.setup()
        order_result = await _bot_instance.place_grid_orders()
    except Exception as e:
        await _bot_instance.close()
        _bot_instance = None
        raise HTTPException(500, f"Grid bot start failed: {e}") from e

    _bot_instance.running = True
    return {**setup_info, **order_result}


@router.get("/status")
async def grid_bot_status():
    """Aktif bot durumunu, acik emirleri ve pozisyonu dondurur."""
    if _bot_instance is None:
        return {"running": False, "message": "No bot instance active"}
    try:
        return await _bot_instance.get_status()
    except Exception as e:
        raise HTTPException(500, f"Status fetch failed: {e}") from e


@router.post("/stop")
async def stop_grid_bot():
    """Tum grid emirlerini iptal eder ve botu durdurur."""
    global _bot_instance

    if _bot_instance is None:
        raise HTTPException(404, "No grid bot running")

    try:
        result = await _bot_instance.cancel_all()
        await _bot_instance.close()
    except Exception as e:
        raise HTTPException(500, f"Stop failed: {e}") from e
    finally:
        _bot_instance = None

    return result
