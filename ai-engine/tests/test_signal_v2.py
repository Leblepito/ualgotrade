"""Tests for Signal Engine v2, Anomaly Detection, and Agent Performance."""

import pytest
import numpy as np
from unittest.mock import AsyncMock, patch
from datetime import datetime, timezone

from src.services.signal_v2_service import SignalV2Service
from src.services.anomaly_service import AnomalyService
from src.services.agent_performance_service import AgentPerformanceService


# ── Signal V2 unit tests ────────────────────────────────────

class TestSignalV2:
    @pytest.fixture
    def service(self):
        return SignalV2Service()

    def test_no_signal_returns_neutral(self, service):
        result = service._no_signal("BTCUSDT", "test")
        assert result["direction"] == "NEUTRAL"
        assert result["confidence"] == 0.0

    def test_indicator_combo_long(self, service):
        analyses = {
            "1h": {"rsi": 25, "bb_percent_b": -0.1, "macd_histogram": 0.5},
        }
        boost = service._indicator_combo_score(analyses, "LONG")
        assert boost >= 0.10  # Triple confirmation

    def test_indicator_combo_short(self, service):
        analyses = {
            "1h": {"rsi": 75, "bb_percent_b": 1.1, "macd_histogram": -0.5},
        }
        boost = service._indicator_combo_score(analyses, "SHORT")
        assert boost >= 0.10

    def test_indicator_no_combo(self, service):
        analyses = {
            "1h": {"rsi": 50, "bb_percent_b": 0.5, "macd_histogram": 0.0},
        }
        boost = service._indicator_combo_score(analyses, "LONG")
        assert boost == 0.0

    def test_atr_calculation(self, service):
        closes = np.array([100, 101, 99, 102, 98, 103, 97, 104, 96, 105,
                           100, 101, 99, 102, 98, 103], dtype=float)
        atr = service._calculate_atr(closes)
        assert atr > 0
        assert atr < 10  # Reasonable range for these prices

    def test_atr_fallback_short_data(self, service):
        closes = np.array([100, 101], dtype=float)
        atr = service._calculate_atr(closes)
        assert atr > 0  # Uses 2% fallback

    def test_no_signal_structure(self, service):
        result = service._no_signal("ETHUSDT", "no data")
        assert result["symbol"] == "ETHUSDT"
        assert result["entry"] is None
        assert result["stop_loss"] is None
        assert result["take_profit_1"] is None
        assert result["confluence_level"] == "NONE"
        assert isinstance(result["indicators_used"], list)
        assert "generated_at" in result

    def test_build_reasoning_with_matching_direction(self, service):
        tf_analyses = {
            "1h": {"direction": "LONG", "reasons": ["RSI oversold (28.5)", "MACD bullish crossover"]},
            "4h": {"direction": "LONG", "reasons": ["Above SMA50 (uptrend)"]},
        }
        reasoning = service._build_reasoning(tf_analyses, "LONG")
        assert "1h" in reasoning
        assert "RSI oversold" in reasoning

    def test_build_reasoning_no_match(self, service):
        tf_analyses = {
            "1h": {"direction": "SHORT", "reasons": ["RSI overbought"]},
        }
        reasoning = service._build_reasoning(tf_analyses, "LONG")
        assert "LONG" in reasoning  # Fallback message

    def test_partial_combo_long_boost(self, service):
        analyses = {
            "1h": {"rsi": 25, "bb_percent_b": 0.5, "macd_histogram": 0.5},
        }
        boost = service._indicator_combo_score(analyses, "LONG")
        assert boost >= 0.05  # Partial (RSI + MACD) boost


# ── Anomaly Detection unit tests ────────────────────────────

