"""Tests for start_bot strategy dispatcher — DB load + sentinel-based dispatch.

Companion to tests/test_strategy_dispatcher.py — that file pins the dispatcher
contract; this file pins the TUZAK 7 fix (panel-saved EfloudConfig is the
source of truth, EW+SMC-scale defaults don't leak into efloud).
"""

import pytest
from src.services.bot.efloud import EfloudConfig


@pytest.mark.asyncio
class TestStartEfloudDispatcher:
    async def test_loads_config_from_bot_runtime_config(self, monkeypatch):
        """No kwargs → DB-loaded EfloudConfig is used wholesale."""
        db_cfg = EfloudConfig(
            min_confluence=72, min_rr=2.5, risk_per_trade_pct=0.5
        )

        async def fake_load(_pool):
            return db_cfg

        monkeypatch.setattr(
            "src.services.bot.efloud.db_repository.load_bot_config", fake_load
        )

        captured = {}

        class FakeOrch:
            def __init__(self, config):
                captured["cfg"] = config

            async def start(self):
                pass

            def get_status(self):
                return {"is_running": True}

        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.EfloudOrchestrator", FakeOrch
        )

        from src.services.bot.utils import _start_efloud
        await _start_efloud()

        cfg = captured["cfg"]
        assert cfg.min_confluence == 72
        assert cfg.min_rr == 2.5
        assert cfg.risk_per_trade_pct == 0.5

    async def test_explicit_overrides_win(self, monkeypatch):
        """Caller-passed kwargs override DB values when they are non-None EfloudConfig fields."""
        db_cfg = EfloudConfig(min_confluence=55, min_rr=1.8, risk_per_trade_pct=0.75)
        async def fake_load(_pool): return db_cfg
        monkeypatch.setattr(
            "src.services.bot.efloud.db_repository.load_bot_config", fake_load
        )

        captured = {}
        class FakeOrch:
            def __init__(self, config): captured["cfg"] = config
            async def start(self): pass
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.EfloudOrchestrator", FakeOrch
        )

        from src.services.bot.utils import _start_efloud
        await _start_efloud(min_rr=3.5, risk_per_trade_pct=0.25)

        cfg = captured["cfg"]
        assert cfg.min_confluence == 55  # from DB
        assert cfg.min_rr == 3.5  # explicit override
        assert cfg.risk_per_trade_pct == 0.25  # explicit override

    async def test_none_values_do_not_override_db(self, monkeypatch):
        """When start_bot forwards default-None for min_confluence, DB value wins."""
        db_cfg = EfloudConfig(min_confluence=55)
        async def fake_load(_pool): return db_cfg
        monkeypatch.setattr(
            "src.services.bot.efloud.db_repository.load_bot_config", fake_load
        )

        captured = {}
        class FakeOrch:
            def __init__(self, config): captured["cfg"] = config
            async def start(self): pass
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.EfloudOrchestrator", FakeOrch
        )

        from src.services.bot.utils import _start_efloud
        # Caller passes min_confluence=None (sentinel from start_bot's default).
        await _start_efloud(min_confluence=None)

        cfg = captured["cfg"]
        # DB value preserved — None did NOT override.
        assert cfg.min_confluence == 55

    async def test_db_unavailable_falls_back_to_defaults(self, monkeypatch):
        async def fake_load(_pool):
            raise RuntimeError("db down")

        monkeypatch.setattr(
            "src.services.bot.efloud.db_repository.load_bot_config", fake_load
        )

        captured = {}
        class FakeOrch:
            def __init__(self, config): captured["cfg"] = config
            async def start(self): pass
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.EfloudOrchestrator", FakeOrch
        )

        from src.services.bot.utils import _start_efloud
        await _start_efloud()  # must not raise

        cfg = captured["cfg"]
        # Falls back to EfloudConfig() defaults
        assert cfg.min_confluence == EfloudConfig().min_confluence

    async def test_explicit_zero_overrides_db(self, monkeypatch):
        """Explicit min_confluence=0 (efloud-valid edge) MUST override DB.

        EfloudConfig allows ge=0; an explicit 0 means "disable confluence
        gate". The None-sentinel filter must NOT swallow legitimate 0/False
        values (uses `v is not None`, not falsy check).
        """
        db_cfg = EfloudConfig(min_confluence=55)
        async def fake_load(_pool): return db_cfg
        monkeypatch.setattr(
            "src.services.bot.efloud.db_repository.load_bot_config", fake_load
        )
        captured = {}
        class FakeOrch:
            def __init__(self, config): captured["cfg"] = config
            async def start(self): pass
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.EfloudOrchestrator", FakeOrch
        )

        from src.services.bot.utils import _start_efloud
        await _start_efloud(min_confluence=0)

        cfg = captured["cfg"]
        assert cfg.min_confluence == 0  # 0 is a valid explicit override

    async def test_explicit_min_confluence_is_efloud_scale(self, monkeypatch):
        """Pin the documented contract: explicit `min_confluence` to _start_efloud
        is interpreted on efloud's 0-100 scale, NOT silently filtered.

        Reviewer concern (TUZAK 7 review I-1): an external API caller might
        send `{"strategy":"efloud","min_confluence":5}` thinking 5/10 (EW+SMC
        scale) but actually setting 5/100. This test pins the deliberate
        trade-off: we honor explicit kwargs as efloud-scale, matching
        existing test_efloud_orchestrator_uses_provided_config (which passes
        72 and asserts 72). The protection against scale confusion lives in
        the StartBotRequest schema (`ge=1, le=10` would reject 72), so
        public API clients are forced to use the panel/`/bot/config` for
        wider efloud-scale tuning. In-process callers (telegram_bot,
        auto_restart, tests) are trusted.
        """
        db_cfg = EfloudConfig(min_confluence=55)
        async def fake_load(_pool): return db_cfg
        monkeypatch.setattr(
            "src.services.bot.efloud.db_repository.load_bot_config", fake_load
        )
        captured = {}
        class FakeOrch:
            def __init__(self, config): captured["cfg"] = config
            async def start(self): pass
        monkeypatch.setattr(
            "src.services.bot.efloud.orchestrator.EfloudOrchestrator", FakeOrch
        )

        from src.services.bot.utils import _start_efloud
        # Explicit 5 — efloud-scale interpretation: very loose threshold.
        await _start_efloud(min_confluence=5)

        cfg = captured["cfg"]
        assert cfg.min_confluence == 5  # explicit override is honored as-is


