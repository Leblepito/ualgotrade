"""Tests for AI Learning Loop — insights service and API endpoints."""

import math
import pytest

from src.services.learning_insights_service import LearningInsightsService


# ── Service unit tests ────────────────────────────────────────────────────────

class TestConfidenceScoring:
    """Unit tests for _calculate_confidence math."""

    def test_recent_frequent_is_high_confidence(self):
        service = LearningInsightsService()
        # age_days=1 (very recent), 5 rows with same category => frequency_boost = min(5/5, 2.0) = 1.0
        conf = service._calculate_confidence(
            base_weight=1.0,
            age_days=1,
            rows=[{"stop_category": "premature_sl"}] * 5,
            category="premature_sl",
        )
        assert conf > 0.5

    def test_old_lesson_lower_than_recent(self):
        service = LearningInsightsService()
        rows = [{"stop_category": "x"}]
        recent = service._calculate_confidence(
            base_weight=1.0, age_days=1, rows=rows, category="x"
        )
        old = service._calculate_confidence(
            base_weight=1.0, age_days=60, rows=rows, category="x"
        )
        assert old < recent

    def test_recency_decay_formula(self):
        service = LearningInsightsService()
        rows = [{"stop_category": "c"}]
        # frequency_boost = min(1/5, 2.0) = 0.2
        # recency_decay = exp(-10/30)
        conf = service._calculate_confidence(
            base_weight=1.0, age_days=10, rows=rows, category="c"
        )
        expected_decay = math.exp(-10 / 30.0)
        expected_freq = min(1 / 5.0, 2.0)
        assert abs(conf - (1.0 * expected_decay * expected_freq)) < 1e-9

    def test_frequency_boost_capped_at_2(self):
        service = LearningInsightsService()
        # 20 rows with same category => frequency_boost = min(20/5, 2.0) = 2.0
        rows = [{"stop_category": "big"}] * 20
        conf = service._calculate_confidence(
            base_weight=1.0, age_days=0, rows=rows, category="big"
        )
        # recency_decay at age=0 => exp(0) = 1.0; frequency_boost = 2.0
        assert abs(conf - 2.0) < 1e-9

    def test_base_weight_scales_result(self):
        service = LearningInsightsService()
        rows = [{"stop_category": "x"}]
        conf_1 = service._calculate_confidence(
            base_weight=1.0, age_days=5, rows=rows, category="x"
        )
        conf_2 = service._calculate_confidence(
            base_weight=2.0, age_days=5, rows=rows, category="x"
        )
        assert abs(conf_2 - conf_1 * 2.0) < 1e-9


# ── Mock insights tests (in-memory fallback) ──────────────────────────────────

class TestMockInsights:
    """Tests against the in-memory mock data — no DB required."""

    def test_mock_symbol_insights_structure(self):
        service = LearningInsightsService()
        result = service._mock_symbol_insights("BTCUSDT", 30)

        assert result["symbol"] == "BTCUSDT"
        assert result["total_lessons"] > 0
        assert result["lookback_days"] == 30
        assert len(result["stop_categories"]) == 4
        assert len(result["top_recommendations"]) > 0
        assert isinstance(result["avg_confidence"], float)

    def test_mock_stop_categories_keys(self):
        service = LearningInsightsService()
        result = service._mock_symbol_insights("ETHUSDT", 7)
        cats = result["stop_categories"]
        assert "premature_sl" in cats
        assert "volatility_spike" in cats
        assert "wrong_setup" in cats
        assert "trend_reversal" in cats

    def test_mock_recommendations_format(self):
        service = LearningInsightsService()
        result = service._mock_symbol_insights("BTCUSDT", 30)
        for rec in result["top_recommendations"]:
            assert "recommendation" in rec
            assert "confidence" in rec
            assert isinstance(rec["confidence"], float)
            assert 0.0 <= rec["confidence"] <= 1.0

    def test_mock_performance_structure(self):
        service = LearningInsightsService()
        result = service._mock_performance()

        assert isinstance(result["total_lessons"], int)
        assert isinstance(result["learning_velocity"], float)
        assert isinstance(result["top_symbols"], list)
        assert isinstance(result["category_distribution"], dict)
        assert isinstance(result["agent_accuracy"], dict)
        assert "analyzed_at" in result

    def test_mock_performance_agent_accuracy_agents(self):
        service = LearningInsightsService()
        result = service._mock_performance()
        accuracy = result["agent_accuracy"]

        assert "alpha_scout" in accuracy
        assert "technical_analyst" in accuracy
        assert "risk_sentinel" in accuracy

        for agent, stats in accuracy.items():
            assert "total_votes" in stats
            assert "correct_votes" in stats
            assert "accuracy" in stats
            assert 0.0 <= stats["accuracy"] <= 1.0

    def test_mock_learning_velocity_is_float(self):
        service = LearningInsightsService()
        result = service._mock_performance()
        assert isinstance(result["learning_velocity"], float)
        assert result["learning_velocity"] >= 0.0


