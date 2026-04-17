"""Tests for emergency-stop endpoints on /setups and /trading namespaces."""

import pytest
from unittest.mock import AsyncMock, patch


@pytest.mark.asyncio
async def test_emergency_stop_on_setups(test_client):
    """POST /setups/bot/emergency-stop should call RiskManager.emergency_shutdown."""
    mock_result = {
        "stopped_bots": ["ew_smc_bot"],
        "closed_positions": ["BTCUSDT-LONG"],
    }
    with patch("src.services.risk_manager.RiskManager") as MockRM:
        instance = AsyncMock()
        instance.emergency_shutdown.return_value = mock_result
        MockRM.return_value = instance

        resp = await test_client.post("/setups/bot/emergency-stop", json={})
        assert resp.status_code == 200

        data = resp.json()
        assert data["status"] == "emergency_stop_executed"
        assert data["stopped_bots"] == ["ew_smc_bot"]
        assert data["closed_positions"] == ["BTCUSDT-LONG"]
        assert data["kill_switch_activated"] is True
        instance.emergency_shutdown.assert_awaited_once_with(bot_id=None)


@pytest.mark.asyncio
async def test_emergency_stop_on_trading_alias(test_client):
    """POST /trading/bot/emergency-stop (alias) should work identically."""
    mock_result = {
        "stopped_bots": [],
        "closed_positions": [],
    }
    with patch("src.services.risk_manager.RiskManager") as MockRM:
        instance = AsyncMock()
        instance.emergency_shutdown.return_value = mock_result
        MockRM.return_value = instance

        resp = await test_client.post("/trading/bot/emergency-stop", json={})
        assert resp.status_code == 200

        data = resp.json()
        assert data["status"] == "emergency_stop_executed"
        instance.emergency_shutdown.assert_awaited_once()


@pytest.mark.asyncio
async def test_emergency_stop_with_bot_id(test_client):
    """POST /setups/bot/emergency-stop with bot_id passes it to RiskManager."""
    mock_result = {"stopped_bots": ["custom_bot"], "closed_positions": []}
    with patch("src.services.risk_manager.RiskManager") as MockRM:
        instance = AsyncMock()
        instance.emergency_shutdown.return_value = mock_result
        MockRM.return_value = instance

        resp = await test_client.post(
            "/setups/bot/emergency-stop",
            json={"bot_id": "custom_bot"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["bot_id"] == "custom_bot"
        assert data["kill_switch_activated"] is False  # bot_id not None
        instance.emergency_shutdown.assert_awaited_once_with(bot_id="custom_bot")


@pytest.mark.asyncio
async def test_emergency_stop_failure_returns_500(test_client):
    """POST /setups/bot/emergency-stop with RiskManager failure returns 500."""
    with patch("src.services.risk_manager.RiskManager") as MockRM:
        instance = AsyncMock()
        instance.emergency_shutdown.side_effect = RuntimeError("Exchange unreachable")
        MockRM.return_value = instance

        resp = await test_client.post("/setups/bot/emergency-stop", json={})
        assert resp.status_code == 500
        assert "Emergency stop failed" in resp.json()["detail"]
