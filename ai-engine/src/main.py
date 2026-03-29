"""uKeyTr AI Engine — FastAPI entry point."""

import hmac
import json
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request as StarletteRequest
from starlette.responses import JSONResponse, Response
from starlette.types import ASGIApp

from src.observability import setup_structlog, setup_sentry, setup_prometheus
setup_structlog()
setup_sentry()

from src.agents.risk_sentinel import risk_sentinel
from src.api.rate_limit import limiter, daily_limiter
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
        min_confidence=cfg.get("min_confidence", 0.55),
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
            await decision_engine.load_performance_weights()
        except Exception as e:
            logger.warning("Database connection failed (non-fatal): %s", e)
    # Register feedback loop handlers (works even without DB — events just queue)
    from src.services.trade_feedback import register_trade_feedback_handlers
    register_trade_feedback_handlers()

    from src.services.trade_learning import register_trade_learning_handlers
    register_trade_learning_handlers()

    # Trade execution pipeline DISABLED — all order execution now goes through
    # bot/orchestrator.py (EWSMCBot). The old TradeExecutionService was a duplicate
    # order path that caused orphan orders and log spam (232 rejects/cycle).
    # Kept for reference but not initialized.
    # See: docs/superpowers/specs/2026-03-16-bot-modular-refactor-design.md
    start_scheduler()

    # Start interactive Telegram bot (long-polling, background task)
    if settings.telegram_bot_token:
        try:
            from src.core.message_bus import message_bus
            from src.services.telegram_bot import start_telegram_bot
            await start_telegram_bot(message_bus=message_bus)
        except Exception as e:
            logger.warning("Telegram bot start failed (non-fatal): %s", e)

    # Start uptime monitor (health checks → Telegram alerts)
    try:
        from src.services.uptime_monitor import start_uptime_monitor
        await start_uptime_monitor()
    except Exception as e:
        logger.warning("Uptime monitor start failed (non-fatal): %s", e)

    # Auto-restart bots from saved config (survives deploy/crash)
    # NOTE: Old _auto_restart_bot() removed — config-based restart supersedes it
    try:
        import asyncio as _asyncio
        _config_path = os.getenv("BOT_CONFIG_FILE", "/tmp/bot_last_config.json")
        if os.path.exists(_config_path):
            with open(_config_path) as _f:
                _saved = json.load(_f)

            if "ew_smc" in _saved:
                _cfg = _saved["ew_smc"]
                logger.info("Auto-restarting EWSMCBot from saved config...")
                from src.services.ew_smc_bot import start_bot
                _asyncio.create_task(start_bot(
                    portfolio_usdt=_cfg.get("portfolio_usdt", 10000),
                    mode=_cfg.get("mode", "live"),
                    symbols=_cfg.get("symbols"),
                    timeframes=_cfg.get("timeframes"),
                    leverage=_cfg.get("leverage", 5),
                    market_type=_cfg.get("market_type", "futures"),
                    hedge_mode=_cfg.get("hedge_mode", False),
                    auto_quote_select=_cfg.get("auto_quote_select", False),
                    min_confidence=_cfg.get("min_confidence", 0.55),
                    min_risk_reward=_cfg.get("min_risk_reward", 1.0),
                    scan_interval_seconds=_cfg.get("scan_interval_seconds", 30),
                    confluence_mode=_cfg.get("confluence_mode", "THRESHOLD"),
                    min_confluence=_cfg.get("min_confluence", 1),
                ))

            # Only start hedge bot if cooperative mode was active (not standalone)
            if _saved.get("ew_smc", {}).get("cooperative_mode"):
                logger.info("Auto-restarting Hedge Bot (cooperative mode)...")
                from src.services.hedge_bot import start_hedge_bot
                _hcfg = _saved.get("hedge", {})
                _asyncio.create_task(start_hedge_bot(_hcfg))
                # Set runtime flag
                from src.api.endpoints import setups
                setups._cooperative_mode_active = True

            logger.info("Auto-restart complete")
    except Exception as e:
        logger.warning("Auto-restart failed (non-fatal): %s", e)

    # Start COWORK-main bridge if enabled
    if settings.cowork_bridge_enabled:
        try:
            from src.services.cowork_bridge import cowork_bridge
            cowork_bridge._url = settings.cowork_bridge_url
            await cowork_bridge.start()
        except Exception as e:
            logger.warning("Cowork bridge start failed (non-fatal): %s", e)

    record_startup_time()
    logger.info("Startup complete — all services initialized")

    yield
    stop_scheduler()

    # Stop COWORK-main bridge
    if settings.cowork_bridge_enabled:
        try:
            from src.services.cowork_bridge import cowork_bridge
            await cowork_bridge.stop()
        except Exception as e:
            logger.debug("Cowork bridge stop failed: %s", e)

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

setup_prometheus(app)

# Rate limiting
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS — allow frontend domains
cors_origins = os.getenv("CORS_ORIGINS", "https://u2algo.com,https://www.u2algo.com,https://ualgotrade.com,https://www.ualgotrade.com,http://localhost:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins.split(","),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allow_headers=["content-type", "x-internal-secret", "authorization", "sentry-trace", "baggage"],
)


# Request body size limit — 1 MB
_MAX_BODY_SIZE = 1_048_576  # 1 MB


