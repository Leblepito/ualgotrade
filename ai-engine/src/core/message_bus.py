"""MessageBus — Inter-agent communication via in-process pub/sub."""

import logging
import time
from collections import defaultdict, deque
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Callable, Coroutine

logger = logging.getLogger(__name__)

# ── Well-known topics ─────────────────────────────────────────────
TOPIC_TRADE_CLOSED = "trade.closed"
TOPIC_SIGNAL_OUTCOME = "signal.outcome"
TOPIC_WEIGHT_UPDATED = "agent.weight_updated"
TOPIC_SIGNAL_APPROVED = "signal.approved"
TOPIC_ORDER_PLACED = "order.placed"
TOPIC_ORDER_FILLED = "order.filled"
TOPIC_ORDER_FAILED = "order.failed"
TOPIC_POSITION_OPENED = "position.opened"
TOPIC_POSITION_UPDATED = "position.updated"
TOPIC_ORDER_SEALED = "order.sealed"
TOPIC_RECONCILIATION_FIX = "reconciliation.fix_applied"
TOPIC_AGENTS_FAILED = "signal.all_agents_failed"
TOPIC_TRADE_LESSON = "trade.lesson"

# Cross-bot coordination topics
TOPIC_HEDGE_OPENED = "hedge.opened"
TOPIC_HEDGE_CLOSED = "hedge.closed"
TOPIC_HEDGE_RANGE_UPDATE = "hedge.range_update"
TOPIC_POSITION_TP1_HIT = "position.tp1_hit"
TOPIC_POSITION_CLOSED = "position.closed"
TOPIC_PORTFOLIO_SNAPSHOT = "portfolio.snapshot"
TOPIC_EW_WAVE_CONTEXT = "ew.wave_context"


@dataclass
class AgentMessage:
    """Message passed between agents."""
    sender: str
    topic: str
    payload: dict[str, Any]
    timestamp: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    priority: int = 0  # higher = more important
    sequence: int = 0


class MessageBus:
    """Simple async pub/sub bus for agent communication."""

    def __init__(self):
        self._subscribers: dict[str, list[Callable]] = defaultdict(list)
        self._message_log: deque[AgentMessage] = deque(maxlen=1000)
        self._dead_letters: deque[dict] = deque(maxlen=100)
        self._sequence: int = 0
        self._throttle: dict[str, float] = {}

    def subscribe(self, topic: str, handler: Callable[[AgentMessage], Coroutine]):
        """Subscribe a handler to a topic."""
        self._subscribers[topic].append(handler)

    def unsubscribe(self, topic: str, handler: Callable):
        """Remove a handler from a topic."""
        if handler in self._subscribers[topic]:
            self._subscribers[topic].remove(handler)

    async def publish(
        self,
        message: AgentMessage | str,
        payload: dict[str, Any] | None = None,
        throttle_key: str | None = None,
        throttle_seconds: float = 0,
    ):
        """Publish a message to all subscribers of its topic.

        Accepts either an AgentMessage or a (topic_str, payload_dict) shorthand.
        """
        if isinstance(message, str):
            message = AgentMessage(sender="system", topic=message, payload=payload or {})
        if throttle_key and throttle_seconds > 0:
            now = time.monotonic()
            last = self._throttle.get(throttle_key)
            if last is not None and (now - last) < throttle_seconds:
                return
            self._throttle[throttle_key] = now

        self._sequence += 1
        message.sequence = self._sequence
        self._message_log.append(message)

        handlers = self._subscribers.get(message.topic, [])
        for handler in handlers:
            try:
                await handler(message)
            except Exception as e:
                logger.error(f"Handler error on topic '{message.topic}': {e}")
                self._dead_letters.append({
                    "topic": message.topic,
                    "payload": message.payload,
                    "sender": message.sender,
                    "error": str(e),
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                })

    async def broadcast(self, sender: str, topic: str, payload: dict):
        """Convenience method to create and publish a message."""
        msg = AgentMessage(sender=sender, topic=topic, payload=payload)
        await self.publish(msg)

    def get_recent_messages(self, topic: str | None = None, limit: int = 20) -> list[dict]:
        """Get recent messages, optionally filtered by topic."""
        msgs = self._message_log
        if topic:
            msgs = [m for m in msgs if m.topic == topic]
        return [
            {
                "sender": m.sender,
                "topic": m.topic,
                "payload": m.payload,
                "timestamp": m.timestamp.isoformat(),
            }
            for m in msgs[-limit:]
        ]

    def get_dead_letters(self, limit: int = 20) -> list[dict]:
        """Get recent dead-letter messages (failed handler deliveries)."""
        return list(self._dead_letters)[-limit:]

    def clear_dead_letters(self):
        """Clear all dead-letter messages."""
        self._dead_letters.clear()


# Global singleton
message_bus = MessageBus()
