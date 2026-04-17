"""
WebSocket Manager
==================
Kanal bazlı (signals, trades) WS bağlantılarını yönetir.
"""

from fastapi import WebSocket
from loguru import logger


class WSManager:
    """Kanal bazlı WebSocket bağlantı yöneticisi."""

    def __init__(self):
        self._channels: dict[str, list[WebSocket]] = {
            "signals": [],
            "trades": [],
        }

    async def connect(self, ws: WebSocket, channel: str):
        await ws.accept()
        self._channels.setdefault(channel, []).append(ws)
        logger.info(
            f"WS +1 [{channel}] | aktif: {len(self._channels[channel])}"
        )

    def disconnect(self, ws: WebSocket, channel: str):
        conns = self._channels.get(channel, [])
        if ws in conns:
            conns.remove(ws)
        logger.info(
            f"WS -1 [{channel}] | aktif: {len(conns)}"
        )

    async def _broadcast(self, channel: str, data: dict):
        """Bir kanaldaki tüm client'lara JSON gönder."""
        conns = self._channels.get(channel, [])
        dead: list[WebSocket] = []

        for ws in conns:
            try:
                await ws.send_json(data)
            except Exception:
                dead.append(ws)

        for ws in dead:
            conns.remove(ws)

    async def broadcast_signal(self, data: dict):
        await self._broadcast("signals", data)

    async def broadcast_trade(self, data: dict):
        await self._broadcast("trades", data)
