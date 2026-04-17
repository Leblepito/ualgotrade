"""Tests for the round-based collaborative pipeline engine."""
import asyncio
import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from src.core.pipeline import AgentAnalysis, RoundContext, RoundPipeline


def make_mock_agent(name: str, direction: str = "LONG", confidence: float = 0.7):
    """Create a mock agent with analyze and revise methods."""
    agent = MagicMock()
    agent.analyze = AsyncMock(return_value={
        "direction": direction,
        "confidence": confidence,
        "key_levels": {"entry": 50000.0, "sl": 49000.0, "tp1": 52000.0},
        "reasoning": {"mock": True},
    })
    agent.revise = AsyncMock(side_effect=lambda own_r1, context: AgentAnalysis(
        agent_name=name,
        direction=own_r1.direction,
        confidence=min(1.0, own_r1.confidence * 1.05),
        key_levels=own_r1.key_levels,
        reasoning={**own_r1.reasoning, "r2_revised": True},
    ))
    return agent


@pytest.mark.asyncio
async def test_round_pipeline_basic():
    """Pipeline should return R2 context with all agents present."""
    agents = {
        "technical_analyst": make_mock_agent("technical_analyst", "LONG", 0.65),
        "alpha_scout": make_mock_agent("alpha_scout", "LONG", 0.55),
        "risk_sentinel": make_mock_agent("risk_sentinel", "LONG", 0.60),
    }

    with patch("src.core.pipeline.db_pool") as mock_db:
        mock_db.execute = AsyncMock()
        pipeline = RoundPipeline(agents)
        result = await pipeline.execute("BTCUSDT", "1h")

    assert isinstance(result, RoundContext)
    assert result.symbol == "BTCUSDT"
    assert result.timeframe == "1h"
    assert "technical_analyst" in result.analyses
    assert "alpha_scout" in result.analyses
    assert "risk_sentinel" in result.analyses


@pytest.mark.asyncio
async def test_round_pipeline_r2_revision():
    """R2 analyses should have r2_revised flag set in reasoning."""
    agents = {
        "technical_analyst": make_mock_agent("technical_analyst", "LONG", 0.65),
        "alpha_scout": make_mock_agent("alpha_scout", "LONG", 0.55),
    }

    with patch("src.core.pipeline.db_pool") as mock_db:
        mock_db.execute = AsyncMock()
        pipeline = RoundPipeline(agents)
        result = await pipeline.execute("ETHUSDT", "1h")

    for name, analysis in result.analyses.items():
        assert isinstance(analysis, AgentAnalysis)
        assert analysis.reasoning.get("r2_revised") is True


@pytest.mark.asyncio
async def test_round_pipeline_agent_timeout_fallback():
    """Agent timeout in R1 should produce NEUTRAL with confidence=0.0."""
    slow_agent = MagicMock()
    slow_agent.analyze = AsyncMock(side_effect=asyncio.TimeoutError())
    agents = {
        "slow_agent": slow_agent,
        "fast_agent": make_mock_agent("fast_agent", "SHORT", 0.70),
    }

    with patch("src.core.pipeline.db_pool") as mock_db:
        mock_db.execute = AsyncMock()
        pipeline = RoundPipeline(agents)
        # Shorten timeout for test speed
        pipeline.timeouts["round_1"] = 0.01
        result = await pipeline.execute("BTCUSDT", "1h")

    assert result.analyses["slow_agent"].direction == "NEUTRAL"
    assert result.analyses["slow_agent"].confidence == 0.0


@pytest.mark.asyncio
async def test_agent_analysis_dataclass():
    """AgentAnalysis dataclass should be constructable and serializable."""
    from dataclasses import asdict
    analysis = AgentAnalysis(
        agent_name="test",
        direction="LONG",
        confidence=0.75,
        key_levels={"entry": 100.0},
        reasoning={"reason": "test"},
    )
    d = asdict(analysis)
    assert d["agent_name"] == "test"
    assert d["direction"] == "LONG"
    assert d["confidence"] == 0.75
