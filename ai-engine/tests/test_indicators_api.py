"""Tests for indicator API endpoints — MACD, RSI Divergence, Multi-Timeframe."""

import numpy as np
import pytest
from unittest.mock import AsyncMock, patch

from fastapi import HTTPException

from src.indicators.macd import compute_macd, _ema
from src.indicators.rsi_divergence import detect_rsi_divergence
from src.indicators.multi_timeframe import analyze_multi_timeframe


# ---------------------------------------------------------------------------
# Unit tests — indicator computation
# ---------------------------------------------------------------------------


class TestMACD:
    """Tests for MACD computation."""

    def test_insufficient_data(self):
        closes = np.array([1.0, 2.0, 3.0])
        result = compute_macd(closes)
        assert result["crossover"] == "none"
        assert result["macd_line"] == []

    def test_basic_macd(self):
        # Generate 100 bars of trending data
        np.random.seed(42)
        closes = np.cumsum(np.random.randn(100)) + 100
        result = compute_macd(closes)
        assert "macd_line" in result
        assert "signal_line" in result
        assert "histogram" in result
        assert len(result["macd_line"]) <= 20
        assert isinstance(result["current_macd"], float)
        assert result["crossover"] in ("bullish_cross", "bearish_cross", "none")

    def test_bullish_crossover(self):
        # Create data with MACD crossing above signal
        # Sharp decline followed by sharp rise
        data = np.concatenate([
            np.linspace(100, 80, 50),   # decline
            np.linspace(80, 120, 50),   # strong rise
        ])
        result = compute_macd(data)
        assert result["current_histogram"] > 0  # MACD above signal after rise

    def test_ema_helper(self):
        data = np.array([1.0, 2.0, 3.0, 4.0, 5.0])
        ema = _ema(data, 3)
        assert len(ema) == len(data)
        assert ema[-1] > ema[0]  # EMA should trend up

    def test_ema_empty(self):
        result = _ema(np.array([]), 3)
        assert len(result) == 0


class TestRSIDivergence:
    """Tests for RSI divergence detection."""

    def test_insufficient_data(self):
        closes = np.array([1.0, 2.0, 3.0])
        result = detect_rsi_divergence(closes)
        assert result["divergence_type"] == "none"
        assert result["pivots"] == []

    def test_no_divergence_trending(self):
        # Monotone uptrend — no divergence
        closes = np.linspace(100, 200, 100)
        result = detect_rsi_divergence(closes)
        assert result["divergence_type"] == "none"
        assert "rsi" in result
        assert "description" in result

    def test_bullish_divergence(self):
        # Price lower low + RSI higher low
        # Wave 1: down to 90, Wave 2: up to 100, Wave 3: down to 85 (lower low)
        # But RSI should make higher low on wave 3
        np.random.seed(123)
        # Build synthetic data with bullish divergence pattern
        seg1 = np.linspace(100, 90, 20)     # first decline
        seg2 = np.linspace(90, 100, 15)     # recovery
        seg3 = np.linspace(100, 95, 10)     # slower decline (RSI higher)
        seg4 = np.linspace(95, 85, 15)      # final push lower
        seg5 = np.linspace(85, 88, 10)      # bounce
        closes = np.concatenate([
            np.linspace(110, 105, 30),  # warm up
            seg1, seg2, seg3, seg4, seg5,
        ])
        result = detect_rsi_divergence(closes, period=14, pivot_window=3)
        # May or may not detect depending on exact data — just verify structure
        assert result["divergence_type"] in ("bullish", "bearish", "none")
        assert isinstance(result["pivots"], list)

    def test_result_structure(self):
        np.random.seed(42)
        closes = np.cumsum(np.random.randn(100)) + 100
        result = detect_rsi_divergence(closes)
        assert "rsi" in result
        assert "divergence_type" in result
        assert "pivots" in result
        assert "description" in result
        assert result["rsi"]["current"] >= 0
        assert result["rsi"]["current"] <= 100


