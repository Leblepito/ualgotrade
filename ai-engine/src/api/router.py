"""API router - aggregates all endpoint modules."""

from fastapi import APIRouter

from src.api.endpoints import admin, agents, events, health, optimization, orchestrator, setups, signals, ws
from src.api.endpoints import daily_analysis

api_router = APIRouter()

api_router.include_router(health.router)
api_router.include_router(signals.router, prefix="/signals", tags=["signals"])
api_router.include_router(agents.router, prefix="/agents", tags=["agents"])
api_router.include_router(orchestrator.router, prefix="/orchestrate", tags=["orchestrator"])
api_router.include_router(optimization.router, prefix="/optimize", tags=["optimization"])
api_router.include_router(daily_analysis.router, tags=["daily-analysis"])
api_router.include_router(ws.router, tags=["websocket"])
api_router.include_router(setups.router, prefix="/setups", tags=["elliott-smc-setups"])
api_router.include_router(setups.hedge_router, prefix="/setups/hedge", tags=["hedge-bot"])
api_router.include_router(events.router, tags=["events"])
api_router.include_router(admin.router, prefix="/admin", tags=["admin"])

# execution.py removed — emergency_stop moved to setups.py /bot/emergency-stop
# Deprecated endpoints (orders/recent, positions/open) no longer mounted.
