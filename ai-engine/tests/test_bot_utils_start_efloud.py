"""Task 3.6 — _start_efloud now constructs live deps (BinanceTradingClient,
OrderGateway, OrderSealService) when API keys are configured. Falls back
to paper mode (current behavior) when keys are missing or constructor
raises."""
import pytest
from unittest.mock import patch, MagicMock


@pytest.mark.asyncio
async def test_start_efloud_paper_when_no_api_keys(monkeypatch):
    """No API keys → paper mode. Sanity check the existing default."""
    from src.services.bot.utils import _start_efloud
    monkeypatch.setattr("src.config.settings.binance_trade_api_key", "")
    monkeypatch.setattr("src.config.settings.binance_trade_api_secret", "")

    bot = await _start_efloud(symbols=["BTCUSDT"])
    try:
        assert bot.executor._is_paper is True
        assert bot.executor.client is None
        assert bot.executor.gateway is None
        assert bot.executor.seal_service is None
    finally:
        await bot.stop()


@pytest.mark.asyncio
async def test_start_efloud_live_when_api_keys_present(monkeypatch):
    """API keys present → live deps wired into the executor."""
    monkeypatch.setattr("src.config.settings.binance_trade_api_key", "fake-key")
    monkeypatch.setattr("src.config.settings.binance_trade_api_secret", "fake-secret")
    monkeypatch.setattr("src.config.settings.binance_testnet", True)

    fake_client = MagicMock()
    fake_gateway = MagicMock()
    fake_seal = MagicMock()

    with patch("src.services.binance_trading.BinanceTradingClient",
               return_value=fake_client) as mock_client_cls, \
         patch("src.services.order_gateway.OrderGateway",
               return_value=fake_gateway) as mock_gw_cls, \
         patch("src.services.order_seal.OrderSealService",
               return_value=fake_seal) as mock_seal_cls:
        from src.services.bot.utils import _start_efloud
        bot = await _start_efloud(symbols=["BTCUSDT"])
        try:
            mock_client_cls.assert_called_once()
            mock_gw_cls.assert_called_once()
            mock_seal_cls.assert_called_once()
            assert bot.executor.client is fake_client
            assert bot.executor.gateway is fake_gateway
            assert bot.executor.seal_service is fake_seal
            assert bot.executor._is_paper is False
        finally:
            await bot.stop()


@pytest.mark.asyncio
async def test_start_efloud_falls_back_to_paper_on_dep_construction_failure(
    monkeypatch, caplog,
):
    """If a dep constructor raises, fall back to paper rather than crash."""
    monkeypatch.setattr("src.config.settings.binance_trade_api_key", "fake-key")
    monkeypatch.setattr("src.config.settings.binance_trade_api_secret", "fake-secret")

    with patch("src.services.binance_trading.BinanceTradingClient",
               side_effect=RuntimeError("network down")):
        from src.services.bot.utils import _start_efloud
        bot = await _start_efloud(symbols=["BTCUSDT"])
        try:
            assert bot.executor._is_paper is True
            assert "efloud live deps unavailable" in caplog.text
        finally:
            await bot.stop()
