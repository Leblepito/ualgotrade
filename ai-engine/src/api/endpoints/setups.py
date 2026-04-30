"""Elliott Wave + SMC Setup Scanner and Bot Management API endpoints.

Provides endpoints for:
- Scanning for new setups from live/historical candle data
- Saving profitable setups from backtest results
- Managing automated trading bots from saved setups
- Retrieving top-performing setups
"""

import logging

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from src.indicators.elliott_smc_setup import (
    estimate_monthly_return,
    scan_elliott_smc_setups,
)
from src.indicators.smc import detect_breaker_blocks, detect_fvg, detect_order_blocks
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

_cooperative_mode_active: bool = False


def _extract_scan_zones(candles: list[dict]) -> list[dict]:
    """Extract SMC zone coordinates from candles for chart overlay."""
    ob_result = detect_order_blocks(candles)
    fvg_result = detect_fvg(candles)
    breaker_blocks = detect_breaker_blocks(candles)

    zones = []
    ob_lookback = 20
    fvg_lookback = 50
    bb_lookback = 50

    ob_offset = max(0, len(candles) - ob_lookback)
    for subtype, key in [("bullish", "bullish"), ("bearish", "bearish")]:
        for ob in ob_result.get(key, []):
            idx = ob.get("index", 0)
            absolute_idx = ob_offset + idx
            candle_date = ""
            if absolute_idx < len(candles):
                c = candles[absolute_idx]
                candle_date = c.get("open_time", c.get("timestamp", ""))
            zones.append({
                "type": "order_block",
                "subtype": subtype,
                "high": float(ob.get("high", 0)),
                "low": float(ob.get("low", 0)),
                "candle_date": str(candle_date),
                "is_mitigated": ob.get("mitigated", False),
            })

    fvg_offset = max(0, len(candles) - fvg_lookback)
    for subtype, key in [("bullish", "bullish"), ("bearish", "bearish")]:
        for fvg in fvg_result.get(key, []):
            idx = fvg.get("index", 0)
            absolute_idx = fvg_offset + idx
            candle_date = ""
            if absolute_idx < len(candles):
                c = candles[absolute_idx]
                candle_date = c.get("open_time", c.get("timestamp", ""))
            zones.append({
                "type": "fvg",
                "subtype": subtype,
                "high": float(fvg.get("top", fvg.get("high", 0))),
                "low": float(fvg.get("bottom", fvg.get("low", 0))),
                "candle_date": str(candle_date),
            })

    bb_offset = max(0, len(candles) - bb_lookback)
    for bb in (breaker_blocks or []):
        bb_type = bb.get("type", "")
        subtype = "bullish" if "bullish" in bb_type else "bearish"
        idx = bb.get("index", 0)
        absolute_idx = bb_offset + idx
        candle_date = ""
        if absolute_idx < len(candles):
            c = candles[absolute_idx]
            candle_date = c.get("open_time", c.get("timestamp", ""))
        zones.append({
            "type": "breaker_block",
            "subtype": subtype,
            "high": float(bb.get("high", 0)),
            "low": float(bb.get("low", 0)),
            "candle_date": str(candle_date),
            "is_mitigated": bb.get("mitigated", False),
        })

    return zones


