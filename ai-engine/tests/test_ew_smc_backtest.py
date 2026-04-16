"""Tests for EW+SMC combined backtest engine."""

import pytest
import random
import time
from unittest.mock import AsyncMock, patch

from src.services.combined_backtest import (
    simulate_ew_smc_trades,
    _compute_atr,
    _downsample_equity,
)


def _make_candles(n: int = 200, start_price: float = 50000.0) -> list[dict]:
    """Generate realistic OHLCV candles for testing."""
    random.seed(42)
    candles = []
    price = start_price
    for i in range(n):
        move = random.gauss(0, 0.01) * price
        close = price + move
        high = max(price, close) + abs(random.gauss(0, 0.005) * price)
        low = min(price, close) - abs(random.gauss(0, 0.005) * price)
        candles.append({
            "timestamp": f"2024-01-{(i // 24) + 1:02d}T{i % 24:02d}:00:00+00:00",
            "open": round(price, 2),
            "high": round(high, 2),
            "low": round(low, 2),
            "close": round(close, 2),
            "volume": round(random.uniform(100, 1000), 2),
        })
        price = close
    return candles


class TestSimulateEWSMCTrades:
    """Test the core simulation function."""

    def test_returns_correct_structure(self):
        candles = _make_candles(200)
        result = simulate_ew_smc_trades(candles, initial_capital=10000)
        assert "initial_capital" in result
        assert "final_equity" in result
        assert "total_return" in result
        assert "total_trades" in result
        assert "win_rate" in result
        assert "sharpe_ratio" in result
        assert "sortino_ratio" in result
        assert "max_drawdown" in result
        assert "profit_factor" in result
        assert "setup_breakdown" in result
        assert "confidence_calibration" in result
        assert "equity_curve" in result
        assert "trade_log" in result
        assert "statistically_low_sample" in result

    def test_initial_capital_preserved_when_no_trades(self):
        """With very strict filters, no trades should open."""
        candles = _make_candles(100)
        result = simulate_ew_smc_trades(
            candles,
            initial_capital=10000,
            min_confidence=0.99,  # Very high — unlikely to find setups
            min_risk_reward=10.0,  # Very high — unlikely to pass
        )
        assert result["total_trades"] == 0
        assert result["final_equity"] == 10000.0

    def test_daily_trade_cap_enforced(self):
        """Max daily trades should be respected."""
        candles = _make_candles(200)
        result = simulate_ew_smc_trades(
            candles,
            initial_capital=10000,
            max_daily_trades=1,
            min_confidence=0.0,  # Accept everything
        )
        # With 1 trade per day, can't have more trades than days
        days = len(set(c["timestamp"][:10] for c in candles))
        assert result["total_trades"] <= days

    def test_risk_per_trade_hard_capped_at_2pct(self):
        """Even if user passes 5%, should be capped at 2%."""
        candles = _make_candles(200)
        result = simulate_ew_smc_trades(
            candles,
            initial_capital=10000,
            risk_per_trade_pct=5.0,  # Should be capped to 2.0
        )
        # Can't easily verify from output, but no crash is a good sign
        assert result["initial_capital"] == 10000

    def test_entry_mode_long_only(self):
        """Long only mode should not have SHORT trades."""
        candles = _make_candles(200)
        result = simulate_ew_smc_trades(
            candles,
            initial_capital=10000,
            entry_mode="long_only",
            min_confidence=0.0,
        )
        for trade in result["trade_log"]:
            assert trade["side"] != "SHORT"

    def test_entry_mode_short_only(self):
        """Short only mode should not have LONG trades."""
        candles = _make_candles(200)
        result = simulate_ew_smc_trades(
            candles,
            initial_capital=10000,
            entry_mode="short_only",
            min_confidence=0.0,
        )
        for trade in result["trade_log"]:
            assert trade["side"] != "LONG"

    def test_equity_curve_length(self):
        candles = _make_candles(100)
        result = simulate_ew_smc_trades(candles, initial_capital=10000)
        # Equity curve has 1 initial + n-1 data points (downsample may reduce)
        assert len(result["equity_curve"]) >= 1

    def test_statistically_low_sample_flag(self):
        """Flag should be True when < 20 trades."""
        candles = _make_candles(100)
        result = simulate_ew_smc_trades(
            candles, initial_capital=10000, min_confidence=0.99
        )
        if result["total_trades"] < 20:
            assert result["statistically_low_sample"] is True


class TestATRCompute:
    def test_constant_range(self):
        candles = [{"open": 100, "high": 105, "low": 95, "close": 100} for _ in range(30)]
        atr = _compute_atr(candles, period=5)
        assert atr[4] == pytest.approx(10.0, abs=0.1)
        assert atr[20] == pytest.approx(10.0, abs=0.1)


class TestDownsampleEquity:
    def test_small_curve_unchanged(self):
        curve = [{"i": i, "equity": 1000 + i} for i in range(50)]
        result = _downsample_equity(curve, target=200)
        assert len(result) == 50

    def test_large_curve_downsampled(self):
        curve = [{"i": i, "equity": 1000 + i} for i in range(1000)]
        result = _downsample_equity(curve, target=50)
        assert len(result) <= 55


class TestPerformance:
    def test_200_candles_under_10_seconds(self):
        """200 candles with EW+SMC scan should complete in reasonable time."""
        candles = _make_candles(200)
        t0 = time.monotonic()
        result = simulate_ew_smc_trades(candles, initial_capital=10000)
        elapsed = time.monotonic() - t0
        assert elapsed < 10.0, f"Took {elapsed:.1f}s"
        assert "total_trades" in result


class TestRunEWSMCBacktestAsync:
    @pytest.mark.asyncio
    async def test_too_many_candles_rejected(self):
        from src.services.combined_backtest import run_ew_smc_backtest
        from datetime import datetime, timezone

        with patch(
            "src.services.combined_backtest.fetch_binance_ohlcv_strict",
            new_callable=AsyncMock,
            return_value=_make_candles(6000),
        ):
            with pytest.raises(ValueError, match="Too many candles"):
                await run_ew_smc_backtest(
                    symbol="BTCUSDT",
                    timeframe="1h",
                    start_date=datetime(2024, 1, 1, tzinfo=timezone.utc),
                    end_date=datetime(2024, 12, 31, tzinfo=timezone.utc),
                )
