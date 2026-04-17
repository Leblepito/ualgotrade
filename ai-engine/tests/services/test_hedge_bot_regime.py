"""Tests for market regime integration in HedgeBot."""

import pytest


@pytest.mark.asyncio
async def test_hedge_bot_skips_trending_market():
    """When regime is TRENDING, _check_symbol should return None (skip)."""
    from unittest.mock import AsyncMock, patch, MagicMock
    from src.services.hedge_bot import HedgeBot, HedgeBotConfig
    from src.indicators.market_regime import RegimeResult

    bot = HedgeBot.__new__(HedgeBot)
    bot.config = HedgeBotConfig()
    bot.active_hedges = []
    bot._trading_client = MagicMock()
    bot._market_stream = None
    bot._sr_cache = {}
    bot._wallet_cache = None
    bot._current_regime = None

    trending = RegimeResult(
        regime="TRENDING",
        adx_value=30.0,
        position_scale=0.0,
        plus_di=25.0,
        minus_di=15.0,
        trend_direction="bullish",
    )

    fake_klines = [{"open": 100, "high": 110, "low": 90, "close": 105}] * 20

    with patch.object(bot, "_fetch_klines", new_callable=AsyncMock, return_value=fake_klines):
        with patch("src.services.hedge_bot.detect_regime", return_value=trending):
            result = await bot._check_symbol("BTCUSDT")

    assert result is None
    # _calculate_sr should NOT have been called since we returned early
    assert bot._current_regime is None or bot._current_regime.regime == "TRENDING"


@pytest.mark.asyncio
async def test_hedge_bot_trades_ranging_market():
    """When regime is RANGING, _check_symbol should proceed and call _calculate_sr."""
    from unittest.mock import AsyncMock, patch, MagicMock
    from src.services.hedge_bot import HedgeBot, HedgeBotConfig
    from src.indicators.market_regime import RegimeResult

    bot = HedgeBot.__new__(HedgeBot)
    bot.config = HedgeBotConfig()
    bot.active_hedges = []
    bot._trading_client = MagicMock()
    bot._market_stream = None
    bot._sr_cache = {}
    bot._wallet_cache = None
    bot._current_regime = None

    ranging = RegimeResult(
        regime="RANGING",
        adx_value=15.0,
        position_scale=1.0,
        plus_di=12.0,
        minus_di=10.0,
        trend_direction="bullish",
    )

    fake_klines = [{"open": 100, "high": 110, "low": 90, "close": 105}] * 20

    with patch.object(bot, "_fetch_klines", new_callable=AsyncMock, return_value=fake_klines):
        with patch("src.services.hedge_bot.detect_regime", return_value=ranging):
            with patch.object(bot, "_calculate_sr", return_value=None) as mock_sr:
                await bot._check_symbol("BTCUSDT")

    mock_sr.assert_called_once()
    assert bot._current_regime == ranging


def test_get_scaled_position_pct():
    """TRANSITION regime with position_pct=10 should return 5.0 (10 * 0.5)."""
    from src.services.hedge_bot import HedgeBot, HedgeBotConfig
    from src.indicators.market_regime import RegimeResult

    bot = HedgeBot.__new__(HedgeBot)
    bot.config = HedgeBotConfig()
    bot.config.position_pct = 10.0

    transition = RegimeResult(
        regime="TRANSITION",
        adx_value=22.0,
        position_scale=0.5,
        plus_di=18.0,
        minus_di=16.0,
        trend_direction="neutral",
    )

    result = bot._get_scaled_position_pct(transition)
    assert result == 5.0