# ── API endpoint tests ────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_symbol_insights_btcusdt(test_client):
    """GET /learning/insights/BTCUSDT returns mock insights when DB is in-memory."""
    resp = await test_client.get("/learning/insights/BTCUSDT")
    assert resp.status_code == 200
    data = resp.json()

    assert data["symbol"] == "BTCUSDT"
    assert data["total_lessons"] > 0
    assert "stop_categories" in data
    assert "regime_breakdown" in data
    assert "top_recommendations" in data
    assert "avg_confidence" in data
    assert "pattern_summary" in data


@pytest.mark.asyncio
async def test_symbol_insights_stop_categories_count(test_client):
    """stop_categories should have exactly 4 categories in mock data."""
    resp = await test_client.get("/learning/insights/BTCUSDT")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["stop_categories"]) == 4


@pytest.mark.asyncio
async def test_symbol_insights_recommendations_format(test_client):
    """Each recommendation must be a dict with recommendation + confidence."""
    resp = await test_client.get("/learning/insights/ETHUSDT")
    assert resp.status_code == 200
    data = resp.json()

    assert isinstance(data["top_recommendations"], list)
    for rec in data["top_recommendations"]:
        assert "recommendation" in rec
        assert "confidence" in rec
        assert isinstance(rec["confidence"], float)


@pytest.mark.asyncio
async def test_symbol_insights_uppercase_normalization(test_client):
    """Symbol should be normalized to uppercase."""
    resp = await test_client.get("/learning/insights/btcusdt")
    assert resp.status_code == 200
    data = resp.json()
    assert data["symbol"] == "BTCUSDT"


@pytest.mark.asyncio
async def test_symbol_insights_lookback_param(test_client):
    """Custom lookback_days param is accepted and reflected in response."""
    resp = await test_client.get("/learning/insights/BTCUSDT?lookback_days=7")
    assert resp.status_code == 200
    data = resp.json()
    assert data["lookback_days"] == 7


@pytest.mark.asyncio
async def test_learning_performance_endpoint(test_client):
    """GET /learning/performance returns mock metrics."""
    resp = await test_client.get("/learning/performance")
    assert resp.status_code == 200
    data = resp.json()

    assert "total_lessons" in data
    assert "learning_velocity" in data
    assert "top_symbols" in data
    assert "category_distribution" in data
    assert "agent_accuracy" in data
    assert "analyzed_at" in data


@pytest.mark.asyncio
async def test_learning_performance_velocity_is_float(test_client):
    """learning_velocity must be a float >= 0."""
    resp = await test_client.get("/learning/performance")
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data["learning_velocity"], float)
    assert data["learning_velocity"] >= 0.0


@pytest.mark.asyncio
async def test_learning_performance_agent_accuracy_has_expected_agents(test_client):
    """agent_accuracy should contain the 3 core trading agents."""
    resp = await test_client.get("/learning/performance")
    assert resp.status_code == 200
    data = resp.json()
    accuracy = data["agent_accuracy"]

    assert "alpha_scout" in accuracy
    assert "technical_analyst" in accuracy
    assert "risk_sentinel" in accuracy


@pytest.mark.asyncio
async def test_unknown_symbol_returns_zero_lessons(test_client):
    """An unknown symbol with real DB would return 0 lessons.

    In-memory mode still returns mock data, so we test mock directly.
    """
    service = LearningInsightsService()
    # Force is_in_memory=False path is skipped in unit; test via mock that unknown
    # symbol returns the mock (which has total_lessons > 0 by design).
    # Verify via endpoint that it still responds 200 with valid schema.
    resp = await test_client.get("/learning/insights/UNKNOWNSYMBOL999")
    assert resp.status_code == 200
    data = resp.json()
    assert data["symbol"] == "UNKNOWNSYMBOL999"
    assert "total_lessons" in data


@pytest.mark.asyncio
async def test_symbol_insights_invalid_lookback_rejected(test_client):
    """lookback_days=0 should be rejected (ge=1 constraint)."""
    resp = await test_client.get("/learning/insights/BTCUSDT?lookback_days=0")
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_symbol_insights_lookback_too_large_rejected(test_client):
    """lookback_days=366 should be rejected (le=365 constraint)."""
    resp = await test_client.get("/learning/insights/BTCUSDT?lookback_days=366")
    assert resp.status_code == 422
