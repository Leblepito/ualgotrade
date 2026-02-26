"""uKeyTr AI Engine — FastAPI entry point."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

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
        except Exception as e:
            logger.warning("Database connection failed (non-fatal): %s", e)
    start_scheduler()
    yield
    stop_scheduler()
    await db_pool.disconnect()


app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    lifespan=lifespan,
)

app.include_router(api_router)


@app.get("/health")
async def health():
    pool_ok = db_pool.pool is not None
    return {
        "status": "healthy" if pool_ok else "degraded",
        "service": "ai-engine",
        "database": "connected" if pool_ok else "disconnected",
    }
