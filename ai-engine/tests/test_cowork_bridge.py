"""Tests for CoworkBridge service."""

import pytest
from unittest.mock import AsyncMock, patch, MagicMock

from src.services.cowork_bridge import CoworkBridge
from src.core.message_bus import AgentMessage, MessageBus


@pytest.fixture
def bridge():
    """Fresh CoworkBridge instance."""
    return CoworkBridge(cowork_url="http://localhost:8888")


@pytest.fixture
def mock_bus():
    """Fresh MessageBus for testing."""
    return MessageBus()


def _make_msg(payload: dict) -> AgentMessage:
    """Helper to create AgentMessage."""
    return AgentMessage(
        topic="test",
        sender="test-agent",
        payload=payload,
    )


# ── Lifecycle ──


@pytest.mark.asyncio
async def test_bridge_start_creates_client(bridge):
    """Start should create httpx client and enable bridge."""
    await bridge.start()
    assert bridge._enabled is True
    assert bridge._client is not None
    await bridge.stop()


@pytest.mark.asyncio
async def test_bridge_stop_cleans_up(bridge):
    """Stop should disable bridge and close client."""
    await bridge.start()
    await bridge.stop()
    assert bridge._enabled is False
    assert bridge._client is None


@pytest.mark.asyncio
async def test_bridge_stop_before_start(bridge):
    """Stop before start should not raise."""
    await bridge.stop()
    assert bridge._enabled is False


# ── Event Sending ──


@pytest.mark.asyncio
async def test_send_skips_when_disabled(bridge):
    """Send should skip when bridge is not enabled."""
    # Not started, so _enabled is False
    await bridge._send("test_event", "test-agent", {"key": "value"})
    # Should not raise


@pytest.mark.asyncio
async def test_send_posts_event(bridge):
    """Send should POST to COWORK-main endpoint."""
    await bridge.start()

    mock_response = MagicMock()
    bridge._client.post = AsyncMock(return_value=mock_response)

    # Patch telegram to avoid side effects
    with patch("src.services.cowork_bridge.logger"):
        await bridge._send("test_event", "test-agent", {"key": "value"})

    bridge._client.post.assert_called_once()
    call_args = bridge._client.post.call_args
    assert call_args[0][0] == "http://localhost:8888/api/external/event"
    payload = call_args[1]["json"]
    assert payload["source"] == "u2algo"
    assert payload["event_type"] == "test_event"
    assert payload["agent_id"] == "test-agent"
    assert payload["data"]["key"] == "value"

    await bridge.stop()


@pytest.mark.asyncio
async def test_send_handles_connection_error(bridge):
    """Send should handle connection errors gracefully."""
    await bridge.start()
    bridge._client.post = AsyncMock(side_effect=Exception("Connection refused"))

    # Should not raise
    with patch("src.services.cowork_bridge.logger"):
        await bridge._send("test_event", "agent", {})

    await bridge.stop()


# ── MessageBus Handlers ──


@pytest.mark.asyncio
async def test_on_trade_opened(bridge):
    """Trade opened handler should forward event."""
    await bridge.start()
    bridge._client.post = AsyncMock()

    msg = _make_msg({"symbol": "BTCUSDT", "direction": "LONG"})

    with patch("src.services.cowork_bridge.logger"):
        await bridge._on_trade_opened(msg)

    assert bridge._client.post.called
    payload = bridge._client.post.call_args[1]["json"]
    assert payload["event_type"] == "trade_opened"
    assert payload["agent_id"] == "ew-smc-bot"

    await bridge.stop()


@pytest.mark.asyncio
async def test_on_trade_closed(bridge):
    """Trade closed handler should forward event."""
    await bridge.start()
    bridge._client.post = AsyncMock()

    msg = _make_msg({"symbol": "BTCUSDT", "pnl_usdt": 100})

    with patch("src.services.cowork_bridge.logger"):
        await bridge._on_trade_closed(msg)

    payload = bridge._client.post.call_args[1]["json"]
    assert payload["event_type"] == "trade_closed"

    await bridge.stop()


