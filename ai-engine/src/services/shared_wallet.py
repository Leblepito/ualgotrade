"""Singleton wallet service shared between EW-SMC and Hedge bots."""
from __future__ import annotations

import time
from typing import Dict, List


class SharedWalletService:
    def __init__(self) -> None:
        self._total_balance: float = 0.0
        self._available_balance: float = 0.0
        self._positions: List[Dict] = []
        self._last_update: float = 0.0

    def update(self, total_balance: float, available_balance: float, positions: list) -> None:
        self._total_balance = total_balance
        self._available_balance = available_balance
        self._positions = list(positions)
        self._last_update = time.time()

    def snapshot(self) -> dict:
        return {
            "total_balance": self._total_balance,
            "available_balance": self._available_balance,
            "positions": self._positions.copy(),
            "last_update": self._last_update,
        }

    @property
    def stale(self) -> bool:
        return (time.time() - self._last_update) > 30


# Module-level singleton
shared_wallet = SharedWalletService()
