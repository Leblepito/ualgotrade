# u2Algo ↔ COWORK-main Bridge Service — Design Spec

> **Date:** 2026-03-19
> **Status:** Approved
> **Depends on:** COWORK-main external event endpoint (prepared by other terminal)

## Problem

u2Algo has a rich agent ecosystem (trading bots, team agents, subagents, MessageBus events) but no visual representation of agent activity. COWORK-main (ireska.com/world) has a full 3D agent universe with real-time WebSocket but no connection to u2Algo's trading systems. We need a bridge that translates u2Algo events into COWORK-main's agent world.

## Goals

1. Real-time visualization of u2Algo agent activity in COWORK-main's 3D world
2. Bot events (start, stop, trade opened/closed, TP hit, SL hit) shown as agent actions
3. Agent-to-agent communication visible (MessageBus events → COWORK-main conversations)
4. Market regime changes reflected in agent status
5. Supervisor hierarchy mapped to COWORK-main CEO command chain

## Non-Goals

- Controlling u2Algo bots FROM COWORK-main (read-only bridge, one-way data flow)
- Replacing u2Algo's office/ supervisor system
- Modifying COWORK-main's core domain model

---

## Architecture

Both projects use **Python FastAPI** — no cross-language bridge needed. u2Algo posts events directly to COWORK-main's `/api/external/event` endpoint.

### Bridge Service: `ai-engine/src/services/cowork_bridge.py`

A lightweight async service inside u2Algo's ai-engine that:
1. Subscribes to MessageBus topics
2. Translates events to COWORK-main's external event format
3. POSTs to COWORK-main's `/api/external/event` endpoint via HTTP

```
u2Algo MessageBus                    COWORK-main (ireska.com)
    │                                     │
    ├─ TOPIC_POSITION_OPENED ──┐          │
    ├─ TOPIC_POSITION_CLOSED ──┤          │
    ├─ TOPIC_POSITION_TP1_HIT ─┤   Bridge │
    ├─ TOPIC_HEDGE_OPENED ─────┤  Service ├──► POST /api/external/event
    ├─ TOPIC_HEDGE_CLOSED ─────┤    (py)  │       │
    ├─ TOPIC_EW_WAVE_CONTEXT ──┤          │       ▼
    ├─ TOPIC_HEDGE_RANGE_UPDATE┤          │   WebSocket /ws/events
    └─ bot start/stop events ──┘          │       │
                                          │       ▼
                                          │   3D World (ireska.com/world)
```

### Network

- **Local dev:** u2Algo (port 8001) → COWORK-main (port 8888) via localhost
- **Production:** Both on Railway → internal network (`http://backend.railway.internal:8888`)

### Event Mapping

| u2Algo Event | COWORK event_type | Agent | Visual Effect |
|---|---|---|---|
| Bot started | `bot_started` | ew-smc-bot / hedge-bot | Status → "working", orb green |
| Bot stopped | `bot_stopped` | ew-smc-bot / hedge-bot | Status → "idle", orb dim |
| Trade opened | `trade_opened` | ew-smc-bot | Status → "coding", speech bubble |
| Trade closed (win) | `trade_closed` | ew-smc-bot | Flash green |
| Trade closed (loss) | `trade_closed` | ew-smc-bot | Status → "thinking" |
| TP1 hit | `trade_tp1` | ew-smc-bot | Conversation to hedge-bot |
| Hedge opened | `hedge_opened` | hedge-bot | Status → "working" |
| Hedge closed | `hedge_closed` | hedge-bot | Status → "idle" |
| Wave context | `agent_message` | ew-smc-bot → hedge-bot | Beam animation |
| Regime change | `status_change` | trading-director | Speech bubble with regime |
| Cooperative mode | `agent_message` | trading-director → all | Command cascade |

### External Event Format (POST to COWORK-main)

```json
{
  "source": "u2algo",
  "event_type": "trade_opened",
  "agent_id": "ew-smc-bot",
  "data": {
    "symbol": "BTCUSDT",
    "direction": "LONG",
    "entry_price": 67234.50,
    "confidence": 0.82,
    "setup_type": "EW_WAVE3"
  },
  "timestamp": "2026-03-19T14:30:00Z"
}
```

### Agent ID Mapping

| u2Algo Concept | COWORK-main Agent ID | Tier | Department |
|---|---|---|---|
| EW-SMC Bot | `ew-smc-bot` | WRK | trade |
| Hedge Bot | `hedge-bot` | WRK | trade |
| Trade Validator | `trade-validator` | SUP | trade |
| Code Reviewer | `code-reviewer` | SUP | trade |
| Trading Director | `trading-director` | DIR | trade |

---

## Implementation

### Bridge Service Class

