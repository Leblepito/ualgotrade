"""Tests for /setups/bot/strategy endpoints (Faz 4a)."""

import pytest
from fastapi.testclient import TestClient
from unittest.mock import AsyncMock, patch

from src.services.bot.efloud import EfloudConfig
from src.services.bot.efloud.db_repository import KNOWN_STRATEGIES


def _build_app():
    from fastapi import FastAPI
    from src.api.endpoints.setups import router

    app = FastAPI()
    app.include_router(router, prefix="/setups")
    return app


class TestGetBotStrategy:
    def test_returns_default_when_db_empty(self):
        app = _build_app()
        client = TestClient(app)

        with patch(
            "src.services.bot.efloud.db_repository.load_active_strategy",
            new=AsyncMock(return_value="ew_smc"),
        ), patch(
            "src.services.bot.efloud.db_repository.load_bot_config",
            new=AsyncMock(return_value=EfloudConfig()),
        ):
            r = client.get("/setups/bot/strategy")

        assert r.status_code == 200
        body = r.json()
        assert body["strategy"] == "ew_smc"
        assert body["min_confluence"] == 55  # EfloudConfig default
        assert body["testnet"] is True

    def test_returns_db_values_when_present(self):
        app = _build_app()
        client = TestClient(app)

        cfg = EfloudConfig(min_confluence=72, min_rr=2.5, testnet=False)
        with patch(
            "src.services.bot.efloud.db_repository.load_active_strategy",
            new=AsyncMock(return_value="efloud"),
        ), patch(
            "src.services.bot.efloud.db_repository.load_bot_config",
            new=AsyncMock(return_value=cfg),
        ):
            r = client.get("/setups/bot/strategy")

        assert r.status_code == 200
        body = r.json()
        assert body["strategy"] == "efloud"
        assert body["min_confluence"] == 72
        assert body["min_rr"] == 2.5
        assert body["testnet"] is False


class TestPatchBotStrategy:
    def test_empty_payload_is_noop(self):
        app = _build_app()
        client = TestClient(app)

        with patch(
            "src.services.bot.efloud.db_repository.load_active_strategy",
            new=AsyncMock(return_value="ew_smc"),
        ), patch(
            "src.services.bot.efloud.db_repository.load_bot_config",
            new=AsyncMock(return_value=EfloudConfig()),
        ), patch(
            "src.services.bot.efloud.db_repository.save_bot_config",
            new=AsyncMock(),
        ) as save:
            r = client.patch("/setups/bot/strategy", json={})

        assert r.status_code == 200
        assert r.json()["updated"] is False
        save.assert_not_called()

    def test_updates_strategy_and_persists(self):
        app = _build_app()
        client = TestClient(app)

        save_mock = AsyncMock()
        with patch(
            "src.services.bot.efloud.db_repository.load_active_strategy",
            new=AsyncMock(return_value="ew_smc"),
        ), patch(
            "src.services.bot.efloud.db_repository.load_bot_config",
            new=AsyncMock(return_value=EfloudConfig()),
        ), patch(
            "src.services.bot.efloud.db_repository.save_bot_config",
            new=save_mock,
        ):
            r = client.patch("/setups/bot/strategy", json={
                "strategy": "efloud",
                "min_confluence": 72,
                "min_rr": 2.5,
            })

        assert r.status_code == 200
        body = r.json()
        assert body["updated"] is True
        assert body["strategy"] == "efloud"
        assert body["min_confluence"] == 72
        assert body["min_rr"] == 2.5

        save_mock.assert_awaited_once()
        # Strategy was passed as kwarg
        kwargs = save_mock.call_args.kwargs
        assert kwargs["strategy"] == "efloud"
        assert kwargs["config"].min_confluence == 72

    def test_unknown_strategy_rejected_by_pydantic(self):
        app = _build_app()
        client = TestClient(app)

        r = client.patch("/setups/bot/strategy", json={"strategy": "rocket-science"})
        # Pydantic validation rejects pre-handler
        assert r.status_code == 422

    def test_mainnet_flip_blocked_without_env_flag(self):
        from src.config import settings
        app = _build_app()
        client = TestClient(app)

        original = settings.efloud_allow_mainnet
        settings.efloud_allow_mainnet = False
        try:
            with patch(
                "src.services.bot.efloud.db_repository.load_active_strategy",
                new=AsyncMock(return_value="efloud"),
            ), patch(
                "src.services.bot.efloud.db_repository.load_bot_config",
                new=AsyncMock(return_value=EfloudConfig()),
            ), patch(
                "src.services.bot.efloud.db_repository.save_bot_config",
                new=AsyncMock(),
            ) as save:
                r = client.patch("/setups/bot/strategy", json={"testnet": False})
        finally:
            settings.efloud_allow_mainnet = original

        assert r.status_code == 403
        save.assert_not_called()

    def test_mainnet_flip_allowed_with_env_flag(self):
        from src.config import settings
        app = _build_app()
        client = TestClient(app)

        original = settings.efloud_allow_mainnet
        settings.efloud_allow_mainnet = True
        try:
            with patch(
                "src.services.bot.efloud.db_repository.load_active_strategy",
                new=AsyncMock(return_value="efloud"),
            ), patch(
                "src.services.bot.efloud.db_repository.load_bot_config",
                new=AsyncMock(return_value=EfloudConfig()),
            ), patch(
                "src.services.bot.efloud.db_repository.save_bot_config",
                new=AsyncMock(),
            ) as save:
                r = client.patch("/setups/bot/strategy", json={"testnet": False})
        finally:
            settings.efloud_allow_mainnet = original

        assert r.status_code == 200
        assert r.json()["testnet"] is False
        save.assert_awaited_once()


def test_known_strategies_includes_both():
    """Sanity: pydantic regex must stay in sync with KNOWN_STRATEGIES."""
    assert "ew_smc" in KNOWN_STRATEGIES
    assert "efloud" in KNOWN_STRATEGIES
