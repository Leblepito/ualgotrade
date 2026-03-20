"""Academy service — lesson progress tracking and u2coin rewards.

Lesson completion is idempotent: calling complete_lesson twice for the same
(user, slug) pair will not award coins a second time.

Coin awards:
- 50 base coins for first completion
- +50 bonus coins for a perfect quiz score (100)
"""

from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timezone
from typing import Optional

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Lesson catalogue
# ---------------------------------------------------------------------------

LESSON_SLUGS: list[str] = [
    "correlation-matrix",
    "risk-reward",
    "probability",
    "volatility",
    "portfolio",
]

LESSON_META: dict[str, dict] = {
    "correlation-matrix": {
        "title": "Correlation Matrix",
        "description": "Understand how assets move together and use correlation for portfolio diversification.",
        "order": 1,
    },
    "risk-reward": {
        "title": "Risk/Reward Ratio",
        "description": "Master the risk-to-reward concept and learn to size positions properly.",
        "order": 2,
    },
    "probability": {
        "title": "Trading Probability",
        "description": "Apply probability theory to trading setups and win-rate analysis.",
        "order": 3,
    },
    "volatility": {
        "title": "Volatility & ATR",
        "description": "Measure and trade with volatility using ATR and Bollinger Bands.",
        "order": 4,
    },
    "portfolio": {
        "title": "Portfolio Management",
        "description": "Build a balanced portfolio, manage exposure, and control drawdown.",
        "order": 5,
    },
}

BASE_REWARD = 50.0
PERFECT_SCORE_BONUS = 50.0
PERFECT_SCORE_THRESHOLD = 100


# ---------------------------------------------------------------------------
# In-memory fallback
# ---------------------------------------------------------------------------

class _InMemoryAcademyStore:
    def __init__(self):
        # key: (user_id, lesson_slug) → progress dict
        self._progress: dict[tuple[str, str], dict] = {}
        self._lock = asyncio.Lock()

    async def get_progress(self, user_id: str) -> list[dict]:
        async with self._lock:
            results = []
            for slug in LESSON_SLUGS:
                key = (user_id, slug)
                if key in self._progress:
                    results.append(dict(self._progress[key]))
                else:
                    results.append({
                        "user_id": user_id,
                        "lesson_slug": slug,
                        "completed": False,
                        "quiz_score": None,
                        "u2coin_earned": 0.0,
                        "completed_at": None,
                    })
            return results

    async def get_lesson(self, user_id: str, lesson_slug: str) -> Optional[dict]:
        async with self._lock:
            key = (user_id, lesson_slug)
            return dict(self._progress[key]) if key in self._progress else None

    async def upsert(self, user_id: str, lesson_slug: str, **kwargs) -> dict:
        async with self._lock:
            key = (user_id, lesson_slug)
            existing = self._progress.get(key, {
                "user_id": user_id,
                "lesson_slug": lesson_slug,
                "completed": False,
                "quiz_score": None,
                "u2coin_earned": 0.0,
                "completed_at": None,
            })
            existing.update(kwargs)
            self._progress[key] = existing
            return dict(existing)


_mem_store = _InMemoryAcademyStore()


# ---------------------------------------------------------------------------
# Service
# ---------------------------------------------------------------------------

class AcademyService:
    """Manages lesson progress and awards u2coin for completion."""

    def __init__(self):
        self._db = None

    def _get_db(self):
        if self._db is None:
            from src.services.db import db_pool
            self._db = db_pool
        return self._db

    async def get_progress(self, user_id: str) -> list[dict]:
        """Return progress for all lessons, enriched with lesson metadata."""
        db = self._get_db()

        if db.is_in_memory:
            rows = await _mem_store.get_progress(user_id)
        else:
            rows_raw = await db.fetch(
                """SELECT * FROM academy_progress WHERE user_id = $1""",
                user_id,
            )
            completed_map = {r["lesson_slug"]: dict(r) for r in rows_raw}
            rows = []
            for slug in LESSON_SLUGS:
                if slug in completed_map:
                    rows.append(completed_map[slug])
                else:
                    rows.append({
                        "user_id": user_id,
                        "lesson_slug": slug,
                        "completed": False,
                        "quiz_score": None,
                        "u2coin_earned": 0.0,
                        "completed_at": None,
                    })

        # Enrich with metadata
        result = []
        for row in rows:
            slug = row["lesson_slug"]
            meta = LESSON_META.get(slug, {})
            result.append({
                **row,
                "title": meta.get("title", slug),
                "description": meta.get("description", ""),
                "order": meta.get("order", 99),
                "u2coin_earned": float(row.get("u2coin_earned") or 0),
            })
        result.sort(key=lambda r: r["order"])
        return result

    async def complete_lesson(self, user_id: str, lesson_slug: str,
                              quiz_score: Optional[int] = None) -> dict:
        """Mark a lesson as complete and award u2coin.

        Idempotent: second call returns existing record without awarding coins again.

        Returns dict with: lesson_slug, already_completed, u2coin_awarded, new_balance.
        """
        if lesson_slug not in LESSON_SLUGS:
            raise ValueError(f"Unknown lesson slug: {lesson_slug!r}. "
                             f"Valid slugs: {LESSON_SLUGS}")

        db = self._get_db()
        already_completed = False

        if db.is_in_memory:
            existing = await _mem_store.get_lesson(user_id, lesson_slug)
            already_completed = bool(existing and existing.get("completed"))
        else:
            existing = await db.fetchrow(
                "SELECT * FROM academy_progress WHERE user_id = $1 AND lesson_slug = $2",
                user_id, lesson_slug,
            )
            already_completed = bool(existing and existing["completed"])

        if already_completed:
            bal = await _get_u2coin_balance(user_id)
            return {
                "lesson_slug": lesson_slug,
                "already_completed": True,
                "u2coin_awarded": 0.0,
                "new_balance": bal,
            }

        # Calculate reward
        reward = BASE_REWARD
        if quiz_score is not None and quiz_score >= PERFECT_SCORE_THRESHOLD:
            reward += PERFECT_SCORE_BONUS

        now = datetime.now(timezone.utc)

        if db.is_in_memory:
            await _mem_store.upsert(
                user_id, lesson_slug,
                completed=True,
                quiz_score=quiz_score,
                u2coin_earned=reward,
                completed_at=now,
            )
        else:
            await db.execute(
                """INSERT INTO academy_progress
                   (user_id, lesson_slug, completed, quiz_score, u2coin_earned, completed_at)
                   VALUES ($1, $2, true, $3, $4, $5)
                   ON CONFLICT (user_id, lesson_slug)
                   DO UPDATE SET
                     completed = true,
                     quiz_score = EXCLUDED.quiz_score,
                     u2coin_earned = EXCLUDED.u2coin_earned,
                     completed_at = EXCLUDED.completed_at""",
                user_id, lesson_slug, quiz_score, reward, now,
            )

        # Award coins
        from src.services.u2coin_service import u2coin_service
        bal_row = await u2coin_service.credit(
            user_id, reward, source="academy_lesson",
        )
        new_balance = float(bal_row["balance"])

        logger.info(
            "Academy lesson completed: user=%s slug=%s score=%s reward=%.1f",
            user_id, lesson_slug, quiz_score, reward,
        )

        return {
            "lesson_slug": lesson_slug,
            "already_completed": False,
            "u2coin_awarded": reward,
            "new_balance": new_balance,
        }


async def _get_u2coin_balance(user_id: str) -> float:
    from src.services.u2coin_service import u2coin_service
    bal = await u2coin_service.get_balance(user_id)
    return float(bal["balance"])


academy_service = AcademyService()
