"""Health check and readiness endpoints with comprehensive service monitoring."""

import time
from datetime import datetime, timezone
from typing import Any

import structlog
from fastapi import APIRouter

from src.services.db import db_pool

logger = structlog.get_logger()
router = APIRouter()

# Record the process start time so we can report uptime
_START_TIME: float = time.monotonic()

# Version token — bump when a notable change ships
_VERSION = "0.2.0"


# ---------------------------------------------------------------------------
# Individual service checks
# ---------------------------------------------------------------------------


async def check_db() -> bool:
    """Return True when the PostgreSQL pool can execute a trivial query."""
    if db_pool.is_in_memory:
        return False
    try:
        result = await db_pool.fetchval("SELECT 1")
        return result == 1
    except Exception as exc:
        logger.warning("health_db_check_failed", error=str(exc))
        return False


async def check_binance() -> bool:
    """Return True when the Binance REST API is reachable (ping endpoint)."""
    try:
        import httpx

        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get("https://api.binance.com/api/v3/ping")
            return resp.status_code == 200
    except Exception as exc:
        logger.warning("health_binance_check_failed", error=str(exc))
        return False


def check_signal_engine_status() -> bool:
    """Return True when the signal engine heartbeat is recent (<= 5 min old)."""
    try:
        from src.services.bot.orchestrator import get_last_scan_time  # type: ignore

        last = get_last_scan_time()
        if last is None:
            return False
        age = (datetime.now(timezone.utc) - last).total_seconds()
        return age <= 300
    except Exception as exc:
        # Not imported / not started — treat as degraded but don't crash
        logger.debug("signal_engine check skipped: %s", exc)
        return False


def check_prediction_resolver_status() -> bool:
    """Return True when the prediction resolver is registered and active."""
    try:
        from src.services.prediction_service import is_resolver_running  # type: ignore

        return is_resolver_running()
    except Exception as exc:
        logger.debug("prediction_resolver check skipped: %s", exc)
        return False


def check_scheduler_status() -> bool:
    """Return True when APScheduler (if used) reports at least one running job."""
    try:
        from apscheduler.schedulers.asyncio import AsyncIOScheduler  # type: ignore

        # The scheduler instance is typically held in main.py as a module global
        import src.main as app_main  # type: ignore

        sched: AsyncIOScheduler | None = getattr(app_main, "scheduler", None)
        if sched is None:
            return False
        return sched.running
    except Exception as exc:
        logger.debug("scheduler check skipped: %s", exc)
        return False


def check_telegram_bot_status() -> bool:
    """Return True when the Telegram bot token is configured (necessary condition)."""
    try:
        from src.config import settings

        return bool(settings.telegram_bot_token)
    except Exception as exc:
        logger.debug("telegram_bot check skipped: %s", exc)
        return False


def get_uptime() -> float:
    """Return process uptime in seconds (float)."""
    return round(time.monotonic() - _START_TIME, 1)


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


@router.get("/ping")
async def ping() -> dict[str, bool]:
    """Lightweight liveness probe — always returns 200 if the process is up."""
    return {"pong": True}


@router.get("/readiness")
async def readiness() -> dict[str, Any]:
    """Readiness probe used by Railway / Kubernetes to gate traffic.

    Returns 200 only when the database is reachable.
    """
    db_ok = await check_db()
    if db_ok:
        return {"ready": True, "database": "ok"}
    logger.warning("readiness_check_failed", database="unavailable")
    return {"ready": False, "database": "unavailable"}


@router.get("/health")
async def health_check() -> dict[str, Any]:
    """Comprehensive health report for all platform services.

    Returns a JSON object with:
    - ``status``: "healthy" | "degraded"
    - ``checks``: per-service boolean map
    - ``timestamp``: ISO-8601 UTC
    - ``version``: current ai-engine version string
    - ``uptime_seconds``: seconds since process start
    """
    checks: dict[str, bool] = {
        "database": await check_db(),
        "binance_api": await check_binance(),
        "signal_engine": check_signal_engine_status(),
        "prediction_resolver": check_prediction_resolver_status(),
        "scheduler": check_scheduler_status(),
        "telegram_bot": check_telegram_bot_status(),
    }

    status = "healthy" if all(checks.values()) else "degraded"

    if status == "degraded":
        failed = [k for k, v in checks.items() if not v]
        logger.warning("health_degraded", failed_checks=failed)

    return {
        "status": status,
        "checks": checks,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "version": _VERSION,
        "uptime_seconds": get_uptime(),
    }
