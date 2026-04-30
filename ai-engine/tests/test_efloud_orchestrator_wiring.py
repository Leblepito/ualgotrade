"""Integration tests for the wired EfloudOrchestrator loop.

Pins the contract introduced in Task 1.2 (and extended by 1.3+):
  - _scan_symbol fetches OHLCV via _runtime helper
  - _scan_symbol calls signals.compute_signal with real data
  - signal counter advances when a signal is produced
  - empty data short-circuits without crash
"""

import pytest
from src.services.bot.efloud import EfloudConfig
from src.services.bot.efloud.orchestrator import EfloudOrchestrator
from src.services.bot.efloud.signals import SignalResult


def _make_signal(symbol: str = "BTCUSDT", direction: str = "long") -> SignalResult:
    """Build a SignalResult with the real dataclass field shape.

    Spec used a slightly-divergent stub; the actual dataclass has:
      confluence_score: int, risk_reward: float, timestamp_ms: int,
      reasons: list[str].  We use the real fields so the test reflects
      the production contract.
    """
    return SignalResult(
        symbol=symbol,
        direction=direction,  # type: ignore[arg-type]
        confluence_score=72,
        entry_price=1.5,
        stop_loss=1.0,
        take_profit_1=2.0,
        take_profit_2=2.5,
        risk_reward=2.5,
        timestamp_ms=1_700_000_000_000,
        reasons=["test-fixture"],
    )


@pytest.mark.asyncio
class TestScanSymbolWiring:
    async def test_no_data_no_signal_no_state_change(self, monkeypatch):
        """When fetch returns empty, no signal call and no counter advance."""
        compute_calls = []

        async def fake_fetch(symbol, config, **_):
            return {}

        def fake_compute(*, symbol, ohlcv_by_tf, config):
            compute_calls.append(symbol)
            return None

        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol",
            fake_fetch,
        )
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.compute_signal",
            fake_compute,
        )

        orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT"]))
        result = await orch._scan_symbol("BTCUSDT")

        assert result is None
        assert orch._signal_count == 0
        # Empty fetch -> don't even call compute_signal
        assert compute_calls == []

    async def test_data_but_no_signal(self, monkeypatch):
        """When fetch succeeds but compute returns None, counter stays at 0."""

        async def fake_fetch(symbol, config, **_):
            return {
                "4h": [[1, 1, 2, 0, 1, 10]] * 50,
                "1h": [[1, 1, 2, 0, 1, 10]] * 50,
                "15m": [[1, 1, 2, 0, 1, 10]] * 50,
            }

        compute_seen = []

        def fake_compute(*, symbol, ohlcv_by_tf, config):
            compute_seen.append(symbol)
            return None

        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol",
            fake_fetch,
        )
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.compute_signal",
            fake_compute,
        )

        orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT"]))
        result = await orch._scan_symbol("BTCUSDT")

        assert result is None
        assert orch._signal_count == 0
        assert compute_seen == ["BTCUSDT"]  # compute WAS called

    async def test_signal_present_increments_counter_and_records(self, monkeypatch):
        """Signal returned -> counter advances + last-signal recorded."""

        async def fake_fetch(symbol, config, **_):
            return {
                "4h": [[1, 1, 2, 0, 1, 10]] * 50,
                "1h": [[1, 1, 2, 0, 1, 10]] * 50,
                "15m": [[1, 1, 2, 0, 1, 10]] * 50,
            }

        sig = _make_signal()

        def fake_compute(*, symbol, ohlcv_by_tf, config):
            return sig

        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol",
            fake_fetch,
        )
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.compute_signal",
            fake_compute,
        )

        orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT"]))
        result = await orch._scan_symbol("BTCUSDT")

        assert result is sig
        assert orch._signal_count == 1
        assert orch._last_signals.get("BTCUSDT") is sig

    async def test_compute_exception_isolated(self, monkeypatch):
        """If compute_signal raises, _scan_symbol returns None without crashing.

        run_cycle wraps _scan_symbol in try/except (verified separately) but
        defense-in-depth: the helper itself shouldn't bubble up.
        """

        async def fake_fetch(symbol, config, **_):
            return {"4h": [[1, 1, 2, 0, 1, 10]] * 50}

        def fake_compute(*, symbol, ohlcv_by_tf, config):
            raise RuntimeError("indicator math broke")

        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol",
            fake_fetch,
        )
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.compute_signal",
            fake_compute,
        )

        orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT"]))
        # Must not raise
        result = await orch._scan_symbol("BTCUSDT")
        assert result is None
        assert orch._signal_count == 0


