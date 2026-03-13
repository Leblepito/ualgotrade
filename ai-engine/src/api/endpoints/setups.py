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
from src.services.ew_smc_bot import bot_close_all, bot_config, bot_status, bot_trades, start_bot, stop_bot, update_bot_config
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


# ── Live EW+SMC Trading Bot Endpoints ────────────────────────────────


class StartBotRequest(BaseModel):
    """Request to start the live EW+SMC trading bot."""

    portfolio_usdt: float = Field(default=10000.0, gt=0)
    mode: str = Field(default="paper", pattern="^(paper|live)$")
    symbols: list[str] | None = None
    timeframes: list[str] | None = None
    leverage: int = Field(default=1, ge=1, le=125)
    market_type: str = Field(default="futures", pattern="^(spot|futures)$")
    hedge_mode: bool = Field(default=False)
    auto_quote_select: bool = True
    min_confidence: float = Field(default=0.50, ge=0.0, le=1.0)
    min_risk_reward: float = Field(default=1.0, ge=0.0)
    max_open_positions: int = Field(default=20, ge=1, le=200)
    max_daily_trades: int = Field(default=999, ge=1, le=9999)
    scan_interval_seconds: int = Field(default=60, ge=10)
    confluence_mode: str = Field(default="OR", pattern="^(AND|OR|THRESHOLD)$")
    min_confluence: int = Field(default=1, ge=1, le=10)
    max_drawdown_pct: float = Field(default=100.0, ge=1.0, le=100.0)
    cooldown_after_loss_seconds: int = Field(default=0, ge=0, le=86400)
    monthly_target_pct: float = Field(default=0.0, ge=0.0, le=100.0)


@router.post("/bot/start")
async def start_trading_bot(request: StartBotRequest):
    """Start the EW+SMC algorithmic trading bot.

    Modes:
    - paper: Simulate trades without real orders (default)
    - live: Execute real orders via Binance API
    """
    try:
        status = await start_bot(
            portfolio_usdt=request.portfolio_usdt,
            mode=request.mode,
            symbols=request.symbols,
            timeframes=request.timeframes,
            leverage=request.leverage,
            market_type=request.market_type,
            hedge_mode=request.hedge_mode,
            auto_quote_select=request.auto_quote_select,
            min_confidence=request.min_confidence,
            min_risk_reward=request.min_risk_reward,
            max_open_positions=request.max_open_positions,
            max_daily_trades=request.max_daily_trades,
            scan_interval_seconds=request.scan_interval_seconds,
            confluence_mode=request.confluence_mode,
            min_confluence=request.min_confluence,
            max_drawdown_pct=request.max_drawdown_pct,
            cooldown_after_loss_seconds=request.cooldown_after_loss_seconds,
            monthly_target_pct=request.monthly_target_pct,
        )
        return {"started": True, "status": status}
    except Exception as e:
        logger.error("Failed to start bot: %s", e)
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/bot/stop")
async def stop_trading_bot():
    """Stop the EW+SMC algorithmic trading bot and return performance summary."""
    try:
        summary = await stop_bot()
        return {"stopped": True, "summary": summary}
    except Exception as e:
        logger.error("Failed to stop bot: %s", e)
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/bot/status")
async def get_bot_status():
    """Get current status of the EW+SMC trading bot."""
    status = await bot_status()
    return status


@router.post("/bot/close-all")
async def close_all_positions():
    """Close ALL open positions and cancel all orders. Emergency stop."""
    try:
        result = await bot_close_all()
        return result
    except Exception as e:
        logger.error("Failed to close all: %s", e)
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/bot/trades")
async def get_bot_trades():
    """Get trade history from the EW+SMC trading bot."""
    trades = await bot_trades()
    return {"trades": trades, "count": len(trades)}


