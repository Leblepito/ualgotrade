"""Tests for MessageBus — in-memory pub/sub system."""

import pytest
from unittest.mock import AsyncMock

from src.core.message_bus import MessageBus, AgentMessage


@pytest.fixture
def bus():
    return MessageBus()


@pytest.mark.asyncio
async def test_publish_delivers_to_subscriber(bus):
    handler = AsyncMock()
    bus.subscribe("test.topic", handler)

    await bus.broadcast("sender", "test.topic", {"key": "value"})

    handler.assert_called_once()
    msg = handler.call_args[0][0]
    assert isinstance(msg, AgentMessage)
    assert msg.sender == "sender"
    assert msg.payload == {"key": "value"}


@pytest.mark.asyncio
async def test_publish_no_subscribers_no_error(bus):
    await bus.broadcast("sender", "empty.topic", {"data": 1})
    # No exception raised — pass


@pytest.mark.asyncio
async def test_multiple_subscribers_all_called(bus):
    h1 = AsyncMock()
    h2 = AsyncMock()
    bus.subscribe("multi", h1)
    bus.subscribe("multi", h2)

    await bus.broadcast("sender", "multi", {})

    h1.assert_called_once()
    h2.assert_called_once()


@pytest.mark.asyncio
async def test_unsubscribe_removes_handler(bus):
    handler = AsyncMock()
    bus.subscribe("topic", handler)
    bus.unsubscribe("topic", handler)

    await bus.broadcast("sender", "topic", {})

    handler.assert_not_called()


@pytest.mark.asyncio
async def test_handler_exception_doesnt_block_others(bus):
    bad = AsyncMock(side_effect=RuntimeError("fail"))
    good = AsyncMock()
    bus.subscribe("err.topic", bad)
    bus.subscribe("err.topic", good)

    await bus.broadcast("sender", "err.topic", {})

    bad.assert_called_once()
    good.assert_called_once()


def test_new_topic_constants_exist():
    from src.core.message_bus import (
        TOPIC_SIGNAL_APPROVED,
        TOPIC_ORDER_PLACED,
        TOPIC_ORDER_FILLED,
        TOPIC_ORDER_FAILED,
        TOPIC_POSITION_OPENED,
        TOPIC_POSITION_UPDATED,
    )
    assert TOPIC_SIGNAL_APPROVED == "signal.approved"
    assert TOPIC_ORDER_PLACED == "order.placed"
    assert TOPIC_ORDER_FILLED == "order.filled"
    assert TOPIC_ORDER_FAILED == "order.failed"
    assert TOPIC_POSITION_OPENED == "position.opened"
    assert TOPIC_POSITION_UPDATED == "position.updated"
