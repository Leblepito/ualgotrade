from fastapi import APIRouter
from starlette.responses import JSONResponse

from src.observability import get_health_snapshot, WS_CLIENTS_COUNT

router = APIRouter(tags=["health"])


@router.get("/health")
async def health():
    """Basic health check — returns 200 if the service is running, 503 if DB is down."""
    from src.services.db import db_pool

    try:
        if db_pool.pool is not None:
            async with db_pool.pool.acquire() as conn:
                await conn.fetchval("SELECT 1")
        return {"status": "healthy"}
    except Exception as e:
        return JSONResponse(
            status_code=503,
            content={"status": "unhealthy", "detail": str(e)},
        )


@router.get("/readiness")
async def readiness():
    """Readiness probe for Railway / Kubernetes — returns 200 when service can accept traffic."""
    from src.services.db import db_pool

    try:
        if db_pool.pool is not None:
            async with db_pool.pool.acquire() as conn:
                await conn.fetchval("SELECT 1")
        return {"status": "ready"}
    except Exception as e:
        return JSONResponse(
            status_code=503,
            content={"status": "not_ready", "detail": str(e)},
        )


@router.get("/ping")
async def ping():
    return {"ping": "pong"}


@router.get("/health/snapshot")
async def health_snapshot():
    """Returns a real-time health snapshot of the AI Engine."""
    snapshot = get_health_snapshot()

    # Add dynamic metrics that are only available at runtime
    snapshot["metrics"] = {
        "websocket_clients": int(WS_CLIENTS_COUNT._value.get() if hasattr(WS_CLIENTS_COUNT, "_value") else 0),
        "engine_uptime": "active",
    }

    return snapshot
