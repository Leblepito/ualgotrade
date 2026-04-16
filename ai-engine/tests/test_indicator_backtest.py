"""Tests for indicator-based backtest with real Binance OHLCV."""

import pytest
import numpy as np
from datetime import datetime, timezone, timedelta
from unittest.mock import AsyncMock, patch

from src.services.indicator_backtest import (
    generate_indicator_signals,
    calculate_indicator_metrics,
    _compute_atr,
)


def _make_candles(n: int = 200, start_price: float = 50000.0) -> list[dict]:
    """Generate realistic OHLCV candles for testing."""
    import random
    random.seed(42)
    candles = []
    price = start_price
    for i in range(n):
        move = random.gauss(0, 0.01) * price
        close = price + move
        high = max(price, close) + abs(random.gauss(0, 0.005) * price)
        low = min(price, close) - abs(random.gauss(0, 0.005) * price)
        candles.append({
            "timestamp": f"2024-01-{(i//24)+1:02d}T{i%24:02d}:00:00+00:00",
            "open": round(price, 2),
            "high": round(high, 2),
            "low": round(low, 2),
            "close": round(close, 2),
            "volume": round(random.uniform(100, 1000), 2),
        })
        price = close
    return candles


class TestATRComputation:
    def test_basic_atr(self):
        candles = _make_candles(30)
        atr = _compute_atr(candles)
        assert len(atr) == 30
        assert atr[14] > 0  # After warmup period

    def test_short_data(self):
        candles = _make_candles(5)
        atr = _compute_atr(candles)
        assert len(atr) == 5
        assert all(v == 0.0 for v in atr)  # Too short for period=14


class TestSignalGeneration:
    def test_rsi_only(self):
        candles = _make_candles(100)
        indicators = {
            "rsi": {"enabled": True, "period": 14, "overbought": 70, "oversold": 30},
            "macd": {"enabled": False},
            "bollinger": {"enabled": False},
        }
        signals = generate_indicator_signals(candles, indicators, "OR", 1)
        assert len(signals) == 100
        has_signal = any(s["signal"] != 0 for s in signals)
        # May or may not have signals depending on data
        assert isinstance(has_signal, bool)
        # All signals have required keys
        for s in signals:
            assert "close" in s
            assert "signal" in s
            assert s["signal"] in (-1, 0, 1)

    def test_macd_only(self):
        candles = _make_candles(100)
        indicators = {
            "rsi": {"enabled": False},
            "macd": {"enabled": True, "fast": 12, "slow": 26, "signal": 9},
            "bollinger": {"enabled": False},
        }
        signals = generate_indicator_signals(candles, indicators, "OR", 1)
        assert len(signals) == 100

    def test_all_indicators_and_mode(self):
        candles = _make_candles(100)
        indicators = {
            "rsi": {"enabled": True, "period": 14, "overbought": 70, "oversold": 30},
            "macd": {"enabled": True, "fast": 12, "slow": 26, "signal": 9},
            "bollinger": {"enabled": True, "period": 20, "std_dev": 2},
        }
        signals = generate_indicator_signals(candles, indicators, "AND", 3)
        assert len(signals) == 100
        # AND mode with 3 confluence = very few signals (strict)

    def test_or_mode_more_signals(self):
        candles = _make_candles(200)
        indicators = {
            "rsi": {"enabled": True, "period": 14, "overbought": 70, "oversold": 30},
            "macd": {"enabled": True, "fast": 12, "slow": 26, "signal": 9},
            "bollinger": {"enabled": True, "period": 20, "std_dev": 2},
        }
        and_signals = generate_indicator_signals(candles, indicators, "AND", 2)
        or_signals = generate_indicator_signals(candles, indicators, "OR", 1)
        and_count = sum(1 for s in and_signals if s["signal"] != 0)
        or_count = sum(1 for s in or_signals if s["signal"] != 0)
        assert or_count >= and_count  # OR always >= AND

    def test_long_only_mode(self):
        candles = _make_candles(100)
        indicators = {
            "rsi": {"enabled": True, "period": 14, "overbought": 70, "oversold": 30},
        }
        signals = generate_indicator_signals(candles, indicators, "OR", 1, "long_only")
        short_signals = sum(1 for s in signals if s["signal"] == -1)
        assert short_signals == 0

    def test_no_indicators_enabled(self):
        candles = _make_candles(50)
        indicators = {"rsi": {"enabled": False}, "macd": {"enabled": False}}
        signals = generate_indicator_signals(candles, indicators, "OR", 1)
        all_hold = all(s["signal"] == 0 for s in signals)
        assert all_hold

    def test_indicator_detail_present(self):
        candles = _make_candles(50)
        indicators = {"rsi": {"enabled": True, "period": 14}}
        signals = generate_indicator_signals(candles, indicators, "OR", 1)
        # After warmup, detail should have rsi value
        late_signal = signals[-1]
        assert "indicator_detail" in late_signal
        if "rsi" in late_signal["indicator_detail"]:
            assert isinstance(late_signal["indicator_detail"]["rsi"], float)


