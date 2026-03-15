"""Tests for EWSMCBot — position/order management, manual trading, close flows."""
import time
import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from dataclasses import dataclass

from src.services.ew_smc_bot import (
    EWSMCBot, BotConfig, BotMode, BotState, ActiveTrade, PendingOrder, TradeEntry,
)


# ── Fixtures ──────────────────────────────────────────────────────

@pytest.fixture
def mock_trading_client():
    """Mock BinanceTradingClient with all needed methods."""
    client = MagicMock()
    client.market_type = "futures"
    client._hedge_mode = False

    # Exchange info
    client.get_exchange_info = AsyncMock(return_value={
        "price_precision": 2,
        "quantity_precision": 4,
        "min_notional": 5.0,
    })
    client.round_quantity = MagicMock(side_effect=lambda q, info: round(q, 4))
    client.round_price = MagicMock(side_effect=lambda p, info: round(p, 2))
    client.get_mark_price = AsyncMock(return_value=85000.0)

    # Order methods
    client.create_market_order = AsyncMock(return_value={
        "orderId": 12345, "status": "FILLED",
        "avgPrice": "85000.0", "executedQty": "0.0059",
    })
    client.create_limit_order = AsyncMock(return_value={
        "orderId": 12346, "status": "NEW",
    })
    client.create_stop_loss_order = AsyncMock(return_value={"algoId": 99001})
    client.create_take_profit_order = AsyncMock(return_value={"algoId": 99002})
    client.cancel_order = AsyncMock(return_value={})
    client.cancel_all_symbol_orders = AsyncMock(return_value=1)
    client.cancel_orders_for_position_side = AsyncMock(return_value=1)
    client.get_all_open_orders = AsyncMock(return_value=[])
    client.get_open_orders = AsyncMock(return_value=[])
    client.get_open_algo_orders = AsyncMock(return_value=[])

    # Position methods
    client.get_positions = AsyncMock(return_value=[])
    client.get_wallet_summary = AsyncMock(return_value={
        "total_wallet_balance": 10000, "available_balance": 8000,
        "positions": [],
    })

    # Leverage/margin
    client.set_leverage = AsyncMock(return_value={})
    client.set_margin_type = AsyncMock(return_value={})

    return client


@pytest.fixture
def bot(mock_trading_client):
    """EWSMCBot instance with mock trading client, no DB, no Telegram."""
    config = BotConfig(
        mode=BotMode.LIVE,
        symbols=["BTCUSDT", "ETHUSDT"],
        timeframes=["1h"],
        leverage=1,
        market_type="futures",
        hedge_mode=False,
    )
    bot = EWSMCBot(config)
    bot._trading_client = mock_trading_client
    bot.state.is_running = True
    bot.state.portfolio_usdt = 10000.0
    bot._wallet_cache = {"available_balance": 8000, "positions": []}
    # Disable DB + Telegram
    bot._save_trade_to_db = AsyncMock()
    return bot


def _make_trade(symbol="BTCUSDT", direction="LONG", qty=0.01, status="open",
                sl=82000, tp1=88000, position_side="") -> ActiveTrade:
    """Helper to create a test ActiveTrade."""
    return ActiveTrade(
        trade_id=f"TEST_{symbol}_{int(time.time())}",
        symbol=symbol, direction=direction,
        entry_price=85000.0, stop_loss=sl,
        take_profit_1=tp1, take_profit_2=0, take_profit_3=0,
        position_size_usdt=850.0, setup_type="test",
        confidence=0.8, score=75, entry_time=time.time(),
        status=status, quantity=qty, position_side=position_side,
        timeframe="1h",
    )


# ══════════════════════════════════════════════════════════════════
#  TEST: _reset_all_orders should NOT place SL/TP without position
# ══════════════════════════════════════════════════════════════════

@pytest.mark.asyncio
async def test_reset_all_orders_skips_trades_without_binance_position(bot, mock_trading_client):
    """If a trade is in active_trades but Binance has NO position, it should be
    removed from active_trades and no SL/TP should be placed."""
    # Trade in state but NO position on Binance
    trade = _make_trade()
    bot.state.active_trades.append(trade)
    mock_trading_client.get_positions.return_value = []  # No positions on Binance

    with patch("src.services.ew_smc_bot.send_alert", new_callable=AsyncMock):
        await bot._reset_all_orders()

    # Trade should be removed
    assert len(bot.state.active_trades) == 0
    # No SL/TP should have been placed
    mock_trading_client.create_stop_loss_order.assert_not_called()
    mock_trading_client.create_take_profit_order.assert_not_called()


