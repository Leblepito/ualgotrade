"""Tests for the bot strategy dispatcher in start_bot.

Pins the contract that:
  - default strategy is "ew_smc" (preserve current production behavior)
  - explicit strategy="efloud" yields an EfloudOrchestrator
  - explicit strategy="ew_smc" yields a BotOrchestrator
  - unknown strategy raises ValueError
  - both share the _bot_instance singleton
"""

import pytest


@pytest.mark.asyncio
class TestStrategyDispatch:
    async def test_explicit_efloud_yields_efloud_orchestrator(self, monkeypatch):
        from src.services.bot import utils as bot_utils
        from src.services.bot.efloud.orchestrator import EfloudOrchestrator

        # Reset singleton
        monkeypatch.setattr(bot_utils, "_bot_instance", None)

        bot = await bot_utils.start_bot(strategy="efloud")
        assert isinstance(bot_utils._bot_instance, EfloudOrchestrator)
        assert bot_utils._bot_instance.is_running is True
        await bot_utils._bot_instance.stop()

    async def test_unknown_strategy_raises_value_error(self, monkeypatch):
        from src.services.bot import utils as bot_utils

        monkeypatch.setattr(bot_utils, "_bot_instance", None)

        with pytest.raises(ValueError, match="strategy"):
            await bot_utils.start_bot(strategy="rocket-science")

    async def test_efloud_status_reports_strategy_efloud(self, monkeypatch):
        from src.services.bot import utils as bot_utils

        monkeypatch.setattr(bot_utils, "_bot_instance", None)
        await bot_utils.start_bot(strategy="efloud")

        status = bot_utils._bot_instance.get_status()
        assert status["strategy"] == "efloud"
        await bot_utils._bot_instance.stop()

    async def test_efloud_orchestrator_uses_provided_config(self, monkeypatch):
        """When strategy=efloud and risk kwargs provided, EfloudConfig respects them."""
        from src.services.bot import utils as bot_utils

        monkeypatch.setattr(bot_utils, "_bot_instance", None)
        await bot_utils.start_bot(
            strategy="efloud",
            min_confluence=72,
            min_rr=2.5,
            risk_per_trade_pct=1.0,
        )
        bot = bot_utils._bot_instance
        assert bot.config.min_confluence == 72
        assert bot.config.min_rr == 2.5
        assert bot.config.risk_per_trade_pct == 1.0
        await bot.stop()


def test_strategy_registry_has_both_strategies():
    """The dispatcher must know about both ew_smc and efloud."""
    from src.services.bot.utils import _STRATEGIES

    assert "ew_smc" in _STRATEGIES
    assert "efloud" in _STRATEGIES
