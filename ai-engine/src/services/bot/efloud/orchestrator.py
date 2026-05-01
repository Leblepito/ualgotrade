"""EfloudOrchestrator — runtime loop with BotOrchestrator-compatible surface.

Drop-in for the strategy dispatcher in src/services/ew_smc_bot.py:
exposes start() / stop() / is_running / run_cycle() / get_status() so it
can sit alongside the existing EW+SMC orchestrator without API changes.

Per-symbol pipeline (Task 1.2): _scan_symbol fetches OHLCV via the
_runtime helper and runs signals.compute_signal.

Execution wiring (Chunk 3 Task 2.3): _scan_symbol now also calls
self.executor.open_position when a signal fires. Live deps (client,
gateway, seal_service) are optional constructor kwargs; absent → paper
mode. Per-symbol asyncio locks prevent two concurrent scans of the same
symbol from both opening positions.
"""

import asyncio
import logging
import os
from typing import Any

from .config import EfloudConfig
from .signals import SignalResult, compute_signal
from ._runtime import fetch_ohlcv_for_symbol
from ._executor import EfloudExecutor
from .db_repository import (
    load_efloud_state, save_efloud_state, EfloudStateSnapshot,
)
from ._status import build_status_dict

log = logging.getLogger(__name__)


class EfloudOrchestrator:
    """In-process efloud strategy runtime; spawned as an asyncio task."""

    def __init__(
        self,
        config: EfloudConfig | None = None,
        *,
        client=None,
        gateway=None,
        seal_service=None,
    ):
        self.config = config or EfloudConfig()
        self._task: asyncio.Task | None = None
        self._stop_event = asyncio.Event()
        self._cycle_count = 0
        self._signal_count = 0
        self._position_count = 0
        self._last_signals: dict[str, SignalResult] = {}
        self._last_breaker = None  # populated each cycle by _load_breaker_state
        self._symbol_locks: dict[str, asyncio.Lock] = {}
        self.executor = EfloudExecutor(
            client=client, gateway=gateway, seal_service=seal_service,
        )

    def _get_symbol_lock(self, symbol: str) -> asyncio.Lock:
        return self._symbol_locks.setdefault(symbol, asyncio.Lock())

    @property
    def is_running(self) -> bool:
        return self._task is not None and not self._task.done()

    async def start(self) -> None:
        """Idempotent: calling start twice is a no-op.

        On first start: hydrate breaker + positions from efloud_state when
        PLATFORM_USER_ID is configured. Load failures are logged and the
        orchestrator continues with empty state — better to scan than to
        refuse to boot when the DB is briefly unreachable (CLAUDE.md inv #1).
        """
        if self.is_running:
            log.info("EfloudOrchestrator.start: already running, skipping")
            return
        await self._hydrate_from_snapshot()
        self._stop_event.clear()
        self._task = asyncio.create_task(self._run_forever())

    async def _hydrate_from_snapshot(self) -> None:
        """Best-effort load of breaker + positions from efloud_state.

        Uses the top-level `load_efloud_state` alias so unit tests can
        patch it via `src.services.bot.efloud.orchestrator.load_efloud_state`.
        """
        user_id = os.getenv("PLATFORM_USER_ID")
        if not user_id:
            log.warning(
                "PLATFORM_USER_ID env unset — efloud cannot hydrate persisted "
                "state on start. Open positions from prior runs will not be "
                "restored.",
            )
            return
        try:
            from src.services.db import db_pool
            snap = await load_efloud_state(db_pool, user_id=user_id)
        except Exception as exc:
            log.warning(
                "efloud state load failed: %s — starting with empty state", exc,
            )
            return
        self._last_breaker = snap.breaker_state
        self.executor.lifecycle.positions = list(snap.positions)
        log.info(
            "efloud hydrated: %d positions, breaker_tripped=%s",
            len(snap.positions), snap.breaker_state.tripped,
        )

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
        """One scan pass. Always increments cycle_count.

        Order:
          1. Increment cycle counter
          2. Load breaker state (DB-persisted; defaults to not-tripped on errors)
          3. If tripped: log + skip scans
          4. Else: scan each symbol with per-symbol try/except
          5. Persist state snapshot (best-effort; failures logged not raised)
        """
        self._cycle_count += 1
        try:
            breaker = await self._load_breaker_state()
        except Exception:
            log.exception("efloud breaker load raised — defaulting to clear")
            from .safety import BreakerState
            breaker = BreakerState()
        self._last_breaker = breaker
        if breaker.tripped:
            log.warning(
                "efloud cycle %d: breaker tripped (reason=%s detail=%r) — "
                "skipping all scans this cycle",
                self._cycle_count, breaker.reason, breaker.detail,
            )
        else:
            for symbol in self.config.symbols:
                try:
                    await self._scan_symbol(symbol)
                except Exception:
                    log.exception("efloud _scan_symbol(%s) raised", symbol)
        await self._persist_state()

    async def _load_breaker_state(self):
        """Load BreakerState from efloud_state for the platform user.

        Uses the top-level `load_efloud_state` alias so unit tests can
        patch it via `src.services.bot.efloud.orchestrator.load_efloud_state`.

        Resolution:
          1. Read PLATFORM_USER_ID env var
          2. If unset: return default BreakerState() (NOT tripped) + log warning
          3. If set: query efloud_state via load_efloud_state(db_pool, user_id=...)
             - Empty row → default state
             - Found row → snapshot.breaker_state
          4. Any exception (DB unreachable, schema missing, etc.) → default state
             + log. Bot keeps scanning rather than getting stranded.
        """
        from .safety import BreakerState
        user_id = os.getenv("PLATFORM_USER_ID")
        if not user_id:
            log.warning(
                "PLATFORM_USER_ID env unset; efloud breaker check using default "
                "(not-tripped) state. Set PLATFORM_USER_ID to enable persistent "
                "breaker behavior."
            )
            return BreakerState()
        try:
            from src.services.db import db_pool
            snap = await load_efloud_state(db_pool, user_id=user_id)
            return snap.breaker_state
        except Exception as exc:
            log.warning("efloud breaker load failed: %s — defaulting to not tripped", exc)
            return BreakerState()

    async def _persist_state(self) -> None:
        """Snapshot runtime state to efloud_state. Best-effort: errors are
        logged but never raised so the cycle loop keeps running.

        `save_efloud_state` and `EfloudStateSnapshot` are imported at the
        TOP of this module so unit tests can patch them via
        `src.services.bot.efloud.orchestrator.save_efloud_state`. Do NOT
        re-import locally here — that would re-bind to db_repository's
        namespace and silently bypass the test's patch.
        """
        user_id = os.getenv("PLATFORM_USER_ID")
        if not user_id:
            return  # Already warned in _load_breaker_state on first cycle
        try:
            from src.services.db import db_pool
            from .safety import BreakerState
            snapshot = EfloudStateSnapshot(
                breaker_state=self._last_breaker or BreakerState(),
                positions=list(self.executor.lifecycle.positions),
                telemetry={
                    "cycle_count": self._cycle_count,
                    "signal_count": self._signal_count,
                    "position_count": self._position_count,
                },
            )
            await save_efloud_state(db_pool, user_id=user_id, snapshot=snapshot)
        except Exception as exc:
            log.warning("efloud state persist failed: %s", exc)

    async def _scan_symbol(self, symbol: str) -> SignalResult | None:
        """Per-symbol scan + execution. Returns the signal (or None).

        Acquires a per-symbol asyncio lock so two concurrent run_cycle
        scans of the same symbol cannot both open a position.

        Short-circuits if a position for this symbol is already open
        (regardless of direction). On signal: invokes
        self.executor.open_position; increments _position_count when
        the executor returns a position.

        Compute and execution exceptions are swallowed (logged) so a
        single symbol's bug doesn't propagate to run_cycle.
        """
        async with self._get_symbol_lock(symbol):
            # Short-circuit when a position is already open for this symbol.
            # Lifecycle.open_positions filters by is_open + symbol.
            if self.executor.lifecycle.open_positions(symbol=symbol):
                log.debug(
                    "efloud _scan_symbol(%s): position already open, skipping scan",
                    symbol,
                )
                return None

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

            try:
                opened = await self.executor.open_position(signal, self.config)
                if opened is not None:
                    self._position_count += 1
            except Exception:
                log.exception(
                    "efloud open_position(%s) raised — signal recorded, position not opened",
                    symbol,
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
        """Return a BotOrchestrator-compatible status dict.

        Uses the pure `build_status_dict` mapper so the schema stays in
        sync with what soak monitors + the frontend expect from EW+SMC.
        TUZAK 8 fix: every field that consumers regex over is populated
        as a real value (int / bool / float) — never null.
        """
        from .safety import BreakerState
        return build_status_dict(
            config=self.config,
            is_running=self.is_running,
            cycle_count=self._cycle_count,
            signal_count=self._signal_count,
            position_count=self._position_count,
            breaker=self._last_breaker or BreakerState(),
            positions=list(self.executor.lifecycle.positions),
        )
