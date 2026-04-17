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
        {"agent_name": "alpha_scout", "vote": "approve", "confidence": 0.8, "outcome": "won"},
        {"agent_name": "alpha_scout", "vote": "approve", "confidence": 0.7, "outcome": "lost"},
    ]
    with patch("src.agents.quant_lab.db_pool", mock_db):
        result = await quant_lab_agent._analyze_agent_accuracy(lookback_days=7)
    assert result["alpha_scout"]["accuracy"] == 0.5


@pytest.mark.asyncio
async def test_compute_performance_sortino_ratio(quant_lab_agent, mock_db):
    """Sortino ratio should only penalize downside (negative PnL) volatility."""
    mock_db.fetch.return_value = [
        {"unrealized_pnl": 100, "current_price": 1, "entry_price": 1, "side": "LONG",
         "quantity": 1, "opened_at": None, "closed_at": None},
        {"unrealized_pnl": -50, "current_price": 1, "entry_price": 1, "side": "LONG",
         "quantity": 1, "opened_at": None, "closed_at": None},
        {"unrealized_pnl": 80, "current_price": 1, "entry_price": 1, "side": "LONG",
         "quantity": 1, "opened_at": None, "closed_at": None},
        {"unrealized_pnl": -20, "current_price": 1, "entry_price": 1, "side": "SHORT",
         "quantity": 1, "opened_at": None, "closed_at": None},
        {"unrealized_pnl": 60, "current_price": 1, "entry_price": 1, "side": "LONG",
         "quantity": 1, "opened_at": None, "closed_at": None},
    ]
    with patch("src.agents.quant_lab.db_pool", mock_db):
        result = await quant_lab_agent._compute_performance("default", 30)
    assert result["sortino_ratio"] is not None
    assert result["sortino_ratio"] > 0
    # Sortino should be higher than Sharpe when wins outweigh losses
    assert result["sharpe_ratio"] is not None
    assert result["sortino_ratio"] > result["sharpe_ratio"]


@pytest.mark.asyncio
async def test_compute_performance_sortino_none_when_no_losses(quant_lab_agent, mock_db):
    """Sortino should be None when there are no negative PnLs (no downside)."""
    mock_db.fetch.return_value = [
        {"unrealized_pnl": 100, "current_price": 1, "entry_price": 1, "side": "LONG",
         "quantity": 1, "opened_at": None, "closed_at": None},
        {"unrealized_pnl": 50, "current_price": 1, "entry_price": 1, "side": "LONG",
         "quantity": 1, "opened_at": None, "closed_at": None},
    ]
    with patch("src.agents.quant_lab.db_pool", mock_db):
        result = await quant_lab_agent._compute_performance("default", 30)
    assert result["sortino_ratio"] is None


@pytest.mark.asyncio
async def test_create_snapshot_includes_sortino_and_daily_pnl(quant_lab_agent, mock_db):
    """Snapshot INSERT should include sortino_ratio and daily_pnl columns."""
    mock_db.fetchval.side_effect = [10000, 2, 150.0]  # total_value, open_count, daily_pnl
    performance = {
        "total_pnl": 500.0,
        "win_rate": 0.6,
        "sharpe_ratio": 1.2,
        "sortino_ratio": 1.8,
        "max_drawdown": -0.03,
    }
    with patch("src.agents.quant_lab.db_pool", mock_db):
        await quant_lab_agent._create_snapshot(performance)
    # Verify execute was called with sortino_ratio and daily_pnl
    call_args = mock_db.execute.call_args
    assert call_args is not None
    args = call_args[0]
    assert "sortino_ratio" in args[0]
    assert "daily_pnl" in args[0]
    # sortino_ratio is arg index 8 (1-based $8), daily_pnl is $9
    assert args[8] == 1.8   # sortino_ratio
    assert args[9] == 150.0  # daily_pnl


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
