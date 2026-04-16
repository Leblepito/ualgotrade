"""Verify strict mode refuses sync fallback with 503."""

import pytest
from unittest.mock import MagicMock
from fastapi import HTTPException

from src.api.endpoints import strategies as strategies_module


def test_strict_mode_returns_503_when_pool_none(monkeypatch):
    """When strict mode is on and arq_pool is None, helper must raise 503."""
    monkeypatch.setattr(strategies_module.settings, "arq_strict_mode", True, raising=False)

    request = MagicMock()
    request.app.state.arq_pool = None

    with pytest.raises(HTTPException) as exc:
        strategies_module._require_arq_pool_or_503(request)
    assert exc.value.status_code == 503
    assert "Retry-After" in exc.value.headers


def test_non_strict_allows_sync_fallback(monkeypatch):
    """When strict mode off (dev default), helper returns None — caller proceeds to sync."""
    monkeypatch.setattr(strategies_module.settings, "arq_strict_mode", False, raising=False)

    request = MagicMock()
    request.app.state.arq_pool = None

    result = strategies_module._require_arq_pool_or_503(request)
    assert result is None
