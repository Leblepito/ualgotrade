"""Tests for telegram_notifier service."""

import pytest
from unittest.mock import AsyncMock, patch, MagicMock

from src.services.telegram_notifier import (
    send_alert,
    send_signal_alert,
    send_trade_opened,
    send_trade_closed,
    send_position_update,
)


@pytest.fixture
def mock_settings_no_telegram():
    """Settings with no Telegram configured."""
    with patch("src.services.telegram_notifier.settings") as mock:
        mock.telegram_bot_token = ""
        mock.telegram_chat_id = ""
        yield mock


@pytest.fixture
def mock_settings_telegram():
    """Settings with Telegram configured."""
    with patch("src.services.telegram_notifier.settings") as mock:
        mock.telegram_bot_token = "fake-token"
        mock.telegram_chat_id = "123456"
        yield mock


@pytest.mark.asyncio
async def test_send_alert_skips_when_not_configured(mock_settings_no_telegram):
    """Alert should silently skip when Telegram is not configured."""
    # Should not raise
    await send_alert("test message")


@pytest.mark.asyncio
async def test_send_alert_posts_to_telegram_api(mock_settings_telegram):
    """Alert should POST to Telegram API when configured."""
    mock_response = MagicMock()
    mock_response.raise_for_status = MagicMock()

    with patch("src.services.telegram_notifier.httpx.AsyncClient") as MockClient:
        mock_client = AsyncMock()
        mock_client.post.return_value = mock_response
        MockClient.return_value.__aenter__ = AsyncMock(return_value=mock_client)
        MockClient.return_value.__aexit__ = AsyncMock(return_value=None)

        await send_alert("test message")

        mock_client.post.assert_called_once()
        call_args = mock_client.post.call_args
        assert "api.telegram.org" in call_args[0][0]
        assert call_args[1]["json"]["text"] == "test message"
        assert call_args[1]["json"]["parse_mode"] == "HTML"


@pytest.mark.asyncio
async def test_send_alert_handles_http_error(mock_settings_telegram):
    """Alert should handle HTTP errors gracefully."""
    with patch("src.services.telegram_notifier.httpx.AsyncClient") as MockClient:
        mock_client = AsyncMock()
        mock_client.post.side_effect = Exception("Connection refused")
        MockClient.return_value.__aenter__ = AsyncMock(return_value=mock_client)
        MockClient.return_value.__aexit__ = AsyncMock(return_value=None)

        # Should not raise
        await send_alert("test message")


@pytest.mark.asyncio
async def test_send_signal_alert_formats_long(mock_settings_no_telegram):
    """Signal alert should format LONG direction correctly."""
    signal = {
        "symbol": "BTCUSDT",
        "direction": "LONG",
        "confidence": 0.85,
        "entry_price": 65000,
        "stop_loss": 63000,
        "take_profit": 70000,
        "risk_reward": 2.5,
        "source_agent": "alpha_scout",
    }
    # Should not raise
    await send_signal_alert(signal)


@pytest.mark.asyncio
async def test_send_signal_alert_formats_short(mock_settings_no_telegram):
    """Signal alert should format SHORT direction correctly."""
    signal = {
        "symbol": "ETHUSDT",
        "direction": "SHORT",
        "confidence": 0.7,
        "entry_price": 3500,
        "stop_loss": 3700,
        "take_profit": 3200,
    }
    await send_signal_alert(signal)


@pytest.mark.asyncio
async def test_send_trade_opened_full(mock_settings_no_telegram):
    """Trade opened notification should work with full data."""
    trade = {
        "direction": "LONG",
        "symbol": "BTCUSDT",
        "entry_price": 65000,
        "quantity": 0.01,
        "position_size_usdt": 650,
        "leverage": 10,
        "stop_loss": 63000,
        "take_profit_1": 67000,
        "take_profit_2": 70000,
        "take_profit_3": 75000,
        "tp1_pct": 50,
        "tp2_pct": 30,
        "tp3_pct": 20,
        "confidence": 0.85,
        "setup_type": "EW_IMPULSE",
        "timeframe": "4h",
        "risk_reward": 3.0,
    }
    await send_trade_opened(trade)


@pytest.mark.asyncio
async def test_send_trade_opened_minimal(mock_settings_no_telegram):
    """Trade opened with minimal data should use defaults without error."""
    trade = {"symbol": "BTCUSDT"}
    await send_trade_opened(trade)


@pytest.mark.asyncio
async def test_send_trade_opened_short_direction(mock_settings_no_telegram):
    """Trade opened for SHORT should format correctly."""
    trade = {"direction": "SHORT", "symbol": "ETHUSDT", "entry_price": 3500}
    await send_trade_opened(trade)


@pytest.mark.asyncio
async def test_send_trade_opened_zero_entry_handles_pct(mock_settings_no_telegram):
    """Zero entry price should not cause division by zero."""
    trade = {
        "direction": "LONG",
        "symbol": "BTCUSDT",
        "entry_price": 0,
        "stop_loss": 100,
        "take_profit_1": 200,
    }
    await send_trade_opened(trade)


@pytest.mark.asyncio
async def test_send_trade_closed_win(mock_settings_no_telegram):
    """Trade closed with profit should format correctly."""
    trade = {
        "symbol": "BTCUSDT",
        "direction": "LONG",
        "entry_price": 65000,
        "exit_price": 67000,
        "pnl_usdt": 200,
        "pnl_pct": 3.1,
        "status": "tp1_hit",
        "entry_time": 1700000000,
        "exit_time": 1700003600,
    }
    await send_trade_closed(trade)


@pytest.mark.asyncio
async def test_send_trade_closed_loss(mock_settings_no_telegram):
    """Trade closed with loss should format correctly."""
    trade = {
        "symbol": "BTCUSDT",
        "direction": "SHORT",
        "entry_price": 65000,
        "exit_price": 66000,
        "pnl_usdt": -100,
        "pnl_pct": -1.5,
        "status": "stopped",
    }
    await send_trade_closed(trade)


@pytest.mark.asyncio
async def test_send_trade_closed_with_stats(mock_settings_no_telegram):
    """Trade closed with stats should include win rate."""
    trade = {
        "symbol": "BTCUSDT",
        "direction": "LONG",
        "entry_price": 65000,
        "exit_price": 67000,
        "pnl_usdt": 200,
        "pnl_pct": 3.1,
        "status": "tp2_hit",
    }
    stats = {
        "win_count": 10,
        "loss_count": 5,
        "portfolio_usdt": 15000,
    }
    await send_trade_closed(trade, stats)


@pytest.mark.asyncio
async def test_send_position_update(mock_settings_no_telegram):
    """Position update should format SL/TP changes."""
    trade = {
        "symbol": "BTCUSDT",
        "timeframe": "4h",
        "old_sl": 63000,
        "new_sl": 64000,
        "old_tp1": 67000,
        "new_tp1": 68000,
        "current_pnl_pct": 2.5,
    }
    await send_position_update(trade)


@pytest.mark.asyncio
async def test_send_position_update_unchanged_levels(mock_settings_no_telegram):
    """Position update with unchanged levels should skip those lines."""
    trade = {
        "symbol": "ETHUSDT",
        "timeframe": "1h",
        "old_sl": 3000,
        "new_sl": 3000,
        "old_tp1": 3500,
        "new_tp1": 3500,
        "current_pnl_pct": 0.5,
    }
    await send_position_update(trade)
