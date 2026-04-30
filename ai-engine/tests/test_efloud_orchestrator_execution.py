"""Orchestrator execution wiring tests — Chunk 3 Task 2.3.

Pins:
  - signal triggers executor.open_position (paper by default)
  - existing open position short-circuits scan (no fetch, no signal compute)
  - per-symbol asyncio lock serializes concurrent _scan_symbol calls
  - _position_count increments on successful open
  - executor exception in open_position doesn't break run_cycle
"""
from __future__ import annotations

import asyncio
from unittest.mock import AsyncMock

import pytest

from src.services.bot.efloud import EfloudConfig
from src.services.bot.efloud.orchestrator import EfloudOrchestrator
from src.services.bot.efloud.signals import SignalResult


def _ohlcv_stub(config: EfloudConfig) -> dict[str, list]:
    """Returns a non-empty dict matching the orchestrator's contract."""
    base = [[0, 1.0, 1.0, 1.0, 1.0, 1.0, 0]]
    out = {config.htf: base, config.mtf: base, config.entry: base}
    if config.daily:
        out[config.daily] = base
    return out


def _signal(symbol: str = "BTCUSDT") -> SignalResult:
    return SignalResult(
        symbol=symbol, direction="long", confluence_score=70,
        entry_price=100.0, stop_loss=98.0, take_profit_1=104.0,
        take_profit_2=110.0, risk_reward=2.0, timestamp_ms=0, reasons=[],
    )


@pytest.mark.asyncio
class TestOrchestratorExecution:
    async def test_signal_triggers_executor_open_position(self, monkeypatch):
        cfg = EfloudConfig(symbols=["BTCUSDT"], testnet=True)
        orch = EfloudOrchestrator(config=cfg)

        sig = _signal()
        async def fake_fetch(symbol, config, **kwargs):
            return _ohlcv_stub(config)
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol",
            fake_fetch,
        )
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.compute_signal",
            lambda **k: sig,
        )

        opened = []
        async def fake_open(s, c):
            opened.append(s)
            # Return a stand-in for LivePosition (truthy is enough)
            return object()
        orch.executor.open_position = fake_open

        await orch._scan_symbol("BTCUSDT")
        assert len(opened) == 1
        assert opened[0].symbol == "BTCUSDT"
        assert orch._position_count == 1

    async def test_existing_open_position_skips_scan(self, monkeypatch):
        cfg = EfloudConfig(symbols=["BTCUSDT"], testnet=True)
        orch = EfloudOrchestrator(config=cfg)

        # Open a paper position first (executor is paper by default)
        await orch.executor.open_position(_signal(), cfg)
        assert orch.executor.lifecycle.open_positions(symbol="BTCUSDT")

        # Now re-scan — should short-circuit before fetch
        called = []
        async def fake_fetch(symbol, config, **kwargs):
            called.append("fetched")
            return _ohlcv_stub(config)
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol",
            fake_fetch,
        )

        result = await orch._scan_symbol("BTCUSDT")
        assert result is None
        assert called == [], "fetch should be skipped when position is open"

    async def test_symbol_lock_serializes_concurrent_scans(self, monkeypatch):
        cfg = EfloudConfig(symbols=["BTCUSDT"], testnet=True)
        orch = EfloudOrchestrator(config=cfg)

        order = []
        async def slow_fetch(symbol, config, **kwargs):
            order.append("fetch_start")
            await asyncio.sleep(0.02)
            order.append("fetch_end")
            return {config.htf: [], config.mtf: [], config.entry: []}
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol",
            slow_fetch,
        )

        # Two concurrent scans on same symbol
        await asyncio.gather(
            orch._scan_symbol("BTCUSDT"),
            orch._scan_symbol("BTCUSDT"),
        )
        # Lock means second scan starts AFTER first ends.
        # Without lock: order would be [start, start, end, end].
        # With lock: order is [start, end, start, end].
        assert order == ["fetch_start", "fetch_end", "fetch_start", "fetch_end"]

    async def test_executor_exception_does_not_break_scan(self, monkeypatch):
        cfg = EfloudConfig(symbols=["BTCUSDT"], testnet=True)
        orch = EfloudOrchestrator(config=cfg)

        async def fake_fetch(symbol, config, **kwargs):
            return _ohlcv_stub(config)
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol",
            fake_fetch,
        )
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.compute_signal",
            lambda **k: _signal(),
        )

        async def boom(s, c):
            raise RuntimeError("balance API down")
        orch.executor.open_position = boom

        # Scan should not propagate the exception
        await orch._scan_symbol("BTCUSDT")
        assert orch._signal_count == 1
        assert orch._position_count == 0

    async def test_no_signal_no_open_position(self, monkeypatch):
        cfg = EfloudConfig(symbols=["BTCUSDT"], testnet=True)
        orch = EfloudOrchestrator(config=cfg)

        async def fake_fetch(symbol, config, **kwargs):
            return _ohlcv_stub(config)
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol",
            fake_fetch,
        )
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.compute_signal",
            lambda **k: None,
        )

        called = []
        async def fake_open(s, c):
            called.append(s)
            return object()
        orch.executor.open_position = fake_open

        await orch._scan_symbol("BTCUSDT")
        assert called == []
        assert orch._position_count == 0


@pytest.mark.asyncio
class TestOrchestratorExecutorInjection:
    async def test_default_executor_is_paper(self):
        cfg = EfloudConfig()
        orch = EfloudOrchestrator(config=cfg)
        assert orch.executor is not None
        assert orch.executor._is_paper is True

    async def test_inject_live_deps_via_constructor(self):
        # Live deps can be injected at construction time.
        cfg = EfloudConfig()
        client = object()
        gateway = object()
        seal = object()
        orch = EfloudOrchestrator(
            config=cfg, client=client, gateway=gateway, seal_service=seal,
        )
        assert orch.executor._is_paper is False
        assert orch.executor.client is client
