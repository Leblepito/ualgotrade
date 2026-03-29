"""Tests for education content endpoints — modules, lessons, quiz evaluation, progress."""

from __future__ import annotations

import pytest


# ---------------------------------------------------------------------------
# GET /education/modules
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_get_modules(test_client):
    resp = await test_client.get("/education/modules")
    assert resp.status_code == 200
    data = resp.json()
    assert "modules" in data
    assert len(data["modules"]) == 5


@pytest.mark.asyncio
async def test_get_modules_fields(test_client):
    resp = await test_client.get("/education/modules")
    assert resp.status_code == 200
    modules = resp.json()["modules"]
    for module in modules:
        assert "id" in module
        assert "title" in module
        assert "description" in module
        assert "difficulty" in module
        assert "lesson_count" in module
        assert "quiz_count" in module


@pytest.mark.asyncio
async def test_get_modules_ids(test_client):
    resp = await test_client.get("/education/modules")
    assert resp.status_code == 200
    ids = {m["id"] for m in resp.json()["modules"]}
    expected = {
        "technical-analysis",
        "risk-management",
        "indicators-101",
        "elliott-wave",
        "trading-psychology",
    }
    assert ids == expected


# ---------------------------------------------------------------------------
# GET /education/modules/{module_id}/lessons
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_get_module_lessons_technical_analysis(test_client):
    resp = await test_client.get("/education/modules/technical-analysis/lessons")
    assert resp.status_code == 200
    data = resp.json()
    assert data["module_id"] == "technical-analysis"
    assert "lessons" in data
    assert len(data["lessons"]) == 3


@pytest.mark.asyncio
async def test_get_module_lessons_fields(test_client):
    resp = await test_client.get("/education/modules/risk-management/lessons")
    assert resp.status_code == 200
    lessons = resp.json()["lessons"]
    for lesson in lessons:
        assert "slug" in lesson
        assert "title" in lesson
        assert "order" in lesson
        assert "content" in lesson
        assert "quiz" in lesson
        assert "module_id" in lesson


@pytest.mark.asyncio
async def test_get_module_lessons_sorted_by_order(test_client):
    resp = await test_client.get("/education/modules/indicators-101/lessons")
    assert resp.status_code == 200
    orders = [l["order"] for l in resp.json()["lessons"]]
    assert orders == sorted(orders)


@pytest.mark.asyncio
async def test_get_module_lessons_not_found(test_client):
    resp = await test_client.get("/education/modules/nonexistent/lessons")
    assert resp.status_code == 404
    assert "not found" in resp.json()["detail"].lower()


@pytest.mark.asyncio
async def test_get_module_lessons_elliott_wave(test_client):
    resp = await test_client.get("/education/modules/elliott-wave/lessons")
    assert resp.status_code == 200
    lessons = resp.json()["lessons"]
    assert len(lessons) == 3
    slugs = [l["slug"] for l in lessons]
    assert "wave-basics" in slugs
    assert "fibonacci-waves" in slugs
    assert "wave-rules" in slugs


@pytest.mark.asyncio
async def test_get_module_lessons_trading_psychology(test_client):
    resp = await test_client.get("/education/modules/trading-psychology/lessons")
    assert resp.status_code == 200
    lessons = resp.json()["lessons"]
    assert len(lessons) == 2


