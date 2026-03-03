"""uKeyTr AI Engine — FastAPI entry point."""

import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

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

app.include_router(api_router)


@app.get("/health")
async def health():
    pool_ok = db_pool.pool is not None and not db_pool.is_in_memory
    return {
        "status": "healthy" if pool_ok else "degraded",
        "service": "ai-engine",
        "version": "0.2.0",
        "database": "connected" if pool_ok else ("in-memory" if db_pool.is_in_memory else "disconnected"),
    }


@app.get("/")
async def root():
    return {"service": "u2algo-ai-engine", "version": "0.2.0", "docs": "/docs"}
