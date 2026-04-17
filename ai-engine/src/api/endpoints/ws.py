"""WebSocket endpoint — streams real-time agent events to the .NET backend."""

import asyncio
import hmac
import json
import logging
from datetime import datetime, timezone

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query, status

from src.config import settings
from src.services.event_streamer import event_streamer
from src.core.message_bus import (
    message_bus,
    AgentMessage,
    TOPIC_SIGNAL_APPROVED,
    TOPIC_TRADE_CLOSED,
    TOPIC_ORDER_FILLED,
    TOPIC_POSITION_OPENED,
    TOPIC_POSITION_UPDATED,
    TOPIC_POSITION_CLOSED,
    TOPIC_HEDGE_OPENED,
    TOPIC_HEDGE_CLOSED,
    TOPIC_PORTFOLIO_SNAPSHOT,
)

logger = logging.getLogger(__name__)
router = APIRouter(tags=["websocket"])

# Connected WebSocket clients (backend instances)
_ws_clients: set[WebSocket] = set()


async def _on_agent_event(msg: AgentMessage):
    """Forward every MessageBus event to connected WebSocket clients."""
    if not _ws_clients:
        return
    payload = json.dumps({
        "type": f"agent:{msg.topic}",
        "data": {
            "sender": msg.sender,
            "topic": msg.topic,
            "payload": msg.payload,
            "timestamp": msg.timestamp.isoformat(),
            "priority": msg.priority,
        },
    })
    dead: list[WebSocket] = []
    for ws in list(_ws_clients):
        try:
            await ws.send_text(payload)
        except Exception as exc:
            logger.debug("ws send failed (client disconnected?): %s", exc)
            dead.append(ws)
    for ws in dead:
        _ws_clients.discard(ws)


# Subscribe to all interesting topics
_subscribed = False


def _ensure_subscribed():
    global _subscribed
    if _subscribed:
        return
    
    # Analysis & Risk topics
    for topic in (
        "analysis.alpha_scout",
        "analysis.technical_analyst",
        "analysis.risk_sentinel",
        "analysis.orchestrator",
        "analysis.quant_lab",
        "risk.kill_switch",
    ):
        message_bus.subscribe(topic, _on_agent_event)
        
    # Trading & Execution topics (Real-time bot updates)
    trading_topics = (
        TOPIC_SIGNAL_APPROVED,
        TOPIC_TRADE_CLOSED,
        TOPIC_ORDER_FILLED,
        TOPIC_POSITION_OPENED,
        TOPIC_POSITION_UPDATED,
        TOPIC_POSITION_CLOSED,
        TOPIC_HEDGE_OPENED,
        TOPIC_HEDGE_CLOSED,
        TOPIC_PORTFOLIO_SNAPSHOT,
    )
    for topic in trading_topics:
        message_bus.subscribe(topic, _on_agent_event)
        
    _subscribed = True
    logger.info("WebSocket bridge subscribed to %d topics", 6 + len(trading_topics))


@router.websocket("/ws/events")
async def ws_events(ws: WebSocket, secret: str = Query(default="")):
    """
    WebSocket endpoint that streams AI agent events.

    The .NET backend connects here to receive real-time updates,
    then re-broadcasts to frontend clients via its own WebSocket hub.

    Authentication: pass ?secret=<AI_ENGINE_SECRET> as a query parameter.
    Browsers cannot set custom headers on WebSocket connections, so we
    verify the internal secret via query param instead of X-Internal-Secret.
    """
    expected = settings.ai_engine_secret
    if expected and not hmac.compare_digest(secret, expected):
        client_host = ws.client.host if ws.client else "unknown"
        logger.warning(
            "WebSocket auth failed — invalid or missing secret from %s", client_host
        )
        await ws.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    await ws.accept()
    _ensure_subscribed()
    event_streamer.ensure_subscribed()
    _ws_clients.add(ws)
    logger.info("WebSocket client connected (total: %d)", len(_ws_clients))

    try:
        # Send initial hello
        await ws.send_json({
            "type": "connected",
            "service": "ai-engine",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        })

        # Replay recent events (last 5 minutes) for reconnecting clients
        replay_events = event_streamer.get_replay_events()
        if replay_events:
            await ws.send_json({
                "type": "replay",
                "count": len(replay_events),
                "events": replay_events,
            })

        # Keep alive loop — also handles client pings
        while True:
            try:
                data = await asyncio.wait_for(ws.receive_text(), timeout=30.0)
                # Client can send ping or subscribe commands
                msg = json.loads(data)
                if msg.get("type") == "ping":
                    await ws.send_json({"type": "pong", "timestamp": datetime.now(timezone.utc).isoformat()})
                elif msg.get("type") == "replay":
                    since = msg.get("since_seconds", 300)
                    events = event_streamer.get_replay_events(since)
                    await ws.send_json({"type": "replay", "count": len(events), "events": events})
            except asyncio.TimeoutError:
                # No message in 30s — send a keep-alive ping
                try:
                    await ws.send_json({"type": "ping", "timestamp": datetime.now(timezone.utc).isoformat()})
                except Exception as exc:
                    logger.debug("ws send failed (client disconnected?): %s", exc)
                    break
    except WebSocketDisconnect:
        pass
    except Exception as e:
        logger.warning("WebSocket error: %s", e)
    finally:
        _ws_clients.discard(ws)
        logger.info("WebSocket client disconnected (total: %d)", len(_ws_clients))