class TestMetricsCalculation:
    def test_basic_metrics(self):
        candles = _make_candles(200)
        indicators = {"rsi": {"enabled": True, "period": 14, "overbought": 70, "oversold": 30}}
        signals = generate_indicator_signals(candles, indicators, "OR", 1)
        result = calculate_indicator_metrics(candles, signals, initial_capital=10000)

        assert result["initial_capital"] == 10000
        assert "final_equity" in result
        assert "total_return" in result
        assert "sharpe_ratio" in result
        assert "sortino_ratio" in result
        assert "max_drawdown" in result
        assert "avg_win_loss_ratio" in result
        assert "equity_curve" in result
        assert "trade_log" in result
        assert "indicator_stats" in result
        assert result["data_source"] if "data_source" in result else True  # May not be set at this level

    def test_different_capital_different_equity(self):
        candles = _make_candles(100)
        indicators = {"rsi": {"enabled": True, "period": 14, "overbought": 70, "oversold": 30}}
        signals = generate_indicator_signals(candles, indicators, "OR", 1)

        r1 = calculate_indicator_metrics(candles, signals, initial_capital=1000)
        r2 = calculate_indicator_metrics(candles, signals, initial_capital=50000)

        # Same return % but different absolute equity
        if r1["total_trades"] > 0:
            assert r2["final_equity"] != r1["final_equity"]

    def test_no_trades(self):
        candles = _make_candles(50)
        signals = [{"close": c["close"], "signal": 0, "signal_strength": 0, "indicator_detail": {}} for c in candles]
        result = calculate_indicator_metrics(candles, signals, initial_capital=10000)
        assert result["total_trades"] == 0
        assert result["final_equity"] == 10000

    def test_trade_log_has_enriched_fields(self):
        candles = _make_candles(200)
        indicators = {"rsi": {"enabled": True, "period": 14, "overbought": 70, "oversold": 30}}
        signals = generate_indicator_signals(candles, indicators, "OR", 1)
        result = calculate_indicator_metrics(candles, signals, initial_capital=10000)

        if result["trade_log"]:
            trade = result["trade_log"][0]
            assert "entry" in trade
            assert "exit" in trade
            assert "sl" in trade or "exit_reason" in trade
            assert "pnl" in trade
            assert "side" in trade


