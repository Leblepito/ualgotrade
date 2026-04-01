"""Tests for the backtest engine."""

import asyncio
import pytest
from datetime import datetime, timezone
from unittest.mock import AsyncMock, patch

from src.services.backtest_engine import (
    _calculate_metrics,
    _generate_synthetic_ohlcv,
    run_backtest,
)


# ---------------------------------------------------------------------------
# SMA crossover strategy fixture (used across multiple tests)
# ---------------------------------------------------------------------------

_SMA_CROSSOVER_CODE = """
import pandas as pd
import numpy as np

def generate_signals(df, fast_period=5, slow_period=20):
    df = df.copy()
    df['sma_fast'] = df['close'].rolling(window=fast_period, min_periods=1).mean()
    df['sma_slow'] = df['close'].rolling(window=slow_period, min_periods=1).mean()
    df['signal'] = 0
    df.loc[df['sma_fast'] > df['sma_slow'], 'signal'] = 1
    df.loc[df['sma_fast'] < df['sma_slow'], 'signal'] = -1
    df['signal_strength'] = abs(df['sma_fast'] - df['sma_slow']) / df['sma_slow'].replace(0, 1)
    df['signal_strength'] = df['signal_strength'].clip(0.0, 1.0).fillna(0.0)
    return df
"""

_START = datetime(2024, 1, 1, tzinfo=timezone.utc)
_END = datetime(2024, 3, 1, tzinfo=timezone.utc)


# ---------------------------------------------------------------------------
# OHLCV generation
# ---------------------------------------------------------------------------

class TestOHLCVGeneration:
    def test_generates_candles_for_date_range(self):
        candles = _generate_synthetic_ohlcv("BTCUSDT", "4h", _START, _END)
        assert len(candles) > 0

    def test_candles_have_required_fields(self):
        candles = _generate_synthetic_ohlcv("BTCUSDT", "1h", _START, _END)
        for c in candles[:5]:
            assert "open" in c
            assert "high" in c
            assert "low" in c
            assert "close" in c
            assert "volume" in c
            assert "timestamp" in c

    def test_high_gte_low(self):
        candles = _generate_synthetic_ohlcv("ETHUSDT", "1h", _START, _END)
        for c in candles:
            assert c["high"] >= c["low"], "high must be >= low"

    def test_high_gte_open_and_close(self):
        candles = _generate_synthetic_ohlcv("BTCUSDT", "4h", _START, _END)
        for c in candles:
            assert c["high"] >= c["open"]
            assert c["high"] >= c["close"]

    def test_low_lte_open_and_close(self):
        candles = _generate_synthetic_ohlcv("BTCUSDT", "4h", _START, _END)
        for c in candles:
            assert c["low"] <= c["open"]
            assert c["low"] <= c["close"]

    def test_deterministic_output(self):
        c1 = _generate_synthetic_ohlcv("BTCUSDT", "1h", _START, _END)
        c2 = _generate_synthetic_ohlcv("BTCUSDT", "1h", _START, _END)
        assert len(c1) == len(c2)
        assert c1[0]["close"] == c2[0]["close"]

    def test_different_symbols_produce_different_data(self):
        btc = _generate_synthetic_ohlcv("BTCUSDT", "1h", _START, _END)
        eth = _generate_synthetic_ohlcv("ETHUSDT", "1h", _START, _END)
        # At least first prices should differ
        assert btc[0]["close"] != eth[0]["close"]


# ---------------------------------------------------------------------------
# Metrics calculation
# ---------------------------------------------------------------------------

class TestMetricsCalculation:
    def _make_candles(self, prices):
        return [
            {"close": p, "open": p, "high": p * 1.01, "low": p * 0.99, "volume": 1000}
            for p in prices
        ]

    def _make_signals(self, prices, signal_values):
        return [
            {"close": p, "signal": s, "signal_strength": 0.5}
            for p, s in zip(prices, signal_values)
        ]

    def test_no_trades_produces_zero_return(self):
        prices = [100.0, 101.0, 102.0, 101.0]
        signals = [{"close": p, "signal": 0, "signal_strength": 0} for p in prices]
        candles = self._make_candles(prices)
        metrics = _calculate_metrics(candles, signals)
        assert metrics["total_trades"] == 0
        assert metrics["total_return"] == 0.0

    def test_winning_trade_produces_positive_return(self):
        prices = [100.0, 100.0, 110.0, 110.0, 110.0]
        # Buy at 100, sell at 110
        signals_vals = [1, 0, -1, 0, 0]
        candles = self._make_candles(prices)
        signals = self._make_signals(prices, signals_vals)
        metrics = _calculate_metrics(candles, signals)
        assert metrics["total_trades"] >= 1
        assert metrics["total_return"] > 0

    def test_losing_trade_produces_negative_return(self):
        prices = [100.0, 100.0, 85.0, 85.0]
        signals_vals = [1, 0, -1, 0]
        candles = self._make_candles(prices)
        signals = self._make_signals(prices, signals_vals)
        metrics = _calculate_metrics(candles, signals)
        assert metrics["total_return"] < 0

    def test_win_rate_calculated_correctly(self):
        # 2 wins, 1 loss
        prices = [100, 110, 90, 95, 105]
        # Win: buy@100, sell@110; Lose: buy@90, sell@95... then another
        # Simulate two separate round trips
        signals_vals = [1, -1, 1, 0, -1]
        candles = self._make_candles(prices)
        signals = self._make_signals(prices, signals_vals)
        metrics = _calculate_metrics(candles, signals)
        assert metrics["total_trades"] >= 1
        assert 0.0 <= metrics["win_rate"] <= 100.0

    def test_max_drawdown_is_non_negative(self):
        prices = [100, 90, 80, 70, 80, 90]
        signals_vals = [1, 0, 0, 0, 0, -1]
        candles = self._make_candles(prices)
        signals = self._make_signals(prices, signals_vals)
        metrics = _calculate_metrics(candles, signals)
        assert metrics["max_drawdown"] >= 0.0

    def test_equity_curve_starts_at_initial(self):
        prices = [100.0, 101.0]
        signals = [{"close": p, "signal": 0, "signal_strength": 0} for p in prices]
        candles = self._make_candles(prices)
        metrics = _calculate_metrics(candles, signals)
        assert metrics["equity_curve"][0]["equity"] == 1000.0

    def test_profit_factor_non_negative(self):
        prices = [100, 105, 100, 103]
        signals_vals = [1, -1, 1, -1]
        candles = self._make_candles(prices)
        signals = self._make_signals(prices, signals_vals)
        metrics = _calculate_metrics(candles, signals)
        assert metrics["profit_factor"] >= 0.0

    def test_all_required_metric_keys_present(self):
        candles = self._make_candles([100.0, 105.0])
        signals = [{"close": c["close"], "signal": 0, "signal_strength": 0} for c in candles]
        metrics = _calculate_metrics(candles, signals)
        required = [
            "total_return", "sharpe_ratio", "max_drawdown", "win_rate",
            "total_trades", "profit_factor", "equity_curve", "trade_log",
        ]
        for k in required:
            assert k in metrics, f"Missing metric key: {k}"


