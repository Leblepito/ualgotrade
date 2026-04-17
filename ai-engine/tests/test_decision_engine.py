"""Tests for DecisionEngine — consensus voting + dynamic weights."""

import pytest
from unittest.mock import AsyncMock, patch, MagicMock

from src.core.decision_engine import DecisionEngine
from src.models.signal import Signal, ConsensusVote, VoteType


@pytest.fixture
def engine():
    return DecisionEngine(min_confidence=0.50)


@pytest.fixture
def sample_signal():
    return Signal(
        id=1,
        symbol="BTCUSDT",
        direction="LONG",
        confidence=0.7,
        source_agent="orchestrator",
    )


def _vote(agent, vote_type, confidence=0.7):
    return ConsensusVote(
        signal_id=1,
        agent_name=agent,
        vote=vote_type,
        confidence=confidence,
        reasoning={"test": True},
    )


def test_active_weights_returns_defaults(engine):
    assert engine._active_weights is None
    assert engine.active_weights == engine.DEFAULT_WEIGHTS


def test_active_weights_returns_db_weights(engine):
    engine._active_weights = {"alpha_scout": 0.5, "technical_analyst": 0.5}
    assert engine.active_weights == {"alpha_scout": 0.5, "technical_analyst": 0.5}


@pytest.mark.asyncio
async def test_load_weights_empty_db(engine, mock_db):
    mock_db.fetch.return_value = []
    with patch("src.core.decision_engine.db_pool", mock_db):
        await engine.load_weights_from_db()
    assert engine._active_weights is None


@pytest.mark.asyncio
async def test_update_weight_persists(engine, mock_db):
    with patch("src.core.decision_engine.db_pool", mock_db):
        await engine.update_weight("alpha_scout", 0.30)
    mock_db.execute.assert_called_once()
    call_args = mock_db.execute.call_args[0]
    assert "ualgo_agent_weights" in call_args[0]
    assert call_args[1] == "alpha_scout"
    assert call_args[2] == 0.30


@pytest.mark.asyncio
async def test_update_weight_updates_cache(engine, mock_db):
    with patch("src.core.decision_engine.db_pool", mock_db):
        await engine.update_weight("alpha_scout", 0.40)
    assert engine._active_weights["alpha_scout"] == 0.40


@pytest.mark.asyncio
async def test_consensus_approve(engine, mock_db, sample_signal):
    votes = [
        _vote("technical_analyst", VoteType.APPROVE, 0.80),
        _vote("alpha_scout", VoteType.APPROVE, 0.70),
        _vote("risk_sentinel", VoteType.APPROVE, 0.60),
    ]
    with patch("src.core.decision_engine.db_pool", mock_db):
        result = await engine.collect_votes(sample_signal, votes)
    assert result.approved is True
    assert result.approve_count == 3
    assert result.reject_count == 0


@pytest.mark.asyncio
async def test_consensus_risk_veto(engine, mock_db, sample_signal):
    votes = [
        _vote("technical_analyst", VoteType.APPROVE, 0.80),
        _vote("alpha_scout", VoteType.APPROVE, 0.70),
        _vote("risk_sentinel", VoteType.REJECT, 0.90),  # veto: > 0.85
    ]
    with patch("src.core.decision_engine.db_pool", mock_db):
        result = await engine.collect_votes(sample_signal, votes)
    assert result.approved is False
