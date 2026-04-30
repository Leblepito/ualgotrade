"""Contract tests for efloud regime detector.

Pins the interface; ADX/ATR algorithm is ported in a follow-up.
"""


class TestDetectRegime:
    def test_empty_ohlcv_returns_unknown(self):
        from src.services.bot.efloud.regime import detect_regime

        assert detect_regime(ohlcv_4h=[]) == "unknown"

    def test_insufficient_bars_returns_unknown(self):
        from src.services.bot.efloud.regime import detect_regime

        few_bars = [[0, 0, 0, 0, 0, 0]] * 5
        assert detect_regime(ohlcv_4h=few_bars, lookback_bars=50) == "unknown"

    def test_returns_regime_literal(self):
        """Return value must be one of the four regime strings."""
        from src.services.bot.efloud.regime import detect_regime

        result = detect_regime(ohlcv_4h=[])
        assert result in ("trending", "ranging", "volatile", "unknown")