@pytest.mark.asyncio
async def test_on_tp1_hit(bridge):
    """TP1 hit handler should forward as agent_message."""
    await bridge.start()
    bridge._client.post = AsyncMock()

    msg = _make_msg({"symbol": "ETHUSDT"})

    with patch("src.services.cowork_bridge.logger"):
        await bridge._on_tp1_hit(msg)

    payload = bridge._client.post.call_args[1]["json"]
    assert payload["event_type"] == "agent_message"
    assert payload["data"]["to"] == "hedge-bot"

    await bridge.stop()


@pytest.mark.asyncio
async def test_on_hedge_opened(bridge):
    """Hedge opened handler should forward event."""
    await bridge.start()
    bridge._client.post = AsyncMock()

    msg = _make_msg({"symbol": "BTCUSDT", "direction": "SHORT"})

    with patch("src.services.cowork_bridge.logger"):
        await bridge._on_hedge_opened(msg)

    payload = bridge._client.post.call_args[1]["json"]
    assert payload["event_type"] == "hedge_opened"
    assert payload["agent_id"] == "hedge-bot"

    await bridge.stop()


@pytest.mark.asyncio
async def test_on_hedge_closed(bridge):
    """Hedge closed handler should forward event."""
    await bridge.start()
    bridge._client.post = AsyncMock()

    msg = _make_msg({"symbol": "BTCUSDT"})

    with patch("src.services.cowork_bridge.logger"):
        await bridge._on_hedge_closed(msg)

    payload = bridge._client.post.call_args[1]["json"]
    assert payload["event_type"] == "hedge_closed"

    await bridge.stop()


@pytest.mark.asyncio
async def test_on_wave_context(bridge):
    """Wave context handler should forward event."""
    await bridge.start()
    bridge._client.post = AsyncMock()

    msg = _make_msg({"wave_count": 3, "symbol": "BTCUSDT"})

    with patch("src.services.cowork_bridge.logger"):
        await bridge._on_wave_context(msg)

    payload = bridge._client.post.call_args[1]["json"]
    assert payload["event_type"] == "agent_message"

    await bridge.stop()


@pytest.mark.asyncio
async def test_on_range_update(bridge):
    """Range update handler should forward status change."""
    await bridge.start()
    bridge._client.post = AsyncMock()

    msg = _make_msg({"symbol": "BTCUSDT"})

    with patch("src.services.cowork_bridge.logger"):
        await bridge._on_range_update(msg)

    payload = bridge._client.post.call_args[1]["json"]
    assert payload["event_type"] == "status_change"

    await bridge.stop()


# ── Direct Calls ──


@pytest.mark.asyncio
async def test_send_bot_status_started(bridge):
    """Bot status started should send bot_started event."""
    await bridge.start()
    bridge._client.post = AsyncMock()

    with patch("src.services.cowork_bridge.logger"):
        await bridge.send_bot_status("ew-smc-bot", True)

    payload = bridge._client.post.call_args[1]["json"]
    assert payload["event_type"] == "bot_started"

    await bridge.stop()


@pytest.mark.asyncio
async def test_send_bot_status_stopped(bridge):
    """Bot status stopped should send bot_stopped event."""
    await bridge.start()
    bridge._client.post = AsyncMock()

    with patch("src.services.cowork_bridge.logger"):
        await bridge.send_bot_status("ew-smc-bot", False)

    payload = bridge._client.post.call_args[1]["json"]
    assert payload["event_type"] == "bot_stopped"

    await bridge.stop()


@pytest.mark.asyncio
async def test_send_regime_change(bridge):
    """Regime change should send status_change event."""
    await bridge.start()
    bridge._client.post = AsyncMock()

    with patch("src.services.cowork_bridge.logger"):
        await bridge.send_regime_change("TRENDING", 35.5)

    payload = bridge._client.post.call_args[1]["json"]
    assert payload["event_type"] == "status_change"
    assert payload["agent_id"] == "trading-director"
    assert payload["data"]["regime"] == "TRENDING"
    assert payload["data"]["adx"] == 35.5

    await bridge.stop()
