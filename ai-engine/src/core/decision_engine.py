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
        "alpha_scout": 0.20,
        "technical_analyst": 0.35,
        "risk_sentinel": 0.30,
        "orchestrator": 0.15,
    }

    # Kept for backward compat — alias to DEFAULT_WEIGHTS
    AGENT_WEIGHTS = DEFAULT_WEIGHTS

    def __init__(self, min_confidence: float = 0.50):
        self.min_confidence = min_confidence
        self._active_weights: dict[str, float] | None = None

    @property
    def active_weights(self) -> dict[str, float]:
        """Return DB-loaded weights if available, otherwise defaults."""
        return self._active_weights or self.DEFAULT_WEIGHTS

    async def load_weights_from_db(self):
        """Load agent weights from ualgo_agent_weights table."""
        try:
            rows = await db_pool.fetch(
                "SELECT agent_name, weight FROM ualgo_agent_weights"
            )
            if rows:
                self._active_weights = {r["agent_name"]: float(r["weight"]) for r in rows}
                logger.info("Loaded agent weights from DB: %s", self._active_weights)
            else:
                self._active_weights = None
                logger.info("No agent weights in DB, using defaults")
        except Exception as e:
            logger.warning("Failed to load agent weights from DB: %s", e)
            self._active_weights = None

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
        approve_count = sum(1 for v in votes if v.vote == VoteType.APPROVE)
        reject_count = sum(1 for v in votes if v.vote == VoteType.REJECT)
        abstain_count = sum(1 for v in votes if v.vote == VoteType.ABSTAIN)

        # Weighted confidence: only APPROVE votes contribute to the score.
        # REJECT votes influence outcome via count comparison, not by
        # dragging down the weighted average with inverted scores.
        weighted_sum = 0.0
        weight_total = 0.0
        for vote in votes:
            if vote.vote != VoteType.APPROVE:
                continue
            w = self.active_weights.get(vote.agent_name, 0.1)
            weighted_sum += vote.confidence * w
            weight_total += w

        weighted_confidence = weighted_sum / weight_total if weight_total > 0 else 0.0

        # Risk sentinel hard veto: only on critical risk (confidence > 0.85,
        # i.e. risk_score > 0.85 — kill switch level events)
        risk_vote = next((v for v in votes if v.agent_name == "risk_sentinel"), None)
        risk_veto = risk_vote and risk_vote.vote == VoteType.REJECT and risk_vote.confidence > 0.85

        # Approve when confidence meets threshold and approvals >= rejections.
        # Ties (e.g. 1 approve, 1 reject, 1 abstain) are resolved by weighted confidence.
        approved = (
            weighted_confidence >= self.min_confidence
            and approve_count >= reject_count
            and not risk_veto
        )

        result = ConsensusResult(
            signal_id=signal.id or 0,
            approved=approved,
            total_votes=len(votes),
            approve_count=approve_count,
            reject_count=reject_count,
            abstain_count=abstain_count,
            weighted_confidence=round(weighted_confidence, 4),
            votes=votes,
        )

        # Persist votes to database
        if signal.id:
            await self._persist_votes(signal.id, votes)

        logger.info(
            f"Consensus for {signal.symbol}: "
            f"{'APPROVED' if approved else 'REJECTED'} "
            f"(confidence={weighted_confidence:.2%}, veto={risk_veto})"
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
                    "confidence": result.weighted_confidence,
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