@pytest.mark.asyncio
async def test_reset_all_orders_places_orders_for_real_positions(bot, mock_trading_client):
    """If trade exists AND Binance has matching position, SL/TP should be placed."""
    trade = _make_trade()
    bot.state.active_trades.append(trade)
    mock_trading_client.get_positions.return_value = [
        {"symbol": "BTCUSDT", "positionSide": "", "position_amt": 0.01,
         "entryPrice": 85000, "markPrice": 85500}
    ]

    with patch("src.services.ew_smc_bot.send_alert", new_callable=AsyncMock):
        await bot._reset_all_orders()

    # Trade should remain
    assert len(bot.state.active_trades) == 1
    # SL should have been placed
    mock_trading_client.create_stop_loss_order.assert_called()


# ══════════════════════════════════════════════════════════════════
#  TEST: _sync_binance_positions hedge mode keying
# ══════════════════════════════════════════════════════════════════

@pytest.mark.asyncio
async def test_sync_removes_stale_trade_hedge_mode(bot):
    """In hedge mode, a LONG trade should be kept if LONG position exists,
    even if SHORT position doesn't exist (and vice versa)."""
    bot.config.hedge_mode = True

    # LONG trade in state
    long_trade = _make_trade(direction="LONG", position_side="LONG")
    short_trade = _make_trade(direction="SHORT", position_side="SHORT")
    bot.state.active_trades = [long_trade, short_trade]

    # Only LONG position exists on Binance
    positions = [
        {"symbol": "BTCUSDT", "position_side": "LONG",
         "entry_price": 85000, "position_amt": 0.01,
         "side": "LONG", "notional": 850, "leverage": 1},
    ]

    await bot._sync_binance_positions(positions)

    # LONG should remain, SHORT should be removed
    assert len(bot.state.active_trades) == 1
    assert bot.state.active_trades[0].direction == "LONG"


# ══════════════════════════════════════════════════════════════════
#  TEST: manual_open_trade
# ══════════════════════════════════════════════════════════════════

@pytest.mark.asyncio
async def test_manual_open_trade_market_order(bot, mock_trading_client):
    """Manual market order should fill immediately and add to active_trades."""
    with patch("src.services.ew_smc_bot.send_alert", new_callable=AsyncMock):
        # Mock _reanalyze_position to return False (no setup found)
        bot._reanalyze_position = AsyncMock(return_value=False)
        # Mock _replace_orders_for_trade
        bot._replace_orders_for_trade = AsyncMock()

        result = await bot.manual_open_trade(
            symbol="BTCUSDT", direction="LONG", amount_usdt=500,
        )

    assert result["ok"] is True
    assert result["direction"] == "LONG"
    assert result["order_type"] == "MARKET"
    assert len(bot.state.active_trades) == 1

    trade = bot.state.active_trades[0]
    assert trade.setup_type == "manual"
    assert trade.status == "open"
    # Fallback SL/TP should be set since _reanalyze returned False
    assert trade.stop_loss > 0
    assert trade.take_profit_1 > 0


@pytest.mark.asyncio
async def test_manual_open_trade_with_user_sl_tp(bot, mock_trading_client):
    """When user provides SL/TP, those values should be used (not auto)."""
    with patch("src.services.ew_smc_bot.send_alert", new_callable=AsyncMock):
        bot._replace_orders_for_trade = AsyncMock()

        result = await bot.manual_open_trade(
            symbol="BTCUSDT", direction="LONG", amount_usdt=500,
            stop_loss=80000.0, take_profit=90000.0,
        )

    trade = bot.state.active_trades[0]
    assert trade.stop_loss == 80000.0
    assert trade.take_profit_1 == 90000.0
    assert result["sl_auto"] is False
    assert result["tp_auto"] is False


@pytest.mark.asyncio
async def test_manual_open_trade_limit_order(bot, mock_trading_client):
    """Limit order should go to pending_orders, not active_trades."""
    with patch("src.services.ew_smc_bot.send_alert", new_callable=AsyncMock):
        result = await bot.manual_open_trade(
            symbol="BTCUSDT", direction="LONG", amount_usdt=500,
            entry_price=80000.0,
        )

    assert result["ok"] is True
    assert result["order_type"] == "LIMIT"
    assert result["status"] == "PENDING"
    assert len(bot.state.active_trades) == 0
    assert len(bot.state.pending_orders) == 1
    assert bot.state.pending_orders[0].symbol == "BTCUSDT"


@pytest.mark.asyncio
async def test_manual_open_trade_fails_without_trading_client(bot):
    """Should raise if trading client is None."""
    bot._trading_client = None
    with pytest.raises(Exception, match="Trading client"):
        await bot.manual_open_trade("BTCUSDT", "LONG", 500)


