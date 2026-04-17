"""Tests for TradeExecutionService — signal → order → position flow."""
import pytest
from unittest.mock import AsyncMock, MagicMock, patch

from src.core.message_bus import AgentMessage, TOPIC_SIGNAL_APPROVED


def _make_signal_msg(
    symbol="BTCUSDT", direction="LONG", entry_price=65000.0,
    stop_loss=63000.0, take_profit=68000.0, confidence=0.75,
    signal_id=42,
):
    return AgentMessage(
        sender="decision_engine",
        topic=TOPIC_SIGNAL_APPROVED,
        payload={
            "signal_id": signal_id,
            "symbol": symbol,
            "direction": direction,
            "entry_price": entry_price,
            "stop_loss": stop_loss,
            "take_profit": take_profit,
            "confidence": confidence,
        },
    )


@pytest.fixture
def execution_service(mock_db):
    with patch("src.services.trade_execution.message_bus") as mock_bus:
        mock_bus.broadcast = AsyncMock()
        mock_bus.subscribe = MagicMock()

        mock_order_mgr = MagicMock()
        mock_order_mgr.place_entry_order = AsyncMock(return_value=1)
        mock_order_mgr.place_stop_loss = AsyncMock(return_value=2)
        mock_order_mgr.place_take_profit = AsyncMock(return_value=3)

        mock_tracker = MagicMock()
        mock_tracker.open_position = MagicMock(return_value={"status": "OPEN", "trade_id": "T001"})
        mock_tracker.get_open_positions = MagicMock(return_value=[])

        from src.services.trade_execution import TradeExecutionService
        svc = TradeExecutionService(
            order_manager=mock_order_mgr,
            position_tracker=mock_tracker,
            max_open_positions=20,
        )

        # Mock _bot_instance so position verification passes
        mock_bot = MagicMock()
        mock_bot._trading_client = MagicMock()
        mock_bot._trading_client.get_positions = AsyncMock(return_value=[
            {"symbol": "BTCUSDT", "position_amt": 0.01},
            {"symbol": "ETHUSDT", "position_amt": 0.5},
        ])
        mock_bot._trading_client.get_exchange_info = AsyncMock(return_value={})
        mock_bot._trading_client.get_wallet_summary = AsyncMock(return_value={
            "availableBalance": "10000.0",
            "totalWalletBalance": "20000.0",
        })
        mock_bot._wallet_cache = {
            "total_wallet_balance": 20000.0,
            "available_balance": 10000.0,
        }

        with patch("src.services.ew_smc_bot._bot_instance", mock_bot):
            yield svc, mock_order_mgr, mock_tracker, mock_db


@pytest.mark.asyncio
async def test_execute_signal_places_entry_order(execution_service):
    svc, order_mgr, tracker, mock_db = execution_service
    mock_db.fetchval.return_value = 10000.0  # available balance
    with patch("src.services.trade_execution.db_pool", mock_db):
        with patch("src.services.trade_execution.risk_sentinel") as mock_risk:
            mock_risk.kill_switch_active = False
            await svc._on_signal_approved(_make_signal_msg())
    order_mgr.place_entry_order.assert_called_once()


@pytest.mark.asyncio
async def test_execute_signal_places_stop_loss(execution_service):
    svc, order_mgr, tracker, mock_db = execution_service
    mock_db.fetchval.return_value = 10000.0
    with patch("src.services.trade_execution.db_pool", mock_db):
        with patch("src.services.trade_execution.risk_sentinel") as mock_risk:
            mock_risk.kill_switch_active = False
            await svc._on_signal_approved(_make_signal_msg())
    order_mgr.place_stop_loss.assert_called_once()


@pytest.mark.asyncio
async def test_execute_signal_places_take_profit(execution_service):
    svc, order_mgr, tracker, mock_db = execution_service
    mock_db.fetchval.return_value = 10000.0
    with patch("src.services.trade_execution.db_pool", mock_db):
        with patch("src.services.trade_execution.risk_sentinel") as mock_risk:
            mock_risk.kill_switch_active = False
            await svc._on_signal_approved(_make_signal_msg())
    # TP1 at 60%, TP2 at 40% (rule: 2 TPs only)
    assert order_mgr.place_take_profit.call_count == 2


@pytest.mark.asyncio
async def test_execute_signal_registers_position(execution_service):
    svc, order_mgr, tracker, mock_db = execution_service
    mock_db.fetchval.return_value = 10000.0
    with patch("src.services.trade_execution.db_pool", mock_db):
        with patch("src.services.trade_execution.risk_sentinel") as mock_risk:
            mock_risk.kill_switch_active = False
            await svc._on_signal_approved(_make_signal_msg())
    tracker.open_position.assert_called_once()


@pytest.mark.asyncio
async def test_skip_execution_when_kill_switch_active(execution_service):
    """Should skip execution when risk sentinel kill switch is active."""
    svc, order_mgr, tracker, mock_db = execution_service
    with patch("src.services.trade_execution.db_pool", mock_db):
        with patch("src.services.trade_execution.risk_sentinel") as mock_risk:
            mock_risk.kill_switch_active = True
            await svc._on_signal_approved(_make_signal_msg())
    order_mgr.place_entry_order.assert_not_called()


@pytest.mark.asyncio
async def test_skip_execution_when_kill_switch_active(execution_service):
    svc, order_mgr, tracker, mock_db = execution_service
    with patch("src.services.trade_execution.risk_sentinel") as mock_risk:
        mock_risk.kill_switch_active = True
        with patch("src.services.trade_execution.db_pool", mock_db):
            await svc._on_signal_approved(_make_signal_msg())
    order_mgr.place_entry_order.assert_not_called()


@pytest.mark.asyncio
async def test_position_size_calculation(execution_service):
    svc, _, _, _ = execution_service
    # 4% of 10000 = 400 USDT, SL distance = (65000-63000)/65000 = 3.08%
    size = svc._calculate_position_size(
        balance=10000.0, entry_price=65000.0, stop_loss=63000.0,
    )
    assert size > 0
    assert size <= 400.0  # max 4% of balance (BASE_POSITION_PCT)
    assert size >= 50.0   # min $50
