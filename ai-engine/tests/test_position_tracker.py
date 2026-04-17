"""Tests for PositionTracker — position lifecycle state machine."""
import pytest
from unittest.mock import AsyncMock, patch


@pytest.fixture
def tracker():
    with patch("src.services.position_tracker.message_bus") as mock_bus:
        mock_bus.broadcast = AsyncMock()
        from src.services.position_tracker import PositionTracker
        t = PositionTracker()
        yield t, mock_bus


def test_open_position_creates_record(tracker):
    t, _ = tracker
    pos = t.open_position(
        trade_id="T001", symbol="BTCUSDT", side="LONG",
        entry_price=65000.0, quantity=0.01,
        stop_loss=63000.0, take_profit_1=67000.0,
    )
    assert pos["status"] == "OPEN"
    assert pos["trade_id"] == "T001"
    assert "T001" in t._positions


def test_get_position_returns_copy(tracker):
    t, _ = tracker
    t.open_position(
        trade_id="T001", symbol="BTCUSDT", side="LONG",
        entry_price=65000.0, quantity=0.01,
        stop_loss=63000.0, take_profit_1=67000.0,
    )
    pos = t.get_position("T001")
    assert pos is not None
    assert pos["trade_id"] == "T001"


def test_get_position_returns_none_for_unknown(tracker):
    t, _ = tracker
    assert t.get_position("UNKNOWN") is None


def test_update_tp1_hit(tracker):
    t, _ = tracker
    t.open_position(
        trade_id="T001", symbol="BTCUSDT", side="LONG",
        entry_price=65000.0, quantity=0.01,
        stop_loss=63000.0, take_profit_1=67000.0,
    )
    t.mark_tp_hit("T001", level=1, filled_price=67000.0)
    pos = t.get_position("T001")
    assert pos["status"] == "TP1_HIT"


def test_close_position(tracker):
    t, _ = tracker
    t.open_position(
        trade_id="T001", symbol="BTCUSDT", side="LONG",
        entry_price=65000.0, quantity=0.01,
        stop_loss=63000.0, take_profit_1=67000.0,
    )
    result = t.close_position("T001", exit_price=63000.0, reason="stopped")
    assert result["status"] == "CLOSED"
    assert result["exit_price"] == 63000.0
    assert result["pnl"] == pytest.approx((63000.0 - 65000.0) * 0.01)


def test_close_position_short(tracker):
    t, _ = tracker
    t.open_position(
        trade_id="T002", symbol="ETHUSDT", side="SHORT",
        entry_price=3500.0, quantity=1.0,
        stop_loss=3600.0, take_profit_1=3300.0,
    )
    result = t.close_position("T002", exit_price=3300.0, reason="take_profit")
    assert result["pnl"] == pytest.approx((3500.0 - 3300.0) * 1.0)


def test_get_open_positions(tracker):
    t, _ = tracker
    t.open_position(
        trade_id="T001", symbol="BTCUSDT", side="LONG",
        entry_price=65000.0, quantity=0.01,
        stop_loss=63000.0, take_profit_1=67000.0,
    )
    t.open_position(
        trade_id="T002", symbol="ETHUSDT", side="SHORT",
        entry_price=3500.0, quantity=1.0,
        stop_loss=3600.0, take_profit_1=3300.0,
    )
    t.close_position("T001", exit_price=67000.0, reason="take_profit")
    open_positions = t.get_open_positions()
    assert len(open_positions) == 1
    assert open_positions[0]["trade_id"] == "T002"
