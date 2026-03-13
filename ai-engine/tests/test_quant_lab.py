"""Tests for QuantLabAgent — optimization + signal outcome learning."""

import pytest
from unittest.mock import AsyncMock, patch, MagicMock

from src.core.message_bus import AgentMessage, TOPIC_SIGNAL_OUTCOME


@pytest.fixture
def quant_lab_agent():
    """Create a fresh QuantLabAgent with mocked memory."""
    with patch("src.agents.quant_lab.message_bus") as mock_bus:
        # Import inside the patch context so the module-level singleton
        # and QuantLabAgent.__init__ both see the mocked message_bus.
        import importlib
        import src.agents.quant_lab as ql_module
        importlib.reload(ql_module)
        agent = ql_module.QuantLabAgent()
        agent.memory = MagicMock()
        agent.memory.store_learning = AsyncMock()
        yield agent


def _outcome_msg(signal_id=1, symbol="BTCUSDT", outcome="won", pnl=50.0):
    return AgentMessage(
        sender="trade_feedback",
        topic=TOPIC_SIGNAL_OUTCOME,
        payload={
            "signal_id": signal_id,
            "symbol": symbol,
            "outcome": outcome,
            "realized_pnl": pnl,
        },
    )


@pytest.mark.asyncio
async def test_on_signal_outcome_stores_in_buffer(quant_lab_agent):
    assert len(quant_lab_agent._recent_outcomes) == 0
    await quant_lab_agent._on_signal_outcome(_outcome_msg())
    assert len(quant_lab_agent._recent_outcomes) == 1
    assert quant_lab_agent._recent_outcomes[0]["outcome"] == "won"


@pytest.mark.asyncio
async def test_on_signal_outcome_caps_at_200(quant_lab_agent):
    for i in range(210):
        await quant_lab_agent._on_signal_outcome(_outcome_msg(signal_id=i))
    assert len(quant_lab_agent._recent_outcomes) == 200


@pytest.mark.asyncio
async def test_analyze_agent_accuracy_uses_realized_pnl(quant_lab_agent, mock_db):
    mock_db.fetch.return_value = [
        {"agent_name": "alpha_scout", "vote": "approve", "confidence": 0.8, "status": "won"},
        {"agent_name": "alpha_scout", "vote": "approve", "confidence": 0.7, "status": "lost"},
    ]
    with patch("src.agents.quant_lab.db_pool", mock_db):
        result = await quant_lab_agent._analyze_agent_accuracy(lookback_days=7)
    assert result["alpha_scout"]["accuracy"] == 0.5


@pytest.mark.asyncio
async def test_run_optimization_returns_all_fields(quant_lab_agent, mock_db):
    mock_db.fetch.return_value = []
    mock_db.fetchval.return_value = 0
    with patch("src.agents.quant_lab.db_pool", mock_db):
        result = await quant_lab_agent.run_optimization()
    assert "performance" in result
    assert "agent_accuracy" in result
    assert "recommendations" in result
    assert "regime" in result