@pytest.mark.asyncio
class TestStartBotSignature:
    async def test_min_confluence_sentinel_default(self, monkeypatch):
        """start_bot's `min_confluence` parameter defaults to None (sentinel),
        not 1 (which was the EW+SMC-scale default that leaked into efloud)."""
        from src.services.bot import utils as bot_utils

        # Inspect the signature without calling
        import inspect
        sig = inspect.signature(bot_utils.start_bot)
        assert sig.parameters["min_confluence"].default is None, (
            "start_bot.min_confluence default must be None (sentinel) — "
            "got %r" % sig.parameters["min_confluence"].default
        )

    async def test_ew_smc_falls_back_to_1_when_none(self, monkeypatch):
        """_start_ew_smc must default min_confluence to 1 when caller passes None."""
        from src.services.bot import utils as bot_utils

        # Stub BotOrchestrator at its actual import location (lazy-imported
        # inside _start_ew_smc).
        captured = {}
        class FakeBot:
            def __init__(self, config):
                captured["min_confluence"] = config.min_confluence
            async def start(self, *a, **kw): pass
            def get_status(self): return {}
        monkeypatch.setattr(
            "src.services.bot.orchestrator_core.BotOrchestrator", FakeBot
        )

        await bot_utils._start_ew_smc(min_confluence=None)
        assert captured["min_confluence"] == 1


def test_start_bot_request_min_confluence_optional():
    """StartBotRequest.min_confluence must accept None (no client value sent)."""
    from src.api.endpoints.setups import StartBotRequest

    # Should NOT raise — None is now valid (was: required int)
    req = StartBotRequest()
    assert req.min_confluence is None

    # Explicit value still works
    req2 = StartBotRequest(min_confluence=5)
    assert req2.min_confluence == 5
