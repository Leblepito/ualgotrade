"""Verify fetch_binance_ohlcv_strict cycles through mirror URLs on 451."""

import pytest
from datetime import datetime, timezone
from unittest.mock import AsyncMock, patch, MagicMock

from src.services import indicator_backtest


def _make_resp(status_code: int, json_data=None, text: str = ""):
    r = MagicMock()
    r.status_code = status_code
    r.json = MagicMock(return_value=json_data or [])
    r.text = text
    return r


@pytest.mark.asyncio
async def test_falls_through_451_to_next_mirror():
    """First mirror returns 451 → next mirror succeeds → fetch completes."""
    # Two candles covering exactly the requested window so the loop exits naturally
    start = datetime(2026, 3, 1, tzinfo=timezone.utc)
    end = datetime(2026, 3, 1, 0, 2, tzinfo=timezone.utc)
    klines = [
        [int(start.timestamp() * 1000), "1", "2", "0.5", "1.5", "100", 0, "", 0, "", "", ""],
        [int(start.timestamp() * 1000) + 60000, "1.5", "2.5", "1", "2", "110", 0, "", 0, "", "", ""],
    ]

    call_log = []
    first_url = indicator_backtest._BINANCE_KLINE_MIRRORS[0]
    second_url = indicator_backtest._BINANCE_KLINE_MIRRORS[1]

    async def fake_get(url, params=None):
        call_log.append(url)
        if url == first_url:
            return _make_resp(451, text="geo-blocked")
        return _make_resp(200, json_data=klines)

    with patch.object(indicator_backtest.httpx, "AsyncClient") as mock_client_cls:
        mock_client = AsyncMock()
        mock_client.get = AsyncMock(side_effect=fake_get)
        mock_client.__aenter__.return_value = mock_client
        mock_client.__aexit__.return_value = None
        mock_client_cls.return_value = mock_client

        candles = await indicator_backtest.fetch_binance_ohlcv_strict(
            "BTCUSDT", "1m", start, end,
        )

    assert len(candles) == 2
    assert call_log[0] == first_url
    assert call_log[1] == second_url


@pytest.mark.asyncio
async def test_raises_when_all_mirrors_fail_with_451():
    """Every mirror returns 451 → RuntimeError mentions 451."""
    start = datetime(2026, 3, 1, tzinfo=timezone.utc)
    end = datetime(2026, 3, 1, 0, 2, tzinfo=timezone.utc)

    async def always_451(url, params=None):
        return _make_resp(451, text="geo-blocked")

    with patch.object(indicator_backtest.httpx, "AsyncClient") as mock_client_cls:
        mock_client = AsyncMock()
        mock_client.get = AsyncMock(side_effect=always_451)
        mock_client.__aenter__.return_value = mock_client
        mock_client.__aexit__.return_value = None
        mock_client_cls.return_value = mock_client

        with pytest.raises(RuntimeError, match="451"):
            await indicator_backtest.fetch_binance_ohlcv_strict(
                "BTCUSDT", "1m", start, end,
            )


def test_mirror_list_contains_data_api_first():
    """data-api.binance.vision must be first — no geo-restrictions."""
    assert indicator_backtest._BINANCE_KLINE_MIRRORS[0] == (
        "https://data-api.binance.vision/api/v3/klines"
    )
    assert "https://api.binance.com/api/v3/klines" in indicator_backtest._BINANCE_KLINE_MIRRORS