class ScanRequest(BaseModel):
    """Request to scan for Elliott Wave + SMC setups."""

    symbol: str = "BTCUSDT"
    timeframe: str = "1h"
    min_confidence: float = Field(default=0.80, ge=0.0, le=1.0)
    min_risk_reward: float = Field(default=2.0, ge=0.5)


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
    min_confidence: float = 0.80,
    min_risk_reward: float = 2.0,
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
        zones = _extract_scan_zones(candles)

        return {
            "symbol": symbol,
            "timeframe": timeframe,
            "setups": setups,
            "setup_count": len(setups),
            "monthly_estimate": monthly_estimate,
            "zones": zones,
            "wave_points": [],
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
        zones = _extract_scan_zones(candles)

        return {
            "symbol": request.symbol,
            "timeframe": request.timeframe,
            "setups": setups,
            "setup_count": len(setups),
            "monthly_estimate": monthly_estimate,
            "zones": zones,
            "wave_points": [],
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
    """Request to start the live trading bot.

    `strategy` selects the orchestrator: "ew_smc" (legacy) or "efloud"
    (new SMC). Defaults to None — start_bot then reads `DEFAULT_STRATEGY`,
    or the bot_runtime_config singleton via the read path. Explicit
    request overrides DB-stored choice.
    """

    strategy: str | None = Field(default=None, pattern="^(ew_smc|efloud)$")
    portfolio_usdt: float = Field(default=10000.0, gt=0)
    mode: str = Field(default="live", pattern="^(paper|live)$")
    symbols: list[str] | None = None
    timeframes: list[str] | None = None
    leverage: int = Field(default=1, ge=1, le=125)
    market_type: str = Field(default="futures", pattern="^(spot|futures)$")
    hedge_mode: bool = Field(default=False)
    auto_quote_select: bool = True
    min_confidence: float = Field(default=0.50, ge=0.0, le=1.0)
    min_risk_reward: float = Field(default=1.0, ge=0.0)
    max_open_positions: int = Field(default=5, ge=1, le=999)
    max_daily_trades: int = Field(default=10, ge=1, le=9999)
    scan_interval_seconds: int = Field(default=60, ge=10)
    confluence_mode: str = Field(default="OR", pattern="^(AND|OR|THRESHOLD)$")
    min_confluence: int | None = Field(default=None, ge=1, le=10)
    max_risk_per_trade_pct: float = Field(default=2.0, ge=0.1, le=10.0)
    max_position_pct: float = Field(default=10.0, ge=1.0, le=100.0)
    reserved_balance_pct: float = Field(default=50.0, ge=0.0, le=90.0)
    max_drawdown_pct: float = Field(default=15.0, ge=1.0, le=100.0)
    cooldown_after_loss_seconds: int = Field(default=0, ge=0, le=86400)
    monthly_target_pct: float = Field(default=0.0, ge=0.0, le=100.0)
    cooperative_mode: bool = Field(default=False)
    # Hedge-specific config (used when cooperative_mode=True)
    hedge_max_positions: int = Field(default=5, ge=1, le=20)
    hedge_scan_interval: int = Field(default=300, ge=60, le=3600)
    hedge_sl_pct: float = Field(default=3.0, ge=0.5, le=10.0)
    hedge_tp_pct: float = Field(default=2.0, ge=0.5, le=10.0)
    hedge_position_pct: float = Field(default=10.0, ge=1.0, le=50.0)


@router.post("/bot/start")
async def start_trading_bot(request: StartBotRequest):
    """Start the EW+SMC algorithmic trading bot.

    Modes:
    - paper: Simulate trades without real orders (default)
    - live: Execute real orders via Binance API
    """
    global _cooperative_mode_active
    try:
        # Strategy resolution: explicit request → DB-stored → DEFAULT_STRATEGY.
        # The DB-stored choice keeps the admin-panel slider authoritative
        # without forcing every /bot/start caller to know about strategies.
        effective_strategy = request.strategy
        if effective_strategy is None:
            try:
                from src.services.bot.efloud.db_repository import load_active_strategy
                from src.services.db import db_pool
                effective_strategy = await load_active_strategy(db_pool)
            except Exception as exc:
                logger.warning("start_bot: strategy DB read failed, defaulting: %s", exc)
                effective_strategy = None  # let start_bot pick DEFAULT_STRATEGY

        status = await start_bot(
            strategy=effective_strategy,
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
            max_risk_per_trade_pct=request.max_risk_per_trade_pct,
            max_position_pct=request.max_position_pct,
            reserved_balance_pct=request.reserved_balance_pct,
            max_drawdown_pct=request.max_drawdown_pct,
            cooldown_after_loss_seconds=request.cooldown_after_loss_seconds,
            monthly_target_pct=request.monthly_target_pct,
        )

        # Cooperative mode: start Hedge Bot after EW-SMC is confirmed running
        if request.cooperative_mode:
            from src.services.bot.utils import get_bot
            bot = get_bot()
            if bot and bot.state.is_running:
                hedge_config = {
                    "mode": request.mode,
                    "symbols": request.symbols or [],
                    "leverage": request.leverage,
                    "scan_interval": request.hedge_scan_interval,
                    "max_hedge_positions": request.hedge_max_positions,
                    "position_pct": request.hedge_position_pct,
                    "hedge_sl_pct": request.hedge_sl_pct,
                    "hedge_tp_pct": request.hedge_tp_pct,
                }
                await start_hedge_bot(hedge_config)
                _cooperative_mode_active = True
                logger.info("Cooperative mode: Hedge Bot started alongside EW-SMC")

                # Persist cooperative flag for auto-restart
                import os as _os, json as _json
                _cpath = _os.getenv("BOT_CONFIG_FILE", "/tmp/bot_last_config.json")
                _csaved = {}
                if _os.path.exists(_cpath):
                    with open(_cpath) as _cf:
                        _csaved = _json.load(_cf)
                _csaved.setdefault("ew_smc", {})["cooperative_mode"] = True
                with open(_cpath, "w") as _cf:
                    _json.dump(_csaved, _cf)
            else:
                logger.warning("Cooperative mode requested but EW-SMC failed to start")

        return {"started": True, "status": status, "cooperative_mode": _cooperative_mode_active}
    except Exception as e:
        logger.error("Failed to start bot: %s", e)
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/bot/stop")
async def stop_trading_bot():
    """Stop the EW+SMC algorithmic trading bot and return performance summary."""
    global _cooperative_mode_active
    try:
        summary = await stop_bot()
        # Stop hedge bot if cooperative mode was active
        if _cooperative_mode_active:
            try:
                await stop_hedge_bot()
                logger.info("Cooperative mode: Hedge Bot stopped alongside EW-SMC")
            except Exception as e:
                logger.warning("Failed to stop hedge bot: %s", e)
            _cooperative_mode_active = False
            # Clear cooperative flag from saved config
            import os as _os, json as _json
            _cpath = _os.getenv("BOT_CONFIG_FILE", "/tmp/bot_last_config.json")
            if _os.path.exists(_cpath):
                try:
                    with open(_cpath) as _cf:
                        _csaved = _json.load(_cf)
                    _csaved.setdefault("ew_smc", {})["cooperative_mode"] = False
                    with open(_cpath, "w") as _cf:
                        _json.dump(_csaved, _cf)
                except Exception as exc:
                    logger.debug("config save failed: %s", exc)
        return {"stopped": True, "summary": summary}
    except Exception as e:
        logger.error("Failed to stop bot: %s", e)
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/bot/status")
async def get_bot_status():
    """Get current status of the EW+SMC trading bot with cooperative mode info."""
    status = await bot_status()
    status["cooperative_mode"] = _cooperative_mode_active

    # Attach gateway summary to bot status
    from src.services.ew_smc_bot import _bot_instance
    if _bot_instance:
        gw = getattr(_bot_instance, '_order_gateway', None)
        if gw:
            gw_status = gw.get_status()
            status["gateway"] = {
                "kill_switch": gw_status.get("kill_switch_active", False),
                "orders_last_minute": gw_status.get("orders_last_minute", 0),
                "rate_limit": gw_status.get("rate_limit", 0),
                "active_locks": len(gw_status.get("active_locks", [])),
            }

    if _cooperative_mode_active:
        try:
            hedge_status = await hedge_bot_status()
            status["hedge"] = {
                "is_running": hedge_status.get("is_running", False),
                "active_hedges": hedge_status.get("active_hedges", 0),
                "hedge_pnl": hedge_status.get("total_pnl", 0),
                "market_regime": hedge_status.get("market_regime", "RANGING"),
                "regime_adx": hedge_status.get("regime_adx", 0),
            }
            # Combined metrics
            ewsmc_pnl = status.get("total_pnl", 0)
            hedge_pnl = status["hedge"]["hedge_pnl"]
            ewsmc_positions = status.get("active_trades", 0)
            hedge_positions = status["hedge"]["active_hedges"]

            from src.services.shared_wallet import shared_wallet
            wallet = shared_wallet.snapshot()
            total_bal = wallet.get("total_balance", 0)
            avail_bal = wallet.get("available_balance", 0)

            status["combined"] = {
                "total_pnl": round(ewsmc_pnl + hedge_pnl, 2),
                "total_positions": ewsmc_positions + hedge_positions,
                "shared_wallet_allocated": round(total_bal - avail_bal, 2),
                "shared_wallet_available": round(avail_bal, 2),
            }
        except Exception as e:
            logger.debug("Failed to get hedge status for combined view: %s", e)

    return status


@router.get("/bot/gateway-status")
async def get_gateway_status():
    """Get OrderGateway status: rate limits, kill switch, locks, recent entries."""
    from src.services.ew_smc_bot import _bot_instance
    if not _bot_instance:
        raise HTTPException(status_code=404, detail="Bot not initialized")
    gw = getattr(_bot_instance, '_order_gateway', None)
    if not gw:
        return {"available": False, "message": "OrderGateway not initialized"}
    status = gw.get_status()
    status["available"] = True
    return status


@router.post("/bot/kill-switch/deactivate")
async def deactivate_kill_switch(body: dict = {}):
    """Manually deactivate the kill switch (admin only). Restores trading capability.

    Works even when the bot is not running — clears DB and sentinel state unconditionally,
    then clears bot.state only if a bot instance exists.
    """
    from src.services.bot.orchestrator import get_bot
    from src.agents.risk_sentinel import risk_sentinel
    operator = body.get("operator", "admin") if body else "admin"

    # Always clear the in-memory sentinel (source of truth while bot is offline)
    risk_sentinel.kill_switch_active = False
    risk_sentinel.kill_switch_reason = None
    risk_sentinel.kill_switch_activated_at = None

    # Always persist to DB regardless of bot state
    try:
        from src.services.db import db_pool
        await db_pool.execute(
            "UPDATE bot_kill_switch SET active = false, deactivated_at = NOW(), deactivated_by = $1 WHERE active = true",
            operator
        )
    except Exception as e:
        logger.warning("Failed to persist kill switch deactivation to DB: %s", e)

    # Clear bot state only if a bot instance exists
    bot = get_bot()
    if bot is not None:
        bot.state.kill_switch_triggered = False
        bot.state.kill_switch_reason = None
        bot.state.kill_switch_activated_at = None

    logger.info("Kill switch manually deactivated by %s (bot_running=%s)", operator, bot is not None)
    return {"ok": True, "operator": operator, "message": "Kill switch deactivated", "bot_was_running": bot is not None}


@router.post("/bot/close-all")
async def close_all_positions():
    """Close ALL open positions and cancel all orders. Emergency stop."""
    global _cooperative_mode_active
    try:
        result = await bot_close_all()
        # Also close hedge positions in cooperative mode
        if _cooperative_mode_active:
            try:
                await stop_hedge_bot()
                _cooperative_mode_active = False
                logger.info("Emergency close-all: Hedge Bot also stopped")
            except Exception as e:
                logger.warning("Failed to stop hedge in close-all: %s", e)
        return result
    except Exception as e:
        logger.error("Failed to close all: %s", e)
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/bot/emergency-stop")
async def emergency_stop(body: dict = {}):
    """Emergency shutdown — stop ALL running bots, close all positions, activate kill switch.

    Delegates to RiskManager.emergency_shutdown() which persists kill switch to DB.
    """
    from src.services.risk_manager import RiskManager

    bot_id = body.get("bot_id") if body else None

    try:
        risk = RiskManager()
        result = await risk.emergency_shutdown(bot_id=bot_id)
    except Exception as exc:
        logger.error("Emergency stop failed: %s", exc)
        raise HTTPException(status_code=500, detail=f"Emergency stop failed: {exc}")

    return {
        "status": "emergency_stop_executed",
        "bot_id": bot_id,
        "stopped_bots": result.get("stopped_bots", []),
        "closed_positions": result.get("closed_positions", []),
        "kill_switch_activated": bot_id is None,
    }


class ManualOrderRequest(BaseModel):
    """Request to open a manual trade."""
    symbol: str
    direction: str = Field(pattern="^(LONG|SHORT)$")
    amount_usdt: float = Field(ge=10, le=100000)
    entry_price: float | None = None
    stop_loss: float | None = None
    take_profit: float | None = None


class ClosePositionRequest(BaseModel):
    """Request to close a position."""
    symbol: str
    position_side: str = ""


class ClosePartialRequest(BaseModel):
    """Request to partially close a position."""
    symbol: str
    position_side: str = ""
    percent: int = Field(ge=25, le=75)


@router.post("/bot/manual-order")
async def manual_order(req: ManualOrderRequest):
    """Open a manual trade — market or limit, with optional auto SL/TP."""
    from src.services.ew_smc_bot import _bot_instance

    if not _bot_instance:
        raise HTTPException(status_code=400, detail="Bot not initialized")

    try:
        result = await _bot_instance.manual_open_trade(
            symbol=req.symbol,
            direction=req.direction,
            amount_usdt=req.amount_usdt,
            entry_price=req.entry_price,
            stop_loss=req.stop_loss,
            take_profit=req.take_profit,
        )
        return result
    except Exception as e:
        logger.error("Manual order failed: %s", e)
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/bot/close-position")
async def close_position(req: ClosePositionRequest):
    """Close an entire position via market order."""
    from src.services.ew_smc_bot import _bot_instance

    if not _bot_instance:
        raise HTTPException(status_code=400, detail="Bot not initialized")

    try:
        result = await _bot_instance.close_trade(
            symbol=req.symbol,
            position_side=req.position_side,
        )
        return result
    except Exception as e:
        logger.error("Close position failed: %s", e)
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/bot/close-partial")
async def close_partial(req: ClosePartialRequest):
    """Partially close a position by percentage."""
    from src.services.ew_smc_bot import _bot_instance

    if not _bot_instance:
        raise HTTPException(status_code=400, detail="Bot not initialized")

    try:
        result = await _bot_instance.close_partial(
            symbol=req.symbol,
            percent=req.percent,
            position_side=req.position_side,
        )
        return result
    except Exception as e:
        logger.error("Close partial failed: %s", e)
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/bot/trades")
async def get_bot_trades():
    """Get trade history from the EW+SMC trading bot with source field."""
    trades = await bot_trades()

    # Add source field to EW-SMC trades
    for trade in trades:
        trade["source"] = "ew-smc"

    # Merge hedge trades if cooperative mode active
    if _cooperative_mode_active:
        try:
            hedge_trades = await hedge_bot_trades()
            trades.extend(hedge_trades)  # Already have source: "hedge"
        except Exception as e:
            logger.debug("Failed to get hedge trades: %s", e)

    # Sort by time (newest first)
    trades.sort(key=lambda t: t.get("exit_time", t.get("entry_time", 0)), reverse=True)

    return {"trades": trades, "count": len(trades), "cooperative_mode": _cooperative_mode_active}


class UpdateConfigRequest(BaseModel):
    """Request to update bot configuration at runtime."""

    symbols: list[str] | None = None
    timeframes: list[str] | None = None
    scan_interval_seconds: int | None = None
    min_confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    min_risk_reward: float | None = Field(default=None, ge=0.5)
    max_risk_per_trade_pct: float | None = Field(default=None, ge=0.1, le=10.0)
    max_daily_trades: int | None = Field(default=None, ge=1, le=9999)
    max_open_positions: int | None = Field(default=None, ge=1, le=999)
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


# ──────────────── Strategy-level config (DB-backed singleton) ────────────────


class EfloudStrategyConfig(BaseModel):
    """PATCH payload for /bot/strategy. Any subset of these fields is allowed."""

    strategy: str | None = Field(default=None, pattern="^(ew_smc|efloud)$")
    min_confluence: int | None = Field(default=None, ge=0, le=100)
    min_rr: float | None = Field(default=None, ge=1.0, le=10.0)
    risk_per_trade_pct: float | None = Field(default=None, ge=0.1, le=2.0)
    daily_loss_limit_pct: float | None = Field(default=None, ge=0.5, le=10.0)
    weekly_drawdown_limit_pct: float | None = Field(default=None, ge=1.0, le=20.0)
    max_position_notional_pct: float | None = Field(default=None, ge=0.5, le=10.0)
    testnet: bool | None = None


def _config_to_response(strategy: str, cfg) -> dict:
    """Build the JSON response shape used by both GET and PATCH /bot/strategy."""
    return {
        "strategy": strategy,
        "min_confluence": cfg.min_confluence,
        "min_rr": cfg.min_rr,
        "risk_per_trade_pct": cfg.risk_per_trade_pct,
        "daily_loss_limit_pct": cfg.daily_loss_limit_pct,
        "weekly_drawdown_limit_pct": cfg.weekly_drawdown_limit_pct,
        "max_position_notional_pct": cfg.max_position_notional_pct,
        "testnet": cfg.testnet,
    }


@router.get("/bot/strategy")
async def get_bot_strategy():
    """Return the active strategy + EfloudConfig knobs from bot_runtime_config.

    Defensive against missing tables / DB connection issues — returns the
    EfloudConfig defaults with `db_error` populated when the underlying
    query fails (e.g. migration 065 hasn't applied yet). This keeps the
    frontend admin panel rendering rather than 500-ing.
    """
    from src.services.bot.efloud import EfloudConfig
    from src.services.bot.efloud.db_repository import (
        DEFAULT_STRATEGY, load_active_strategy, load_bot_config,
    )
    from src.services.db import db_pool

    try:
        strategy = await load_active_strategy(db_pool)
        cfg = await load_bot_config(db_pool)
        return _config_to_response(strategy, cfg)
    except Exception as exc:
        logger.warning("get_bot_strategy: DB read failed: %s", exc)
        return {
            **_config_to_response(DEFAULT_STRATEGY, EfloudConfig()),
            "db_error": f"{type(exc).__name__}: {exc}"[:200],
        }


@router.patch("/bot/strategy")
async def patch_bot_strategy(request: EfloudStrategyConfig):
    """Update the strategy and/or EfloudConfig knobs in bot_runtime_config.

    Only non-null fields are applied. The change is persisted; the running
    bot is NOT auto-restarted — operator restarts via /bot/start when ready.
    Mainnet flips (testnet=False) require EFLOUD_ALLOW_MAINNET=1 in env.
    """
    from src.services.bot.efloud import EfloudConfig
    from src.services.bot.efloud.db_repository import (
        load_active_strategy, load_bot_config, save_bot_config,
    )
    from src.services.db import db_pool
    from src.config import settings

    updates = {k: v for k, v in request.model_dump().items() if v is not None}
    if not updates:
        try:
            cfg = await load_bot_config(db_pool)
            strategy = await load_active_strategy(db_pool)
            return {"updated": False, **_config_to_response(strategy, cfg)}
        except Exception as exc:
            logger.warning("patch_bot_strategy(no-op): DB read failed: %s", exc)
            raise HTTPException(
                status_code=503,
                detail=(
                    "bot_runtime_config table unavailable — apply migration "
                    "065_efloud_state.sql, then retry."
                ),
            )

    if updates.get("testnet") is False:
        if not getattr(settings, "efloud_allow_mainnet", False):
            raise HTTPException(
                status_code=403,
                detail=(
                    "Mainnet flip blocked: set EFLOUD_ALLOW_MAINNET=1 in env "
                    "and restart the AI engine before disabling testnet."
                ),
            )

    try:
        current_cfg = await load_bot_config(db_pool)
        current_strategy = await load_active_strategy(db_pool)

        next_strategy = updates.pop("strategy", current_strategy)
        merged = current_cfg.model_dump()
        merged.update(updates)
        next_cfg = EfloudConfig(**merged)

        await save_bot_config(db_pool, strategy=next_strategy, config=next_cfg)
        return {"updated": True, **_config_to_response(next_strategy, next_cfg)}
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("patch_bot_strategy: persistence failed")
        raise HTTPException(
            status_code=503,
            detail=f"strategy persistence unavailable: {type(exc).__name__}",
        )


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


async def _get_positions_from_exchange() -> dict:
    """Fetch open positions directly from Binance API (fallback when bot not running)."""
    from src.config import settings
    from src.services.binance_trading import BinanceTradingClient

    if not settings.binance_trade_api_key or not settings.binance_trade_api_secret:
        return {"positions": [], "count": 0, "bot_running": False, "error": "API keys not configured"}

    try:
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
        raw_positions = await client.get_positions()

        positions = []
        for p in raw_positions:
            entry = p.get("entry_price", 0)
            mark = p.get("mark_price", 0)
            pnl = p.get("unrealized_pnl", 0)
            notional = p.get("notional", 0)

            if entry > 0 and notional > 0:
                pnl_pct = round(pnl / (notional / max(1, p.get("leverage", 1))) * 100, 2)
            else:
                pnl_pct = 0

            positions.append({
                "symbol": p["symbol"],
                "direction": p["side"],
                "position_side": p.get("position_side", ""),
                "entry_price": entry,
                "current_price": mark,
                "quantity": p.get("position_amt", 0),
                "position_size_usdt": notional,
                "pnl_pct": pnl_pct,
                "pnl_usdt": round(pnl, 2),
                "leverage": p.get("leverage", 1),
                "margin_type": p.get("margin_type", ""),
                "liquidation_price": p.get("liquidation_price", 0),
                "source": "exchange",
                "status": "open",
            })

        total_pnl = sum(p["pnl_usdt"] for p in positions)
        return {
            "positions": positions,
            "count": len(positions),
            "total_unrealized_pnl": round(total_pnl, 2),
            "bot_running": False,
            "source": "exchange_direct",
        }
    except Exception as e:
        logger.error("Failed to fetch positions from exchange: %s", e)
        return {"positions": [], "count": 0, "bot_running": False, "error": str(e)}


async def _get_open_orders_from_exchange() -> dict:
    """Fetch open orders directly from Binance API (fallback when bot not running).

    Groups orders by (symbol, positionSide) to match the PositionOrders frontend type.
    """
    from src.config import settings
    from src.services.binance_trading import BinanceTradingClient

    if not settings.binance_trade_api_key or not settings.binance_trade_api_secret:
        return {"orders": [], "count": 0, "error": "API keys not configured"}

    try:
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
        raw_orders = await client.get_open_orders()

        # Group orders by (symbol, positionSide) to match frontend PositionOrders type
        grouped: dict[tuple[str, str], list[dict]] = {}
        for o in raw_orders:
            key = (o.get("symbol", ""), o.get("positionSide", "BOTH"))
            grouped.setdefault(key, []).append(o)

        orders = []
        for (symbol, pos_side), group in grouped.items():
            exchange_orders = []
            for o in group:
                order_type = o.get("type", "")
                if "STOP" in order_type and "PROFIT" not in order_type:
                    category = "SL"
                elif "PROFIT" in order_type:
                    category = "TP"
                else:
                    category = order_type

                exchange_orders.append({
                    "type": category,
                    "order_id": o.get("orderId"),
                    "trigger_price": float(o.get("stopPrice", 0)),
                    "quantity": float(o.get("origQty", 0)),
                    "status": o.get("status", "NEW"),
                    "position_side": o.get("positionSide", ""),
                })

            direction = "LONG" if pos_side in ("LONG", "BOTH") else "SHORT"
            orders.append({
                "symbol": symbol,
                "direction": direction,
                "position_side": pos_side,
                "entry_price": 0,
                "quantity": 0,
                "sl_level": 0,
                "tp1_level": 0,
                "tp2_level": 0,
                "tp3_level": 0,
                "bot_order_count": 0,
                "exchange_orders": exchange_orders,
                "exchange_order_count": len(exchange_orders),
                "source": "exchange",
            })

        total_exchange = sum(o["exchange_order_count"] for o in orders)
        return {
            "orders": orders,
            "exchange_order_count": total_exchange,
            "bot_order_count": 0,
            "position_count": len(orders),
            "source": "exchange_direct",
        }
    except Exception as e:
        logger.error("Failed to fetch open orders from exchange: %s", e)
        return {"orders": [], "count": 0, "error": str(e)}


@router.get("/bot/positions")
async def get_bot_positions():
    """Get detailed active positions with live P&L."""
    from src.services.ew_smc_bot import _bot_instance

    if not _bot_instance or not _bot_instance.state.is_running:
        # Fallback: fetch positions directly from Binance API
        return await _get_positions_from_exchange()

    positions = []
    for trade in _bot_instance.state.active_trades:
        if trade.status not in ("open", "tp1_hit", "tp2_hit"):
            continue

        # Get current price for P&L calculation
        current_price = 0
        try:
            from src.services.binance_ws import get_current_price
            current_price = await get_current_price(trade.symbol) or 0
        except Exception as e:
            logger.debug("Failed to get WS price for %s: %s", trade.symbol, e)

        # Calculate P&L
        if current_price > 0 and trade.entry_price > 0:
            if trade.direction == "LONG":
                pnl_pct = (current_price - trade.entry_price) / trade.entry_price * 100
            else:
                pnl_pct = (trade.entry_price - current_price) / trade.entry_price * 100
            pnl_usdt = pnl_pct / 100 * trade.position_size_usdt
        else:
            pnl_pct = 0
            pnl_usdt = 0

        # Duration
        import time
        duration_seconds = time.time() - trade.entry_time if trade.entry_time else 0
        hours = int(duration_seconds // 3600)
        minutes = int((duration_seconds % 3600) // 60)
        duration_str = f"{hours}h {minutes}m"

        positions.append({
            "trade_id": trade.trade_id,
            "symbol": trade.symbol,
            "direction": trade.direction,
            "timeframe": trade.timeframe,
            "entry_price": trade.entry_price,
            "current_price": current_price,
            "stop_loss": trade.stop_loss,
            "take_profit_1": trade.take_profit_1,
            "take_profit_2": trade.take_profit_2,
            "take_profit_3": trade.take_profit_3,
            "quantity": trade.quantity,
            "position_size_usdt": trade.position_size_usdt,
            "pnl_pct": round(pnl_pct, 2),
            "pnl_usdt": round(pnl_usdt, 2),
            "duration": duration_str,
            "setup_type": trade.setup_type,
            "confidence": trade.confidence,
            "status": trade.status,
            "sl_order_id": trade.sl_order_id,
            "tp1_order_id": trade.tp1_order_id,
            "tp2_order_id": trade.tp2_order_id,
            "tp3_order_id": trade.tp3_order_id,
            "has_sl": trade.sl_order_id > 0,
            "has_tp": trade.tp1_order_id > 0,
        })

    # Add source field to EW-SMC positions
    for pos in positions:
        pos["source"] = "ew-smc"

    # Merge hedge positions if cooperative mode active
    if _cooperative_mode_active:
        try:
            hedge_positions = _hedge_bot.get_positions()
            positions.extend(hedge_positions)  # Already have source: "hedge"
        except Exception as e:
            logger.debug("Failed to get hedge positions: %s", e)

    # Sort by entry time (newest first)
    positions.sort(key=lambda p: p.get("entry_time", 0), reverse=True)

    total_pnl = sum(p.get("pnl_usdt", 0) for p in positions)

    return {
        "positions": positions,
        "count": len(positions),
        "total_unrealized_pnl": round(total_pnl, 2),
        "bot_running": True,
        "cooperative_mode": _cooperative_mode_active,
    }


@router.get("/bot/open-orders")
async def get_bot_open_orders():
    """Get all open SL/TP orders organized by position — verified against exchange."""
    from src.services.ew_smc_bot import _bot_instance

    if not _bot_instance or not _bot_instance.state.is_running:
        # Fallback: fetch open orders directly from Binance API
        return await _get_open_orders_from_exchange()

    orders = []
    for trade in _bot_instance.state.active_trades:
        if trade.status not in ("open", "tp1_hit", "tp2_hit"):
            continue

        # Fetch actual orders from exchange
        pos_side = trade.position_side if _bot_instance.config.hedge_mode else None
        exchange_sl, exchange_tp = [], []
        try:
            exchange_sl, exchange_tp = await _bot_instance._count_exchange_protection_orders(
                trade.symbol, pos_side,
            )
        except Exception as e:
            logger.debug("Failed to count exchange orders: %s", e)

        # Build exchange order list with details
        exchange_orders = []
        for o in exchange_sl:
            exchange_orders.append({
                "type": "SL",
                "order_id": o.get("algoId") or o.get("orderId"),
                "trigger_price": float(o.get("stopPrice", 0)),
                "quantity": float(o.get("origQty", 0)),
                "status": o.get("status", "NEW"),
                "position_side": o.get("positionSide", ""),
            })
        for o in exchange_tp:
            exchange_orders.append({
                "type": "TP",
                "order_id": o.get("algoId") or o.get("orderId"),
                "trigger_price": float(o.get("stopPrice", 0)),
                "quantity": float(o.get("origQty", 0)),
                "status": o.get("status", "NEW"),
                "position_side": o.get("positionSide", ""),
            })

        # Trade context
        orders.append({
            "symbol": trade.symbol,
            "direction": trade.direction,
            "position_side": trade.position_side,
            "entry_price": trade.entry_price,
            "quantity": trade.quantity,
            "sl_level": trade.stop_loss,
            "tp1_level": trade.take_profit_1,
            "tp2_level": trade.take_profit_2,
            "tp3_level": trade.take_profit_3,
            "bot_order_count": sum(1 for oid in (
                trade.sl_order_id, trade.tp1_order_id,
                trade.tp2_order_id, trade.tp3_order_id,
            ) if oid),
            "exchange_orders": exchange_orders,
            "exchange_order_count": len(exchange_orders),
        })

    total_exchange = sum(o["exchange_order_count"] for o in orders)
    total_bot = sum(o["bot_order_count"] for o in orders)
    return {
        "orders": orders,
        "exchange_order_count": total_exchange,
        "bot_order_count": total_bot,
        "position_count": len(orders),
    }


@router.get("/bot/sealed-orders")
async def get_sealed_orders(symbol: str = Query(..., pattern=r"^[A-Z0-9]{2,20}$")):
    """Get active sealed orders for a symbol (for chart overlay)."""
    from src.services.db import db_pool
    try:
        seals = await db_pool.get_active_seals_by_symbol(symbol)
    except Exception as e:
        logger.warning("sealed-orders query failed for %s: %s", symbol, e)
        return {"seals": []}

    SETUP_TO_BOT = {
        "EW_WAVE_3": "EW-SMC Bot",
        "EW_WAVE_5": "EW-SMC Bot",
        "SMC_OB": "EW-SMC Bot",
        "HEDGE": "Hedge Bot",
    }

    result = []
    for seal in seals:
        trade_row = None
        trade_row = None
        try:
            trade_row = await db_pool.fetchrow(
                "SELECT setup_type, confidence, entry_time, position_size_usdt, quantity "
                "FROM active_trades WHERE trade_id=$1",
                seal.trade_id
            )
        except Exception as e:
            logger.warning("active_trades lookup failed for %s: %s", seal.trade_id, e)

        setup_type = trade_row["setup_type"] if trade_row else "unknown"
        result.append({
            "trade_id": seal.trade_id,
            "symbol": seal.symbol,
            "position_side": seal.position_side,
            "entry_price": seal.entry_price,
            "stop_loss": seal.stop_loss,
            "take_profit_1": seal.take_profit_1,
            "take_profit_2": seal.take_profit_2,
            "sl_quantity": seal.sl_quantity,
            "tp1_quantity": seal.tp1_quantity,
            "tp2_quantity": seal.tp2_quantity,
            "tp1_filled": seal.tp1_filled,
            "tp2_filled": seal.tp2_filled,
            "sealed_at": str(seal.sealed_at) if seal.sealed_at else None,
            "sealed_by": seal.sealed_by,
            "setup_type": setup_type,
            "bot_name": SETUP_TO_BOT.get(setup_type, setup_type),
            "confidence": float(trade_row["confidence"]) if trade_row and trade_row.get("confidence") else 0.0,
            "entry_time": trade_row["entry_time"] if trade_row else None,
            "position_size_usdt": float(trade_row["position_size_usdt"]) if trade_row and trade_row.get("position_size_usdt") else seal.entry_price * float(getattr(seal, 'tp1_quantity', 0) + getattr(seal, 'tp2_quantity', 0) or seal.sl_quantity),
            "quantity": seal.sl_quantity,
        })

    return {"seals": result}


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
        except Exception as e:
            logger.debug("Failed to load bot config: %s", e)

        client = BinanceTradingClient(
            api_key=settings.binance_trade_api_key,
            api_secret=settings.binance_trade_api_secret,
            testnet=settings.binance_testnet,
            market_type=market_type,
        )
        wallet = await client.get_wallet_summary()
        logger.info(
            "Wallet fetched: %d positions, balance=%.2f, pnl=%.4f",
            wallet.get("position_count", 0),
            wallet.get("total_wallet_balance", 0),
            wallet.get("total_unrealized_pnl", 0),
        )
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


# ══════════════════════════════════════════════════════════════════════
#  Hedge Bot Endpoints — range-based hedge (LONG at support, SHORT at resistance)
#  Routes mirror EW-SMC pattern so frontend proxy works with botId=hedge
# ══════════════════════════════════════════════════════════════════════

from src.services.hedge_bot import (
    hedge_bot_status, start_hedge_bot, stop_hedge_bot,
    hedge_bot_trades, hedge_bot_config, update_hedge_bot_config,
    _hedge_bot,
)

hedge_router = APIRouter()


@hedge_router.get("/bot/status")
async def get_hedge_status():
    return await hedge_bot_status()


@hedge_router.post("/bot/start")
async def start_hedge(config: dict = {}):
    await start_hedge_bot(config)
    return {"ok": True, "status": "started"}


@hedge_router.post("/bot/stop")
async def stop_hedge():
    result = await stop_hedge_bot()
    return {"ok": True, **result}


@hedge_router.get("/bot/trades")
async def get_hedge_trades():
    trades = await hedge_bot_trades()
    return {"trades": trades, "count": len(trades)}


@hedge_router.get("/bot/config")
async def get_hedge_config():
    return await hedge_bot_config()


@hedge_router.patch("/bot/config")
async def patch_hedge_config(request: dict):
    updated = await update_hedge_bot_config(request)
    return {"updated": True, "config": updated}


@hedge_router.get("/bot/balance")
async def get_hedge_balance():
    return _hedge_bot.get_balance()


@hedge_router.get("/bot/wallet")
async def get_hedge_wallet():
    return _hedge_bot.get_wallet()


@hedge_router.get("/bot/positions")
async def get_hedge_positions():
    positions = _hedge_bot.get_positions()
    return {"positions": positions, "count": len(positions)}


@hedge_router.get("/bot/open-orders")
async def get_hedge_open_orders():
    return {"orders": [], "count": 0}


# ── Trade History for Chart Overlay ───────────────────────────────────


@router.get("/bot/trade-history")
async def get_trade_history(symbol: str = "", limit: int = 20):
    """Return recent closed trades for chart overlay."""
    from src.services.db import db_pool

    query = """
        SELECT symbol, side, entry_price, exit_price, realized_pnl, realized_pnl_pct,
               entry_time, exit_time, duration_seconds
        FROM ualgo_trade_history
        WHERE ($1 = '' OR symbol = $1)
        ORDER BY exit_time DESC
        LIMIT $2
    """
    rows = await db_pool.fetch(query, symbol, min(limit, 50))
    return [
        {
            "symbol": r["symbol"],
            "side": r["side"],
            "entryPrice": float(r["entry_price"]),
            "exitPrice": float(r["exit_price"]),
            "realizedPnl": float(r["realized_pnl"] or 0),
            "realizedPnlPct": float(r["realized_pnl_pct"] or 0),
            "entryTime": int(r["entry_time"].timestamp()) if r["entry_time"] else 0,
            "exitTime": int(r["exit_time"].timestamp()) if r["exit_time"] else 0,
            "durationSeconds": r["duration_seconds"] or 0,
        }
        for r in rows
    ]
