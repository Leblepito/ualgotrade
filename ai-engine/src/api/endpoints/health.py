from fastapi import APIRouter
from src.observability import get_health_snapshot, WS_CLIENTS_COUNT

router = APIRouter(prefix="/health", tags=["health"])

@router.get("/snapshot")
async def health_snapshot():
    """Returns a real-time health snapshot of the AI Engine."""
    snapshot = get_health_snapshot()
    
    # Add dynamic metrics that are only available at runtime
    snapshot["metrics"] = {
        "websocket_clients": int(WS_CLIENTS_COUNT._value.get() if hasattr(WS_CLIENTS_COUNT, "_value") else 0),
        "engine_uptime": "active",
    }
    
    return snapshot

@router.get("/ping")
async def ping():
    return {"ping": "pong"}
