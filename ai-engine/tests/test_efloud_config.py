"""Regression tests for EfloudConfig — efloud SMC strategy config schema.

Mirrors efloud-bot's config.yaml shape with Pydantic V2 validation.
"""

import pytest
from pydantic import ValidationError


class TestEfloudConfigDefaults:
    def test_defaults_match_efloud_yaml(self):
        from src.services.bot.efloud.config import EfloudConfig

        cfg = EfloudConfig()
        assert cfg.min_confluence == 55
        assert cfg.min_rr == 1.8
        assert cfg.risk_per_trade_pct == 0.75
        assert cfg.htf == "4h"
        assert cfg.mtf == "1h"
        assert cfg.entry == "15m"
        assert cfg.daily == "1d"
        assert cfg.daily_loss_limit_pct == 3.0
        assert cfg.weekly_drawdown_limit_pct == 8.0
        assert cfg.max_position_notional_pct == 3.0
        assert cfg.testnet is True
        assert cfg.recency_bars == 40
        assert cfg.daily_filter_strict is False

    def test_default_symbols_has_20_pairs(self):
        from src.services.bot.efloud.config import EfloudConfig

        cfg = EfloudConfig()
        assert len(cfg.symbols) == 20
        assert "BTCUSDT" in cfg.symbols
        assert "ETHUSDT" in cfg.symbols


class TestEfloudConfigValidation:
    def test_min_confluence_above_100_rejected(self):
        from src.services.bot.efloud.config import EfloudConfig

        with pytest.raises(ValidationError):
            EfloudConfig(min_confluence=150)

    def test_min_confluence_below_zero_rejected(self):
        from src.services.bot.efloud.config import EfloudConfig

        with pytest.raises(ValidationError):
            EfloudConfig(min_confluence=-1)

    def test_min_rr_below_one_rejected(self):
        from src.services.bot.efloud.config import EfloudConfig

        with pytest.raises(ValidationError):
            EfloudConfig(min_rr=0.5)

    def test_min_rr_above_ten_rejected(self):
        from src.services.bot.efloud.config import EfloudConfig

        with pytest.raises(ValidationError):
            EfloudConfig(min_rr=15.0)

    def test_risk_per_trade_above_two_rejected(self):
        """Hard cap at 2% per CLAUDE.md invariant #14 (max risk/trade = 2%)."""
        from src.services.bot.efloud.config import EfloudConfig

        with pytest.raises(ValidationError):
            EfloudConfig(risk_per_trade_pct=5.0)

    def test_daily_loss_limit_above_ten_rejected(self):
        from src.services.bot.efloud.config import EfloudConfig

        with pytest.raises(ValidationError):
            EfloudConfig(daily_loss_limit_pct=50.0)

    def test_recency_bars_in_range(self):
        from src.services.bot.efloud.config import EfloudConfig

        # Valid edges
        EfloudConfig(recency_bars=10)
        EfloudConfig(recency_bars=200)

        with pytest.raises(ValidationError):
            EfloudConfig(recency_bars=5)
        with pytest.raises(ValidationError):
            EfloudConfig(recency_bars=300)


class TestEfloudConfigOverrides:
    def test_custom_symbols_accepted(self):
        from src.services.bot.efloud.config import EfloudConfig

        cfg = EfloudConfig(symbols=["BTCUSDT", "ETHUSDT"])
        assert cfg.symbols == ["BTCUSDT", "ETHUSDT"]

    def test_testnet_can_be_disabled(self):
        """Mainnet mode must be explicit — but the model allows it."""
        from src.services.bot.efloud.config import EfloudConfig

        cfg = EfloudConfig(testnet=False)
        assert cfg.testnet is False

    def test_serialization_round_trip(self):
        from src.services.bot.efloud.config import EfloudConfig

        cfg = EfloudConfig(min_confluence=70, min_rr=2.5, testnet=False)
        dumped = cfg.model_dump()
        restored = EfloudConfig.model_validate(dumped)
        assert restored.min_confluence == 70
        assert restored.min_rr == 2.5
        assert restored.testnet is False