# ---------------------------------------------------------------------------
# POST /education/quiz/evaluate
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_quiz_evaluate_all_correct(test_client):
    """Submitting the correct answer for every question gives 100%."""
    resp = await test_client.post(
        "/education/quiz/evaluate",
        json={
            "module_id": "technical-analysis",
            "lesson_slug": "candlestick-basics",
            "answers": {"q1": 1, "q2": 1},
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["score"] == 2
    assert data["total"] == 2
    assert data["percentage"] == 100
    assert len(data["results"]) == 2
    assert all(r["correct"] for r in data["results"])


@pytest.mark.asyncio
async def test_quiz_evaluate_all_wrong(test_client):
    """Submitting wrong answers gives 0%."""
    resp = await test_client.post(
        "/education/quiz/evaluate",
        json={
            "module_id": "technical-analysis",
            "lesson_slug": "candlestick-basics",
            "answers": {"q1": 0, "q2": 0},
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["score"] == 0
    assert data["percentage"] == 0
    assert not any(r["correct"] for r in data["results"])


@pytest.mark.asyncio
async def test_quiz_evaluate_partial_score(test_client):
    """One correct, one wrong in a 2-question quiz gives 50%."""
    resp = await test_client.post(
        "/education/quiz/evaluate",
        json={
            "module_id": "technical-analysis",
            "lesson_slug": "candlestick-basics",
            "answers": {"q1": 1, "q2": 0},  # q1 correct, q2 wrong
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["score"] == 1
    assert data["total"] == 2
    assert data["percentage"] == 50


@pytest.mark.asyncio
async def test_quiz_evaluate_result_has_explanation(test_client):
    resp = await test_client.post(
        "/education/quiz/evaluate",
        json={
            "module_id": "risk-management",
            "lesson_slug": "position-sizing",
            "answers": {"q1": 2},
        },
    )
    assert resp.status_code == 200
    results = resp.json()["results"]
    assert len(results) == 1
    assert "explanation" in results[0]
    assert results[0]["correct"] is True
    assert results[0]["correct_answer"] == 2


@pytest.mark.asyncio
async def test_quiz_evaluate_result_has_selected_answer(test_client):
    resp = await test_client.post(
        "/education/quiz/evaluate",
        json={
            "module_id": "indicators-101",
            "lesson_slug": "rsi-basics",
            "answers": {"q1": 0},  # wrong answer (correct is 1)
        },
    )
    assert resp.status_code == 200
    result = resp.json()["results"][0]
    assert result["selected"] == 0
    assert result["correct"] is False
    assert result["correct_answer"] == 1


@pytest.mark.asyncio
async def test_quiz_evaluate_module_not_found(test_client):
    resp = await test_client.post(
        "/education/quiz/evaluate",
        json={
            "module_id": "nonexistent-module",
            "lesson_slug": "some-lesson",
            "answers": {},
        },
    )
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_quiz_evaluate_lesson_not_found(test_client):
    resp = await test_client.post(
        "/education/quiz/evaluate",
        json={
            "module_id": "technical-analysis",
            "lesson_slug": "nonexistent-lesson",
            "answers": {},
        },
    )
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_quiz_evaluate_with_user_id(test_client):
    """user_id field is optional and does not break evaluation."""
    resp = await test_client.post(
        "/education/quiz/evaluate",
        json={
            "module_id": "trading-psychology",
            "lesson_slug": "emotional-discipline",
            "answers": {"q1": 1},
            "user_id": "user_test_123",
        },
    )
    assert resp.status_code == 200
    assert resp.json()["score"] == 1


@pytest.mark.asyncio
async def test_quiz_evaluate_missing_answers_treated_as_wrong(test_client):
    """Questions not included in answers dict are graded incorrect (None != correct_index)."""
    resp = await test_client.post(
        "/education/quiz/evaluate",
        json={
            "module_id": "technical-analysis",
            "lesson_slug": "candlestick-basics",
            "answers": {},  # no answers provided
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["score"] == 0
    assert data["total"] == 2


# ---------------------------------------------------------------------------
# GET /education/progress/{user_id}
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_get_user_progress_returns_dict(test_client):
    resp = await test_client.get("/education/progress/user_abc")
    assert resp.status_code == 200
    data = resp.json()
    assert "user_id" in data
    assert data["user_id"] == "user_abc"
    assert "modules" in data


@pytest.mark.asyncio
async def test_get_user_progress_has_all_modules(test_client):
    resp = await test_client.get("/education/progress/user_xyz")
    assert resp.status_code == 200
    modules = resp.json()["modules"]
    assert len(modules) == 5


@pytest.mark.asyncio
async def test_get_user_progress_module_fields(test_client):
    resp = await test_client.get("/education/progress/user_def")
    assert resp.status_code == 200
    modules = resp.json()["modules"]
    for m in modules:
        assert "module_id" in m
        assert "title" in m
        assert "difficulty" in m
        assert "lesson_count" in m
        assert "completed_count" in m
        assert "percentage" in m


@pytest.mark.asyncio
async def test_get_user_progress_new_user_zero_completion(test_client, mock_db):
    """New user with no DB rows should have 0% completion on all modules."""
    mock_db.is_in_memory = False
    mock_db.fetch.return_value = []

    resp = await test_client.get("/education/progress/brand_new_user")
    assert resp.status_code == 200
    modules = resp.json()["modules"]
    assert all(m["completed_count"] == 0 for m in modules)
    assert all(m["percentage"] == 0 for m in modules)


@pytest.mark.asyncio
async def test_get_user_progress_percentage_bounds(test_client):
    """Percentage must be in [0, 100] for all modules."""
    resp = await test_client.get("/education/progress/some_user")
    assert resp.status_code == 200
    for m in resp.json()["modules"]:
        assert 0 <= m["percentage"] <= 100
