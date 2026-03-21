"""Rate limiting for AI Engine endpoints.

Two layers:
1. `limiter` — slowapi per-IP rate limiter (60 req/min default), used as a
   decorator on individual endpoints via @limiter.limit(...)
2. `DailyRateLimiter` — in-memory per-user daily action counters that reset
   at midnight UTC. Tracks strategy_generation, backtest, and prediction
   usage with per-plan limits. Adds X-RateLimit-Remaining to responses.

Usage:
    # In an endpoint:
    allowed, remaining, total = daily_limiter.check_and_increment(
        user_id=user.id, action="prediction", plan=user.plan_code
    )
    if not allowed:
        raise HTTPException(status_code=429, detail="Daily limit reached")

    # Middleware in main.py adds X-RateLimit-Remaining automatically when
    # the header is set on request.state by endpoint logic.
"""

from __future__ import annotations

import threading
from datetime import datetime, timezone
from typing import Literal

from slowapi import Limiter
from slowapi.util import get_remote_address

# ---------------------------------------------------------------------------
# slowapi limiter — IP-level, used as endpoint decorator
# ---------------------------------------------------------------------------

limiter = Limiter(key_func=get_remote_address, default_limits=["60/minute"])

# ---------------------------------------------------------------------------
# Per-plan daily limits
# ---------------------------------------------------------------------------

Action = Literal["strategy_generation", "backtest", "prediction"]

_PLAN_LIMITS: dict[str, dict[str, int]] = {
    "free": {
        "strategy_generation": 3,
        "backtest": 3,
        "prediction": 3,
    },
    "pro": {
        "strategy_generation": 50,
        "backtest": 50,
        "prediction": 50,
    },
    "premium": {
        "strategy_generation": 999,
        "backtest": 999,
        "prediction": 999,
    },
}

_DEFAULT_PLAN = "free"


def _get_utc_date() -> str:
    """Return current UTC date as YYYY-MM-DD string."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


# ---------------------------------------------------------------------------
# DailyRateLimiter
# ---------------------------------------------------------------------------

class DailyRateLimiter:
    """In-memory per-user daily action counter.

    Thread-safe via a threading.Lock (FastAPI runs in an asyncio event loop
    but can be called from sync routes too). Counters reset automatically
    when the UTC date changes — no background task needed.

    Attributes:
        _counters:   {user_id: {action: count}}
        _reset_date: the UTC date string for which _counters are valid
        _lock:       thread-safe guard
    """

    def __init__(self) -> None:
        self._counters: dict[str, dict[str, int]] = {}
        self._reset_date: str = _get_utc_date()
        self._lock = threading.Lock()

    def _maybe_reset(self) -> None:
        """Reset all counters if the UTC date has rolled over. Called under lock."""
        today = _get_utc_date()
        if today != self._reset_date:
            self._counters = {}
            self._reset_date = today

    def check_and_increment(
        self,
        user_id: str,
        action: str,
        plan: str,
    ) -> tuple[bool, int, int]:
        """Check whether the user is within their daily limit and increment counter.

        Args:
            user_id: Authenticated user identifier.
            action:  One of "strategy_generation", "backtest", "prediction".
            plan:    User plan code — "free", "pro", or "premium".

        Returns:
            (allowed, remaining, total_limit)
            - allowed:     True if the request is within the limit.
            - remaining:   How many uses remain after this request (0 if denied).
            - total_limit: The plan limit for this action.
        """
        plan_key = plan.lower() if plan.lower() in _PLAN_LIMITS else _DEFAULT_PLAN
        limits = _PLAN_LIMITS[plan_key]
        total_limit = limits.get(action, _PLAN_LIMITS[_DEFAULT_PLAN].get(action, 3))

        with self._lock:
            self._maybe_reset()

            user_counts = self._counters.setdefault(user_id, {})
            current = user_counts.get(action, 0)

            if current >= total_limit:
                return False, 0, total_limit

            user_counts[action] = current + 1
            remaining = total_limit - (current + 1)
            return True, remaining, total_limit

    def get_usage(self, user_id: str, action: str, plan: str) -> dict:
        """Return current usage stats without incrementing.

        Returns:
            {"used": int, "remaining": int, "limit": int, "reset_date": str}
        """
        plan_key = plan.lower() if plan.lower() in _PLAN_LIMITS else _DEFAULT_PLAN
        limits = _PLAN_LIMITS[plan_key]
        total_limit = limits.get(action, _PLAN_LIMITS[_DEFAULT_PLAN].get(action, 3))

        with self._lock:
            self._maybe_reset()
            used = self._counters.get(user_id, {}).get(action, 0)
            return {
                "used": used,
                "remaining": max(0, total_limit - used),
                "limit": total_limit,
                "reset_date": self._reset_date,
            }

    def reset_user(self, user_id: str) -> None:
        """Remove all counters for a specific user (admin/test use)."""
        with self._lock:
            self._counters.pop(user_id, None)


# Singleton — imported by endpoints and main.py middleware
daily_limiter = DailyRateLimiter()
