"""Tests for trade feedback service — trade.closed event handling."""

import pytest
from unittest.mock import AsyncMock, patch

from src.core.message_bus import AgentMessage, MessageBus, TOPIC_TRADE_CLOSED, TOPIC_SIGNAL_OUTCOME
from src.services.trade_feedback import _on_trade_closed, update_signal_outcome


def _make_trade_msg(realized_pnl=50.0, signal_id=123, **overrides):
    payload = {
        "symbol": "BTCUSDT",
        "side": "LONG",
        "entry_price": 60000,
        "exit_price": 60500,
        "quantity": 0.01,
        "realized_pnl": realized_pnl,
        "realized_pnl_pct": 0.83,
        "fees": 0.5,
        "signal_id": signal_id,
        **overrides,
    }
    return AgentMessage(sender="bot", topic=TOPIC_TRADE_CLOSED, payload=payload)


@pytest.mark.asyncio
async def test_on_trade_closed_inserts_history(mock_db):
    msg = _make_trade_msg()
    with patch("src.services.trade_feedback.db_pool", mock_db):
        with patch("src.services.trade_feedback.update_signal_outcome", new_callable=AsyncMock):
            with patch("src.services.trade_feedback.message_bus") as bus:
                bus.broadcast = AsyncMock()
                await _on_trade_closed(msg)

    mock_db.insert_trade_history.assert_called_once()
    call_arg = mock_db.insert_trade_history.call_args[0][0]
    assert call_arg["symbol"] == "BTCUSDT"
    assert call_arg["side"] == "LONG"
    assert call_arg["realized_pnl"] == 50.0


@pytest.mark.asyncio
async def test_on_trade_closed_updates_signal_won(mock_db):
    msg = _make_trade_msg(realized_pnl=100.0, signal_id=42)
    with patch("src.services.trade_feedback.update_signal_outcome", new_callable=AsyncMock) as mock_update:
        with patch("src.services.trade_feedback.message_bus") as bus:
            bus.broadcast = AsyncMock()
            await _on_trade_closed(msg)

    mock_update.assert_called_once_with(42, "won", 100.0)


@pytest.mark.asyncio
async def test_on_trade_closed_updates_signal_lost(mock_db):
    msg = _make_trade_msg(realized_pnl=-30.0, signal_id=99)
    with patch("src.services.trade_feedback.update_signal_outcome", new_callable=AsyncMock) as mock_update:
        with patch("src.services.trade_feedback.message_bus") as bus:
            bus.broadcast = AsyncMock()
            await _on_trade_closed(msg)

    mock_update.assert_called_once_with(99, "lost", -30.0)


@pytest.mark.asyncio
async def test_on_trade_closed_publishes_signal_outcome(mock_db):
    msg = _make_trade_msg(realized_pnl=50.0, signal_id=10)
    with patch("src.services.trade_feedback.update_signal_outcome", new_callable=AsyncMock):
        with patch("src.services.trade_feedback.message_bus") as bus:
            bus.broadcast = AsyncMock()
            await _on_trade_closed(msg)

    bus.broadcast.assert_called_once()
    call_kwargs = bus.broadcast.call_args
    assert call_kwargs[1]["topic"] == TOPIC_SIGNAL_OUTCOME
    assert call_kwargs[1]["payload"]["outcome"] == "won"
    assert call_kwargs[1]["payload"]["signal_id"] == 10


@pytest.mark.asyncio
async def test_on_trade_closed_no_signal_id_skips_update(mock_db):
    msg = _make_trade_msg(signal_id=None)
    with patch("src.services.trade_feedback.update_signal_outcome", new_callable=AsyncMock) as mock_update:
        with patch("src.services.trade_feedback.message_bus") as bus:
            bus.broadcast = AsyncMock()
            await _on_trade_closed(msg)

    mock_update.assert_not_called()


@pytest.mark.asyncio
async def test_on_trade_closed_no_signal_id_still_publishes(mock_db):
    msg = _make_trade_msg(signal_id=None)
    with patch("src.services.trade_feedback.update_signal_outcome", new_callable=AsyncMock):
        with patch("src.services.trade_feedback.message_bus") as bus:
            bus.broadcast = AsyncMock()
            await _on_trade_closed(msg)

    bus.broadcast.assert_called_once()
    payload = bus.broadcast.call_args[1]["payload"]
    assert payload["signal_id"] is None