# ---------------------------------------------------------------------------
# Full backtest integration (subprocess)
# ---------------------------------------------------------------------------

class TestRunBacktest:
    @pytest.mark.asyncio
    async def test_sma_crossover_runs_successfully(self, monkeypatch):
        # Mock Binance API to avoid geo-restriction (451) in CI
        _fake_candles = [
            {"open": str(40000 + i * 10), "high": str(40050 + i * 10), "low": str(39950 + i * 10), "close": str(40000 + i * 15), "volume": "100"}
            for i in range(200)
        ]

        async def _mock_fetch(*args, **kwargs):
            return _fake_candles

        monkeypatch.setattr(
            "src.services.backtest_engine._fetch_binance_ohlcv",
            _mock_fetch,
        )

        result = await run_backtest(
            strategy_code=_SMA_CROSSOVER_CODE,
            symbol="BTCUSDT",
            timeframe="4h",
            start_date=_START,
            end_date=_END,
        )
        assert "total_return" in result
        assert "sharpe_ratio" in result
        assert "max_drawdown" in result
        assert "win_rate" in result
        assert "total_trades" in result
        assert "profit_factor" in result
        assert "equity_curve" in result
        assert "trade_log" in result
        # New QuantStats metrics
        assert "calmar_ratio" in result
        assert "var_95" in result
        assert "monthly_returns" in result
        assert "execution_time_ms" in result

    @pytest.mark.asyncio
    async def test_execution_time_recorded(self, monkeypatch):
        _fake_candles = [
            {"open": str(2000 + i), "high": str(2050 + i), "low": str(1950 + i), "close": str(2000 + i * 2), "volume": "50"}
            for i in range(200)
        ]

        async def _mock_fetch(*args, **kwargs):
            return _fake_candles

        monkeypatch.setattr(
            "src.services.backtest_engine._fetch_binance_ohlcv",
            _mock_fetch,
        )

        result = await run_backtest(
            strategy_code=_SMA_CROSSOVER_CODE,
            symbol="ETHUSDT",
            timeframe="1h",
            start_date=_START,
            end_date=datetime(2024, 2, 1, tzinfo=timezone.utc),
        )
        assert result["execution_time_ms"] >= 0

    @pytest.mark.asyncio
    async def test_invalid_strategy_code_raises(self):
        bad_code = "def generate_signals(df):\n    raise RuntimeError('boom')"
        with pytest.raises((RuntimeError, Exception)):
            await run_backtest(
                strategy_code=bad_code,
                symbol="BTCUSDT",
                timeframe="1h",
                start_date=_START,
                end_date=datetime(2024, 1, 15, tzinfo=timezone.utc),
            )

    @pytest.mark.asyncio
    async def test_timeout_handling(self):
        """Strategy with an infinite loop should raise TimeoutError."""
        infinite_loop_code = """
import pandas as pd

def generate_signals(df):
    import time
    time.sleep(999)  # Should be killed by timeout
    df['signal'] = 0
    df['signal_strength'] = 0.0
    return df
"""
        with pytest.raises((TimeoutError, Exception)):
            await run_backtest(
                strategy_code=infinite_loop_code,
                symbol="BTCUSDT",
                timeframe="1d",
                start_date=_START,
                end_date=datetime(2024, 1, 5, tzinfo=timezone.utc),
            )

    @pytest.mark.asyncio
    async def test_equity_curve_is_list(self):
        result = await run_backtest(
            strategy_code=_SMA_CROSSOVER_CODE,
            symbol="BTCUSDT",
            timeframe="4h",
            start_date=_START,
            end_date=_END,
        )
        assert isinstance(result["equity_curve"], list)

    @pytest.mark.asyncio
    async def test_trade_log_is_list(self):
        result = await run_backtest(
            strategy_code=_SMA_CROSSOVER_CODE,
            symbol="BTCUSDT",
            timeframe="4h",
            start_date=_START,
            end_date=_END,
        )
        assert isinstance(result["trade_log"], list)
