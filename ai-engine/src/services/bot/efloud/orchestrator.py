"""EfloudOrchestrator — runtime loop with BotOrchestrator-compatible surface.

Drop-in for the strategy dispatcher in src/services/ew_smc_bot.py:
exposes start() / stop() / is_running / run_cycle() / get_status() so it
can sit alongside the existing EW+SMC orchestrator without API changes.

Skeleton: the per-cycle scan + signal->execution wiring ports in a
follow-up commit. Tests here pin lifecycle invariants (idempotent
start/stop, single async task) — those don't change once the inner
pipeline is filled in.
"""

import asyncio
import logging
from typing import Any

from .config import EfloudConfig

log = logging.getLogger(__name__)


class EfloudOrchestrator:
    """In-process efloud strategy runtime; spawned as an asyncio task."""

    def __init__(self, config: EfloudConfig | None = None):
        self.config = config or EfloudConfig()
        self._task: asyncio.Task | None = None
        self._stop_event = asyncio.Event()
        self._cycle_count = 0

    @property
    def is_running(self) -> bool:
        return self._task is not None and not self._task.done()

    async def start(self) -> None:
        """Idempotent: calling start twice is a no-op."""
        if self.is_running:
            log.info("EfloudOrchestrator.start: already running, skipping")
            return
        self._stop_event.clear()
        self._task = asyncio.create_task(self._run_forever())

    async def stop(self) -> None:
        """Graceful shutdown — wait for the current cycle to finish."""
        if not self.is_running:
            return
        self._stop_event.set()
        try:
            await self._task
        except asyncio.CancelledError:
            pass
        self._task = None

    async def run_cycle(self) -> None:
        """Single scan over config.symbols. Skeleton until pipeline ports."""
        for symbol in self.config.symbols:
            await self._scan_symbol(symbol)
        self._cycle_count += 1

    async def _scan_symbol(self, symbol: str) -> None:
        """Hook point for the signal pipeline + execution. Skeleton no-op."""
        return None

    async def _run_forever(self) -> None:
        while not self._stop_event.is_set():
            try:
                await self.run_cycle()
            except Exception:
                log.exception("EfloudOrchestrator cycle failed")
            try:
                await asyncio.wait_for(self._stop_event.wait(), timeout=60.0)
            except asyncio.TimeoutError:
                continue

    def get_status(self) -> dict[str, Any]:
        return {
            "strategy": "efloud",
            "is_running": self.is_running,
            "cycle_count": self._cycle_count,
            "testnet": self.config.testnet,
            "min_confluence": self.config.min_confluence,
            "min_rr": self.config.min_rr,
            "risk_per_trade_pct": self.config.risk_per_trade_pct,
        }