class TestAnomalyDetection:
    @pytest.fixture
    def service(self):
        return AnomalyService()

    def test_volume_spike_detected(self, service):
        candles = [{"volume": 100}] * 20 + [{"volume": 500}]
        result = service._check_volume_spike(candles)
        assert result is not None
        assert result["type"] == "volume_spike"
        assert result["value"] >= 3.0

    def test_volume_critical_spike(self, service):
        candles = [{"volume": 100}] * 20 + [{"volume": 600}]
        result = service._check_volume_spike(candles)
        assert result is not None
        assert result["severity"] == "CRITICAL"

    def test_volume_high_spike(self, service):
        candles = [{"volume": 100}] * 20 + [{"volume": 420}]
        result = service._check_volume_spike(candles)
        assert result is not None
        assert result["severity"] == "HIGH"

    def test_volume_warning_spike(self, service):
        candles = [{"volume": 100}] * 20 + [{"volume": 320}]
        result = service._check_volume_spike(candles)
        assert result is not None
        assert result["severity"] == "WARNING"

    def test_volume_no_spike(self, service):
        candles = [{"volume": 100}] * 21
        result = service._check_volume_spike(candles)
        assert result is None

    def test_bb_deviation_needs_candle_close_field(self, service):
        # Enough bars for Bollinger to have a valid %B
        candles = [{"close": 100.0 + i * 0.1} for i in range(25)]
        result = service._check_bb_deviation(candles)
        # Result can be None (no deviation) or a dict (some deviation)
        assert result is None or "type" in result

    def test_rapid_price_change_detected(self, service):
        candles = [
            {"open": 100, "close": 100},
            {"open": 100, "close": 101},
            {"open": 101, "close": 102},
            {"open": 102, "close": 103},
            {"open": 103, "close": 104},
            {"open": 104, "close": 105},
        ]
        result = service._check_rapid_price_change(candles)
        assert result is not None
        assert result["type"] == "rapid_price_change"
        assert result["value"] >= 2.0

    def test_rapid_price_change_down(self, service):
        candles = [
            {"open": 105, "close": 105},
            {"open": 105, "close": 104},
            {"open": 104, "close": 103},
            {"open": 103, "close": 102},
            {"open": 102, "close": 101},
            {"open": 101, "close": 100},
        ]
        result = service._check_rapid_price_change(candles)
        assert result is not None
        assert "down" in result["description"]

    def test_no_rapid_change(self, service):
        candles = [{"open": 100, "close": 100.1}] * 6
        result = service._check_rapid_price_change(candles)
        assert result is None

    def test_insufficient_data_volume(self, service):
        result = service._check_volume_spike([{"volume": 100}] * 5)
        assert result is None

    def test_insufficient_data_rapid(self, service):
        result = service._check_rapid_price_change([{"open": 100, "close": 110}] * 3)
        assert result is None

    def test_volume_zero_average(self, service):
        candles = [{"volume": 0}] * 20 + [{"volume": 100}]
        result = service._check_volume_spike(candles)
        # avg_vol = 0 -> should return None (avoid division by zero)
        assert result is None


# ── Agent Performance unit tests ─────────────────────────────

class TestAgentPerformance:
    @pytest.fixture
    def service(self):
        return AgentPerformanceService()

    def test_mock_overall(self, service):
        result = service._mock_overall()
        assert result["total_signals"] > 0
        assert 0 <= result["hit_rate"] <= 1
        assert result["best_agent"] is not None
        assert "analyzed_at" in result

    def test_mock_overall_structure(self, service):
        result = service._mock_overall()
        assert "direction_split" in result
        assert "LONG" in result["direction_split"]
        assert "SHORT" in result["direction_split"]
        assert "status_breakdown" in result

    def test_mock_agent(self, service):
        result = service._mock_agent("technical_analyst", 30)
        assert result["agent_name"] == "technical_analyst"
        assert result["total_votes"] > 0
        assert 0 <= result["accuracy"] <= 1

    def test_mock_agent_different_name(self, service):
        result = service._mock_agent("risk_sentinel", 7)
        assert result["agent_name"] == "risk_sentinel"
        assert result["lookback_days"] == 7

    def test_mock_agent_vote_distribution(self, service):
        result = service._mock_agent("alpha_scout", 30)
        assert "vote_distribution" in result
        assert isinstance(result["vote_distribution"], dict)


# ── API endpoint tests ───────────────────────────────────────

@pytest.mark.asyncio
async def test_signal_v2_endpoint_with_mock(test_client):
    """GET /signals/v2/{symbol} — mocked Binance closes, checks response shape."""
    rng = np.random.default_rng(42)
    mock_closes = np.cumsum(rng.standard_normal(100)) + 100

    with patch(
        "src.services.signal_v2_service._fetch_closes",
        new_callable=AsyncMock,
        return_value=mock_closes,
    ):
        resp = await test_client.get("/signals/v2/BTCUSDT")
    assert resp.status_code == 200
    data = resp.json()
    assert data["symbol"] == "BTCUSDT"
    assert data["direction"] in ("LONG", "SHORT", "NEUTRAL")
    assert "confidence" in data
    assert "indicators_used" in data
    assert "generated_at" in data


