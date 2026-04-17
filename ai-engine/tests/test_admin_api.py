"""Integration tests for admin API endpoints using FastAPI TestClient."""

import pytest
from unittest.mock import AsyncMock, patch


@pytest.mark.asyncio
async def test_get_agent_weights(test_client):
    response = await test_client.get("/admin/agent-weights")
    assert response.status_code == 200
    data = response.json()
    assert "weights" in data
    assert "source" in data


@pytest.mark.asyncio
async def test_post_agent_weight_valid(test_client, mock_db):
    with patch("src.core.decision_engine.db_pool", mock_db):
        response = await test_client.post(
            "/admin/agent-weights",
            json={"agent_name": "alpha_scout", "weight": 0.25},
        )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "updated"
    assert data["agent"] == "alpha_scout"
    assert data["weight"] == 0.25


@pytest.mark.asyncio
async def test_post_agent_weight_invalid_range(test_client):
    response = await test_client.post(
        "/admin/agent-weights",
        json={"agent_name": "alpha_scout", "weight": 1.5},
    )
    assert response.status_code == 200
    data = response.json()
    assert "error" in data


@pytest.mark.asyncio
async def test_get_feedback_status(test_client, mock_db):
    mock_db.fetchval.return_value = 42
    response = await test_client.get("/admin/feedback-status")
    assert response.status_code == 200
    data = response.json()
    assert "trade_history_count" in data
    assert "signal_outcomes_count" in data
    assert "active_weights" in data


@pytest.mark.asyncio
async def test_post_apply_recommendations(test_client, mock_db):
    mock_db.fetch.return_value = []
    mock_db.fetchval.return_value = 0
    with patch("src.agents.quant_lab.quant_lab.run_optimization", new_callable=AsyncMock) as mock_opt:
        mock_opt.return_value = {
            "recommendations": ["test recommendation"],
            "agent_accuracy": {},
            "performance": {"total_trades": 0},
        }
        response = await test_client.post("/admin/apply-recommendations")

    assert response.status_code == 200
    data = response.json()
    assert "recommendations" in data
    assert isinstance(data["recommendations"], list)