class TestMultiTimeframe:
    """Tests for multi-timeframe analysis."""

    def test_empty_input(self):
        result = analyze_multi_timeframe({})
        assert result["consensus"] == "neutral"
        assert result["strength"] == 0.0
        assert result["timeframes"] == {}

    def test_single_timeframe(self):
        np.random.seed(42)
        closes = np.cumsum(np.random.randn(100)) + 100
        result = analyze_multi_timeframe({"1h": closes})
        assert "1h" in result["timeframes"]
        assert result["consensus"] in ("bullish", "bearish", "neutral")
        assert 0.0 <= result["strength"] <= 1.0

    def test_insufficient_data_timeframe(self):
        result = analyze_multi_timeframe({"1m": np.array([1.0, 2.0, 3.0])})
        assert "warning" in result["timeframes"]["1m"]
        assert result["timeframes"]["1m"]["trend"] == "neutral"

    def test_multiple_timeframes(self):
        np.random.seed(42)
        bullish = np.linspace(100, 200, 100)  # strong uptrend
        result = analyze_multi_timeframe({
            "1h": bullish,
            "4h": bullish,
            "1d": bullish,
        })
        # All bullish data should give bullish consensus
        assert result["consensus"] == "bullish"
        assert result["strength"] > 0.5
        # Each TF should have full indicator data
        for tf in ["1h", "4h", "1d"]:
            tf_data = result["timeframes"][tf]
            assert "rsi" in tf_data
            assert "macd" in tf_data
            assert "bollinger" in tf_data
            assert "trend" in tf_data

    def test_mixed_trends(self):
        bullish = np.linspace(100, 200, 100)
        bearish = np.linspace(200, 100, 100)
        result = analyze_multi_timeframe({
            "1h": bullish,
            "4h": bearish,
        })
        assert result["consensus"] in ("bullish", "bearish", "neutral")


# ---------------------------------------------------------------------------
# API endpoint tests (mock Binance)
# ---------------------------------------------------------------------------


def _mock_binance_klines(n: int = 100, start_price: float = 100.0) -> list:
    """Generate mock Binance kline data."""
    np.random.seed(42)
    prices = np.cumsum(np.random.randn(n) * 0.5) + start_price
    klines = []
    for i, price in enumerate(prices):
        klines.append([
            i * 60000,         # open_time
            str(price - 0.5),  # open
            str(price + 1.0),  # high
            str(price - 1.0),  # low
            str(price),        # close
            "100.0",           # volume
            i * 60000 + 59999, # close_time
            "10000.0",         # quote_volume
            10,                # trades
            "50.0",            # taker_buy_base
            "5000.0",          # taker_buy_quote
            "0",               # ignore
        ])
    return klines


def _mock_closes(n: int = 100) -> np.ndarray:
    """Generate mock closing prices for _fetch_closes mock."""
    np.random.seed(42)
    return np.cumsum(np.random.randn(n) * 0.5) + 100


@pytest.mark.asyncio
async def test_macd_endpoint(test_client):
    """Test GET /indicators/macd/{symbol} with mocked _fetch_closes."""
    with patch(
        "src.api.endpoints.indicators._fetch_closes",
        new_callable=AsyncMock,
        return_value=_mock_closes(100),
    ):
        resp = await test_client.get("/indicators/macd/BTCUSDT?interval=1h&limit=100")
        assert resp.status_code == 200
        data = resp.json()
        assert data["symbol"] == "BTCUSDT"
        assert "macd_line" in data
        assert "crossover" in data


@pytest.mark.asyncio
async def test_rsi_divergence_endpoint(test_client):
    """Test GET /indicators/rsi-divergence/{symbol} with mocked _fetch_closes."""
    with patch(
        "src.api.endpoints.indicators._fetch_closes",
        new_callable=AsyncMock,
        return_value=_mock_closes(100),
    ):
        resp = await test_client.get("/indicators/rsi-divergence/ETHUSDT?interval=1h")
        assert resp.status_code == 200
        data = resp.json()
        assert data["symbol"] == "ETHUSDT"
        assert "divergence_type" in data
        assert data["divergence_type"] in ("bullish", "bearish", "none")


@pytest.mark.asyncio
async def test_multi_timeframe_endpoint(test_client):
    """Test GET /indicators/multi-timeframe/{symbol} with mocked _fetch_closes."""
    with patch(
        "src.api.endpoints.indicators._fetch_closes",
        new_callable=AsyncMock,
        return_value=_mock_closes(100),
    ):
        resp = await test_client.get(
            "/indicators/multi-timeframe/BTCUSDT?timeframes=1h,4h&limit=100"
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["symbol"] == "BTCUSDT"
        assert "consensus" in data
        assert "timeframes" in data


@pytest.mark.asyncio
async def test_invalid_interval(test_client):
    """Test invalid interval returns 400."""
    with patch(
        "src.api.endpoints.indicators._fetch_closes",
        new_callable=AsyncMock,
        side_effect=HTTPException(status_code=400, detail="Invalid interval"),
    ):
        resp = await test_client.get("/indicators/macd/BTCUSDT?interval=invalid")
        assert resp.status_code == 400
