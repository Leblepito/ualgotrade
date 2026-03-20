"""Tests for academy_service — progress tracking, completion, u2coin rewards."""

from __future__ import annotations

import pytest
from unittest.mock import AsyncMock, MagicMock, patch  # MagicMock used in _mock_u2coin

from src.services.academy_service import (
    AcademyService,
    BASE_REWARD,
    LESSON_SLUGS,
    PERFECT_SCORE_BONUS,
    PERFECT_SCORE_THRESHOLD,
    _InMemoryAcademyStore,
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_service():
    """Return AcademyService with in-memory DB."""
    import src.services.academy_service as module
    from src.services.db import db_pool

    fresh_store = _InMemoryAcademyStore()
    module._mem_store = fresh_store

    # Force db_pool into in-memory mode
    db_pool._in_memory = True
    db_pool.pool = None

    svc = AcademyService()
    svc._db = None  # reset so it picks up fresh db_pool
    return svc


def _mock_u2coin(balance: float = 1000.0):
    """Return a mock u2coin_service that records credits."""
    mock = MagicMock()
    mock.credit = AsyncMock(return_value={"balance": balance + BASE_REWARD + PERFECT_SCORE_BONUS})
    mock.get_balance = AsyncMock(return_value={"balance": balance})
    return mock


# ---------------------------------------------------------------------------
# get_progress
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_get_progress_returns_all_lessons():
    svc = _make_service()
    result = await svc.get_progress("user_a")
    assert len(result) == len(LESSON_SLUGS)


@pytest.mark.asyncio
async def test_get_progress_all_incomplete_initially():
    svc = _make_service()
    result = await svc.get_progress("user_b")
    assert all(not r["completed"] for r in result)


@pytest.mark.asyncio
async def test_get_progress_enriched_with_metadata():
    svc = _make_service()
    result = await svc.get_progress("user_c")
    for row in result:
        assert "title" in row
        assert "description" in row
        assert "order" in row


@pytest.mark.asyncio
async def test_get_progress_sorted_by_order():
    svc = _make_service()
    result = await svc.get_progress("user_d")
    orders = [r["order"] for r in result]
    assert orders == sorted(orders)


@pytest.mark.asyncio
async def test_get_progress_reflects_completed_lessons():
    svc = _make_service()
    with patch("src.services.u2coin_service.u2coin_service", _mock_u2coin()):
        await svc.complete_lesson("user_e", "risk-reward", quiz_score=80)
    result = await svc.get_progress("user_e")
    rr_row = next(r for r in result if r["lesson_slug"] == "risk-reward")
    assert rr_row["completed"] is True


# ---------------------------------------------------------------------------
# complete_lesson
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_complete_lesson_returns_base_reward():
    svc = _make_service()
    mock_coin = _mock_u2coin()
    with patch("src.services.u2coin_service.u2coin_service", mock_coin):
        result = await svc.complete_lesson("user_f", "probability", quiz_score=70)
    assert result["u2coin_awarded"] == BASE_REWARD
    assert result["already_completed"] is False


@pytest.mark.asyncio
async def test_complete_lesson_perfect_score_gives_bonus():
    svc = _make_service()
    mock_coin = _mock_u2coin()
    with patch("src.services.u2coin_service.u2coin_service", mock_coin):
        result = await svc.complete_lesson("user_g", "volatility", quiz_score=PERFECT_SCORE_THRESHOLD)
    assert result["u2coin_awarded"] == BASE_REWARD + PERFECT_SCORE_BONUS


@pytest.mark.asyncio
async def test_complete_lesson_no_quiz_score_gives_base_only():
    svc = _make_service()
    mock_coin = _mock_u2coin()
    with patch("src.services.u2coin_service.u2coin_service", mock_coin):
        result = await svc.complete_lesson("user_h", "portfolio", quiz_score=None)
    assert result["u2coin_awarded"] == BASE_REWARD


@pytest.mark.asyncio
async def test_complete_lesson_idempotent_no_double_reward():
    svc = _make_service()
    mock_coin = _mock_u2coin()
    with patch("src.services.u2coin_service.u2coin_service", mock_coin):
        first = await svc.complete_lesson("user_i", "correlation-matrix", quiz_score=90)
        second = await svc.complete_lesson("user_i", "correlation-matrix", quiz_score=90)
    assert first["already_completed"] is False
    assert second["already_completed"] is True
    assert second["u2coin_awarded"] == 0.0


@pytest.mark.asyncio
async def test_complete_lesson_credits_u2coin():
    svc = _make_service()
    mock_coin = _mock_u2coin()
    with patch("src.services.u2coin_service.u2coin_service", mock_coin):
        await svc.complete_lesson("user_j", "risk-reward", quiz_score=50)
    mock_coin.credit.assert_called_once()
    call_args = mock_coin.credit.call_args
    assert call_args[0][0] == "user_j"
    assert call_args[0][1] == BASE_REWARD


@pytest.mark.asyncio
async def test_complete_lesson_invalid_slug_raises():
    svc = _make_service()
    with pytest.raises(ValueError, match="Unknown lesson slug"):
        await svc.complete_lesson("user_k", "nonexistent-lesson")


@pytest.mark.asyncio
async def test_complete_all_lessons():
    svc = _make_service()
    mock_coin = _mock_u2coin()
    with patch("src.services.u2coin_service.u2coin_service", mock_coin):
        for slug in LESSON_SLUGS:
            result = await svc.complete_lesson("user_l", slug, quiz_score=100)
            assert result["already_completed"] is False
            assert result["u2coin_awarded"] == BASE_REWARD + PERFECT_SCORE_BONUS

    progress = await svc.get_progress("user_l")
    assert all(r["completed"] for r in progress)


@pytest.mark.asyncio
async def test_complete_lesson_below_perfect_no_bonus():
    svc = _make_service()
    mock_coin = _mock_u2coin()
    with patch("src.services.u2coin_service.u2coin_service", mock_coin):
        result = await svc.complete_lesson("user_m", "probability", quiz_score=99)
    # 99 < 100 → no bonus
    assert result["u2coin_awarded"] == BASE_REWARD
