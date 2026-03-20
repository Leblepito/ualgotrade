"""CoworkBridge — Forward u2Algo MessageBus events to COWORK-main 3D visualization.

One-way bridge: u2Algo events → HTTP POST → COWORK-main /api/external/event.
COWORK-main's WebSocket (2s tick) picks up the events and pushes to 3D world.
"""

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
        """Subscribe to MessageBus topics and start forwarding."""
        self._client = httpx.AsyncClient(timeout=5)
        self._enabled = True
        message_bus.subscribe(TOPIC_POSITION_OPENED, self._on_trade_opened)
        message_bus.subscribe(TOPIC_POSITION_CLOSED, self._on_trade_closed)
        message_bus.subscribe(TOPIC_POSITION_TP1_HIT, self._on_tp1_hit)
        message_bus.subscribe(TOPIC_HEDGE_OPENED, self._on_hedge_opened)
        message_bus.subscribe(TOPIC_HEDGE_CLOSED, self._on_hedge_closed)
        message_bus.subscribe(TOPIC_EW_WAVE_CONTEXT, self._on_wave_context)
        message_bus.subscribe(TOPIC_HEDGE_RANGE_UPDATE, self._on_range_update)
        logger.info("CoworkBridge started → %s", self._url)

    async def stop(self):
        """Unsubscribe and cleanup."""
        self._enabled = False
        message_bus.unsubscribe(TOPIC_POSITION_OPENED, self._on_trade_opened)
        message_bus.unsubscribe(TOPIC_POSITION_CLOSED, self._on_trade_closed)
        message_bus.unsubscribe(TOPIC_POSITION_TP1_HIT, self._on_tp1_hit)
        message_bus.unsubscribe(TOPIC_HEDGE_OPENED, self._on_hedge_opened)
        message_bus.unsubscribe(TOPIC_HEDGE_CLOSED, self._on_hedge_closed)
        message_bus.unsubscribe(TOPIC_EW_WAVE_CONTEXT, self._on_wave_context)
        message_bus.unsubscribe(TOPIC_HEDGE_RANGE_UPDATE, self._on_range_update)
        if self._client:
            await self._client.aclose()
            self._client = None
        logger.info("CoworkBridge stopped")

    async def _send(self, event_type: str, agent_id: str, data: dict):
        """POST event to COWORK-main external endpoint."""
        if not self._enabled or not self._client:
            return
        try:
            # Support both /api/external/event (localhost) and /external/event (ireska proxy)
            event_path = "/external/event" if "/cowork-api" in self._url else "/api/external/event"
            await self._client.post(
                f"{self._url}{event_path}",
                json={
                    "source": "u2algo",
                    "event_type": event_type,
                    "agent_id": agent_id,
                    "data": data,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                },
            )
        except Exception as e:
            logger.debug("Cowork bridge event failed: %s", e)

        # Also send to Telegram for important events
        telegram_events = {"trade_opened", "trade_closed", "bot_started", "bot_stopped", "hedge_opened"}
        if event_type in telegram_events:
            try:
                from src.services.telegram_bot import send_alert
                icon_map = {
                    "trade_opened": "📈", "trade_closed": "📉",
                    "bot_started": "🤖", "bot_stopped": "⏹️",
                    "hedge_opened": "🛡️",
                }
                icon = icon_map.get(event_type, "📡")
                msg = f"{icon} <b>u2Supervisor:</b> {event_type} → {agent_id}"
                if data.get("symbol"):
                    msg += f"\nSymbol: <code>{data['symbol']}</code>"
                if data.get("direction"):
                    msg += f" | {data['direction']}"
                await send_alert(msg)
            except Exception:
                pass

    # ── MessageBus Handlers ──────────────────────────────────────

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

    async def _on_range_update(self, msg: AgentMessage):
        await self._send("status_change", "hedge-bot", {
            "status": "working",
            "message": f"Range update {msg.payload.get('symbol', '?')}",
            **msg.payload,
        })

    # ── Direct Calls (from bot start/stop handlers) ──────────────

    async def send_bot_status(self, bot_name: str, is_running: bool):
        """Call from bot start/stop handlers to notify COWORK-main."""
        event_type = "bot_started" if is_running else "bot_stopped"
        await self._send(event_type, bot_name, {"is_running": is_running})

    async def send_regime_change(self, regime: str, adx: float):
        """Call when market regime changes."""
        await self._send("status_change", "trading-director", {
            "regime": regime,
            "adx": round(adx, 2),
            "message": f"Market regime: {regime} (ADX={adx:.1f})",
        })


# Module singleton
cowork_bridge = CoworkBridge()
