"""AI Learning Insights Service — aggregates trade lessons and provides actionable insights.

Queries ualgo_trade_lessons for patterns, applies confidence scoring with
time decay and frequency boost, and produces symbol-level insights.
"""

import logging
import math
from datetime import datetime, timezone, timedelta

from src.services.db import db_pool

logger = logging.getLogger(__name__)


class LearningInsightsService:
    """Aggregates trade lessons into actionable insights."""

    async def get_symbol_insights(self, symbol: str, lookback_days: int = 30) -> dict:
        """Get aggregated learning insights for a symbol.

        Returns:
            dict with: symbol, total_lessons, stop_categories (frequency),
            regime_breakdown, top_recommendations (by confidence * weight),
            avg_confidence, pattern_summary
        """
        cutoff = datetime.now(timezone.utc) - timedelta(days=lookback_days)

        if db_pool.is_in_memory:
            return self._mock_symbol_insights(symbol, lookback_days)

        rows = await db_pool.fetch(
            """SELECT symbol, direction, setup_type, stop_category, market_regime,
                      pattern, recommendation, weight, created_at
               FROM ualgo_trade_lessons
               WHERE symbol = $1 AND created_at >= $2
               ORDER BY created_at DESC""",
            symbol, cutoff,
        )

        if not rows:
            return {
                "symbol": symbol,
                "total_lessons": 0,
                "lookback_days": lookback_days,
                "stop_categories": {},
                "regime_breakdown": {},
                "top_recommendations": [],
                "avg_confidence": 0.0,
                "pattern_summary": {},
            }

        # Calculate confidence for each lesson
        scored_lessons = []
        for r in rows:
            age_days = (datetime.now(timezone.utc) - r["created_at"]).total_seconds() / 86400 if hasattr(r["created_at"], "timestamp") else 30
            confidence = self._calculate_confidence(
                base_weight=float(r["weight"] or 1.0),
                age_days=age_days,
                rows=rows,
                category=r["stop_category"],
            )
            scored_lessons.append({
                **{k: v for k, v in dict(r).items() if k != "pattern"},
                "pattern": r["pattern"] if isinstance(r["pattern"], dict) else {},
                "confidence": round(confidence, 4),
            })

        total = len(scored_lessons)

        # Stop category frequency
        cat_counts: dict[str, int] = {}
        for l in scored_lessons:
            cat = l.get("stop_category", "unknown")
            cat_counts[cat] = cat_counts.get(cat, 0) + 1
        stop_categories = {k: {"count": v, "pct": round(v / total * 100, 1)} for k, v in cat_counts.items()}

        # Market regime breakdown
        regime_counts: dict[str, int] = {}
        for l in scored_lessons:
            regime = l.get("market_regime") or "unknown"
            regime_counts[regime] = regime_counts.get(regime, 0) + 1
        regime_breakdown = {k: {"count": v, "pct": round(v / total * 100, 1)} for k, v in regime_counts.items()}

        # Top recommendations (sorted by confidence)
        rec_map: dict[str, float] = {}
        for l in scored_lessons:
            rec = l.get("recommendation", "")
            if rec:
                rec_map[rec] = max(rec_map.get(rec, 0), l["confidence"])
        top_recs = sorted(rec_map.items(), key=lambda x: -x[1])[:5]
        top_recommendations = [{"recommendation": r, "confidence": round(c, 4)} for r, c in top_recs]

        # Average confidence
        avg_conf = sum(l["confidence"] for l in scored_lessons) / total if total > 0 else 0.0

        # Pattern summary: most common setup types and their outcomes
        setup_counts: dict[str, int] = {}
        for l in scored_lessons:
            st = l.get("setup_type") or "unknown"
            setup_counts[st] = setup_counts.get(st, 0) + 1
        pattern_summary = {k: v for k, v in sorted(setup_counts.items(), key=lambda x: -x[1])[:5]}

        return {
            "symbol": symbol,
            "total_lessons": total,
            "lookback_days": lookback_days,
            "stop_categories": stop_categories,
            "regime_breakdown": regime_breakdown,
            "top_recommendations": top_recommendations,
            "avg_confidence": round(avg_conf, 4),
            "pattern_summary": pattern_summary,
        }

    async def get_learning_performance(self) -> dict:
        """Get overall AI learning performance metrics.

        Returns:
            dict with: total_lessons, lessons_last_7d, lessons_last_30d,
            top_symbols (most lessons), category_distribution,
            avg_lesson_quality, learning_velocity
        """
        if db_pool.is_in_memory:
            return self._mock_performance()

        now = datetime.now(timezone.utc)
        d7 = now - timedelta(days=7)
        d30 = now - timedelta(days=30)

        total = await db_pool.fetchval("SELECT COUNT(*) FROM ualgo_trade_lessons") or 0
        last_7d = await db_pool.fetchval(
            "SELECT COUNT(*) FROM ualgo_trade_lessons WHERE created_at >= $1", d7
        ) or 0
        last_30d = await db_pool.fetchval(
            "SELECT COUNT(*) FROM ualgo_trade_lessons WHERE created_at >= $1", d30
        ) or 0

        # Top symbols by lesson count
        top_symbols_rows = await db_pool.fetch(
            """SELECT symbol, COUNT(*) as cnt
               FROM ualgo_trade_lessons
               WHERE created_at >= $1
               GROUP BY symbol
               ORDER BY cnt DESC LIMIT 10""",
            d30,
        )
        top_symbols = [{"symbol": r["symbol"], "lesson_count": r["cnt"]} for r in top_symbols_rows]

        # Category distribution (last 30 days)
        cat_rows = await db_pool.fetch(
            """SELECT stop_category, COUNT(*) as cnt
               FROM ualgo_trade_lessons
               WHERE created_at >= $1
               GROUP BY stop_category
               ORDER BY cnt DESC""",
            d30,
        )
        category_distribution = {r["stop_category"]: r["cnt"] for r in cat_rows}

        # Learning velocity (lessons per day, last 30 days)
        velocity = last_30d / 30 if last_30d > 0 else 0.0

        # Agent accuracy from consensus votes (last 30 days)
        agent_accuracy = await self._get_agent_accuracy(d30)

        return {
            "total_lessons": total,
            "lessons_last_7d": last_7d,
            "lessons_last_30d": last_30d,
            "learning_velocity": round(velocity, 2),
            "top_symbols": top_symbols,
            "category_distribution": category_distribution,
            "agent_accuracy": agent_accuracy,
            "analyzed_at": now.isoformat(),
        }

    async def _get_agent_accuracy(self, since: datetime) -> dict:
        """Calculate agent voting accuracy from consensus votes + signal outcomes."""
        try:
            rows = await db_pool.fetch(
                """SELECT v.agent_name,
                          COUNT(*) as total_votes,
                          SUM(CASE
                              WHEN (v.vote = 'approve' AND s.outcome = 'won')
                                OR (v.vote = 'reject' AND s.outcome = 'lost')
                              THEN 1 ELSE 0
                          END) as correct_votes
                   FROM ualgo_consensus_vote v
                   JOIN ualgo_signal s ON v.signal_id = s.id
                   WHERE s.created_at >= $1
                     AND s.outcome IS NOT NULL
                   GROUP BY v.agent_name""",
                since,
            )
            result = {}
            for r in rows:
                total = r["total_votes"]
                correct = r["correct_votes"]
                accuracy = correct / total if total > 0 else 0.0
                result[r["agent_name"]] = {
                    "total_votes": total,
                    "correct_votes": correct,
                    "accuracy": round(accuracy, 4),
                }
            return result
        except Exception as e:
            logger.warning("Failed to calculate agent accuracy: %s", e)
            return {}

    def _calculate_confidence(
        self, base_weight: float, age_days: float, rows: list, category: str
    ) -> float:
        """Calculate lesson confidence with time decay and frequency boost.

        confidence = base_weight * recency_decay * frequency_boost
        recency_decay = exp(-age_days / 30)  (halves roughly every 20 days)
        frequency_boost = min(similar_count / 5, 2.0)
        """
        recency_decay = math.exp(-age_days / 30.0)
        similar_count = sum(1 for r in rows if r.get("stop_category") == category)
        frequency_boost = min(similar_count / 5.0, 2.0)
        return base_weight * recency_decay * frequency_boost

    def _mock_symbol_insights(self, symbol: str, lookback_days: int) -> dict:
        """In-memory fallback for testing."""
        return {
            "symbol": symbol,
            "total_lessons": 8,
            "lookback_days": lookback_days,
            "stop_categories": {
                "premature_sl": {"count": 3, "pct": 37.5},
                "volatility_spike": {"count": 2, "pct": 25.0},
                "wrong_setup": {"count": 2, "pct": 25.0},
                "trend_reversal": {"count": 1, "pct": 12.5},
            },
            "regime_breakdown": {
                "trending": {"count": 5, "pct": 62.5},
                "ranging": {"count": 3, "pct": 37.5},
            },
            "top_recommendations": [
                {"recommendation": "Widen SL by 0.5 ATR for EW entries in trending regime", "confidence": 0.85},
                {"recommendation": "Add volatility filter: skip SMC when ATR% > 3.5%", "confidence": 0.72},
            ],
            "avg_confidence": 0.68,
            "pattern_summary": {"ew_impulse": 4, "smc_ob": 3, "unknown": 1},
        }

    def _mock_performance(self) -> dict:
        """In-memory fallback for testing."""
        return {
            "total_lessons": 42,
            "lessons_last_7d": 8,
            "lessons_last_30d": 28,
            "learning_velocity": 0.93,
            "top_symbols": [
                {"symbol": "BTCUSDT", "lesson_count": 12},
                {"symbol": "ETHUSDT", "lesson_count": 8},
            ],
            "category_distribution": {
                "premature_sl": 15,
                "volatility_spike": 8,
                "wrong_setup": 3,
                "trend_reversal": 2,
            },
            "agent_accuracy": {
                "alpha_scout": {"total_votes": 30, "correct_votes": 18, "accuracy": 0.60},
                "technical_analyst": {"total_votes": 30, "correct_votes": 22, "accuracy": 0.73},
                "risk_sentinel": {"total_votes": 30, "correct_votes": 25, "accuracy": 0.83},
            },
            "analyzed_at": datetime.now(timezone.utc).isoformat(),
        }


learning_insights_service = LearningInsightsService()