@pytest.mark.asyncio
async def test_signal_v2_no_data_returns_neutral(test_client):
    """GET /signals/v2/{symbol} — empty Binance data returns NEUTRAL."""
    with patch(
        "src.services.signal_v2_service._fetch_closes",
        new_callable=AsyncMock,
        return_value=np.array([], dtype=float),
    ):
        resp = await test_client.get("/signals/v2/UNKNOWNXXX")
    assert resp.status_code == 200
    data = resp.json()
    assert data["direction"] == "NEUTRAL"
    assert data["confidence"] == 0.0


@pytest.mark.asyncio
async def test_anomaly_endpoint(test_client):
    """POST /signals/anomaly/detect/{symbol} — mocked klines + funding rate."""
    mock_candles = [
        {"open": 100.0, "high": 101.0, "low": 99.0, "close": 100.0, "volume": 100.0}
    ] * 25

    with patch.object(
        AnomalyService, "_fetch_klines", new_callable=AsyncMock, return_value=mock_candles
    ):
        with patch(
            "src.services.anomaly_service.get_funding_rate",
            new_callable=AsyncMock,
            return_value={"rate_pct": 0.01, "funding_rate": 0.0001},
        ):
            resp = await test_client.post("/signals/anomaly/detect/BTCUSDT")

    assert resp.status_code == 200
    data = resp.json()
    assert data["symbol"] == "BTCUSDT"
    assert "anomalies" in data
    assert isinstance(data["anomalies"], list)
    assert "total_anomalies" in data
    assert "has_critical" in data
    assert "checked_at" in data


@pytest.mark.asyncio
async def test_anomaly_endpoint_detects_volume_spike(test_client):
    """POST /signals/anomaly/detect/{symbol} — volume spike is detected."""
    normal_candles = [
        {"open": 100.0, "high": 101.0, "low": 99.0, "close": 100.0, "volume": 100.0}
    ] * 24
    spike_candle = [
        {"open": 100.0, "high": 101.0, "low": 99.0, "close": 100.0, "volume": 600.0}
    ]
    mock_candles = normal_candles + spike_candle

    with patch.object(
        AnomalyService, "_fetch_klines", new_callable=AsyncMock, return_value=mock_candles
    ):
        with patch(
            "src.services.anomaly_service.get_funding_rate",
            new_callable=AsyncMock,
            return_value={"rate_pct": 0.0, "funding_rate": 0.0},
        ):
            resp = await test_client.post("/signals/anomaly/detect/BTCUSDT")

    assert resp.status_code == 200
    data = resp.json()
    volume_anomalies = [a for a in data["anomalies"] if a["type"] == "volume_spike"]
    assert len(volume_anomalies) == 1
    assert volume_anomalies[0]["severity"] == "CRITICAL"


@pytest.mark.asyncio
async def test_performance_metrics_endpoint(test_client):
    """GET /signals/performance/metrics — in-memory fallback returns mock data."""
    resp = await test_client.get("/signals/performance/metrics")
    assert resp.status_code == 200
    data = resp.json()
    assert "total_signals" in data
    assert "hit_rate" in data
    assert "avg_confidence" in data
    assert "analyzed_at" in data


@pytest.mark.asyncio
async def test_agent_performance_endpoint(test_client):
    """GET /signals/performance/agent/{name} — in-memory fallback returns mock data."""
    resp = await test_client.get("/signals/performance/agent/technical_analyst")
    assert resp.status_code == 200
    data = resp.json()
    assert data["agent_name"] == "technical_analyst"
    assert "accuracy" in data
    assert "win_rate" in data
    assert "vote_distribution" in data


@pytest.mark.asyncio
async def test_agent_performance_endpoint_custom_lookback(test_client):
    """GET /signals/performance/agent/{name}?lookback_days=7."""
    resp = await test_client.get(
        "/signals/performance/agent/risk_sentinel?lookback_days=7"
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["agent_name"] == "risk_sentinel"
    assert data["lookback_days"] == 7


@pytest.mark.asyncio
async def test_agent_performance_invalid_lookback(test_client):
    """GET /signals/performance/agent/{name}?lookback_days=999 — max is 365."""
    resp = await test_client.get(
        "/signals/performance/agent/alpha_scout?lookback_days=999"
    )
    assert resp.status_code == 422  # FastAPI validation error
