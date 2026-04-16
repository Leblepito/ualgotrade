"""Warmup and startup optimization endpoints.

Provides a /warmup endpoint for Railway cold start mitigation and
a /cache/stats endpoint for monitoring.
"""

import logging
import time

from fastapi import APIRouter

from src.services.cache import cache

logger = logging.getLogger(__name__)

router = APIRouter()

_startup_time: float | None = None


def record_startup_time() -> None:
    """Called from main.py lifespan to record startup completion."""
    global _startup_time
    _startup_time = time.monotonic()


@router.get("/warmup")
async def warmup() -> dict:
    """Warmup endpoint for Railway cold start mitigation.

    Touch key services to ensure they're loaded:
    - DB pool (already connected at startup)
    - Cache (in-memory, instant)
    - Indicator modules (numpy loaded)

    Returns startup timing info.
    """
    t_start = time.monotonic()

    checks = {}

    # Check DB pool
    try:
        from src.services.db import db_pool
        checks["db"] = "connected" if (db_pool.pool is not None or db_pool.is_in_memory) else "disconnected"
    except Exception as e:
        checks["db"] = f"error: {e}"

    # Touch numpy (heavy import)
    try:
        import numpy as np
        _ = np.array([1.0, 2.0, 3.0])
        checks["numpy"] = "loaded"
    except Exception as e:
        checks["numpy"] = f"error: {e}"

    # Touch indicators
    try:
        from src.indicators.rsi import compute_rsi
        from src.indicators.macd import compute_macd
        from src.indicators.bollinger import compute_bollinger
        checks["indicators"] = "loaded"
    except Exception as e:
        checks["indicators"] = f"error: {e}"

    # Cache stats
    checks["cache"] = cache.stats()

    warmup_ms = round((time.monotonic() - t_start) * 1000, 1)

    return {
        "status": "warm",
        "warmup_ms": warmup_ms,
        "startup_recorded": _startup_time is not None,
        "checks": checks,
    }


@router.get("/cache/stats")
async def get_cache_stats() -> dict:
    """Return cache hit/miss statistics."""
    return cache.stats()
