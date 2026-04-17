"""Tests for OrderManager — order placement with DB persistence."""
import pytest
from unittest.mock import AsyncMock, MagicMock, patch

from src.core.message_bus import TOPIC_ORDER_PLACED, TOPIC_ORDER_FAILED


@pytest.fixture
def mock_trading_client():
    client = MagicMock()
    client.create_market_order = AsyncMock(return_value={"orderId": 99001, "status": "FILLED"})
    client.create_stop_loss_order = AsyncMock(return_value={"algoId": 99002})
    client.create_take_profit_order = AsyncMock(return_value={"algoId": 99003})
    client.cancel_order = AsyncMock(return_value={})
    client.get_order = AsyncMock(return_value={"status": "CANCELED"})
    return client


@pytest.fixture
def order_manager(mock_db, mock_trading_client):
    with patch("src.services.order_manager.message_bus") as mock_bus:
        mock_bus.broadcast = AsyncMock()
        from src.services.order_manager import OrderManager
        mgr = OrderManager(trading_client=mock_trading_client)
        yield mgr, mock_db, mock_bus


@pytest.mark.asyncio
async def test_place_entry_order_persists_to_db(order_manager):
    mgr, mock_db, mock_bus = order_manager
    mock_db.insert_order.return_value = 1
    with patch("src.services.order_manager.db_pool", mock_db):
        order_id = await mgr.place_entry_order(
            trade_id="T001", signal_id=10, symbol="BTCUSDT",
            side="BUY", quantity=0.01,
        )
    assert order_id == 1
    mock_db.insert_order.assert_called_once()
    mock_db.update_order_status.assert_called()


@pytest.mark.asyncio
async def test_place_entry_order_emits_event(order_manager):
    mgr, mock_db, mock_bus = order_manager
    mock_db.insert_order.return_value = 1
    with patch("src.services.order_manager.db_pool", mock_db):
        await mgr.place_entry_order(
            trade_id="T001", signal_id=10, symbol="BTCUSDT",
            side="BUY", quantity=0.01,
        )
    mock_bus.broadcast.assert_called()
    call_args = mock_bus.broadcast.call_args
    assert call_args[1]["topic"] == TOPIC_ORDER_PLACED


@pytest.mark.asyncio
async def test_place_entry_order_handles_failure(order_manager):
    mgr, mock_db, mock_bus = order_manager
    mock_db.insert_order.return_value = 1
    mgr._client.create_market_order = AsyncMock(side_effect=Exception("API error"))
    with patch("src.services.order_manager.db_pool", mock_db):
        order_id = await mgr.place_entry_order(
            trade_id="T001", signal_id=10, symbol="BTCUSDT",
            side="BUY", quantity=0.01,
        )
    # Order should be recorded as failed
    update_calls = mock_db.update_order_status.call_args_list
    assert any(c[1].get("status") == "failed" or (len(c[0]) > 1 and c[0][1] == "failed") for c in update_calls)


@pytest.mark.asyncio
async def test_place_stop_loss_order(order_manager):
    mgr, mock_db, mock_bus = order_manager
    mock_db.insert_order.return_value = 2
    with patch("src.services.order_manager.db_pool", mock_db):
        order_id = await mgr.place_stop_loss(
            trade_id="T001", signal_id=10, symbol="BTCUSDT",
            side="SELL", quantity=0.01, trigger_price=60000.0,
        )
    assert order_id == 2
    mock_db.insert_order.assert_called_once()
