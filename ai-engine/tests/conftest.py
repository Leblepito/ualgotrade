"""Shared test fixtures for AI Engine tests."""

import os
import pytest
import pytest_asyncio
from unittest.mock import AsyncMock, patch

from src.services.db import DatabasePool
from src.core.message_bus import MessageBus


@pytest.fixture(autouse=True)
def _bypass_auth(monkeypatch):
    """Disable X-Internal-Secret middleware and set dummy API keys for all tests."""
    monkeypatch.setenv("AI_ENGINE_SECRET", "")
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test-dummy-key-for-testing")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-test-dummy")
    monkeypatch.setenv("GEMINI_API_KEY", "test-gemini-key")

    # Patch settings directly to ensure middleware sees the empty secret
    from src.config import settings
    monkeypatch.setattr(settings, "ai_engine_secret", "")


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
    """httpx AsyncClient wrapping the FastAPI app."""
    import httpx
    from src.main import app

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        yield client
