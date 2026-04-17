"""Tests for cross-bot coordination topics, sequence counter, and throttle."""

import asyncio
import pytest


@pytest.mark.asyncio
async def test_cross_bot_event_delivery():
    """Publish TOPIC_HEDGE_OPENED -> subscriber receives with correct data."""
    from src.core.message_bus import (
        TOPIC_HEDGE_OPENED,
        AgentMessage,
        MessageBus,
    )

    bus = MessageBus()
    received = []

    async def handler(msg: AgentMessage):
        received.append(msg)

    bus.subscribe(TOPIC_HEDGE_OPENED, handler)
    msg = AgentMessage(
        sender="hedge-bot",
        topic=TOPIC_HEDGE_OPENED,
        payload={"symbol": "BTCUSDT", "side": "SHORT", "qty": 0.01},
    )
    await bus.publish(msg)

    assert len(received) == 1
    assert received[0].topic == TOPIC_HEDGE_OPENED
    assert received[0].payload["symbol"] == "BTCUSDT"
    assert received[0].sender == "hedge-bot"


@pytest.mark.asyncio
async def test_sequence_counter_monotonic():
    """5 publishes -> sequences are monotonically increasing and unique."""
    from src.core.message_bus import AgentMessage, MessageBus, TOPIC_HEDGE_OPENED

    bus = MessageBus()
    received = []

    async def handler(msg: AgentMessage):
        received.append(msg)

    bus.subscribe(TOPIC_HEDGE_OPENED, handler)

    for i in range(5):
        msg = AgentMessage(
            sender="test",
            topic=TOPIC_HEDGE_OPENED,
            payload={"i": i},
        )
        await bus.publish(msg)

    assert len(received) == 5
    sequences = [m.sequence for m in received]
    # Monotonically increasing
    for a, b in zip(sequences, sequences[1:]):
        assert b > a, f"sequence {b} should be > {a}"
    # All unique
    assert len(set(sequences)) == 5


@pytest.mark.asyncio
async def test_hedge_range_update_throttle():
    """3 rapid publishes with same throttle_key -> only 1st delivered."""
    from src.core.message_bus import (
        TOPIC_HEDGE_RANGE_UPDATE,
        AgentMessage,
        MessageBus,
    )

    bus = MessageBus()
    received = []

    async def handler(msg: AgentMessage):
        received.append(msg)

    bus.subscribe(TOPIC_HEDGE_RANGE_UPDATE, handler)

    for i in range(3):
        msg = AgentMessage(
            sender="test",
            topic=TOPIC_HEDGE_RANGE_UPDATE,
            payload={"i": i},
        )
        await bus.publish(msg, throttle_key="hedge-range", throttle_seconds=5.0)

    assert len(received) == 1
    assert received[0].payload["i"] == 0


@pytest.mark.asyncio
async def test_different_throttle_keys():
    """Different throttle keys -> both delivered."""
    from src.core.message_bus import (
        TOPIC_HEDGE_RANGE_UPDATE,
        AgentMessage,
        MessageBus,
    )

    bus = MessageBus()
    received = []

    async def handler(msg: AgentMessage):
        received.append(msg)

    bus.subscribe(TOPIC_HEDGE_RANGE_UPDATE, handler)

    msg1 = AgentMessage(
        sender="test",
        topic=TOPIC_HEDGE_RANGE_UPDATE,
        payload={"key": "A"},
    )
    await bus.publish(msg1, throttle_key="key-a", throttle_seconds=5.0)

    msg2 = AgentMessage(
        sender="test",
        topic=TOPIC_HEDGE_RANGE_UPDATE,
        payload={"key": "B"},
    )
    await bus.publish(msg2, throttle_key="key-b", throttle_seconds=5.0)

    assert len(received) == 2
