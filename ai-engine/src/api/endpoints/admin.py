"""Admin endpoints — kill switch + agent weight management."""

import logging
import time
from datetime import datetime, timezone

from fastapi import APIRouter, Request
from pydantic import BaseModel

from src.agents.risk_sentinel import risk_sentinel
from src.api.rate_limit import limiter
from src.core.decision_engine import decision_engine

logger = logging.getLogger(__name__)
router = APIRouter()

# ── Simple TTL cache for read-heavy endpoints ────────────────────
_CACHE_TTL = 60.0  # seconds
_cache: dict[str, dict] = {}


def _get_cached(key: str) -> dict | None:
    entry = _cache.get(key)
    if entry and time.time() - entry["ts"] < _CACHE_TTL:
        return entry["data"]
    return None


def _set_cached(key: str, data: dict) -> None:
    _cache[key] = {"data": data, "ts": time.time()}


def _invalidate_cache(key: str) -> None:
    _cache.pop(key, None)


def _audit(action: str, request: Request, **extra) -> None:
    """Emit a structured audit log entry for admin state-changing operations."""
    client_host = request.client.host if request.client else "unknown"
    logger.info(
        "AUDIT action=%s client=%s timestamp=%s %s",
        action,
        client_host,
        datetime.now(timezone.utc).isoformat(),
        " ".join(f"{k}={v}" for k, v in extra.items()),
    )


# ── Agent weight management ───────────────────────────────────────


class WeightUpdate(BaseModel):
    agent_name: str
    weight: float


@router.get("/agent-weights")
async def get_agent_weights():
    """Return current agent consensus weights (cached 60s)."""
    cached = _get_cached("agent-weights")
    if cached:
        return cached
    result = {
        "weights": decision_engine.active_weights,
        "source": "database" if decision_engine._active_weights else "defaults",
    }
    _set_cached("agent-weights", result)
    return result


@router.post("/agent-weights")
@limiter.limit("5/minute")
async def update_agent_weight(request: Request, body: WeightUpdate):
    """Update a single agent's consensus weight."""
    if body.weight < 0 or body.weight > 1:
        return {"error": "Weight must be between 0 and 1"}
    _audit("agent_weight_update", request, agent=body.agent_name, weight=body.weight)
    await decision_engine.update_weight(body.agent_name, body.weight)
    _invalidate_cache("agent-weights")
    return {"status": "updated", "agent": body.agent_name, "weight": body.weight}


@router.get("/feedback-status")
async def get_feedback_status():
    """Check feedback loop health — trade history count, signal outcomes."""
    from src.services.db import db_pool
    try:
        trade_count = await db_pool.fetchval(
            "SELECT COUNT(*) FROM ualgo_trade_history"
        )
        outcome_count = await db_pool.fetchval(
            "SELECT COUNT(*) FROM ualgo_signal WHERE status IN ('won', 'lost')"
        )
    except Exception as exc:
        logger.warning("feedback health DB query failed: %s", exc)
        trade_count = 0
        outcome_count = 0
    return {
        "trade_history_count": trade_count or 0,
        "signal_outcomes_count": outcome_count or 0,
        "weights_source": "database" if decision_engine._active_weights else "defaults",
        "active_weights": decision_engine.active_weights,
    }


@router.post("/apply-recommendations")
@limiter.limit("3/minute")
async def apply_recommendations(request: Request):
    """Run Quant Lab optimization and return recommendations."""
    _audit("apply_recommendations", request)
    from src.agents.quant_lab import quant_lab
    result = await quant_lab.run_optimization()
    return {
        "status": "completed",
        "recommendations": result.get("recommendations", []),
        "agent_accuracy": result.get("agent_accuracy", {}),
        "performance": result.get("performance", {}),
    }


@router.get("/dead-letters")
async def get_dead_letters():
    """Get failed message deliveries from the message bus."""
    from src.core.message_bus import message_bus
    return {"dead_letters": message_bus.get_dead_letters()}


@router.get("/agent-performance")
async def get_agent_performance():
    """Agent performance dashboard — accuracy, votes, weights."""
    from src.agents.quant_lab import quant_lab
    from datetime import datetime, timezone

    accuracy_7d = await quant_lab._analyze_agent_accuracy(lookback_days=7)
    accuracy_30d = await quant_lab._analyze_agent_accuracy(lookback_days=30)
    weights = decision_engine.active_weights

    agents = {}
    for agent_name in ["alpha_scout", "technical_analyst", "risk_sentinel"]:
        a7 = accuracy_7d.get(agent_name, {})
        a30 = accuracy_30d.get(agent_name, {})
        agents[agent_name] = {
            "accuracy_7d": a7.get("accuracy"),
            "accuracy_30d": a30.get("accuracy"),
            "total_votes_7d": a7.get("total_votes", 0),
            "correct_votes_7d": a7.get("correct_votes", 0),
            "avg_confidence": a7.get("avg_confidence"),
            "current_weight": weights.get(agent_name, 0),
        }

    return {
        "agents": agents,
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }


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
@limiter.limit("5/minute")
async def deactivate_kill_switch(request: Request):
    """Deactivate the kill switch."""
    if not risk_sentinel.kill_switch_active:
        return {"status": "already_inactive"}
    _audit("kill_switch_deactivate", request)
    await risk_sentinel.deactivate_kill_switch(operator="admin_api")
    return {"status": "deactivated"}


@router.post("/kill-switch/activate")
@limiter.limit("5/minute")
async def activate_kill_switch(request: Request):
    """Manually activate the kill switch."""
    _audit("kill_switch_activate", request)
    await risk_sentinel._activate_kill_switch(reason="Manual activation via admin API")
    return {"status": "activated"}