class UpdateConfigRequest(BaseModel):
    """Request to update bot configuration at runtime."""

    symbols: list[str] | None = None
    timeframes: list[str] | None = None
    scan_interval_seconds: int | None = None
    min_confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    min_risk_reward: float | None = Field(default=None, ge=0.5)
    max_risk_per_trade_pct: float | None = Field(default=None, ge=0.1, le=10.0)
    max_daily_trades: int | None = Field(default=None, ge=1, le=50)
    max_open_positions: int | None = Field(default=None, ge=1, le=200)
    max_drawdown_pct: float | None = Field(default=None, ge=1.0, le=50.0)
    cooldown_after_loss_seconds: int | None = Field(default=None, ge=0, le=86400)
    monthly_target_pct: float | None = Field(default=None, ge=1.0, le=100.0)
    leverage: int | None = Field(default=None, ge=1, le=125)
    market_type: str | None = Field(default=None, pattern="^(spot|futures)$")
    auto_quote_select: bool | None = None
    enabled_setups: list[str] | None = None
    enabled_indicators: list[str] | None = None
    confluence_mode: str | None = Field(default=None, pattern="^(AND|OR|THRESHOLD)$")
    min_confluence: int | None = Field(default=None, ge=1, le=10)


@router.get("/bot/config")
async def get_bot_config():
    """Get current bot configuration."""
    return bot_config()


@router.patch("/bot/config")
async def patch_bot_config(request: UpdateConfigRequest):
    """Update bot configuration at runtime (hot-reload).

    Only non-null fields are applied. Safe to call while bot is running.
    """
    updates = {k: v for k, v in request.model_dump().items() if v is not None}
    if not updates:
        return {"updated": False, "config": bot_config()}
    updated = update_bot_config(updates)
    return {"updated": True, "config": updated}


@router.get("/bot/balance")
async def get_bot_balance():
    """Get Binance account balance (testnet or live)."""
    from src.config import settings
    from src.services.binance_trading import BinanceTradingClient

    if not settings.binance_trade_api_key or not settings.binance_trade_api_secret:
        return {
            "configured": False,
            "error": "Binance trading API keys not configured",
            "testnet": settings.binance_testnet,
        }

    try:
        client = BinanceTradingClient(
            api_key=settings.binance_trade_api_key,
            api_secret=settings.binance_trade_api_secret,
            testnet=settings.binance_testnet,
        )
        account = await client.get_account()
        balances = [
            {
                "asset": b["asset"],
                "free": float(b["free"]),
                "locked": float(b["locked"]),
                "total": float(b["free"]) + float(b["locked"]),
            }
            for b in account.get("balances", [])
            if float(b["free"]) > 0 or float(b["locked"]) > 0
        ]
        return {
            "configured": True,
            "testnet": settings.binance_testnet,
            "balances": balances,
        }
    except Exception as e:
        logger.error("Failed to fetch Binance balance: %s", e)
        return {
            "configured": True,
            "testnet": settings.binance_testnet,
            "error": str(e),
        }


@router.get("/bot/wallet")
async def get_bot_wallet():
    """Get comprehensive wallet: balances, open positions, unrealized PnL, margins."""
    from src.config import settings
    from src.services.binance_trading import BinanceTradingClient

    if not settings.binance_trade_api_key or not settings.binance_trade_api_secret:
        return {
            "configured": False,
            "error": "Binance trading API keys not configured",
            "testnet": settings.binance_testnet,
        }

    try:
        # Determine market type from running bot config, default to futures
        market_type = "futures"
        try:
            cfg = bot_config()
            market_type = cfg.get("market_type", "futures")
        except Exception:
            pass

        client = BinanceTradingClient(
            api_key=settings.binance_trade_api_key,
            api_secret=settings.binance_trade_api_secret,
            testnet=settings.binance_testnet,
            market_type=market_type,
        )
        wallet = await client.get_wallet_summary()
        return {
            "configured": True,
            "testnet": settings.binance_testnet,
            "market_type": market_type,
            **wallet,
        }
    except Exception as e:
        logger.error("Failed to fetch wallet: %s", e)
        return {
            "configured": True,
            "testnet": settings.binance_testnet,
            "error": str(e),
        }
