"""Tests for BinanceTradingClient — all HTTP calls mocked via unittest.mock."""
import pytest
from unittest.mock import AsyncMock, MagicMock, patch

from src.services.binance_trading import BinanceTradingClient, TESTNET_SPOT, TESTNET_FUTURES, LIVE_BASES


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def spot_client():
    """Spot testnet client with connectivity pre-confirmed and BTCUSDT cached."""
    client = BinanceTradingClient("test_key", "test_secret", testnet=True, market_type="spot")
    client._base_tested = True
    client._exchange_info_cache["BTCUSDT"] = {
        "step_size": 0.00001,
        "tick_size": 0.01,
        "min_notional": 10.0,
        "quantity_precision": 5,
        "price_precision": 2,
    }
    return client


@pytest.fixture
def futures_client():
    """Futures testnet client with connectivity pre-confirmed and BTCUSDT cached."""
    client = BinanceTradingClient("test_key", "test_secret", testnet=True, market_type="futures")
    client._base_tested = True
    client._exchange_info_cache["BTCUSDT"] = {
        "step_size": 0.001,
        "tick_size": 0.1,
        "min_notional": 10.0,
        "quantity_precision": 3,
        "price_precision": 1,
    }
    return client


def _mock_response(status_code=200, json_data=None):
    """Return a mock httpx Response."""
    mock = MagicMock()
    mock.status_code = status_code
    mock.is_success = 200 <= status_code < 300
    mock.json.return_value = json_data or {}
    mock.raise_for_status = MagicMock()
    if not mock.is_success:
        mock.raise_for_status.side_effect = Exception(f"HTTP {status_code}")
    mock.text = str(json_data)
    return mock


# ---------------------------------------------------------------------------
# Initialization tests
# ---------------------------------------------------------------------------

def test_init_spot_testnet_sets_correct_base_url():
    client = BinanceTradingClient("k", "s", testnet=True, market_type="spot")
    assert client.base_url == TESTNET_SPOT
    assert client._api_prefix == "/api/v3"


def test_init_futures_testnet_sets_correct_base_url():
    client = BinanceTradingClient("k", "s", testnet=True, market_type="futures")
    assert client.base_url == TESTNET_FUTURES
    assert client._api_prefix == "/fapi/v1"


def test_init_live_sets_first_live_base():
    client = BinanceTradingClient("k", "s", testnet=False)
    assert client.base_url == LIVE_BASES[0]


# ---------------------------------------------------------------------------
# Signing / headers
# ---------------------------------------------------------------------------

def test_sign_adds_timestamp_and_signature(spot_client):
    params = {"symbol": "BTCUSDT"}
    signed = spot_client._sign(params)
    assert "timestamp" in signed
    assert "signature" in signed
    assert len(signed["signature"]) == 64  # SHA-256 hex digest


def test_headers_returns_api_key_header(spot_client):
    headers = spot_client._headers()
    assert headers == {"X-MBX-APIKEY": "test_key"}


# ---------------------------------------------------------------------------
# Exchange info caching
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_get_exchange_info_returns_cached_result(spot_client):
    """Second call must not make an HTTP request."""
    # Already cached for BTCUSDT in fixture
    mock_get = AsyncMock(return_value=_mock_response(200, {"symbols": []}))
    with patch("httpx.AsyncClient") as MockClient:
        instance = MockClient.return_value.__aenter__.return_value
        instance.get = mock_get
        result = await spot_client.get_exchange_info("BTCUSDT")

    # No HTTP call should have been made because it was cached
    mock_get.assert_not_called()
    assert result["quantity_precision"] == 5


# ---------------------------------------------------------------------------
# Account / balance
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_get_balance_returns_zero_for_unknown_asset(spot_client):
    account_resp = {"balances": [{"asset": "BNB", "free": "1.0", "locked": "0.0"}]}
    mock_get = AsyncMock(return_value=_mock_response(200, account_resp))
    with patch("httpx.AsyncClient") as MockClient:
        instance = MockClient.return_value.__aenter__.return_value
        instance.get = mock_get
        result = await spot_client.get_balance("USDT")
    assert result == {"asset": "USDT", "free": 0, "locked": 0, "total": 0}


@pytest.mark.asyncio
async def test_get_balance_extracts_correct_values(spot_client):
    account_resp = {"balances": [{"asset": "USDT", "free": "500.0", "locked": "100.0"}]}
    mock_get = AsyncMock(return_value=_mock_response(200, account_resp))
    with patch("httpx.AsyncClient") as MockClient:
        instance = MockClient.return_value.__aenter__.return_value
        instance.get = mock_get
        result = await spot_client.get_balance("USDT")
    assert result["free"] == 500.0
    assert result["locked"] == 100.0
    assert result["total"] == 600.0


# ---------------------------------------------------------------------------
# Futures no-ops for spot
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_set_leverage_noop_for_spot(spot_client):
    result = await spot_client.set_leverage("BTCUSDT", 10)
    assert result == {"leverage": 1, "symbol": "BTCUSDT"}


@pytest.mark.asyncio
async def test_set_margin_type_noop_for_spot(spot_client):
    result = await spot_client.set_margin_type("BTCUSDT", "ISOLATED")
    assert result["symbol"] == "BTCUSDT"


@pytest.mark.asyncio
async def test_set_position_mode_noop_for_spot(spot_client):
    result = await spot_client.set_position_mode(hedge=True)
    assert result == {"dualSidePosition": False}


