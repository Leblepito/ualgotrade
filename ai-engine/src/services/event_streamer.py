"""Enhanced WebSocket event streaming with replay buffer.

Subscribes to MessageBus topics and pushes structured events to all
connected WebSocket clients. Maintains a 5-minute ring buffer for
replay on reconnect.

Event types:
- signal_new: new signal created
- anomaly_detected: market anomaly found
- agent_status: agent heartbeat/status change
- trade_update: trade opened/closed/TP hit
- cache_stats: periodic cache statistics
"""

import asyncio
import json
import logging
import time
from collections import deque
from datetime import datetime, timezone
from typing import Any

from src.core.message_bus import (
    AgentMessage,
    TOPIC_SIGNAL_APPROVED,
    TOPIC_TRADE_CLOSED,
    TOPIC_ORDER_PLACED,
    TOPIC_ORDER_FILLED,
    TOPIC_POSITION_OPENED,
    TOPIC_POSITION_CLOSED,
    TOPIC_POSITION_TP1_HIT,
    TOPIC_HEDGE_OPENED,
    TOPIC_HEDGE_CLOSED,
    TOPIC_TRADE_LESSON,
    message_bus,
)

logger = logging.getLogger(__name__)

# 5 minute replay buffer (max 500 events)
REPLAY_BUFFER_SECONDS = 300
REPLAY_BUFFER_MAX = 500


class EventStreamer:
    """Manages WS event distribution and replay buffer."""

    def __init__(self):
        self._replay_buffer: deque[dict] = deque(maxlen=REPLAY_BUFFER_MAX)
        self._subscribed = False

    def ensure_subscribed(self) -> None:
        """Subscribe to all relevant MessageBus topics (idempotent)."""
        if self._subscribed:
            return

        topic_map = {
            TOPIC_SIGNAL_APPROVED: "signal_new",
            TOPIC_TRADE_CLOSED: "trade_update",
            TOPIC_ORDER_PLACED: "trade_update",
            TOPIC_ORDER_FILLED: "trade_update",
            TOPIC_POSITION_OPENED: "trade_update",
            TOPIC_POSITION_CLOSED: "trade_update",
            TOPIC_POSITION_TP1_HIT: "trade_update",
            TOPIC_HEDGE_OPENED: "trade_update",
            TOPIC_HEDGE_CLOSED: "trade_update",
            TOPIC_TRADE_LESSON: "learning_update",
        }

        for topic, event_type in topic_map.items():
            message_bus.subscribe(topic, self._make_handler(event_type))

        self._subscribed = True
        logger.info("EventStreamer subscribed to %d topics", len(topic_map))

    def _make_handler(self, event_type: str):
        """Create a handler that wraps MessageBus events into streaming events."""
        async def handler(msg: AgentMessage):
            event = {
                "type": event_type,
                "topic": msg.topic,
                "data": msg.payload,
                "sender": msg.sender,
                "timestamp": msg.timestamp.isoformat(),
            }
            self._add_to_buffer(event)
        return handler

    def _add_to_buffer(self, event: dict) -> None:
        """Add event to replay buffer with monotonic timestamp."""
        event["_buffer_ts"] = time.monotonic()
        self._replay_buffer.append(event)

    def add_custom_event(self, event_type: str, data: dict) -> None:
        """Add a custom event (e.g., anomaly_detected) to the buffer."""
        event = {
            "type": event_type,
            "topic": "custom",
            "data": data,
            "sender": "event_streamer",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        self._add_to_buffer(event)

    def get_replay_events(self, since_seconds: int = REPLAY_BUFFER_SECONDS) -> list[dict]:
        """Get events from the last N seconds for replay on reconnect."""
        cutoff = time.monotonic() - since_seconds
        events = []
        for event in self._replay_buffer:
            if event.get("_buffer_ts", 0) >= cutoff:
                # Remove internal timestamp before sending
                clean = {k: v for k, v in event.items() if k != "_buffer_ts"}
                events.append(clean)
        return events

    def buffer_stats(self) -> dict:
        """Return buffer statistics."""
        return {
            "buffer_size": len(self._replay_buffer),
            "buffer_max": REPLAY_BUFFER_MAX,
            "replay_window_seconds": REPLAY_BUFFER_SECONDS,
        }


# Global singleton
event_streamer = EventStreamer()
