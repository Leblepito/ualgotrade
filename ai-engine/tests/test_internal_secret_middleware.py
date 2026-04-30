"""Tests for verify_internal_secret middleware fail-closed semantics."""

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def app_with_secret(monkeypatch):
    monkeypatch.setenv("AI_ENGINE_SECRET", "testsecret")
    from importlib import reload
    from src import config, main
    reload(config); reload(main)
    return main.app


@pytest.fixture
def app_without_secret(monkeypatch):
    monkeypatch.delenv("AI_ENGINE_SECRET", raising=False)
    from importlib import reload
    from src import config, main
    reload(config); reload(main)
    return main.app


class TestInternalSecretMiddleware:
    def test_get_passes_without_secret(self, app_without_secret):
        client = TestClient(app_without_secret)
        # /health is in _AUTH_EXEMPT_PATHS — always 200
        assert client.get("/health").status_code == 200

    def test_post_rejected_when_secret_unset(self, app_without_secret):
        client = TestClient(app_without_secret)
        r = client.post("/setups/bot/start", json={"strategy": "ew_smc"})
        assert r.status_code == 503
        assert "misconfigured" in r.json()["detail"].lower()

    def test_post_rejected_with_wrong_secret(self, app_with_secret):
        client = TestClient(app_with_secret)
        r = client.post(
            "/setups/bot/start",
            json={"strategy": "ew_smc"},
            headers={"X-Internal-Secret": "wrong"},
        )
        assert r.status_code == 401

    def test_post_accepted_with_correct_secret(self, app_with_secret, monkeypatch):
        # Stub start_bot to avoid actually starting a trading bot
        async def fake_start(**kw):
            return {"is_running": True, "strategy": kw.get("strategy", "ew_smc")}
        monkeypatch.setattr("src.services.bot.utils.start_bot", fake_start)
        client = TestClient(app_with_secret)
        r = client.post(
            "/setups/bot/start",
            json={"strategy": "ew_smc"},
            headers={"X-Internal-Secret": "testsecret"},
        )
        # 200 means middleware passed; downstream may still validate body but
        # the relevant assertion here is "not 401, not 503"
        assert r.status_code not in (401, 403, 503), \
            f"middleware blocked legitimate request: {r.status_code} {r.text}"

    def test_get_status_passes_without_header_when_secret_set(self, app_with_secret):
        client = TestClient(app_with_secret)
        # GET is read-only; middleware should not gate it.
        r = client.get("/setups/bot/status")
        # Read-only path — should not be 401. May 200 or 500 depending on
        # downstream readiness, but middleware itself doesn't block.
        assert r.status_code != 401, \
            f"GET blocked by middleware (should be open): {r.text}"

    @pytest.mark.parametrize("method", ["POST", "PUT", "PATCH", "DELETE"])
    def test_all_mutating_methods_rejected_when_secret_unset(
        self, app_without_secret, method
    ):
        """Every method in _MUTATING_METHODS must hit the env-unset branch."""
        client = TestClient(app_without_secret)
        # Use a generic path that triggers the middleware regardless of router
        # registration — middleware runs BEFORE the route layer.
        r = client.request(method, "/setups/bot/start", json={})
        assert r.status_code == 503, \
            f"{method} should 503 when AI_ENGINE_SECRET unset, got {r.status_code}"
        assert "misconfigured" in r.json()["detail"].lower()

    @pytest.mark.parametrize("method", ["POST", "PUT", "PATCH", "DELETE"])
    def test_all_mutating_methods_rejected_with_wrong_secret(
        self, app_with_secret, method
    ):
        """Every method in _MUTATING_METHODS must hit the wrong-header branch."""
        client = TestClient(app_with_secret)
        r = client.request(
            method, "/setups/bot/start",
            json={}, headers={"X-Internal-Secret": "wrong"},
        )
        assert r.status_code == 401, \
            f"{method} with wrong secret should 401, got {r.status_code}"

    @pytest.mark.parametrize("method", ["HEAD", "OPTIONS"])
    def test_readonly_methods_pass_through_when_secret_set(
        self, app_with_secret, method
    ):
        """HEAD/OPTIONS are read-only — middleware never gates them.

        Important for CORS preflight (OPTIONS) and HEAD healthchecks: a future
        defensive change that adds OPTIONS to _MUTATING_METHODS would silently
        break browser clients. This test pins the contract.
        """
        client = TestClient(app_with_secret)
        # Send WITHOUT header — must not be 401.
        r = client.request(method, "/setups/bot/status")
        assert r.status_code != 401, \
            f"{method} unexpectedly gated by middleware: {r.status_code} {r.text}"

    @pytest.mark.parametrize("method", ["HEAD", "OPTIONS"])
    def test_readonly_methods_pass_through_when_secret_unset(
        self, app_without_secret, method
    ):
        """Same as above but with env unset — read-only must still pass."""
        client = TestClient(app_without_secret)
        r = client.request(method, "/setups/bot/status")
        assert r.status_code != 503, \
            f"{method} unexpectedly 503 when env unset: {r.text}"
