"""Tests for wave-aware hedge logic in HedgeBot."""

import time

import pytest


class TestWavePositionScale:
    """Tests for _wave_position_scale method."""

    def test_bullish_wave3_boosts_long(self):
        from src.services.hedge_bot import HedgeBot

        bot = HedgeBot()
        bot._wave_contexts["BTCUSDT"] = {
            "symbol": "BTCUSDT",
            "trend": "bullish",
            "wave_count": 3,
            "confidence": 0.80,
            "timestamp": time.time(),
        }
        assert bot._wave_position_scale("BTCUSDT", "LONG") == 1.3

    def test_bullish_wave3_reduces_short(self):
        from src.services.hedge_bot import HedgeBot

        bot = HedgeBot()
        bot._wave_contexts["BTCUSDT"] = {
            "symbol": "BTCUSDT",
            "trend": "bullish",
            "wave_count": 3,
            "confidence": 0.80,
            "timestamp": time.time(),
        }
        assert bot._wave_position_scale("BTCUSDT", "SHORT") == 0.7

    def test_no_context_default(self):
        from src.services.hedge_bot import HedgeBot

        bot = HedgeBot()
        # No wave context set for symbol
        assert bot._wave_position_scale("BTCUSDT", "LONG") == 1.0

    def test_low_confidence_default(self):
        from src.services.hedge_bot import HedgeBot

        bot = HedgeBot()
        bot._wave_contexts["BTCUSDT"] = {
            "symbol": "BTCUSDT",
            "trend": "bullish",
            "wave_count": 3,
            "confidence": 0.40,
            "timestamp": time.time(),
        }
        assert bot._wave_position_scale("BTCUSDT", "LONG") == 1.0

    def test_bearish_wave3_boosts_short(self):
        from src.services.hedge_bot import HedgeBot

        bot = HedgeBot()
        bot._wave_contexts["ETHUSDT"] = {
            "symbol": "ETHUSDT",
            "trend": "bearish",
            "wave_count": 3,
            "confidence": 0.75,
            "timestamp": time.time(),
        }
        assert bot._wave_position_scale("ETHUSDT", "SHORT") == 1.3

    def test_bearish_wave1_reduces_long(self):
        from src.services.hedge_bot import HedgeBot

        bot = HedgeBot()
        bot._wave_contexts["ETHUSDT"] = {
            "symbol": "ETHUSDT",
            "trend": "bearish",
            "wave_count": 1,
            "confidence": 0.70,
            "timestamp": time.time(),
        }
        assert bot._wave_position_scale("ETHUSDT", "LONG") == 0.7

    def test_bullish_wave2_no_scale(self):
        from src.services.hedge_bot import HedgeBot

        bot = HedgeBot()
        bot._wave_contexts["BTCUSDT"] = {
            "symbol": "BTCUSDT",
            "trend": "bullish",
            "wave_count": 2,
            "confidence": 0.80,
            "timestamp": time.time(),
        }
        assert bot._wave_position_scale("BTCUSDT", "LONG") == 1.0


class TestShouldPreemptiveHedge:
    """Tests for _should_preemptive_hedge method."""

    def test_wave5_preemptive(self):
        from src.services.hedge_bot import HedgeBot

        bot = HedgeBot()
        bot._wave_contexts["BTCUSDT"] = {
            "symbol": "BTCUSDT",
            "trend": "bullish",
            "wave_count": 5,
            "confidence": 0.75,
            "timestamp": time.time(),
        }
        assert bot._should_preemptive_hedge("BTCUSDT") is True

    def test_wave3_no_preemptive(self):
        from src.services.hedge_bot import HedgeBot

        bot = HedgeBot()
        bot._wave_contexts["BTCUSDT"] = {
            "symbol": "BTCUSDT",
            "trend": "bullish",
            "wave_count": 3,
            "confidence": 0.80,
            "timestamp": time.time(),
        }
        assert bot._should_preemptive_hedge("BTCUSDT") is False

    def test_wave5_low_confidence_no_preemptive(self):
        from src.services.hedge_bot import HedgeBot

        bot = HedgeBot()
        bot._wave_contexts["BTCUSDT"] = {
            "symbol": "BTCUSDT",
            "trend": "bullish",
            "wave_count": 5,
            "confidence": 0.50,
            "timestamp": time.time(),
        }
        assert bot._should_preemptive_hedge("BTCUSDT") is False

    def test_no_context_no_preemptive(self):
        from src.services.hedge_bot import HedgeBot

        bot = HedgeBot()
        assert bot._should_preemptive_hedge("BTCUSDT") is False
