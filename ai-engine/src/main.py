"""uKeyTr AI Engine — FastAPI entry point."""

import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.responses import JSONResponse

from src.agents.risk_sentinel import risk_sentinel
from src.api.router import api_router
from src.config import settings
from src.services.db import db_pool
from src.tasks.scheduler import start_scheduler, stop_scheduler

logger = logging.getLogger(__name__)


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
    start_scheduler()
    yield
    stop_scheduler()
    await db_pool.disconnect()


app = FastAPI(
    title=settings.app_name,
    version="0.2.0",
    lifespan=lifespan,
)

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
