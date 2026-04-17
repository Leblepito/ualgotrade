"""Tests for ADX-based market regime detection."""

import pytest


def _make_trending_candles(n: int = 60):
    """Generate strongly trending upward candles."""
    candles = []
    base = 100.0
    for i in range(n):
        o = base + i * 2.0
        h = o + 3.0
        l = o - 0.5
        c = o + 2.0
        candles.append({"open": o, "high": h, "low": l, "close": c})
    return candles


def _make_ranging_candles(n: int = 60):
    """Generate oscillating / sideways candles."""
    candles = []
    base = 100.0
    for i in range(n):
        offset = 1.0 if i % 2 == 0 else -1.0
        o = base + offset
        h = base + 2.0
        l = base - 2.0
        c = base - offset
        candles.append({"open": o, "high": h, "low": l, "close": c})
    return candles


def test_trending_market():
    from src.indicators.market_regime import detect_regime, RegimeResult

    candles = _make_trending_candles(60)
    result = detect_regime(candles)

    assert isinstance(result, RegimeResult)
    assert result.regime == "TRENDING"
    assert result.adx_value > 25
    assert result.position_scale == 0.0
    assert result.trend_direction == "bullish"
    assert result.plus_di > result.minus_di


def test_ranging_market():
    from src.indicators.market_regime import detect_regime, RegimeResult

    candles = _make_ranging_candles(60)
    result = detect_regime(candles)

    assert isinstance(result, RegimeResult)
    assert result.regime == "RANGING"
    assert result.adx_value < 20
    assert result.position_scale == 1.0


def test_insufficient_candles():
    from src.indicators.market_regime import detect_regime

    candles = [{"open": 1, "high": 2, "low": 0.5, "close": 1.5}] * 14
    with pytest.raises(ValueError, match="insufficient"):
        detect_regime(candles, adx_period=14)


def test_configurable_thresholds():
    from src.indicators.market_regime import detect_regime

    candles = _make_trending_candles(60)
    # With thresholds above max ADX (100), even a trending market becomes RANGING
    result = detect_regime(candles, trending_threshold=101, ranging_threshold=100.1)
    assert result.regime in ("RANGING", "TRANSITION")

    # With very low thresholds, even modest movement is TRENDING
    result2 = detect_regime(candles, trending_threshold=5, ranging_threshold=2)
    assert result2.regime == "TRENDING"
    assert result2.position_scale == 0.0