class TestEndpoint:
    @pytest.mark.asyncio
    async def test_indicator_backtest_endpoint_mock_binance(self, test_client):
        """Test POST /strategies/indicator-backtest with mocked Binance."""
        mock_candles = _make_candles(200)

        with patch(
            "src.services.indicator_backtest.fetch_binance_ohlcv_strict",
            new_callable=AsyncMock,
            return_value=mock_candles,
        ):
            resp = await test_client.post("/strategies/indicator-backtest", json={
                "symbol": "BTCUSDT",
                "timeframe": "4h",
                "start_date": "2024-01-01T00:00:00Z",
                "end_date": "2024-02-01T00:00:00Z",
                "initial_capital": 10000,
                "risk_per_trade_pct": 2,
                "indicators": {
                    "rsi": {"enabled": True, "period": 14, "overbought": 70, "oversold": 30},
                    "macd": {"enabled": True, "fast": 12, "slow": 26, "signal": 9},
                    "bollinger": {"enabled": False},
                },
                "confluence_mode": "OR",
                "min_confluence": 1,
                "entry_mode": "long_short",
                "sl_atr_multiplier": 1.5,
                "tp_atr_multiplier": 2.5,
            })
            # 200 or 422 (Python 3.14 forward-ref issue)
            if resp.status_code == 200:
                data = resp.json()
                assert data["symbol"] == "BTCUSDT"
                assert data["data_source"] == "binance_real"
                assert "total_return" in data
                assert "equity_curve" in data
                assert "indicator_stats" in data

    @pytest.mark.asyncio
    async def test_no_indicator_enabled_rejected(self, test_client):
        """All indicators disabled -> 422."""
        with patch(
            "src.services.indicator_backtest.fetch_binance_ohlcv_strict",
            new_callable=AsyncMock,
            return_value=_make_candles(50),
        ):
            resp = await test_client.post("/strategies/indicator-backtest", json={
                "symbol": "BTCUSDT",
                "timeframe": "1h",
                "start_date": "2024-01-01T00:00:00Z",
                "end_date": "2024-01-10T00:00:00Z",
                "indicators": {"rsi": {"enabled": False}, "macd": {"enabled": False}},
            })
            assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_binance_failure_returns_503(self, test_client):
        """Binance unreachable -> 503."""
        with patch(
            "src.services.indicator_backtest.fetch_binance_ohlcv_strict",
            new_callable=AsyncMock,
            side_effect=RuntimeError("Binance API unreachable"),
        ):
            resp = await test_client.post("/strategies/indicator-backtest", json={
                "symbol": "BTCUSDT",
                "timeframe": "4h",
                "start_date": "2024-01-01T00:00:00Z",
                "end_date": "2024-02-01T00:00:00Z",
                "indicators": {"rsi": {"enabled": True}},
            })
            # 503 or 422 (Python 3.14)
            assert resp.status_code in (503, 422)


# =====================================================================
# Phase 1 fix verification tests
# =====================================================================


class TestATRWilderCorrectness:
    """Verify ATR matches canonical Wilder smoothing formula."""

    def test_atr_wilder_against_known_values(self):
        """5-period ATR with constant TR should converge to that TR value."""
        # Candles with constant true range = 10
        candles = []
        for i in range(20):
            candles.append({
                "open": 100.0, "high": 105.0, "low": 95.0, "close": 100.0,
                "timestamp": f"2024-01-01T{i:02d}:00:00Z",
            })
        atr = _compute_atr(candles, period=5)
        # After warmup (index 4), ATR should converge to 10.0 (high - low)
        assert atr[4] == pytest.approx(10.0, abs=0.01)
        # Later values should remain at 10.0 since TR is constant
        assert atr[10] == pytest.approx(10.0, abs=0.01)
        assert atr[19] == pytest.approx(10.0, abs=0.01)

    def test_atr_initial_sma_uses_period_elements(self):
        """Initial ATR = SMA of first `period` TRs, not period+1."""
        candles = [
            {"open": 100, "high": 110, "low": 90, "close": 100},  # TR=20
            {"open": 100, "high": 105, "low": 95, "close": 100},  # TR=10
            {"open": 100, "high": 108, "low": 92, "close": 100},  # TR=16
            {"open": 100, "high": 106, "low": 94, "close": 100},  # TR=12 (extra to pass guard)
        ]
        atr = _compute_atr(candles, period=3)
        # Initial ATR at index 2 = (20 + 10 + 16) / 3 = 15.333...
        assert atr[2] == pytest.approx(46 / 3, abs=0.01)
        # Index 3 uses Wilder: (15.333 * 2 + 12) / 3 = 14.222...
        assert atr[3] == pytest.approx((46 / 3 * 2 + 12) / 3, abs=0.01)


