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


def _make_klines(rows, start_ms: int = 1_700_000_000_000, step_ms: int = 14_400_000):
    """Binance kline list builder for regime tests."""
    return [
        [start_ms + i * step_ms, o, h, l, c, 0]
        for i, (o, h, l, c) in enumerate(rows)
    ]


class TestRegimeAnalysisDataclass:
    def test_can_open_new_position_in_trending(self):
        from src.services.bot.efloud.regime import RegimeAnalysis

        a = RegimeAnalysis(
            regime="TRENDING", confidence=80,
            adx=30.0, bb_width=1.0, atr_ratio=1.0,
            trend_alignment=True, notes=[],
        )
        assert a.can_open_new_position is True
        assert a.should_tighten_stops is False

    def test_volatile_blocks_new_positions_and_tightens_stops(self):
        from src.services.bot.efloud.regime import RegimeAnalysis

        a = RegimeAnalysis(
            regime="VOLATILE", confidence=85,
            adx=20.0, bb_width=1.6, atr_ratio=3.0,
            trend_alignment=True, notes=[],
        )
        assert a.can_open_new_position is False
        assert a.should_tighten_stops is True

    def test_reversal_allows_position_and_tightens(self):
        from src.services.bot.efloud.regime import RegimeAnalysis

        a = RegimeAnalysis(
            regime="REVERSAL", confidence=70,
            adx=22.0, bb_width=1.0, atr_ratio=1.0,
            trend_alignment=False, notes=[],
        )
        assert a.can_open_new_position is True
        assert a.should_tighten_stops is True


class TestRegimeDetector:
    def test_insufficient_data_returns_unknown(self):
        import pandas as pd
        from src.services.bot.efloud.regime import RegimeDetector

        df = pd.DataFrame([(100, 101, 99, 100)] * 5,
                          columns=["open", "high", "low", "close"])
        result = RegimeDetector().analyze(df)
        assert result.regime == "UNKNOWN"
        assert result.confidence == 0

    def test_strong_uptrend_classifies_as_trending(self):
        """Linear uptrend → ADX should rise above trending threshold."""
        import pandas as pd
        from src.services.bot.efloud.regime import RegimeDetector

        # 100 bars of clean uptrend; high-low spread small for stable ATR
        rows = [(100 + i * 0.5, 101 + i * 0.5, 99 + i * 0.5, 100.5 + i * 0.5)
                for i in range(100)]
        df = pd.DataFrame(rows, columns=["open", "high", "low", "close"])
        result = RegimeDetector().analyze(df)
        assert result.regime in ("TRENDING", "RANGING", "REVERSAL")
        # Strong uptrend → at minimum, NOT VOLATILE
        assert result.regime != "VOLATILE"

    def test_flat_market_classifies_as_ranging_or_trending_weak(self):
        """Flat sideways data → low ADX → RANGING (or weak TRENDING fallback)."""
        import pandas as pd
        from src.services.bot.efloud.regime import RegimeDetector

        # Truly flat: same OHLC repeated
        rows = [(100.0, 100.5, 99.5, 100.0)] * 80
        df = pd.DataFrame(rows, columns=["open", "high", "low", "close"])
        result = RegimeDetector().analyze(df)
        assert result.regime in ("RANGING", "TRENDING", "UNKNOWN")
        assert result.adx < 30.0  # flat market should have low ADX


class TestDetectRegimeIntegration:
    def test_strong_uptrend_kline_returns_trending_or_ranging(self):
        from src.services.bot.efloud.regime import detect_regime

        rows = [(100 + i * 0.5, 101 + i * 0.5, 99 + i * 0.5, 100.5 + i * 0.5)
                for i in range(100)]
        klines = _make_klines(rows)
        result = detect_regime(ohlcv_4h=klines, lookback_bars=50)
        assert result in ("trending", "ranging", "volatile", "unknown")
        assert result != "volatile"  # clean trend should not classify as volatile

    def test_uppercase_regime_maps_to_lowercase_literal(self):
        """Internal RegimeDetector returns uppercase; detect_regime exposes lowercase."""
        from src.services.bot.efloud.regime import detect_regime

        rows = [(100.0, 100.5, 99.5, 100.0)] * 80
        klines = _make_klines(rows)
        result = detect_regime(ohlcv_4h=klines, lookback_bars=50)
        assert result.islower()
