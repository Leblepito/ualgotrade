"""Agent Performance Metrics Service — tracks signal accuracy and agent quality.

Queries ualgo_signal and ualgo_consensus_vote tables for hit rates,
confidence calibration, and per-agent performance breakdowns.
"""

import logging
from datetime import datetime, timezone, timedelta

from src.services.db import db_pool

logger = logging.getLogger(__name__)


class AgentPerformanceService:
    """Calculates and serves agent performance metrics."""

    async def get_overall_metrics(self) -> dict:
        """Get aggregate performance metrics across all agents.

        Returns:
            dict with: total_signals, hit_rate, avg_confidence, best_agent,
            signals_last_7d, signals_last_30d, direction_split, status_breakdown
        """
        if db_pool.is_in_memory:
            return self._mock_overall()

        d7 = datetime.now(timezone.utc) - timedelta(days=7)
        d30 = datetime.now(timezone.utc) - timedelta(days=30)

        # Total signals
        total = await db_pool.fetchval("SELECT COUNT(*) FROM ualgo_signal") or 0
        last_7d = await db_pool.fetchval(
            "SELECT COUNT(*) FROM ualgo_signal WHERE created_at >= $1", d7
        ) or 0
        last_30d = await db_pool.fetchval(
            "SELECT COUNT(*) FROM ualgo_signal WHERE created_at >= $1", d30
        ) or 0

        # Hit rate (signals with outcome='won')
        won = await db_pool.fetchval(
            "SELECT COUNT(*) FROM ualgo_signal WHERE outcome = 'won' AND created_at >= $1", d30
        ) or 0
        resolved = await db_pool.fetchval(
            "SELECT COUNT(*) FROM ualgo_signal WHERE outcome IS NOT NULL AND created_at >= $1", d30
        ) or 0
        hit_rate = won / resolved if resolved > 0 else 0.0

        # Average confidence
        avg_conf = await db_pool.fetchval(
            "SELECT AVG(confidence) FROM ualgo_signal WHERE created_at >= $1", d30
        ) or 0.0

        # Best agent (highest accuracy in last 30 days)
        best_agent = await self._find_best_agent(d30)

        # Direction split
        long_count = await db_pool.fetchval(
            "SELECT COUNT(*) FROM ualgo_signal WHERE direction = 'LONG' AND created_at >= $1", d30
        ) or 0
        short_count = await db_pool.fetchval(
            "SELECT COUNT(*) FROM ualgo_signal WHERE direction = 'SHORT' AND created_at >= $1", d30
        ) or 0

        # Status breakdown
        status_rows = await db_pool.fetch(
            """SELECT status, COUNT(*) as cnt FROM ualgo_signal
               WHERE created_at >= $1 GROUP BY status""",
            d30,
        )
        status_breakdown = {r["status"]: r["cnt"] for r in status_rows}

        return {
            "total_signals": total,
            "signals_last_7d": last_7d,
            "signals_last_30d": last_30d,
            "hit_rate": round(hit_rate, 4),
            "avg_confidence": round(float(avg_conf), 4),
            "best_agent": best_agent,
            "direction_split": {"LONG": long_count, "SHORT": short_count},
            "status_breakdown": status_breakdown,
            "analyzed_at": datetime.now(timezone.utc).isoformat(),
        }

    async def get_agent_metrics(self, agent_name: str, lookback_days: int = 30) -> dict:
        """Get detailed performance metrics for a specific agent.

        Returns:
            dict with: agent_name, total_votes, win_rate, avg_confidence,
            correct_votes, accuracy, approved_wins, approved_losses, vote_distribution
        """
        if db_pool.is_in_memory:
            return self._mock_agent(agent_name, lookback_days)

        cutoff = datetime.now(timezone.utc) - timedelta(days=lookback_days)

        # Get vote accuracy
        row = await db_pool.fetchrow(
            """SELECT
                COUNT(*) as total_votes,
                SUM(CASE
                    WHEN (v.vote = 'approve' AND s.outcome = 'won')
                      OR (v.vote = 'reject' AND s.outcome = 'lost')
                    THEN 1 ELSE 0
                END) as correct_votes,
                AVG(v.confidence) as avg_confidence
               FROM ualgo_consensus_vote v
               JOIN ualgo_signal s ON v.signal_id = s.id
               WHERE v.agent_name = $1
                 AND s.created_at >= $2
                 AND s.outcome IS NOT NULL""",
            agent_name,
            cutoff,
        )

        if not row or row["total_votes"] == 0:
            return {
                "agent_name": agent_name,
                "total_votes": 0,
                "error": "No data for this agent in the lookback period",
            }

        total = int(row["total_votes"])
        correct = int(row["correct_votes"] or 0)
        accuracy = correct / total if total > 0 else 0.0
        avg_conf = float(row["avg_confidence"] or 0)

        # Signals this agent approved that resulted in trades
        approved_signals = await db_pool.fetch(
            """SELECT s.outcome, s.confidence
               FROM ualgo_consensus_vote v
               JOIN ualgo_signal s ON v.signal_id = s.id
               WHERE v.agent_name = $1
                 AND v.vote = 'approve'
                 AND s.outcome IS NOT NULL
                 AND s.created_at >= $2""",
            agent_name,
            cutoff,
        )

        wins = sum(1 for s in approved_signals if s["outcome"] == "won")
        losses = sum(1 for s in approved_signals if s["outcome"] == "lost")
        win_rate = wins / (wins + losses) if (wins + losses) > 0 else 0.0

        # Vote distribution
        vote_dist_rows = await db_pool.fetch(
            """SELECT vote, COUNT(*) as cnt
               FROM ualgo_consensus_vote
               WHERE agent_name = $1 AND created_at >= $2
               GROUP BY vote""",
            agent_name,
            cutoff,
        )
        vote_distribution = {r["vote"]: r["cnt"] for r in vote_dist_rows}

        return {
            "agent_name": agent_name,
            "lookback_days": lookback_days,
            "total_votes": total,
            "correct_votes": correct,
            "accuracy": round(accuracy, 4),
            "win_rate": round(win_rate, 4),
            "avg_confidence": round(avg_conf, 4),
            "approved_wins": wins,
            "approved_losses": losses,
            "vote_distribution": vote_distribution,
            "analyzed_at": datetime.now(timezone.utc).isoformat(),
        }

    async def _find_best_agent(self, since: datetime) -> dict | None:
        """Find the agent with highest accuracy in the period."""
        try:
            rows = await db_pool.fetch(
                """SELECT v.agent_name,
                          COUNT(*) as total,
                          SUM(CASE
                              WHEN (v.vote = 'approve' AND s.outcome = 'won')
                                OR (v.vote = 'reject' AND s.outcome = 'lost')
                              THEN 1 ELSE 0
                          END) as correct
                   FROM ualgo_consensus_vote v
                   JOIN ualgo_signal s ON v.signal_id = s.id
                   WHERE s.created_at >= $1 AND s.outcome IS NOT NULL
                   GROUP BY v.agent_name
                   HAVING COUNT(*) >= 5""",
                since,
            )
            if not rows:
                return None
            best = max(rows, key=lambda r: r["correct"] / r["total"] if r["total"] > 0 else 0)
            return {
                "name": best["agent_name"],
                "accuracy": round(best["correct"] / best["total"], 4) if best["total"] > 0 else 0,
                "total_votes": best["total"],
            }
        except Exception as e:
            logger.warning("Best agent query failed: %s", e)
            return None

    def _mock_overall(self) -> dict:
        return {
            "total_signals": 150,
            "signals_last_7d": 25,
            "signals_last_30d": 80,
            "hit_rate": 0.62,
            "avg_confidence": 0.71,
            "best_agent": {"name": "technical_analyst", "accuracy": 0.78, "total_votes": 45},
            "direction_split": {"LONG": 48, "SHORT": 32},
            "status_breakdown": {"approved": 40, "rejected": 25, "executed": 10, "pending": 5},
            "analyzed_at": datetime.now(timezone.utc).isoformat(),
        }

    def _mock_agent(self, agent_name: str, lookback_days: int) -> dict:
        return {
            "agent_name": agent_name,
            "lookback_days": lookback_days,
            "total_votes": 45,
            "correct_votes": 33,
            "accuracy": 0.73,
            "win_rate": 0.65,
            "avg_confidence": 0.72,
            "approved_wins": 20,
            "approved_losses": 11,
            "vote_distribution": {"approve": 30, "reject": 10, "abstain": 5},
            "analyzed_at": datetime.now(timezone.utc).isoformat(),
        }


agent_performance_service = AgentPerformanceService()