class RequestBodySizeLimitMiddleware(BaseHTTPMiddleware):
    """Reject requests whose body exceeds _MAX_BODY_SIZE bytes."""

    async def dispatch(self, request: StarletteRequest, call_next):
        content_length = request.headers.get("content-length")
        if content_length:
            try:
                cl = int(content_length)
            except (ValueError, TypeError):
                return JSONResponse(
                    status_code=400,
                    content={"detail": "Invalid Content-Length header."},
                )
            if cl > _MAX_BODY_SIZE:
                return JSONResponse(
                    status_code=413,
                    content={"detail": "Request body too large. Maximum size is 1 MB."},
                )
        return await call_next(request)


app.add_middleware(RequestBodySizeLimitMiddleware)


class RateLimitHeaderMiddleware(BaseHTTPMiddleware):
    """Inject X-RateLimit-Remaining into responses when the endpoint sets
    `request.state.rate_limit_remaining` and `request.state.rate_limit_total`.

    Endpoints that use DailyRateLimiter should set these on request.state so
    the client can see how many requests remain in their daily quota.
    """

    async def dispatch(self, request: StarletteRequest, call_next) -> Response:
        response = await call_next(request)
        remaining = getattr(request.state, "rate_limit_remaining", None)
        total = getattr(request.state, "rate_limit_total", None)
        if remaining is not None:
            response.headers["X-RateLimit-Remaining"] = str(remaining)
        if total is not None:
            response.headers["X-RateLimit-Limit"] = str(total)
        return response


app.add_middleware(RateLimitHeaderMiddleware)


@app.middleware("http")
async def verify_internal_secret(request: Request, call_next):
    """Reject requests without valid X-Internal-Secret header."""
    # OpenAPI docs are only reachable in debug/development mode
    docs_paths = {"/docs", "/openapi.json", "/redoc"}
    always_exempt = {"/health", "/"}
    exempt_paths = always_exempt | (docs_paths if settings.debug else set())

    if request.url.path in exempt_paths:
        # In production, docs_paths are NOT in exempt_paths,
        # so they fall through to the auth check and get 401.
        return await call_next(request)
    # WebSocket upgrades bypass HTTP middleware — auth is enforced inside
    # each WS endpoint handler via query-param secret verification.
    # (HTTP middleware cannot properly reject WS upgrades with JSON errors.)
    if request.headers.get("upgrade", "").lower() == "websocket":
        return await call_next(request)
    expected = settings.ai_engine_secret
    incoming = request.headers.get("X-Internal-Secret", "")
    if expected and not hmac.compare_digest(incoming, expected):
        return JSONResponse(status_code=401, content={"detail": "Unauthorized"})
    return await call_next(request)

app.include_router(api_router)

from src.api.endpoints.strategies import router as strategy_router
app.include_router(strategy_router, prefix="/strategies", tags=["strategies"])

from src.api.endpoints.education import router as education_router
app.include_router(education_router, prefix="/education", tags=["education"])

from src.api.endpoints.bot_deploy import router as bot_deploy_router
app.include_router(bot_deploy_router, prefix="/bot-deploy", tags=["bot-deploy"])

from src.api.endpoints.smc_scanner import router as smc_router
app.include_router(smc_router, tags=["SMC Scanner"])

from src.api.endpoints.indicators import router as indicators_router
app.include_router(indicators_router, prefix="/indicators", tags=["indicators"])

from src.api.endpoints.drwave import router as drwave_router
app.include_router(drwave_router, prefix="/drwave", tags=["dr-wave"])

from src.api.endpoints.copy_trade import router as copy_trade_router
app.include_router(copy_trade_router, prefix="/copy-trade", tags=["copy-trade"])

from src.api.endpoints.signal_v2 import router as signal_v2_router
app.include_router(signal_v2_router, prefix="/signals", tags=["signals-v2"])

from src.api.endpoints.warmup import router as warmup_router, record_startup_time
app.include_router(warmup_router, tags=["warmup"])

try:
    from src.api.marketing_router import router as marketing_router
    app.include_router(marketing_router)
except Exception as _marketing_err:
    logger.warning("Marketing router failed to load (non-fatal): %s", _marketing_err)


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
    except Exception as e:
        logger.debug("Failed to fetch agent heartbeat: %s", e)

    # Feedback loop status
    feedback_info = {}
    try:
        from src.core.message_bus import message_bus
        feedback_info = {
            "registered": len(message_bus._subscribers.get("trade.closed", [])) > 0,
            "dead_letters": len(message_bus._dead_letters) if hasattr(message_bus, '_dead_letters') else 0,
        }
    except Exception as e:
        logger.debug("Failed to check message bus feedback: %s", e)

    status_code = 200 if pool_ok else 503
    return JSONResponse(
        content={
            "status": "healthy" if pool_ok else "degraded",
            "service": "ai-engine",
            "version": "0.2.0",
            "database": "connected" if pool_ok else ("in-memory" if db_pool.is_in_memory else "disconnected"),
            "agents": agents_info,
            "feedback_loop": feedback_info,
        },
        status_code=status_code,
    )


@app.get("/health/ready")
async def health_ready():
    from src.services.db import db_pool
    try:
        if db_pool.pool is None:
            return JSONResponse(status_code=503, content={"status": "unhealthy", "db": "no pool"})
        async with db_pool.pool.acquire() as conn:
            await conn.fetchval("SELECT 1")
        return {"status": "healthy", "db": "connected"}
    except Exception as e:
        return JSONResponse(status_code=503, content={"status": "unhealthy", "db": str(e)})


@app.get("/")
async def root():
    return {"service": "u2algo-ai-engine", "version": "0.2.0", "docs": "/docs"}
