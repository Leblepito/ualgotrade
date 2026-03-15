"""uKeyTr AI Engine — FastAPI entry point."""

import json
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from starlette.responses import JSONResponse

from src.agents.risk_sentinel import risk_sentinel
from src.api.rate_limit import limiter
from src.api.router import api_router
from src.config import settings
from src.services.db import db_pool
from src.tasks.scheduler import start_scheduler, stop_scheduler

logger = logging.getLogger(__name__)


async def _auto_restart_bot():
    """Auto-restart the EW+SMC bot on deploy.

    Priority:
    1. State file (if /tmp survived) — use saved config
    2. DB has open trades — start with default config to manage existing positions
    3. Neither — skip (no bot was running)
    """
    from src.services.ew_smc_bot import STATE_FILE, start_bot

    saved_config = None
    portfolio = 10000.0

    # Try state file first
    if os.path.exists(STATE_FILE):
        try:
            with open(STATE_FILE, "r") as f:
                data = json.load(f)
            if data.get("kill_switch_triggered"):
                logger.info("Bot state has kill_switch_triggered=True — skipping auto-restart")
                return
            saved_config = data.get("config")
            portfolio = data.get("portfolio_usdt", 10000.0)
        except Exception as e:
            logger.warning("Failed to read state file: %s", e)

    # If no state file, check DB for open trades
    if not saved_config:
        try:
            from src.services.db import db_pool
            rows = await db_pool.fetch(
                "SELECT COUNT(*) as cnt FROM bot_trade WHERE status IN ('open', 'tp1_hit', 'tp2_hit')"
            )
            open_count = rows[0]["cnt"] if rows else 0
            if open_count == 0:
                logger.info("No state file and no open DB trades — skipping auto-restart")
                return
            logger.info("No state file but %d open trades in DB — auto-restarting with defaults", open_count)
        except Exception as e:
            logger.warning("DB check for open trades failed: %s — skipping auto-restart", e)
            return

    # Build config from saved or defaults
    cfg = saved_config or {}
    mode = cfg.get("mode", "live")

    logger.info(
        "Auto-restarting bot (mode=%s, portfolio=%.2f, symbols=%s, source=%s)",
        mode, portfolio, cfg.get("symbols", "defaults"),
        "state_file" if saved_config else "db_trades",
    )

    await start_bot(
        portfolio_usdt=portfolio,
        mode=mode,
        symbols=cfg.get("symbols"),            # Use saved symbols from user config
        timeframes=cfg.get("timeframes"),       # Use saved timeframes from user config
        leverage=cfg.get("leverage", 1),
        market_type=cfg.get("market_type", "futures"),
        hedge_mode=cfg.get("hedge_mode", True),
        auto_quote_select=cfg.get("auto_quote_select", True),
        min_confidence=cfg.get("min_confidence", 0.50),
        min_risk_reward=cfg.get("min_risk_reward", 1.0),
        max_open_positions=cfg.get("max_open_positions", 200),
        max_daily_trades=cfg.get("max_daily_trades", 999),
        scan_interval_seconds=cfg.get("scan_interval_seconds", 60),
        confluence_mode=cfg.get("confluence_mode", "OR"),
        min_confluence=cfg.get("min_confluence", 1),
        max_risk_per_trade_pct=cfg.get("max_risk_per_trade_pct", 2.0),
        max_position_pct=cfg.get("max_position_pct", 10.0),
        reserved_balance_pct=cfg.get("reserved_balance_pct", 50.0),
        max_drawdown_pct=cfg.get("max_drawdown_pct", 100.0),
        cooldown_after_loss_seconds=cfg.get("cooldown_after_loss_seconds", 0),
        monthly_target_pct=cfg.get("monthly_target_pct", 0.0),
    )
    logger.info("Bot auto-restart completed successfully")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown hooks."""
    if settings.database_url:
        try:
            await db_pool.connect(settings.database_url)
            await risk_sentinel.load_kill_switch_from_db()
            # Load dynamic agent weights from DB
            from src.core.decision_engine import decision_engine
            await decision_engine.load_weights_from_db()
        except Exception as e:
            logger.warning("Database connection failed (non-fatal): %s", e)
    # Register feedback loop handlers (works even without DB — events just queue)
    from src.services.trade_feedback import register_trade_feedback_handlers
    register_trade_feedback_handlers()

    # Initialize trade execution pipeline
    try:
        from src.services.order_manager import OrderManager
        from src.services.position_tracker import PositionTracker
        import src.services.trade_execution as trade_exec_mod

        bot_client = None
        try:
            from src.services.ew_smc_bot import bot_instance
            if bot_instance and hasattr(bot_instance, "trading_client"):
                bot_client = bot_instance.trading_client
        except Exception:
            pass

        order_manager = OrderManager(trading_client=bot_client)
        position_tracker = PositionTracker()
        trade_exec_mod.trade_execution_service = trade_exec_mod.TradeExecutionService(
            order_manager=order_manager,
            position_tracker=position_tracker,
        )
        logger.info("Trade execution pipeline initialized")
    except Exception as e:
        logger.warning("Trade execution pipeline init failed (non-fatal): %s", e)
    start_scheduler()

    # Start interactive Telegram bot (long-polling, background task)
    if settings.telegram_bot_token:
        try:
            from src.services.telegram_bot import start_telegram_bot
            await start_telegram_bot()
        except Exception as e:
            logger.warning("Telegram bot start failed (non-fatal): %s", e)

    # Start uptime monitor (health checks → Telegram alerts)
    try:
        from src.services.uptime_monitor import start_uptime_monitor
        await start_uptime_monitor()
    except Exception as e:
        logger.warning("Uptime monitor start failed (non-fatal): %s", e)

    # Auto-restart the trading bot if it was running before deploy/restart
    try:
        await _auto_restart_bot()
    except Exception as e:
        logger.warning("Bot auto-restart failed (non-fatal): %s", e)

    yield
    stop_scheduler()

    # Stop Telegram bot gracefully
    try:
        from src.services.telegram_bot import stop_telegram_bot
        await stop_telegram_bot()
    except Exception as e:
        logger.warning("Telegram bot stop failed (non-fatal): %s", e)

    await db_pool.disconnect()


app = FastAPI(
    title=settings.app_name,
    version="0.2.0",
    lifespan=lifespan,
)

# Rate limiting
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS — allow frontend domains
cors_origins = os.getenv("CORS_ORIGINS", "https://u2algo.com,https://www.u2algo.com,https://ualgotrade.com,https://www.ualgotrade.com,http://localhost:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins.split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def verify_internal_secret(request: Request, call_next):
    """Reject requests without valid X-Internal-Secret header."""
    exempt_paths = {"/health", "/", "/docs", "/openapi.json", "/redoc"}
    if request.url.path in exempt_paths:
        return await call_next(request)
    if request.headers.get("upgrade", "").lower() == "websocket":
        return await call_next(request)
    expected = settings.ai_engine_secret
    if expected and request.headers.get("X-Internal-Secret") != expected:
        return JSONResponse(status_code=401, content={"detail": "Unauthorized"})
    return await call_next(request)

app.include_router(api_router)


@app.get("/health")
async def health():
    pool_ok = db_pool.pool is not None and not db_pool.is_in_memory

    # Agent heartbeats
    agents_info = {}
    try:
        rows = await db_pool.fetch(
            "SELECT COUNT(*) as cnt FROM ualgo_agent_heartbeat WHERE last_heartbeat > NOW() - INTERVAL '5 minutes'"
        )
        alive = rows[0]["cnt"] if rows else 0
        total_rows = await db_pool.fetch("SELECT COUNT(*) as cnt FROM ualgo_agent_heartbeat")
        total = total_rows[0]["cnt"] if total_rows else 0
        agents_info = {"alive": alive, "total": total}
    except Exception:
        pass

    # Feedback loop status
    feedback_info = {}
    try:
        from src.core.message_bus import message_bus
        feedback_info = {
            "registered": len(message_bus._subscribers.get("trade.closed", [])) > 0,
            "dead_letters": len(message_bus._dead_letters) if hasattr(message_bus, '_dead_letters') else 0,
        }
    except Exception:
        pass

    return {
        "status": "healthy" if pool_ok else "degraded",
        "service": "ai-engine",
        "version": "0.2.0",
        "database": "connected" if pool_ok else ("in-memory" if db_pool.is_in_memory else "disconnected"),
        "agents": agents_info,
        "feedback_loop": feedback_info,
    }


@app.get("/")
async def root():
    return {"service": "u2algo-ai-engine", "version": "0.2.0", "docs": "/docs"}