```python
# ai-engine/src/services/cowork_bridge.py

import asyncio
import logging
from datetime import datetime, timezone

import httpx

from src.core.message_bus import (
    message_bus, AgentMessage,
    TOPIC_POSITION_OPENED, TOPIC_POSITION_CLOSED,
    TOPIC_POSITION_TP1_HIT, TOPIC_EW_WAVE_CONTEXT,
    TOPIC_HEDGE_OPENED, TOPIC_HEDGE_CLOSED, TOPIC_HEDGE_RANGE_UPDATE,
)

logger = logging.getLogger(__name__)


class CoworkBridge:
    """Bridges u2Algo MessageBus events to COWORK-main 3D visualization."""

    def __init__(self, cowork_url: str = "http://localhost:8888"):
        self._url = cowork_url
        self._enabled = False
        self._client: httpx.AsyncClient | None = None

    async def start(self):
        self._client = httpx.AsyncClient(timeout=5)
        self._enabled = True
        message_bus.subscribe(TOPIC_POSITION_OPENED, self._on_trade_opened)
        message_bus.subscribe(TOPIC_POSITION_CLOSED, self._on_trade_closed)
        message_bus.subscribe(TOPIC_POSITION_TP1_HIT, self._on_tp1_hit)
        message_bus.subscribe(TOPIC_HEDGE_OPENED, self._on_hedge_opened)
        message_bus.subscribe(TOPIC_HEDGE_CLOSED, self._on_hedge_closed)
        message_bus.subscribe(TOPIC_EW_WAVE_CONTEXT, self._on_wave_context)
        logger.info("CoworkBridge started → %s", self._url)

    async def stop(self):
        self._enabled = False
        message_bus.unsubscribe(TOPIC_POSITION_OPENED, self._on_trade_opened)
        message_bus.unsubscribe(TOPIC_POSITION_CLOSED, self._on_trade_closed)
        message_bus.unsubscribe(TOPIC_POSITION_TP1_HIT, self._on_tp1_hit)
        message_bus.unsubscribe(TOPIC_HEDGE_OPENED, self._on_hedge_opened)
        message_bus.unsubscribe(TOPIC_HEDGE_CLOSED, self._on_hedge_closed)
        message_bus.unsubscribe(TOPIC_EW_WAVE_CONTEXT, self._on_wave_context)
        if self._client:
            await self._client.aclose()
        logger.info("CoworkBridge stopped")

    async def _send(self, event_type: str, agent_id: str, data: dict):
        if not self._enabled or not self._client:
            return
        try:
            await self._client.post(
                f"{self._url}/api/external/event",
                json={
                    "source": "u2algo",
                    "event_type": event_type,
                    "agent_id": agent_id,
                    "data": data,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                },
            )
        except Exception as e:
            logger.debug("Cowork bridge failed: %s", e)

    async def _on_trade_opened(self, msg: AgentMessage):
        await self._send("trade_opened", "ew-smc-bot", msg.payload)

    async def _on_trade_closed(self, msg: AgentMessage):
        await self._send("trade_closed", "ew-smc-bot", msg.payload)

    async def _on_tp1_hit(self, msg: AgentMessage):
        await self._send("agent_message", "ew-smc-bot", {
            "to": "hedge-bot",
            "message": f"TP1 hit {msg.payload.get('symbol', '?')}",
            **msg.payload,
        })

    async def _on_hedge_opened(self, msg: AgentMessage):
        await self._send("hedge_opened", "hedge-bot", msg.payload)

    async def _on_hedge_closed(self, msg: AgentMessage):
        await self._send("hedge_closed", "hedge-bot", msg.payload)

    async def _on_wave_context(self, msg: AgentMessage):
        await self._send("agent_message", "ew-smc-bot", {
            "to": "hedge-bot",
            "message": f"Wave {msg.payload.get('wave_count', '?')} on {msg.payload.get('symbol', '?')}",
            **msg.payload,
        })

    async def send_bot_status(self, bot_name: str, is_running: bool):
        """Call directly from bot start/stop handlers."""
        event_type = "bot_started" if is_running else "bot_stopped"
        await self._send(event_type, bot_name, {"is_running": is_running})


# Module singleton
cowork_bridge = CoworkBridge()
```

### Configuration

Add to `ai-engine/src/config.py`:
```python
cowork_bridge_url: str = os.getenv("COWORK_BRIDGE_URL", "http://localhost:8888")
cowork_bridge_enabled: bool = os.getenv("COWORK_BRIDGE_ENABLED", "false").lower() == "true"
```

### Startup Integration

Add to `ai-engine/src/main.py` lifespan:
```python
if settings.cowork_bridge_enabled:
    from src.services.cowork_bridge import cowork_bridge
    cowork_bridge._url = settings.cowork_bridge_url
    await cowork_bridge.start()
```

---

## Files

| File | Change |
|------|--------|
| `ai-engine/src/services/cowork_bridge.py` | New — bridge service (~100 lines) |
| `ai-engine/src/config.py` | Add COWORK_BRIDGE_URL/ENABLED (~3 lines) |
| `ai-engine/src/main.py` | Start bridge in lifespan (~5 lines) |

### Estimated Scope
- ~108 lines total
