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

class _InMemoryDailyRateLimiter:
    """In-memory fallback — used when Redis is unavailable."""

    def __init__(self) -> None:
        self._counters: dict[str, dict[str, int]] = {}
        self._reset_date: str = _get_utc_date()
        self._lock = threading.Lock()

    def _maybe_reset(self) -> None:
        today = _get_utc_date()
        if today != self._reset_date:
            self._counters = {}
            self._reset_date = today

    def check_and_increment(self, user_id: str, action: str, plan: str) -> tuple[bool, int, int]:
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
        plan_key = plan.lower() if plan.lower() in _PLAN_LIMITS else _DEFAULT_PLAN
        limits = _PLAN_LIMITS[plan_key]
        total_limit = limits.get(action, _PLAN_LIMITS[_DEFAULT_PLAN].get(action, 3))

        with self._lock:
            self._maybe_reset()
            used = self._counters.get(user_id, {}).get(action, 0)
            return {"used": used, "remaining": max(0, total_limit - used), "limit": total_limit, "reset_date": self._reset_date}

    def reset_user(self, user_id: str) -> None:
        with self._lock:
            self._counters.pop(user_id, None)


class DailyRateLimiter:
    """Redis-backed per-user daily rate limiter with in-memory fallback.

    Uses Redis INCR + EXPIRE for atomic, distributed rate limiting.
    Falls back to in-memory if Redis is unavailable.
    """

    def __init__(self) -> None:
        self._fallback = _InMemoryDailyRateLimiter()
        self._redis = None

    def _get_redis(self):
        if self._redis is None:
            try:
                import redis
                from src.config import settings
                self._redis = redis.from_url(settings.redis_url, decode_responses=True, socket_timeout=2)
                self._redis.ping()
            except Exception:
                self._redis = False  # Mark as permanently failed for this session
        return self._redis if self._redis is not False else None

    def check_and_increment(self, user_id: str, action: str, plan: str) -> tuple[bool, int, int]:
        plan_key = plan.lower() if plan.lower() in _PLAN_LIMITS else _DEFAULT_PLAN
        limits = _PLAN_LIMITS[plan_key]
        total_limit = limits.get(action, _PLAN_LIMITS[_DEFAULT_PLAN].get(action, 3))

        r = self._get_redis()
        if r is None:
            return self._fallback.check_and_increment(user_id, action, plan)

        try:
            key = f"rl:{user_id}:{action}:{_get_utc_date()}"
            pipe = r.pipeline()
            pipe.incr(key)
            pipe.expire(key, 86400)
            results = pipe.execute()
            current = results[0]

            if current > total_limit:
                return False, 0, total_limit
            remaining = total_limit - current
            return True, remaining, total_limit
        except Exception:
            return self._fallback.check_and_increment(user_id, action, plan)

    def get_usage(self, user_id: str, action: str, plan: str) -> dict:
        plan_key = plan.lower() if plan.lower() in _PLAN_LIMITS else _DEFAULT_PLAN
        limits = _PLAN_LIMITS[plan_key]
        total_limit = limits.get(action, _PLAN_LIMITS[_DEFAULT_PLAN].get(action, 3))

        r = self._get_redis()
        if r is None:
            return self._fallback.get_usage(user_id, action, plan)

        try:
            key = f"rl:{user_id}:{action}:{_get_utc_date()}"
            used = int(r.get(key) or 0)
            return {"used": used, "remaining": max(0, total_limit - used), "limit": total_limit, "reset_date": _get_utc_date()}
        except Exception:
            return self._fallback.get_usage(user_id, action, plan)

    def reset_user(self, user_id: str) -> None:
        r = self._get_redis()
        if r:
            try:
                today = _get_utc_date()
                for action in _PLAN_LIMITS[_DEFAULT_PLAN]:
                    r.delete(f"rl:{user_id}:{action}:{today}")
            except Exception:
                pass
        self._fallback.reset_user(user_id)


# Singleton — imported by endpoints and main.py middleware
daily_limiter = DailyRateLimiter()
