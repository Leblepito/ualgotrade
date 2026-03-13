"""Admin endpoints — kill switch management."""

from fastapi import APIRouter

from src.agents.risk_sentinel import risk_sentinel

router = APIRouter()


@router.get("/kill-switch")
async def get_kill_switch_status():
    """Get current kill switch state."""
    return {
        "active": risk_sentinel.kill_switch_active,
        "reason": risk_sentinel.kill_switch_reason,
        "activated_at": (
            risk_sentinel.kill_switch_activated_at.isoformat()
            if risk_sentinel.kill_switch_activated_at
            else None
        ),
    }


@router.post("/kill-switch/deactivate")
async def deactivate_kill_switch():
    """Deactivate the kill switch."""
    if not risk_sentinel.kill_switch_active:
        return {"status": "already_inactive"}
    await risk_sentinel.deactivate_kill_switch(operator="admin_api")
    return {"status": "deactivated"}


@router.post("/kill-switch/activate")
async def activate_kill_switch():
    """Manually activate the kill switch."""
    await risk_sentinel._activate_kill_switch(reason="Manual activation via admin API")
    return {"status": "activated"}
