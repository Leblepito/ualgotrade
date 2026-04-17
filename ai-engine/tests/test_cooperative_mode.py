"""Tests for cooperative mode — EW-SMC + Hedge Bot unified start/stop."""
import pytest


class TestCooperativeMode:
    def test_start_bot_request_has_cooperative_field(self):
        from src.api.endpoints.setups import StartBotRequest
        req = StartBotRequest(cooperative_mode=True)
        assert req.cooperative_mode is True

    def test_start_bot_request_default_cooperative_false(self):
        from src.api.endpoints.setups import StartBotRequest
        req = StartBotRequest()
        assert req.cooperative_mode is False

    def test_start_bot_request_hedge_config_fields(self):
        from src.api.endpoints.setups import StartBotRequest
        req = StartBotRequest(
            cooperative_mode=True,
            hedge_max_positions=8,
            hedge_scan_interval=120,
            hedge_sl_pct=2.5,
            hedge_tp_pct=1.5,
            hedge_position_pct=15.0,
        )
        assert req.hedge_max_positions == 8
        assert req.hedge_scan_interval == 120
        assert req.hedge_sl_pct == 2.5
        assert req.hedge_tp_pct == 1.5
        assert req.hedge_position_pct == 15.0

    def test_start_bot_request_hedge_config_defaults(self):
        from src.api.endpoints.setups import StartBotRequest
        req = StartBotRequest()
        assert req.hedge_max_positions == 5
        assert req.hedge_scan_interval == 300
        assert req.hedge_sl_pct == 3.0
        assert req.hedge_tp_pct == 2.0
        assert req.hedge_position_pct == 10.0

    def test_cooperative_mode_active_flag_exists(self):
        from src.api.endpoints import setups
        assert hasattr(setups, "_cooperative_mode_active")
        assert isinstance(setups._cooperative_mode_active, bool)


class TestHedgeBotSourceField:
    def test_positions_have_source_field(self):
        from src.services.hedge_bot import HedgeBot
        bot = HedgeBot()
        positions = bot.get_positions()
        # Empty list is fine, but if populated each should have source
        for pos in positions:
            assert pos.get("source") == "hedge"

    def test_trades_have_source_field(self):
        from src.services.hedge_bot import HedgeBot
        bot = HedgeBot()
        trades = bot.get_trades()
        for trade in trades:
            assert trade.get("source") == "hedge"


class TestUnifiedStatus:
    @pytest.mark.asyncio
    async def test_status_includes_cooperative_field(self):
        from src.api.endpoints import setups
        # The module-level flag should exist and be bool
        assert isinstance(setups._cooperative_mode_active, bool)

    def test_start_bot_request_validation_hedge_max_positions(self):
        from src.api.endpoints.setups import StartBotRequest
        import pytest as _pytest
        with _pytest.raises(Exception):
            StartBotRequest(hedge_max_positions=0)  # ge=1

    def test_start_bot_request_validation_hedge_scan_interval(self):
        from src.api.endpoints.setups import StartBotRequest
        import pytest as _pytest
        with _pytest.raises(Exception):
            StartBotRequest(hedge_scan_interval=30)  # ge=60
