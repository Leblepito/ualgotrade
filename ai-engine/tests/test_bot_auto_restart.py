"""Tests for the bot auto-restart helper used in app lifespan startup.

The lifespan code itself is hard to drive in unit tests; here we pin the
pure-decision helper that picks the strategy + kwargs from a saved
config payload.
"""

import json


class TestLoadSavedConfig:
    def test_returns_none_when_file_missing(self, tmp_path):
        from src.services.bot.auto_restart import load_saved_config

        assert load_saved_config(str(tmp_path / "nope.json")) is None

    def test_returns_payload_when_file_present(self, tmp_path):
        from src.services.bot.auto_restart import load_saved_config

        path = tmp_path / "cfg.json"
        path.write_text(json.dumps({"strategy": "efloud", "min_confluence": 60}))
        loaded = load_saved_config(str(path))
        assert loaded == {"strategy": "efloud", "min_confluence": 60}


class TestPlanAutoRestart:
    def test_legacy_payload_with_only_ew_smc_section_picks_ew_smc(self):
        from src.services.bot.auto_restart import plan_auto_restart

        # Pre-Faz-5 payload: only an "ew_smc" section, no top-level strategy
        payload = {
            "ew_smc": {
                "portfolio_usdt": 12345,
                "mode": "live",
                "leverage": 5,
                "cooperative_mode": False,
            },
        }
        plan = plan_auto_restart(payload)
        assert plan.strategy == "ew_smc"
        assert plan.cooperative_mode is False
        assert plan.kwargs["portfolio_usdt"] == 12345
        assert plan.kwargs["leverage"] == 5

    def test_top_level_strategy_efloud_uses_efloud_section(self):
        from src.services.bot.auto_restart import plan_auto_restart

        payload = {
            "strategy": "efloud",
            "efloud": {"min_confluence": 72, "min_rr": 2.5, "testnet": False},
        }
        plan = plan_auto_restart(payload)
        assert plan.strategy == "efloud"
        assert plan.kwargs["min_confluence"] == 72
        assert plan.kwargs["min_rr"] == 2.5
        assert plan.kwargs["testnet"] is False

    def test_efloud_strategy_with_no_section_uses_defaults(self):
        from src.services.bot.auto_restart import plan_auto_restart

        plan = plan_auto_restart({"strategy": "efloud"})
        assert plan.strategy == "efloud"
        # kwargs is empty — start_bot will fill in EfloudConfig defaults
        assert plan.kwargs == {}

    def test_unknown_strategy_falls_back_to_ew_smc(self):
        """Defensive: a corrupt strategy name shouldn't kill the bot startup."""
        from src.services.bot.auto_restart import plan_auto_restart

        plan = plan_auto_restart({"strategy": "rocket", "ew_smc": {"leverage": 3}})
        assert plan.strategy == "ew_smc"
        assert plan.kwargs == {"leverage": 3}

    def test_cooperative_mode_flag_propagates(self):
        from src.services.bot.auto_restart import plan_auto_restart

        plan = plan_auto_restart({
            "strategy": "ew_smc",
            "ew_smc": {"cooperative_mode": True, "leverage": 5},
        })
        assert plan.cooperative_mode is True
        # cooperative_mode is NOT a start_bot kwarg
        assert "cooperative_mode" not in plan.kwargs

    def test_efloud_payload_drops_unknown_kwargs(self):
        """Future-proofing: random keys in efloud section don't crash start_bot."""
        from src.services.bot.auto_restart import plan_auto_restart

        plan = plan_auto_restart({
            "strategy": "efloud",
            "efloud": {
                "min_confluence": 60,
                "future_param_we_dont_know": True,
            },
        })
        assert plan.strategy == "efloud"
        assert "min_confluence" in plan.kwargs
        assert "future_param_we_dont_know" not in plan.kwargs
