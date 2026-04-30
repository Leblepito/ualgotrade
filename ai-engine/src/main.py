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
_AUTH_EXEMPT_PATHS = {"/", "/health", "/ping", "/readiness"}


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
            # Self-heal efloud tables — backend's MigrationRunner can record
            # a SQL file as "applied" even when it crashed, leaving tables
            # missing. Re-run idempotent CREATEs at ai-engine startup so the
            # /bot/strategy + /bot/state endpoints don't 503 forever.
            from src.services.bot.efloud.bootstrap import ensure_efloud_tables
            await ensure_efloud_tables(db_pool)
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

    # Auto-restart bots from saved config (survives deploy/crash)
    # NOTE: Old _auto_restart_bot() removed — config-based restart supersedes it
    try:
        import asyncio as _asyncio
        from src.services.bot.auto_restart import (
            load_saved_config, plan_auto_restart,
        )

        _saved = load_saved_config(os.getenv("BOT_CONFIG_FILE", "/tmp/bot_last_config.json"))
        if _saved is None:
            logger.info("Auto-restart: no saved config")
        else:
            plan = plan_auto_restart(_saved)
            if plan.strategy == "efloud":
                logger.info("Auto-restarting EfloudOrchestrator from saved config...")
                from src.services.ew_smc_bot import start_bot
                _asyncio.create_task(start_bot(
                    strategy="efloud",
                    **plan.kwargs,
                ))
            elif plan.strategy == "ew_smc":
                logger.info("Auto-restarting EWSMCBot from saved config...")
                from src.services.ew_smc_bot import start_bot
                _asyncio.create_task(start_bot(
                    strategy="ew_smc",
                    **plan.kwargs,
                ))

            if plan.cooperative_mode:
                logger.info("Auto-restarting Hedge Bot (cooperative mode)...")
                from src.services.hedge_bot import start_hedge_bot
                _asyncio.create_task(start_hedge_bot(_saved.get("hedge", {})))
                from src.api.endpoints import setups
                setups._cooperative_mode_active = True

            logger.info("Auto-restart complete (strategy=%s, cooperative=%s)",
                        plan.strategy, plan.cooperative_mode)
    except Exception as e:
        logger.warning("Auto-restart failed (non-fatal): %s", e)

    # Initialize ARQ Redis pool for async backtest queue
    if settings.use_arq_queue:
        try:
            from arq import create_pool
            from src.workers.arq_worker import _parse_redis_url
            app.state.arq_pool = await create_pool(
                _parse_redis_url(settings.redis_url),
            )
            logger.info("ARQ Redis pool initialized: %s", settings.redis_url)
        except Exception as e:
            logger.warning("ARQ Redis pool failed (fallback to sync): %s", e)
            app.state.arq_pool = None
    else:
        app.state.arq_pool = None

    record_startup_time()
    logger.info("Startup complete — all services initialized")

    yield
    stop_scheduler()

    # Close ARQ Redis pool
    if getattr(app.state, "arq_pool", None):
        try:
            await app.state.arq_pool.close()
        except Exception:
            pass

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


_MUTATING_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


@app.middleware("http")
async def verify_internal_secret(request: Request, call_next):
    """Fail-closed gate for mutating requests.

    Read-only requests (GET/HEAD/OPTIONS) and exempt paths pass through.
    Mutating requests require X-Internal-Secret matching AI_ENGINE_SECRET;
    missing env returns 503, missing/wrong header returns 401.
    """
    docs_paths = {"/docs", "/openapi.json", "/redoc"}
    exempt_paths = _AUTH_EXEMPT_PATHS | (docs_paths if settings.debug else set())

    if request.url.path in exempt_paths:
        return await call_next(request)
    if request.headers.get("upgrade", "").lower() == "websocket":
        return await call_next(request)

    # Read-only methods are not gated by this middleware. CORS + rate-limit
    # already cover them; mutations are the sensitive surface.
    if request.method not in _MUTATING_METHODS:
        return await call_next(request)

    expected = settings.ai_engine_secret
    if not expected:
        logger.error(
            "AI_ENGINE_SECRET not configured; refusing %s %s",
            request.method, request.url.path,
        )
        return JSONResponse(
            status_code=503,
            content={"detail": "Service misconfigured (AI_ENGINE_SECRET unset)"},
        )

    incoming = request.headers.get("X-Internal-Secret", "")
    if not hmac.compare_digest(incoming, expected):
        return JSONResponse(status_code=401, content={"detail": "Unauthorized"})

    return await call_next(request)

app.include_router(api_router)

from src.api.endpoints.strategies import router as strategy_router
app.include_router(strategy_router, prefix="/strategies", tags=["strategies"])

# Backtest task polling (separate prefix to avoid /{strategy_id} route conflict)
from src.api.endpoints.strategies import get_backtest_task_status
from fastapi import APIRouter as _AR
_bt_router = _AR()
_bt_router.add_api_route("/backtest/task/{task_id}", get_backtest_task_status, methods=["GET"], tags=["backtest"])
app.include_router(_bt_router)

from src.api.endpoints.bot_deploy import router as bot_deploy_router
app.include_router(bot_deploy_router, prefix="/bot-deploy", tags=["bot-deploy"])

# /trading/* namespace alias — forward-compatible route prefix for consolidated Trading Hub.
# Mirrors /setups/* so frontend can gradually migrate from /setups to /trading.
from src.api.endpoints.setups import router as _setups_alias, hedge_router as _hedge_alias
app.include_router(_setups_alias, prefix="/trading", tags=["trading-hub"])
app.include_router(_hedge_alias, prefix="/trading/hedge", tags=["trading-hub-hedge"])

from src.api.endpoints.smc_scanner import router as smc_router
app.include_router(smc_router, tags=["SMC Scanner"])

from src.api.endpoints.indicators import router as indicators_router
app.include_router(indicators_router, prefix="/indicators", tags=["indicators"])

from src.api.endpoints.signal_v2 import router as signal_v2_router
app.include_router(signal_v2_router, prefix="/signals", tags=["signals-v2"])

from src.api.endpoints.warmup import router as warmup_router, record_startup_time
app.include_router(warmup_router, tags=["warmup"])

# Multi-provider AI chat endpoint (/api/v1/multi-chat)
from src.api.endpoints.multi_chat import router as multi_chat_router
app.include_router(multi_chat_router)

# Multi-exchange funding rates via CCXT (/api/v1/funding-rates)
from src.api.endpoints.funding_rates import router as funding_rates_router
app.include_router(funding_rates_router)

# Multi-exchange open interest via CCXT (/api/v1/open-interest)
from src.api.endpoints.open_interest import router as open_interest_router
app.include_router(open_interest_router)

# Grid Bot (/api/v1/grid-bot)
from src.api.endpoints.grid_bot import router as grid_bot_router
app.include_router(grid_bot_router)

# DCA Bot (/api/v1/dca-bot)
from src.api.endpoints.dca_bot import router as dca_bot_router
app.include_router(dca_bot_router)

# Grid Bot Live — Binance Testnet (/api/v1/grid-bot-live)
from src.api.endpoints.grid_bot_live import router as grid_bot_live_router
app.include_router(grid_bot_live_router)

# Health, ping, and readiness routes are defined by src.api.endpoints.health.
# Keep only the legacy /health/ready alias here to avoid duplicate /health registration.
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
