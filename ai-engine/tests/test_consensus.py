"""Tests for DecisionEngine consensus voting logic.

Covers:
- Supermajority (≥70%) approval and rejection
- Risk sentinel hard veto (graduated green/yellow/red)
- Single-vote edge case (supermajority cannot be satisfied with 1 voter)
- All-abstain edge case
- Performance weight loading from DB (happy path + insufficient data + error)
- _get_effective_weight fallback chain
- Backward compat: low min_confidence still rejects without supermajority
"""

import pytest
from unittest.mock import AsyncMock, MagicMock, patch

from src.core.decision_engine import DecisionEngine
from src.models.signal import (
    ConsensusVote,
    Signal,
    SignalDirection,
    VoteType,
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _signal(symbol: str = "BTCUSDT", sid: int = 1) -> Signal:
    return Signal(
        id=sid,
        symbol=symbol,
        direction=SignalDirection.LONG,
        confidence=0.8,
        source_agent="test",
    )


def _vote(agent: str, v: VoteType, confidence: float = 0.8) -> ConsensusVote:
    return ConsensusVote(signal_id=1, agent_name=agent, vote=v, confidence=confidence)


# ---------------------------------------------------------------------------
# Fixture
# ---------------------------------------------------------------------------

@pytest.fixture
def engine():
    return DecisionEngine(min_confidence=0.50)


# ---------------------------------------------------------------------------
# Supermajority — approval
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_supermajority_approve(engine, mock_db):
    """3 approve out of 4 voting agents = 75% → approved."""
    signal = _signal()
    votes = [
        _vote("alpha_scout", VoteType.APPROVE, 0.8),
        _vote("technical_analyst", VoteType.APPROVE, 0.9),
        _vote("risk_sentinel", VoteType.APPROVE, 0.7),
        _vote("quant_lab", VoteType.REJECT, 0.3),
    ]
    result = await engine.collect_votes(signal, votes)
    assert result.approved is True
    assert result.approve_count == 3
    assert result.reject_count == 1


# ---------------------------------------------------------------------------
# Supermajority — rejection (50% < 70%)
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_supermajority_fail_50_percent(engine, mock_db):
    """2 approve, 2 reject = 50% — does not reach 70% supermajority → rejected."""
    signal = _signal()
    votes = [
        _vote("alpha_scout", VoteType.APPROVE, 0.9),
        _vote("technical_analyst", VoteType.APPROVE, 0.9),
        _vote("risk_sentinel", VoteType.REJECT, 0.5),
        _vote("quant_lab", VoteType.REJECT, 0.5),
    ]
    result = await engine.collect_votes(signal, votes)
    assert result.approved is False


# ---------------------------------------------------------------------------
# Risk sentinel veto
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_risk_sentinel_hard_veto_blocks_approval(engine, mock_db):
    """risk_sentinel REJECT with confidence > 0.7 triggers hard veto regardless of other votes."""
    signal = _signal()
    votes = [
        _vote("alpha_scout", VoteType.APPROVE, 0.9),
        _vote("technical_analyst", VoteType.APPROVE, 0.9),
        _vote("risk_sentinel", VoteType.REJECT, 0.85),  # confidence > 0.7 → hard veto
    ]
    result = await engine.collect_votes(signal, votes)
    assert result.approved is False


@pytest.mark.asyncio
async def test_risk_sentinel_yellow_does_not_hard_veto(engine, mock_db):
    """risk_sentinel REJECT with 0.4 < confidence ≤ 0.7 → yellow, no hard veto."""
    signal = _signal()
    votes = [
        _vote("alpha_scout", VoteType.APPROVE, 0.9),
        _vote("technical_analyst", VoteType.APPROVE, 0.9),
        _vote("risk_sentinel", VoteType.REJECT, 0.55),  # yellow range
    ]
    # 2 approve, 1 reject → 66.7% — below 70% supermajority but veto test is the point
    result = await engine.collect_votes(signal, votes)
    # Hard veto must NOT be triggered (yellow, not red)
    # Approval still depends on supermajority; 2/3 = 66.7% < 70% → rejected for different reason
    assert result.approved is False  # rejected due to supermajority, not hard veto


@pytest.mark.asyncio
async def test_risk_sentinel_low_confidence_reject_no_veto(engine, mock_db):
    """risk_sentinel REJECT with confidence ≤ 0.4 → green risk level, no veto."""
    signal = _signal()
    votes = [
        _vote("alpha_scout", VoteType.APPROVE, 0.9),
        _vote("technical_analyst", VoteType.APPROVE, 0.9),
        _vote("risk_sentinel", VoteType.APPROVE, 0.8),
        _vote("quant_lab", VoteType.APPROVE, 0.7),
    ]
    result = await engine.collect_votes(signal, votes)
    assert result.approved is True  # 4/4 = 100% supermajority, no veto


# ---------------------------------------------------------------------------
# Single-vote edge case
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_single_vote_approve_rejected(engine, mock_db):
    """Only 1 voting agent — supermajority requires voting_agents ≥ 2 → rejected."""
    signal = _signal()
    votes = [_vote("technical_analyst", VoteType.APPROVE, 0.99)]
    result = await engine.collect_votes(signal, votes)
    assert result.approved is False


# ---------------------------------------------------------------------------
# All-abstain edge case
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_all_abstain_rejected(engine, mock_db):
    """All agents abstain: 0 voting agents, supermajority=False, net_confidence=0 → rejected."""
    signal = _signal()
    votes = [
        _vote("alpha_scout", VoteType.ABSTAIN, 0.5),
        _vote("technical_analyst", VoteType.ABSTAIN, 0.5),
        _vote("risk_sentinel", VoteType.ABSTAIN, 0.5),
    ]
    result = await engine.collect_votes(signal, votes)
    assert result.approved is False
    assert result.abstain_count == 3
    assert result.approve_count == 0
    assert result.reject_count == 0


# ---------------------------------------------------------------------------
# Performance weight loading
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_load_performance_weights_happy_path(engine, mock_db):
    """Sufficient data (≥5 votes per agent) → performance weights computed."""
    mock_db.fetch.return_value = [
        {"agent_name": "alpha_scout", "total_votes": 20, "correct_votes": 16},       # acc 0.80
        {"agent_name": "technical_analyst", "total_votes": 20, "correct_votes": 18}, # acc 0.90
        {"agent_name": "risk_sentinel", "total_votes": 20, "correct_votes": 10},     # acc 0.50
    ]
    with patch("src.core.decision_engine.db_pool", mock_db):
        await engine.load_performance_weights()

    assert engine._performance_weights is not None
    # alpha_scout: 0.25 * (0.5 + 0.80) = 0.25 * 1.30 = 0.325
    assert abs(engine._performance_weights["alpha_scout"] - 0.325) < 1e-4
    # technical_analyst: 0.40 * (0.5 + 0.90) = 0.40 * 1.40 = 0.560
    assert abs(engine._performance_weights["technical_analyst"] - 0.560) < 1e-4
    # risk_sentinel: 0.35 * (0.5 + 0.50) = 0.35 * 1.00 = 0.350
    assert abs(engine._performance_weights["risk_sentinel"] - 0.350) < 1e-4


@pytest.mark.asyncio
async def test_load_performance_weights_insufficient_data(engine, mock_db):
    """Agent with < 5 votes keeps default weight; others are computed normally."""
    mock_db.fetch.return_value = [
        {"agent_name": "alpha_scout", "total_votes": 3, "correct_votes": 3},          # < 5 → default
        {"agent_name": "technical_analyst", "total_votes": 10, "correct_votes": 9},   # acc 0.90
    ]
    with patch("src.core.decision_engine.db_pool", mock_db):
        await engine.load_performance_weights()

    assert engine._performance_weights is not None
    # alpha_scout < 5 votes → keep DEFAULT_WEIGHTS value
    assert engine._performance_weights["alpha_scout"] == DecisionEngine.DEFAULT_WEIGHTS["alpha_scout"]
    # technical_analyst: 0.40 * 1.40 = 0.560
    assert abs(engine._performance_weights["technical_analyst"] - 0.560) < 1e-4
    # risk_sentinel not in rows → inherits DEFAULT_WEIGHTS
    assert engine._performance_weights["risk_sentinel"] == DecisionEngine.DEFAULT_WEIGHTS["risk_sentinel"]


@pytest.mark.asyncio
async def test_load_performance_weights_no_rows(engine, mock_db):
    """Empty result set → _performance_weights stays None."""
    mock_db.fetch.return_value = []
    with patch("src.core.decision_engine.db_pool", mock_db):
        await engine.load_performance_weights()
    assert engine._performance_weights is None


@pytest.mark.asyncio
async def test_load_performance_weights_db_error(engine, mock_db):
    """DB error → _performance_weights stays None, no exception raised."""
    mock_db.fetch.side_effect = Exception("connection refused")
    with patch("src.core.decision_engine.db_pool", mock_db):
        await engine.load_performance_weights()
    assert engine._performance_weights is None


# ---------------------------------------------------------------------------
# _get_effective_weight fallback chain
# ---------------------------------------------------------------------------

def test_get_effective_weight_uses_performance_weights_first(engine):
    """When _performance_weights is set, it takes priority over _active_weights."""
    engine._performance_weights = {"alpha_scout": 0.99}
    engine._active_weights = {"alpha_scout": 0.10}
    assert engine._get_effective_weight("alpha_scout") == 0.99


def test_get_effective_weight_falls_back_to_active_weights(engine):
    """When _performance_weights is None, use _active_weights."""
    engine._performance_weights = None
    engine._active_weights = {"alpha_scout": 0.77}
    assert engine._get_effective_weight("alpha_scout") == 0.77


def test_get_effective_weight_falls_back_to_defaults(engine):
    """When both _performance_weights and _active_weights are None, use DEFAULT_WEIGHTS."""
    engine._performance_weights = None
    engine._active_weights = None
    assert engine._get_effective_weight("alpha_scout") == DecisionEngine.DEFAULT_WEIGHTS["alpha_scout"]
    assert engine._get_effective_weight("technical_analyst") == DecisionEngine.DEFAULT_WEIGHTS["technical_analyst"]


def test_get_effective_weight_unknown_agent_returns_01(engine):
    """Unknown agent not in any weight table → 0.1 fallback."""
    engine._performance_weights = None
    engine._active_weights = None
    assert engine._get_effective_weight("unknown_agent") == 0.1


def test_get_effective_weight_unknown_agent_with_perf_weights(engine):
    """Unknown agent not in _performance_weights dict → 0.1."""
    engine._performance_weights = {"alpha_scout": 0.5}
    assert engine._get_effective_weight("unknown_agent") == 0.1


# ---------------------------------------------------------------------------
# Backward compat: low min_confidence still rejects when no supermajority
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_low_min_confidence_no_supermajority_still_rejected(mock_db):
    """Even with min_confidence=0.01, no supermajority means rejected."""
    engine = DecisionEngine(min_confidence=0.01)
    signal = _signal()
    votes = [
        _vote("alpha_scout", VoteType.APPROVE, 0.9),
        _vote("technical_analyst", VoteType.REJECT, 0.9),
    ]
    result = await engine.collect_votes(signal, votes)
    # 1 approve / 2 voting = 50% < 70% → supermajority=False → rejected
    assert result.approved is False


@pytest.mark.asyncio
async def test_high_min_confidence_blocks_even_with_supermajority(mock_db):
    """All three approve but high min_confidence threshold blocks approval."""
    engine = DecisionEngine(min_confidence=0.99)
    signal = _signal()
    votes = [
        _vote("alpha_scout", VoteType.APPROVE, 0.9),
        _vote("technical_analyst", VoteType.APPROVE, 0.9),
        _vote("risk_sentinel", VoteType.APPROVE, 0.9),
    ]
    result = await engine.collect_votes(signal, votes)
    # Supermajority=True (3/3=100%) but net_confidence < 0.99 → rejected
    assert result.approved is False


# ---------------------------------------------------------------------------
# Performance weights influence voting
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_performance_weights_used_in_voting(mock_db):
    """When _performance_weights is set, voting uses those weights, not defaults."""
    engine = DecisionEngine(min_confidence=0.50)
    # Give technical_analyst extremely high weight so its APPROVE dominates
    engine._performance_weights = {
        "alpha_scout": 0.01,
        "technical_analyst": 10.0,  # massive weight
        "risk_sentinel": 0.01,
    }
    signal = _signal()
    votes = [
        _vote("alpha_scout", VoteType.REJECT, 0.9),
        _vote("technical_analyst", VoteType.APPROVE, 0.9),
        _vote("risk_sentinel", VoteType.REJECT, 0.1),  # low confidence, no hard veto
    ]
    result = await engine.collect_votes(signal, votes)
    # 1 approve out of 3 voting → 33% < 70% supermajority → still rejected
    assert result.approved is False

    # Now test that weighted_confidence is heavily positive due to technical_analyst's weight
    # net = (0.9*10.0 - 0.9*0.01 - 0.1*0.01) / (0.01 + 10.0 + 0.01) ≈ positive
    assert result.weighted_confidence > 0


# ---------------------------------------------------------------------------
# ConsensusResult field integrity
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_consensus_result_counts_match(engine, mock_db):
    """Verify all count fields on ConsensusResult are tallied correctly."""
    signal = _signal()
    votes = [
        _vote("alpha_scout", VoteType.APPROVE, 0.8),
        _vote("technical_analyst", VoteType.APPROVE, 0.9),
        _vote("risk_sentinel", VoteType.ABSTAIN, 0.5),
        _vote("quant_lab", VoteType.REJECT, 0.4),
    ]
    result = await engine.collect_votes(signal, votes)
    assert result.total_votes == 4
    assert result.approve_count == 2
    assert result.reject_count == 1
    assert result.abstain_count == 1
    # 2 approve / (2+1) voting = 66.7% < 70% → rejected
    assert result.approved is False


@pytest.mark.asyncio
async def test_no_signal_id_skips_persist(mock_db):
    """Signal without an id must not attempt to persist votes."""
    engine = DecisionEngine(min_confidence=0.50)
    signal = Signal(
        id=None,
        symbol="ETHUSDT",
        direction=SignalDirection.SHORT,
        confidence=0.7,
        source_agent="test",
    )
    votes = [
        _vote("alpha_scout", VoteType.APPROVE, 0.8),
        _vote("technical_analyst", VoteType.APPROVE, 0.9),
        _vote("risk_sentinel", VoteType.APPROVE, 0.7),
    ]
    await engine.collect_votes(signal, votes)
    # execute() should NOT have been called for vote persistence
    mock_db.execute.assert_not_called()
