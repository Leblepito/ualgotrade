"""Shared test fixtures for AI Engine tests."""

import os
import pytest
import pytest_asyncio
from unittest.mock import AsyncMock, patch

from src.services.db import DatabasePool
from src.core.message_bus import MessageBus


# Default secret used by tests — middleware sees this via env + settings,
# TestClient autoinjects the matching header (see _testclient_default_headers).
# Per-test fixtures can monkeypatch.delenv("AI_ENGINE_SECRET") or pass a
# different X-Internal-Secret header to override.
_TEST_INTERNAL_SECRET = "testsecret"


@pytest.fixture(autouse=True)
def _bypass_auth(monkeypatch):
    """Set a known AI_ENGINE_SECRET + dummy AI provider keys for all tests.

    Middleware fail-closed: tests must either send a matching X-Internal-Secret
    header (handled by _testclient_default_headers below) OR explicitly
    monkeypatch.delenv to test the unset path.
    """
    monkeypatch.setenv("AI_ENGINE_SECRET", _TEST_INTERNAL_SECRET)
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test-dummy-key-for-testing")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-test-dummy")
    monkeypatch.setenv("GEMINI_API_KEY", "test-gemini-key")

    # Sync the in-memory settings singleton with the env we just set
    from src.config import settings
    monkeypatch.setattr(settings, "ai_engine_secret", _TEST_INTERNAL_SECRET)


@pytest.fixture(autouse=True)
def _testclient_default_headers(monkeypatch):
    """Auto-inject X-Internal-Secret on every TestClient so existing tests
    that POST/PUT/PATCH/DELETE without explicit headers continue to work
    against the fail-closed middleware. Per-call/per-construction headers
    still win (passed `headers={...}` overrides this default).
    """
    from fastapi.testclient import TestClient

    orig_init = TestClient.__init__

    def patched_init(self, app, **kwargs):
        existing = kwargs.get("headers") or {}
        # Caller-passed headers win on conflict.
        merged = {"X-Internal-Secret": _TEST_INTERNAL_SECRET, **existing}
        kwargs["headers"] = merged
        orig_init(self, app, **kwargs)

    monkeypatch.setattr(TestClient, "__init__", patched_init)


@pytest.fixture
def mock_db():
    """Patched db_pool — AsyncMock(spec=DatabasePool) so all methods exist."""
    mock = AsyncMock(spec=DatabasePool)
    mock.fetch.return_value = []
    mock.fetchval.return_value = None
    mock.fetchrow.return_value = None
    mock.execute.return_value = "OK"
    mock.insert_trade_history.return_value = None
    mock.is_in_memory = False
    mock.pool = True  # truthy = "connected"
    with patch("src.services.db.db_pool", mock):
        yield mock


@pytest.fixture
def real_bus():
    """Fresh MessageBus instance — patches the global singleton."""
    bus = MessageBus()
    with patch("src.core.message_bus.message_bus", bus):
        yield bus


@pytest_asyncio.fixture
async def test_client(mock_db):
    """httpx AsyncClient wrapping the FastAPI app.

    Default headers include X-Internal-Secret so the fail-closed middleware
    accepts mutating requests; per-call `headers={...}` still override.
    """
    import httpx
    from src.main import app

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(
        transport=transport,
        base_url="http://test",
        headers={"X-Internal-Secret": _TEST_INTERNAL_SECRET},
    ) as client:
        yield client
