"""Tests for EfloudOrchestrator lifecycle.

Pins start/stop idempotency, single-task invariant, and run_cycle scan
behavior. Per-symbol pipeline logic ports separately.
"""

import pytest


@pytest.mark.asyncio
class TestEfloudOrchestratorLifecycle:
    async def test_starts_disabled(self):
        from src.services.bot.efloud import EfloudConfig
        from src.services.bot.efloud.orchestrator import EfloudOrchestrator

        orch = EfloudOrchestrator(config=EfloudConfig())
        assert orch.is_running is False

    async def test_start_then_stop(self):
        from src.services.bot.efloud import EfloudConfig
        from src.services.bot.efloud.orchestrator import EfloudOrchestrator

        orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT"]))
        await orch.start()
        assert orch.is_running is True
        await orch.stop()
        assert orch.is_running is False

    async def test_double_start_is_idempotent(self):
        from src.services.bot.efloud import EfloudConfig
        from src.services.bot.efloud.orchestrator import EfloudOrchestrator

        orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT"]))
        await orch.start()
        await orch.start()  # no-op
        assert orch.is_running is True
        await orch.stop()

    async def test_stop_when_not_running_is_safe(self):
        from src.services.bot.efloud import EfloudConfig
        from src.services.bot.efloud.orchestrator import EfloudOrchestrator

        orch = EfloudOrchestrator(config=EfloudConfig())
        await orch.stop()  # should not raise
        assert orch.is_running is False


@pytest.mark.asyncio
class TestRunCycle:
    async def test_run_cycle_visits_each_symbol(self, monkeypatch):
        from src.services.bot.efloud import EfloudConfig
        from src.services.bot.efloud.orchestrator import EfloudOrchestrator

        visited: list[str] = []

        orch = EfloudOrchestrator(
            config=EfloudConfig(symbols=["BTCUSDT", "ETHUSDT", "SOLUSDT"])
        )

        async def fake_scan(symbol):
            visited.append(symbol)

        monkeypatch.setattr(orch, "_scan_symbol", fake_scan)
        await orch.run_cycle()

        assert visited == ["BTCUSDT", "ETHUSDT", "SOLUSDT"]

    async def test_run_cycle_increments_counter(self):
        from src.services.bot.efloud import EfloudConfig
        from src.services.bot.efloud.orchestrator import EfloudOrchestrator

        orch = EfloudOrchestrator(config=EfloudConfig(symbols=[]))
        assert orch._cycle_count == 0
        await orch.run_cycle()
        await orch.run_cycle()
        assert orch._cycle_count == 2


class TestGetStatus:
    def test_status_keys_present(self):
        from src.services.bot.efloud import EfloudConfig
        from src.services.bot.efloud.orchestrator import EfloudOrchestrator

        orch = EfloudOrchestrator(config=EfloudConfig())
        status = orch.get_status()
        assert status["strategy"] == "efloud"
        assert status["is_running"] is False
        assert status["cycle_count"] == 0
        # Schema aligned to BotOrchestrator (Task 3.4 / TUZAK 8 fix):
        # `testnet` → `is_testnet` for parity with EW+SMC.
        assert status["is_testnet"] is True
        assert "min_confluence" in status
        assert "min_rr" in status
        assert "risk_per_trade_pct" in status