@pytest.mark.asyncio
async def test_get_position_mode_noop_for_spot(spot_client):
    result = await spot_client.get_position_mode()
    assert result == {"dualSidePosition": False}


# ---------------------------------------------------------------------------
# create_market_order
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_create_market_order_sends_correct_params(spot_client):
    order_resp = {"orderId": 12345, "status": "FILLED", "symbol": "BTCUSDT"}
    mock_post = AsyncMock(return_value=_mock_response(200, order_resp))
    with patch("httpx.AsyncClient") as MockClient:
        instance = MockClient.return_value.__aenter__.return_value
        instance.post = mock_post
        result = await spot_client.create_market_order("BTCUSDT", "BUY", 0.001)
    assert result["orderId"] == 12345
    call_kwargs = mock_post.call_args
    params = call_kwargs[1]["params"]
    assert params["symbol"] == "BTCUSDT"
    assert params["side"] == "BUY"
    assert params["type"] == "MARKET"


@pytest.mark.asyncio
async def test_create_market_order_includes_position_side_in_hedge_mode(futures_client):
    futures_client._hedge_mode = True
    order_resp = {"orderId": 99, "status": "NEW"}
    mock_post = AsyncMock(return_value=_mock_response(200, order_resp))
    with patch("httpx.AsyncClient") as MockClient:
        instance = MockClient.return_value.__aenter__.return_value
        instance.post = mock_post
        await futures_client.create_market_order("BTCUSDT", "BUY", 0.01, position_side="LONG")
    params = mock_post.call_args[1]["params"]
    assert params["positionSide"] == "LONG"


# ---------------------------------------------------------------------------
# create_limit_order
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_create_limit_order_sends_correct_params(spot_client):
    order_resp = {"orderId": 555, "status": "NEW"}
    mock_post = AsyncMock(return_value=_mock_response(200, order_resp))
    with patch("httpx.AsyncClient") as MockClient:
        instance = MockClient.return_value.__aenter__.return_value
        instance.post = mock_post
        result = await spot_client.create_limit_order("BTCUSDT", "SELL", 0.001, 67000.0)
    assert result["orderId"] == 555
    params = mock_post.call_args[1]["params"]
    assert params["type"] == "LIMIT"
    assert params["side"] == "SELL"
    assert "price" in params


# ---------------------------------------------------------------------------
# create_stop_loss_order
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_create_stop_loss_order_uses_regular_endpoint_for_futures(futures_client):
    order_resp = {"orderId": 777, "status": "NEW"}
    mock_post = AsyncMock(return_value=_mock_response(200, order_resp))
    with patch("httpx.AsyncClient") as MockClient:
        instance = MockClient.return_value.__aenter__.return_value
        instance.post = mock_post
        result = await futures_client.create_stop_loss_order("BTCUSDT", "SELL", 0.01, 63000.0)
    assert result["orderId"] == 777
    called_url = mock_post.call_args[0][0]
    assert "/fapi/v1/order" in called_url


@pytest.mark.asyncio
async def test_create_stop_loss_order_uses_regular_endpoint_for_spot(spot_client):
    order_resp = {"orderId": 888, "status": "NEW"}
    mock_post = AsyncMock(return_value=_mock_response(200, order_resp))
    with patch("httpx.AsyncClient") as MockClient:
        instance = MockClient.return_value.__aenter__.return_value
        instance.post = mock_post
        result = await spot_client.create_stop_loss_order("BTCUSDT", "SELL", 0.001, 63000.0)
    assert result["orderId"] == 888
    called_url = mock_post.call_args[0][0]
    assert "/api/v3/order" in called_url


@pytest.mark.asyncio
async def test_create_stop_loss_order_raises_on_error(futures_client):
    error_resp = _mock_response(400, {"code": -1102, "msg": "BAD_SYMBOL"})
    mock_post = AsyncMock(return_value=error_resp)
    with patch("httpx.AsyncClient") as MockClient:
        instance = MockClient.return_value.__aenter__.return_value
        instance.post = mock_post
        with pytest.raises(Exception, match="SL rejected"):
            await futures_client.create_stop_loss_order("BTCUSDT", "SELL", 0.01, 63000.0)


# ---------------------------------------------------------------------------
# create_take_profit_order
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_create_take_profit_order_uses_regular_endpoint_for_futures(futures_client):
    order_resp = {"orderId": 900, "status": "NEW"}
    mock_post = AsyncMock(return_value=_mock_response(200, order_resp))
    with patch("httpx.AsyncClient") as MockClient:
        instance = MockClient.return_value.__aenter__.return_value
        instance.post = mock_post
        result = await futures_client.create_take_profit_order("BTCUSDT", "SELL", 0.01, 68000.0)
    assert result["orderId"] == 900
    called_url = mock_post.call_args[0][0]
    assert "/fapi/v1/order" in called_url


# ---------------------------------------------------------------------------
# cancel_order
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_cancel_order_returns_on_successful_regular_cancel(spot_client):
    cancel_resp = {"orderId": 123, "status": "CANCELED"}
    mock_delete = AsyncMock(return_value=_mock_response(200, cancel_resp))
    with patch("httpx.AsyncClient") as MockClient:
        instance = MockClient.return_value.__aenter__.return_value
        instance.delete = mock_delete
        result = await spot_client.cancel_order("BTCUSDT", 123)
    assert result["status"] == "CANCELED"
    assert mock_delete.call_count == 1