@pytest.mark.asyncio
class TestRunCycleScans:
    async def test_run_cycle_scans_all_symbols(self, monkeypatch):
        scanned = []

        async def fake_scan(self, symbol):
            scanned.append(symbol)
            return None

        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.EfloudOrchestrator._scan_symbol",
            fake_scan,
        )
        orch = EfloudOrchestrator(
            config=EfloudConfig(symbols=["BTCUSDT", "ETHUSDT", "SOLUSDT"])
        )
        await orch.run_cycle()
        assert scanned == ["BTCUSDT", "ETHUSDT", "SOLUSDT"]
        assert orch._cycle_count == 1

    async def test_run_cycle_per_symbol_failure_isolated(self, monkeypatch):
        """One symbol's scan failure doesn't stop the loop."""
        scanned = []

        async def fake_scan(self, symbol):
            scanned.append(symbol)
            if symbol == "ETHUSDT":
                raise RuntimeError("transient fetch fail")
            return None

        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.EfloudOrchestrator._scan_symbol",
            fake_scan,
        )
        orch = EfloudOrchestrator(
            config=EfloudConfig(symbols=["BTCUSDT", "ETHUSDT", "SOLUSDT"])
        )
        await orch.run_cycle()  # must not raise
        # All three attempted despite the middle one failing
        assert scanned == ["BTCUSDT", "ETHUSDT", "SOLUSDT"]


@pytest.mark.asyncio
class TestRunCycleSafetyGate:
    async def test_breaker_tripped_skips_all_scans(self, monkeypatch):
        """When breaker is tripped, scan loop must NOT call _scan_symbol."""
        scanned = []
        async def fake_scan(self, symbol):
            scanned.append(symbol)
            return None
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.EfloudOrchestrator._scan_symbol",
            fake_scan,
        )

        from src.services.bot.efloud.safety import BreakerState
        async def fake_load_breaker(self):
            return BreakerState(tripped=True, reason="manual",
                                detail="operator pressed stop")
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.EfloudOrchestrator._load_breaker_state",
            fake_load_breaker,
        )

        orch = EfloudOrchestrator(config=EfloudConfig(
            symbols=["BTCUSDT", "ETHUSDT"]
        ))
        await orch.run_cycle()

        assert scanned == []
        assert orch._cycle_count == 1  # cycle still observed
        # last_breaker recorded for /status reporting
        assert orch._last_breaker is not None
        assert orch._last_breaker.tripped is True
        assert orch._last_breaker.reason == "manual"

    async def test_breaker_clear_runs_all_scans(self, monkeypatch):
        scanned = []
        async def fake_scan(self, symbol):
            scanned.append(symbol)
            return None
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.EfloudOrchestrator._scan_symbol",
            fake_scan,
        )

        from src.services.bot.efloud.safety import BreakerState
        async def fake_load_breaker(self):
            return BreakerState(tripped=False)
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.EfloudOrchestrator._load_breaker_state",
            fake_load_breaker,
        )

        orch = EfloudOrchestrator(config=EfloudConfig(
            symbols=["BTCUSDT", "ETHUSDT"]
        ))
        await orch.run_cycle()

        assert scanned == ["BTCUSDT", "ETHUSDT"]
        assert orch._cycle_count == 1
        assert orch._last_breaker is not None
        assert orch._last_breaker.tripped is False

    async def test_breaker_load_failure_falls_back_to_clear(self, monkeypatch):
        """If DB load raises, default to NOT tripped — don't strand the bot.

        Rationale: a transient DB hiccup shouldn't halt trading. The bot's
        in-memory breaker state from prior cycles is the authoritative cache;
        DB is the durable backup. Chunk 4 adds proper save/load paired with
        in-memory caching.
        """
        scanned = []
        async def fake_scan(self, symbol):
            scanned.append(symbol)
            return None
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.EfloudOrchestrator._scan_symbol",
            fake_scan,
        )

        async def fake_load_breaker(self):
            raise RuntimeError("db connection lost")
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.EfloudOrchestrator._load_breaker_state",
            fake_load_breaker,
        )

        orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT"]))
        # Must not raise; should treat as not-tripped + scan as usual
        await orch.run_cycle()

        # Implementation choice: when load_breaker raises, _last_breaker
        # should be a default BreakerState() (not None, not the prior tripped state).
        from src.services.bot.efloud.safety import BreakerState
        assert isinstance(orch._last_breaker, BreakerState)
        assert orch._last_breaker.tripped is False
        # Scans still ran
        assert scanned == ["BTCUSDT"]


@pytest.mark.asyncio
class TestLoadBreakerStateDefault:
    """The default _load_breaker_state implementation (DB path)."""

    async def test_no_platform_user_id_returns_default_state(self, monkeypatch):
        """No PLATFORM_USER_ID env → default BreakerState() (not tripped)."""
        monkeypatch.delenv("PLATFORM_USER_ID", raising=False)

        orch = EfloudOrchestrator(config=EfloudConfig())
        state = await orch._load_breaker_state()

        from src.services.bot.efloud.safety import BreakerState
        assert isinstance(state, BreakerState)
        assert state.tripped is False
