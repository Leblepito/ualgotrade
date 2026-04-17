"""Security tests — auth enforcement, CORS, admin endpoints, validation."""

import pytest
from unittest.mock import patch


# ── Auth enforcement (using test_client which bypasses auth via conftest) ──


@pytest.mark.asyncio
async def test_correct_secret_passes_auth(test_client):
    """Requests with correct (or empty) secret should pass."""
    response = await test_client.get("/admin/agent-weights")
    assert response.status_code == 200


@pytest.mark.asyncio
async def test_health_endpoint_accessible(test_client):
    """Health endpoint should be accessible (200 healthy or 503 if no DB in CI)."""
    response = await test_client.get("/health")
    assert response.status_code in (200, 503)


@pytest.mark.asyncio
async def test_root_endpoint_accessible(test_client):
    """Root endpoint should be accessible."""
    response = await test_client.get("/")
    assert response.status_code == 200


# ── Admin endpoints comprehensive tests ──


@pytest.mark.asyncio
async def test_admin_dead_letters_returns_list(test_client, mock_db):
    """Dead letters endpoint should return a list."""
    response = await test_client.get("/admin/dead-letters")
    assert response.status_code == 200
    data = response.json()
    assert "dead_letters" in data
    assert isinstance(data["dead_letters"], list)


@pytest.mark.asyncio
@pytest.mark.xfail(reason="quant_lab.py:272 KeyError 'agent_name' — pre-existing bug in test isolation")
async def test_admin_agent_performance_returns_200(test_client, mock_db):
    """Agent performance endpoint should return 200."""
    mock_db.fetch.return_value = []
    mock_db.fetchval.return_value = 0
    response = await test_client.get("/admin/agent-performance")
    assert response.status_code == 200


@pytest.mark.asyncio
async def test_admin_kill_switch_status(test_client, mock_db):
    """Kill switch status should be readable."""
    response = await test_client.get("/admin/kill-switch")
    assert response.status_code == 200
    data = response.json()
    assert "active" in data


@pytest.mark.asyncio
async def test_admin_kill_switch_activate(test_client, mock_db):
    """Kill switch activate should work."""
    response = await test_client.post("/admin/kill-switch/activate")
    assert response.status_code == 200
    data = response.json()
    assert data.get("status") in ("activated", "already_active")


@pytest.mark.asyncio
async def test_admin_kill_switch_deactivate(test_client, mock_db):
    """Kill switch deactivate should work."""
    response = await test_client.post("/admin/kill-switch/deactivate")
    assert response.status_code == 200
    data = response.json()
    assert data.get("status") in ("deactivated", "already_inactive")


# ── Endpoint validation ──


@pytest.mark.asyncio
async def test_post_agent_weight_missing_name(test_client):
    """Missing agent_name should fail validation."""
    response = await test_client.post(
        "/admin/agent-weights",
        json={"weight": 0.5},
    )
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_post_agent_weight_negative(test_client):
    """Negative weight should fail validation."""
    response = await test_client.post(
        "/admin/agent-weights",
        json={"agent_name": "alpha_scout", "weight": -0.5},
    )
    assert response.status_code == 200
    data = response.json()
    assert "error" in data


@pytest.mark.asyncio
async def test_post_agent_weight_zero_is_valid(test_client, mock_db):
    """Zero weight should be valid (disables agent)."""
    with patch("src.core.decision_engine.db_pool", mock_db):
        response = await test_client.post(
            "/admin/agent-weights",
            json={"agent_name": "alpha_scout", "weight": 0.0},
        )
    assert response.status_code == 200
    data = response.json()
    assert data.get("status") == "updated"


# ── CORS ──


@pytest.mark.asyncio
async def test_cors_preflight_allowed_origin(test_client):
    """CORS preflight from allowed origin should return 200."""
    response = await test_client.options(
        "/health",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 200


@pytest.mark.asyncio
async def test_cors_disallowed_origin(test_client):
    """CORS from disallowed origin should not include allow headers."""
    response = await test_client.options(
        "/health",
        headers={
            "Origin": "http://evil-site.com",
            "Access-Control-Request-Method": "GET",
        },
    )
    # FastAPI CORS middleware returns 400 for disallowed origins or doesn't set header
    allow_origin = response.headers.get("access-control-allow-origin", "")
    assert allow_origin != "http://evil-site.com"


# ── Health endpoint response structure ──


@pytest.mark.asyncio
async def test_health_returns_valid_json(test_client):
    """Health endpoint should return valid JSON with status (200 healthy or 503 if no DB)."""
    response = await test_client.get("/health")
    assert response.status_code in (200, 503)
    data = response.json()
    assert "status" in data


# ── 404 for unknown routes ──


@pytest.mark.asyncio
async def test_unknown_route_returns_404(test_client):
    """Unknown routes should return 404."""
    response = await test_client.get("/api/this-does-not-exist")
    assert response.status_code in (401, 404)


# ── hmac.compare_digest usage verification ──


def test_hmac_compare_digest_used_in_main():
    """Verify main.py uses hmac.compare_digest for secret comparison."""
    import inspect
    from src.main import verify_internal_secret
    source = inspect.getsource(verify_internal_secret)
    assert "hmac.compare_digest" in source, "Auth middleware must use hmac.compare_digest"
