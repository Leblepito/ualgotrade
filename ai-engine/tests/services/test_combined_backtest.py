"""Tests for EW+SMC combined backtest engine (updated from skeleton tests)."""

import pytest
from src.services.combined_backtest import (
    simulate_ew_smc_trades,
    _compute_atr,
    _downsample_equity,
)


def _make_candles(n: int = 100, start_price: float = 50000.0) -> list[dict]:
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
            "timestamp": f"2024-01-{(i // 24) + 1:02d}T{i % 24:02d}:00:00+00:00",
            "open": round(price, 2),
            "high": round(high, 2),
            "low": round(low, 2),
            "close": round(close, 2),
            "volume": round(random.uniform(100, 1000), 2),
        })
        price = close
    return candles


def test_simulate_returns_required_keys():
    candles = _make_candles(100)
    result = simulate_ew_smc_trades(candles, initial_capital=10000)
    required = [
        "initial_capital", "final_equity", "total_return", "total_trades",
        "win_rate", "profit_factor", "sharpe_ratio", "sortino_ratio",
        "max_drawdown", "setup_breakdown", "confidence_calibration",
        "equity_curve", "trade_log", "statistically_low_sample",
    ]
    for key in required:
        assert key in result, f"Missing key: {key}"


def test_no_trades_preserves_capital():
    candles = _make_candles(100)
    result = simulate_ew_smc_trades(candles, initial_capital=5000, min_confidence=0.99)
    assert result["total_trades"] == 0
    assert result["final_equity"] == 5000.0


def test_atr_constant_range():
    candles = [{"open": 100, "high": 105, "low": 95, "close": 100} for _ in range(30)]
    atr = _compute_atr(candles, period=5)
    assert atr[4] == pytest.approx(10.0, abs=0.1)


def test_downsample_preserves_small():
    curve = [{"i": i, "equity": 1000} for i in range(10)]
    assert len(_downsample_equity(curve, 200)) == 10


def test_downsample_reduces_large():
    curve = [{"i": i, "equity": 1000 + i} for i in range(500)]
    result = _downsample_equity(curve, 50)
    assert len(result) <= 55


def test_equity_curve_starts_at_initial():
    candles = _make_candles(100)
    result = simulate_ew_smc_trades(candles, initial_capital=10000)
    assert result["equity_curve"][0]["equity"] == 10000


def test_entry_mode_filters():
    candles = _make_candles(200)
    result = simulate_ew_smc_trades(candles, initial_capital=10000, entry_mode="long_only")
    for t in result["trade_log"]:
        assert t["side"] != "SHORT"


def test_max_drawdown_non_negative():
    candles = _make_candles(200)
    result = simulate_ew_smc_trades(candles, initial_capital=10000)
    assert result["max_drawdown"] >= 0
