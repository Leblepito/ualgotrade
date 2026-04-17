"""DecisionEngine — Consensus voting and final signal approval."""

import json
import logging

from src.config import settings
from src.core.message_bus import TOPIC_SIGNAL_APPROVED, message_bus
from src.models.signal import ConsensusResult, ConsensusVote, Signal, VoteType
from src.services.db import db_pool

logger = logging.getLogger(__name__)


class DecisionEngine:
    """Manages consensus voting among agents for signal approval."""

    # Default (fallback) weights — used when DB has no overrides
    DEFAULT_WEIGHTS = {
        "alpha_scout": 0.25,
        "technical_analyst": 0.40,
        "risk_sentinel": 0.35,
    }

    # Kept for backward compat — alias to DEFAULT_WEIGHTS
    AGENT_WEIGHTS = DEFAULT_WEIGHTS

    def __init__(self, min_confidence: float = 0.50):
        self.min_confidence = min_confidence
        self._active_weights: dict[str, float] | None = None
        self._performance_weights: dict[str, float] | None = None

    @property
    def active_weights(self) -> dict[str, float]:
        """Return DB-loaded weights if available, otherwise defaults."""
        return self._active_weights or self.DEFAULT_WEIGHTS

    async def load_weights_from_db(self):
        """Load agent weights from ualgo_swarm_config (preferred) or ualgo_agent_weights (fallback)."""
        try:
            import json
            row = await db_pool.fetchrow("SELECT value FROM ualgo_swarm_config WHERE key = 'agent_weights'")
            if row:
                self._active_weights = json.loads(row["value"]) if isinstance(row["value"], str) else row["value"]
                logger.info("Loaded agent weights from swarm_config: %s", self._active_weights)
                return
            # Fallback to legacy table
            rows = await db_pool.fetch("SELECT agent_name, weight FROM ualgo_agent_weights")
            if rows:
                self._active_weights = {r["agent_name"]: float(r["weight"]) for r in rows}
                logger.info("Loaded agent weights from ualgo_agent_weights: %s", self._active_weights)
            else:
                self._active_weights = None
                logger.info("No agent weights in DB, using defaults")
        except Exception as e:
            logger.warning("Failed to load agent weights from DB: %s", e)
            self._active_weights = None

    def _get_effective_weight(self, agent_name: str) -> float:
        """Return the most specific weight available for an agent.

        Priority: performance-adjusted weights > DB-loaded weights > defaults.
        Falls back to 0.1 for unknown agents at every level.
        """
        if self._performance_weights:
            return self._performance_weights.get(agent_name, 0.1)
        return self.active_weights.get(agent_name, 0.1)

    async def load_performance_weights(self):
        """Adjust agent weights based on 30-day vote accuracy.

        For each agent, accuracy = (correct approvals + correct rejections) / total votes.
        A signal is "correct" when its outcome matches the vote direction:
          - vote=APPROVE and signal outcome='won'  → correct approval
          - vote=REJECT  and signal outcome='lost' → correct rejection

        Adjusted weight = default_weight * (0.5 + accuracy), clamped to [0.5x, 1.5x].
        Stores results in ``_performance_weights``.  Falls back gracefully on error or
        when fewer than 5 votes exist for an agent (insufficient data).
        """
        try:
            rows = await db_pool.fetch(
                """
                SELECT
                    cv.agent_name,
                    COUNT(*) AS total_votes,
                    COUNT(*) FILTER (
                        WHERE (cv.vote = 'approve' AND s.outcome = 'won')
                           OR (cv.vote = 'reject'  AND s.outcome = 'lost')
                    ) AS correct_votes
                FROM ualgo_consensus_vote cv
                JOIN ualgo_signal s ON s.id = cv.signal_id
                WHERE cv.created_at >= NOW() - INTERVAL '30 days'
                  AND s.outcome IS NOT NULL
                GROUP BY cv.agent_name
                """
            )
            if not rows:
                logger.info("No performance data for last 30 days — skipping performance weight adjustment")
                self._performance_weights = None
                return

            adjusted: dict[str, float] = {}
            base_weights = self._active_weights or self.DEFAULT_WEIGHTS

            for row in rows:
                agent = row["agent_name"]
                total = int(row["total_votes"])
                correct = int(row["correct_votes"])

                if total < 5:
                    # Not enough data for this agent — keep default
                    adjusted[agent] = base_weights.get(agent, 0.1)
                    continue

                accuracy = min(correct / total, 1.0)  # clamp to valid range
                default_w = base_weights.get(agent, 0.1)
                min_w = default_w * 0.5
                max_w = default_w * 1.5
                adjusted[agent] = round(max(min_w, min(max_w, default_w * (0.5 + accuracy))), 6)

            # Agents not in the result set inherit base weights
            for agent, w in base_weights.items():
                if agent not in adjusted:
                    adjusted[agent] = w

            self._performance_weights = adjusted
            logger.info("Loaded performance-adjusted weights: %s", self._performance_weights)

        except Exception as e:
            logger.warning("Failed to load performance weights: %s", e)
            self._performance_weights = None

    async def update_weight(self, agent_name: str, weight: float):
        """Update a single agent's weight in the DB and local cache."""
        await db_pool.execute(
            """INSERT INTO ualgo_agent_weights (agent_name, weight)
               VALUES ($1, $2)
               ON CONFLICT (agent_name) DO UPDATE SET weight = $2, updated_at = NOW()""",
            agent_name, weight,
        )
        if self._active_weights is None:
            self._active_weights = dict(self.DEFAULT_WEIGHTS)
        self._active_weights[agent_name] = weight
        logger.info("Updated weight for %s to %.4f", agent_name, weight)

    async def collect_votes(self, signal: Signal, votes: list[ConsensusVote]) -> ConsensusResult:
        """Process votes and determine if a signal is approved."""
        approve_count = 0
        reject_count = 0
        abstain_count = 0

        weighted_approve = 0.0
        weighted_reject = 0.0
        total_weight = 0.0

        for vote in votes:
            # SECURITY: Clamp confidence to [0, 1] — prevents vote manipulation
            if not isinstance(vote.confidence, (int, float)) or not (0.0 <= vote.confidence <= 1.0):
                logger.warning(
                    "Invalid confidence from %s: %s — clamping to [0, 1]",
                    vote.agent_name, vote.confidence,
                )
                vote.confidence = max(0.0, min(1.0, float(vote.confidence or 0)))

            w = self._get_effective_weight(vote.agent_name)
            total_weight += w
            if vote.vote == VoteType.APPROVE:
                weighted_approve += vote.confidence * w
                approve_count += 1
            elif vote.vote == VoteType.REJECT:
                weighted_reject += vote.confidence * w
                reject_count += 1
            else:
                abstain_count += 1

        net_confidence = (weighted_approve - weighted_reject) / total_weight if total_weight > 0 else 0.0

        # Graduated risk veto: green/yellow/red based on risk sentinel confidence
        risk_vote = next((v for v in votes if v.agent_name == "risk_sentinel"), None)
        risk_level = "green"
        if risk_vote and risk_vote.vote == VoteType.REJECT:
            if risk_vote.confidence > 0.7:
                risk_level = "red"
            elif risk_vote.confidence > 0.4:
                risk_level = "yellow"
        hard_veto = risk_level == "red"

        # Supermajority check: require ≥70% among non-abstaining agents.
        # A single-voter signal cannot satisfy supermajority (voting_agents must be ≥2).
        voting_agents = approve_count + reject_count
        supermajority = (approve_count / voting_agents >= 0.70) if voting_agents >= 2 else False

        # Combined: weighted confidence meets threshold AND supermajority AND no hard veto
        approved = (
            net_confidence >= self.min_confidence
            and supermajority
            and not hard_veto
        )

        result = ConsensusResult(
            signal_id=signal.id or 0,
            approved=approved,
            total_votes=len(votes),
            approve_count=approve_count,
            reject_count=reject_count,
            abstain_count=abstain_count,
            weighted_confidence=round(net_confidence, 4),
            votes=votes,
        )

        # Persist votes to database
        if signal.id:
            await self._persist_votes(signal.id, votes)

        logger.info(
            f"Consensus for {signal.symbol}: "
            f"{'APPROVED' if approved else 'REJECTED'} "
            f"(net_confidence={net_confidence:.2%}, risk_level={risk_level}, hard_veto={hard_veto})"
        )

        # Emit signal.approved event for the Trade Execution Pipeline
        if approved and signal.id:
            await message_bus.broadcast(
                sender="decision_engine",
                topic=TOPIC_SIGNAL_APPROVED,
                payload={
                    "signal_id": signal.id,
                    "symbol": signal.symbol,
                    "direction": signal.direction,
                    "entry_price": signal.entry_price,
                    "stop_loss": signal.stop_loss,
                    "take_profit": signal.take_profit,
                    "confidence": round(net_confidence, 4),
                },
            )

        return result

    async def _persist_votes(self, signal_id: int, votes: list[ConsensusVote]):
        """Store votes in the database using a batch insert."""
        if not votes:
            return
        # Build parameterized VALUES clause for batch insert
        value_parts = []
        params: list = []
        for i, vote in enumerate(votes):
            base = i * 5
            value_parts.append(
                f"(${base+1}, ${base+2}, ${base+3}, ${base+4}, ${base+5}::jsonb)"
            )
            params.extend([
                signal_id,
                vote.agent_name,
                vote.vote.value,
                vote.confidence,
                json.dumps(vote.reasoning),
            ])
        query = (
            "INSERT INTO ualgo_consensus_vote "
            "(signal_id, agent_name, vote, confidence, reasoning) VALUES "
            + ", ".join(value_parts)
        )
        await db_pool.execute(query, *params)


decision_engine = DecisionEngine()
