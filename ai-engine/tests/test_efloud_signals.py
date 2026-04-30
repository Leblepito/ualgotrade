"""Contract tests for efloud signal pipeline.

These tests pin down the interface and dataclass shapes; the full 4-TF
confluence algorithm is ported in a follow-up commit (efloud-bot/
engine/signals.py — 272 lines + smc.py + confluence.py dependencies).
"""

import pytest


class TestSignalResult:
    def test_dataclass_fields_present(self):
        from src.services.bot.efloud.signals import SignalResult

        sig = SignalResult(
            symbol="BTCUSDT",
            direction="long",
            confluence_score=72,
            entry_price=50000.0,
            stop_loss=49000.0,
            take_profit_1=52000.0,
            take_profit_2=54000.0,
            risk_reward=2.0,
            timestamp_ms=1700000000000,
            reasons=["HTF bias", "MTF CHoCH", "OB tap"],
        )
        assert sig.symbol == "BTCUSDT"
        assert sig.direction == "long"
        assert sig.confluence_score == 72
        assert sig.risk_reward == 2.0
        assert len(sig.reasons) == 3

    def test_short_direction_supported(self):
        from src.services.bot.efloud.signals import SignalResult

        sig = SignalResult(
            symbol="ETHUSDT",
            direction="short",
            confluence_score=60,
            entry_price=3000.0,
            stop_loss=3060.0,
            take_profit_1=2900.0,
            take_profit_2=2800.0,
            risk_reward=2.5,
            timestamp_ms=1700000000000,
            reasons=["bearish OB"],
        )
        assert sig.direction == "short"


class TestComputeSignalContract:
    def test_returns_none_for_empty_ohlcv(self):
        """compute_signal must reject empty input gracefully (no exception)."""
        from src.services.bot.efloud.config import EfloudConfig
        from src.services.bot.efloud.signals import compute_signal

        result = compute_signal(symbol="BTCUSDT", ohlcv_by_tf={}, config=EfloudConfig())
        assert result is None

    def test_returns_none_when_below_min_confluence(self):
        """If computed confluence is below config.min_confluence, return None."""
        from src.services.bot.efloud.config import EfloudConfig
        from src.services.bot.efloud.signals import compute_signal

        # Skeleton implementation returns None until full pipeline ports.
        # When ported, this fixture should produce a low-confluence scenario.
        cfg = EfloudConfig(min_confluence=99)  # nearly impossible threshold
        result = compute_signal(
            symbol="BTCUSDT",
            ohlcv_by_tf={"4h": [], "1h": [], "15m": []},
            config=cfg,
        )
        assert result is None

    def test_signature_accepts_expected_kwargs(self):
        """Defensive contract: caller passes symbol + ohlcv_by_tf + config."""
        import inspect
        from src.services.bot.efloud.signals import compute_signal

        sig = inspect.signature(compute_signal)
        params = set(sig.parameters.keys())
        assert {"symbol", "ohlcv_by_tf", "config"}.issubset(params)