@pytest.mark.asyncio
async def test_manual_open_trade_fails_when_bot_stopped(bot):
    """Should raise if bot is not running."""
    bot.state.is_running = False
    with pytest.raises(Exception, match="Bot must be running"):
        await bot.manual_open_trade("BTCUSDT", "LONG", 500)


# ══════════════════════════════════════════════════════════════════
#  TEST: close_trade
# ══════════════════════════════════════════════════════════════════

@pytest.mark.asyncio
async def test_close_trade_full(bot, mock_trading_client):
    """Full close should place market order, cancel SL/TP, move to closed."""
    trade = _make_trade(sl=82000, tp1=88000)
    trade.sl_order_id = 99001
    trade.tp1_order_id = 99002
    bot.state.active_trades.append(trade)

    mock_trading_client.create_market_order.return_value = {
        "orderId": 55555, "status": "FILLED",
        "avgPrice": "86000.0", "executedQty": "0.01",
    }

    with patch("src.services.ew_smc_bot.send_alert", new_callable=AsyncMock):
        result = await bot.close_trade("BTCUSDT")

    assert result["ok"] is True
    assert result["pnl_usdt"] != 0  # PnL calculated
    assert len(bot.state.active_trades) == 0
    assert len(bot.state.closed_trades) == 1
    # Market close order should be SELL (opposite of LONG)
    mock_trading_client.create_market_order.assert_called_once()
    call_kwargs = mock_trading_client.create_market_order.call_args
    assert call_kwargs[1]["side"] == "SELL" or call_kwargs.kwargs["side"] == "SELL"


@pytest.mark.asyncio
async def test_close_trade_not_found(bot):
    """Should raise if no position found for symbol."""
    with pytest.raises(Exception, match="No open position"):
        await bot.close_trade("NONEXISTENT")


# ══════════════════════════════════════════════════════════════════
#  TEST: close_partial
# ══════════════════════════════════════════════════════════════════

@pytest.mark.asyncio
async def test_close_partial_50_percent(bot, mock_trading_client):
    """50% close should reduce qty and update SL/TP."""
    trade = _make_trade(qty=0.01)
    bot.state.active_trades.append(trade)

    mock_trading_client.create_market_order.return_value = {
        "orderId": 55556, "status": "FILLED", "executedQty": "0.005",
    }
    bot._replace_orders_for_trade = AsyncMock()

    with patch("src.services.ew_smc_bot.send_alert", new_callable=AsyncMock):
        result = await bot.close_partial("BTCUSDT", percent=50)

    assert result["ok"] is True
    assert result["percent"] == 50
    # Remaining qty should be ~half
    assert bot.state.active_trades[0].quantity == pytest.approx(0.005, abs=0.001)
    # SL/TP should be replaced for remaining qty
    bot._replace_orders_for_trade.assert_called_once()


@pytest.mark.asyncio
async def test_close_partial_invalid_percent(bot):
    """Should reject invalid percentages."""
    trade = _make_trade()
    bot.state.active_trades.append(trade)
    with pytest.raises(Exception, match="Percent must be"):
        await bot.close_partial("BTCUSDT", percent=10)


# ══════════════════════════════════════════════════════════════════
#  TEST: _count_exchange_protection_orders
# ══════════════════════════════════════════════════════════════════

@pytest.mark.asyncio
async def test_count_exchange_protection_orders_splits_sl_tp(bot, mock_trading_client):
    """Should correctly categorize STOP_MARKET as SL and TAKE_PROFIT_MARKET as TP."""
    mock_trading_client.get_all_open_orders.return_value = [
        {"type": "STOP_MARKET", "algoId": 1, "positionSide": ""},
        {"type": "TAKE_PROFIT_MARKET", "algoId": 2, "positionSide": ""},
        {"type": "TAKE_PROFIT_MARKET", "algoId": 3, "positionSide": ""},
    ]

    sl, tp = await bot._count_exchange_protection_orders("BTCUSDT")
    assert len(sl) == 1
    assert len(tp) == 2


@pytest.mark.asyncio
async def test_count_exchange_protection_orders_filters_hedge(bot, mock_trading_client):
    """In hedge mode, should filter by positionSide."""
    bot.config.hedge_mode = True
    mock_trading_client.get_all_open_orders.return_value = [
        {"type": "STOP_MARKET", "algoId": 1, "positionSide": "LONG"},
        {"type": "STOP_MARKET", "algoId": 2, "positionSide": "SHORT"},
        {"type": "TAKE_PROFIT_MARKET", "algoId": 3, "positionSide": "LONG"},
    ]

    sl, tp = await bot._count_exchange_protection_orders("BTCUSDT", "LONG")
    assert len(sl) == 1  # Only LONG SL
    assert len(tp) == 1  # Only LONG TP
