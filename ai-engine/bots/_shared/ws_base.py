"""
Shared WebSocket Base
======================
Kanal bazlı WS broadcast — her bot import eder.
"""

from fastapi import WebSocket
from loguru import logger


class WSBase:
    """Kanal bazlı WebSocket yöneticisi."""

    def __init__(self, channels: list[str] = None):
        self._channels: dict[str, list[WebSocket]] = {}
        for ch in (channels or []):
            self._channels[ch] = []

    async def connect(self, ws: WebSocket, channel: str):
        await ws.accept()
        self._channels.setdefault(channel, []).append(ws)

    def disconnect(self, ws: WebSocket, channel: str):
        conns = self._channels.get(channel, [])
        if ws in conns:
            conns.remove(ws)

    async def broadcast(self, channel: str, data: dict):
        dead = []
        for ws in self._channels.get(channel, []):
            try:
                await ws.send_json(data)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self._channels[channel].remove(ws)