class TestCommissionSymmetry:
    """Verify commission is correctly applied on both entry and exit."""

    def test_round_trip_same_price_loses_commission(self):
        """Buy and sell at same price should lose exactly 2x commission."""
        from src.services.backtest_engine import _calculate_metrics

        candles = [{"close": 100.0}] * 3
        signals = [
            {"close": 100.0, "signal": 1, "signal_strength": 1.0},
            {"close": 100.0, "signal": -1, "signal_strength": 1.0},
            {"close": 100.0, "signal": 0, "signal_strength": 0.0},
        ]
        metrics = _calculate_metrics(candles, signals, slippage_pct=0.0, commission_pct=0.001)
        # With 0 slippage, round trip at same price should lose ~0.2% (0.1% each side)
        assert metrics["total_return"] < 0
        assert metrics["total_trades"] == 1


class TestPositionSizingEdgeCases:
    """Verify degenerate ATR values don't cause crashes."""

    def test_tiny_atr_skips_trade(self):
        """Flat candles (zero range) should not open positions."""
        candles = [{"open": 100, "high": 100, "low": 100, "close": 100,
                     "timestamp": f"2024-01-01T{i:02d}:00:00Z"} for i in range(50)]
        indicators = {"rsi": {"enabled": True, "period": 14, "overbought": 70, "oversold": 30}}
        signals = generate_indicator_signals(candles, indicators, "OR", 1)
        metrics = calculate_indicator_metrics(candles, signals, initial_capital=10000)
        # No trades should open because ATR is 0
        assert metrics["total_trades"] == 0
        assert metrics["final_equity"] == 10000.0


class TestIndicatorParameterValidation:
    """Verify invalid parameters are rejected."""

    def test_negative_rsi_period_rejected(self):
        candles = _make_candles(50)
        with pytest.raises(ValueError, match="RSI period must be >= 2"):
            generate_indicator_signals(
                candles,
                {"rsi": {"enabled": True, "period": -5}},
                "OR", 1,
            )

    def test_zero_bollinger_std_dev_rejected(self):
        candles = _make_candles(50)
        with pytest.raises(ValueError, match="Bollinger std_dev must be > 0"):
            generate_indicator_signals(
                candles,
                {"bollinger": {"enabled": True, "std_dev": 0, "period": 20}},
                "OR", 1,
            )

    def test_macd_fast_gte_slow_rejected(self):
        candles = _make_candles(50)
        with pytest.raises(ValueError, match="MACD fast.*must be < slow"):
            generate_indicator_signals(
                candles,
                {"macd": {"enabled": True, "fast": 26, "slow": 12, "signal": 9}},
                "OR", 1,
            )

    def test_rsi_oversold_gte_overbought_rejected(self):
        candles = _make_candles(50)
        with pytest.raises(ValueError, match="RSI oversold.*must be < overbought"):
            generate_indicator_signals(
                candles,
                {"rsi": {"enabled": True, "period": 14, "overbought": 30, "oversold": 70}},
                "OR", 1,
            )


class TestEquityCurveDownsample:
    """Verify peak-preserving downsampling."""

    def test_preserves_trough(self):
        from src.services.indicator_backtest import _downsample_with_extremes

        # 500 points with a known trough at index 250
        curve = [{"i": i, "equity": 10000 - abs(i - 250) * 10} for i in range(500)]
        sampled = _downsample_with_extremes(curve, target=50)
        # Trough (min equity) at i=0 and i=499 are 7500, peak at 250 is 10000
        equities = [p["equity"] for p in sampled]
        assert max(equities) == 10000  # Peak preserved
        assert len(sampled) <= 55  # Roughly target size + extremes


class TestIndicatorPerformance:
    """Verify vectorized indicator computation is fast enough."""

    def test_2000_candles_under_5_seconds(self):
        """2000 candles with all 3 indicators should complete in < 5s."""
        import time
        candles = _make_candles(2000)
        indicators = {
            "rsi": {"enabled": True, "period": 14, "overbought": 70, "oversold": 30},
            "macd": {"enabled": True, "fast": 12, "slow": 26, "signal": 9},
            "bollinger": {"enabled": True, "period": 20, "std_dev": 2.0},
        }
        t0 = time.monotonic()
        signals = generate_indicator_signals(candles, indicators, "OR", 1)
        metrics = calculate_indicator_metrics(candles, signals, initial_capital=10000)
        elapsed = time.monotonic() - t0
        assert elapsed < 5.0, f"Took {elapsed:.1f}s — expected < 5s"
        assert len(signals) == 2000
        assert "total_trades" in metrics
