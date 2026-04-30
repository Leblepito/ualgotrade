"""EfloudOrchestrator — runtime loop with BotOrchestrator-compatible surface.

Drop-in for the strategy dispatcher in src/services/ew_smc_bot.py:
exposes start() / stop() / is_running / run_cycle() / get_status() so it
can sit alongside the existing EW+SMC orchestrator without API changes.

Per-symbol pipeline (Task 1.2): _scan_symbol fetches OHLCV via the
_runtime helper and runs signals.compute_signal. Signal -> position
execution wiring lands in Chunk 3 (Task 2.x).
"""

import asyncio
import logging
from typing import Any

from .config import EfloudConfig
from .signals import SignalResult, compute_signal
from ._runtime import fetch_ohlcv_for_symbol

log = logging.getLogger(__name__)


class EfloudOrchestrator:
    """In-process efloud strategy runtime; spawned as an asyncio task."""

    def __init__(self, config: EfloudConfig | None = None):
        self.config = config or EfloudConfig()
        self._task: asyncio.Task | None = None
        self._stop_event = asyncio.Event()
        self._cycle_count = 0
        self._signal_count = 0
        self._last_signals: dict[str, SignalResult] = {}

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
        """One scan pass over all configured symbols.

        Counts the cycle even when individual symbol scans fail (they're
        logged but not propagated). One symbol's transient fetch error
        must not kill the rest of the loop.
        """
        for symbol in self.config.symbols:
            try:
                await self._scan_symbol(symbol)
            except Exception:
                log.exception("efloud _scan_symbol(%s) raised", symbol)
        self._cycle_count += 1

    async def _scan_symbol(self, symbol: str) -> SignalResult | None:
        """Fetch 4-TF OHLCV, compute the best signal, record it.

        Returns the signal (for callers/tests). Increments _signal_count
        and fills _last_signals[symbol]. Empty data → no compute call →
        return None. Compute exceptions are swallowed (logged) so a
        single symbol's indicator bug doesn't propagate up to run_cycle.

        No execution wiring yet — that lands in Chunk 3 (Task 2.x).
        """
        ohlcv_by_tf = await fetch_ohlcv_for_symbol(symbol, self.config)
        if not any(ohlcv_by_tf.values()):
            return None
        try:
            signal = compute_signal(
                symbol=symbol, ohlcv_by_tf=ohlcv_by_tf, config=self.config,
            )
        except Exception:
            log.exception("efloud compute_signal(%s) failed", symbol)
            return None
        if signal is None:
            return None
        self._signal_count += 1
        self._last_signals[symbol] = signal
        log.info(
            "efloud signal: %s %s @ %.4f score=%.1f rr=%.2f",
            symbol, signal.direction, signal.entry_price,
            signal.confluence_score, signal.risk_reward,
        )
        return signal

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
