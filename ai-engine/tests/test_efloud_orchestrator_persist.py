"""Task 3.1 + 3.2 — efloud state persistence + hydration.

Verifies that:
  - run_cycle calls save_efloud_state once per cycle when PLATFORM_USER_ID is set
  - persist is skipped when env unset (no warning spam, no DB hit)
  - persist failures are logged but never propagate (cycle keeps running)
  - start() hydrates positions + breaker from efloud_state on first run
  - load failures during start() don't prevent the orchestrator from starting
"""
import asyncio
import pytest
from unittest.mock import AsyncMock, patch

from src.services.bot.efloud.orchestrator import EfloudOrchestrator
from src.services.bot.efloud.config import EfloudConfig
from src.services.bot.efloud.db_repository import EfloudStateSnapshot


# ─────────────────────────── Task 3.1: persist after cycle ───────────────────────────


@pytest.mark.asyncio
async def test_run_cycle_persists_state_when_user_id_set(monkeypatch):
    monkeypatch.setenv("PLATFORM_USER_ID", "user-1")
    cfg = EfloudConfig(symbols=["BTCUSDT"])
    orch = EfloudOrchestrator(config=cfg)

    fake_save = AsyncMock()
    fake_load_snap = EfloudStateSnapshot()
    fake_load = AsyncMock(return_value=fake_load_snap)

    with patch("src.services.bot.efloud.orchestrator.load_efloud_state", fake_load), \
         patch("src.services.bot.efloud.orchestrator.save_efloud_state", fake_save), \
         patch("src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol",
               AsyncMock(return_value={"1d": [], "4h": [], "1h": [], "15m": []})):
        await orch.run_cycle()

    assert fake_save.await_count == 1
    args, kwargs = fake_save.await_args
    assert kwargs["user_id"] == "user-1"
    snap = kwargs["snapshot"]
    assert snap.breaker_state.tripped is False
    assert snap.positions == []  # no signal → no position
    assert snap.telemetry["cycle_count"] == 1
    assert snap.telemetry["signal_count"] == 0
    assert snap.telemetry["position_count"] == 0


@pytest.mark.asyncio
async def test_run_cycle_skips_persist_when_user_id_unset(monkeypatch):
    monkeypatch.delenv("PLATFORM_USER_ID", raising=False)
    orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT"]))
    fake_save = AsyncMock()
    with patch("src.services.bot.efloud.orchestrator.save_efloud_state", fake_save), \
         patch("src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol",
               AsyncMock(return_value={"1d": [], "4h": [], "1h": [], "15m": []})):
        await orch.run_cycle()
    assert fake_save.await_count == 0


@pytest.mark.asyncio
async def test_run_cycle_persist_failure_does_not_propagate(monkeypatch, caplog):
    monkeypatch.setenv("PLATFORM_USER_ID", "user-1")
    orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT"]))
    fake_save = AsyncMock(side_effect=RuntimeError("DB down"))
    fake_load = AsyncMock(return_value=EfloudStateSnapshot())
    with patch("src.services.bot.efloud.orchestrator.load_efloud_state", fake_load), \
         patch("src.services.bot.efloud.orchestrator.save_efloud_state", fake_save), \
         patch("src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol",
               AsyncMock(return_value={"1d": [], "4h": [], "1h": [], "15m": []})):
        await orch.run_cycle()  # must not raise
    assert "efloud state persist failed" in caplog.text


# ─────────────────────────── Task 3.2: hydrate on start() ───────────────────────────


@pytest.mark.asyncio
async def test_start_loads_positions_from_snapshot(monkeypatch):
    monkeypatch.setenv("PLATFORM_USER_ID", "user-1")
    from src.services.bot.efloud.lifecycle import LivePosition, Entry
    from src.services.bot.efloud.safety import BreakerState

    persisted_position = LivePosition(
        id="pos-abc", symbol="BTCUSDT", direction="LONG",
        entries=[Entry("e1", 50000.0, 0.001, "2026-05-01T00:00:00+00:00", "initial")],
        sl=49000.0, tp1=51000.0, tp2=52000.0,
        opened_at="2026-05-01T00:00:00+00:00",
    )
    persisted_breaker = BreakerState(
        tripped=True, reason="daily_loss", consecutive_losses=3,
    )
    snap = EfloudStateSnapshot(breaker_state=persisted_breaker, positions=[persisted_position])

    fake_load = AsyncMock(return_value=snap)
    fake_save = AsyncMock()
    orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT"]))
    with patch("src.services.bot.efloud.orchestrator.load_efloud_state", fake_load), \
         patch("src.services.bot.efloud.orchestrator.save_efloud_state", fake_save), \
         patch("src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol",
               AsyncMock(return_value={"1d": [], "4h": [], "1h": [], "15m": []})):
        await orch.start()
        # Hydration is awaited synchronously inside start() — assert immediately.
        assert len(orch.executor.lifecycle.positions) == 1
        assert orch.executor.lifecycle.positions[0].id == "pos-abc"
        assert orch._last_breaker is not None
        assert orch._last_breaker.tripped is True
        await orch.stop()


@pytest.mark.asyncio
async def test_start_handles_load_failure_without_raising(monkeypatch, caplog):
    monkeypatch.setenv("PLATFORM_USER_ID", "user-1")
    fake_load = AsyncMock(side_effect=RuntimeError("DB unreachable"))
    fake_save = AsyncMock()
    orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT"]))
    with patch("src.services.bot.efloud.orchestrator.load_efloud_state", fake_load), \
         patch("src.services.bot.efloud.orchestrator.save_efloud_state", fake_save), \
         patch("src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol",
               AsyncMock(return_value={"1d": [], "4h": [], "1h": [], "15m": []})):
        await orch.start()
        try:
            assert orch.executor.lifecycle.positions == []
        finally:
            await orch.stop()
    assert "efloud state load failed" in caplog.text
