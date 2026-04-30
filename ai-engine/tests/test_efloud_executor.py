"""EfloudExecutor tests — Chunk 3 Task 2.2.

Covers live mode (with mocked client/gateway/seal_service) and paper
mode (no live deps → in-memory ledger).
"""
from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock

import pytest

from src.services.bot.efloud._executor import EfloudExecutor, _PaperLedger
from src.services.bot.efloud.config import EfloudConfig
from src.services.bot.efloud.signals import SignalResult


def _signal(symbol: str = "BTCUSDT", direction: str = "long") -> SignalResult:
    return SignalResult(
        symbol=symbol, direction=direction, confluence_score=70,
        entry_price=100.0, stop_loss=98.0, take_profit_1=104.0,
        take_profit_2=110.0, risk_reward=2.0, timestamp_ms=0, reasons=[],
    )


class _FakeClient:
    market_type = "futures"

    def __init__(self, balance: float = 10000.0):
        self._balance = balance

    async def get_account(self):
        return {"availableBalance": str(self._balance), "positions": []}

    def round_quantity(self, q, info):
        return round(q, 3)

    def round_price(self, p, info):
        return round(p, 4)

    async def get_exchange_info(self, symbol):
        return {"min_notional": 5.0}

    async def get_mark_price(self, symbol):
        return 100.0


def _gateway_with_filled_entry():
    g = MagicMock()
    g.place_entry_order = AsyncMock(return_value={
        "orderId": 1, "status": "FILLED",
        "executedQty": "10.0", "avgPrice": "100.0",
    })
    g.place_sl_order = AsyncMock(return_value={"orderId": 2})
    g.place_tp_order = AsyncMock(side_effect=[
        {"orderId": 3}, {"orderId": 4},
    ])
    return g


def _seal_service():
    s = MagicMock()
    s.seal = AsyncMock()
    return s


@pytest.mark.asyncio
class TestEfloudExecutorLive:
    async def test_open_position_places_entry_sl_tp_and_seals(self):
        client = _FakeClient()
        gateway = _gateway_with_filled_entry()
        seal_service = _seal_service()

        ex = EfloudExecutor(client=client, gateway=gateway, seal_service=seal_service)
        pos = await ex.open_position(_signal(), EfloudConfig())

        assert pos is not None
        assert pos.symbol == "BTCUSDT"
        assert pos.direction == "LONG"
        assert pos.is_open
        gateway.place_entry_order.assert_awaited_once()
        gateway.place_sl_order.assert_awaited_once()
        assert gateway.place_tp_order.await_count == 2
        seal_service.seal.assert_awaited_once()

    async def test_short_signal_uses_sell_entry_and_buy_close(self):
        client = _FakeClient()
        gateway = _gateway_with_filled_entry()
        seal_service = _seal_service()

        ex = EfloudExecutor(client=client, gateway=gateway, seal_service=seal_service)
        # Short signal: entry=100, sl=102 (above), tp1=96, tp2=90 (below)
        sig = SignalResult(
            symbol="BTCUSDT", direction="short", confluence_score=70,
            entry_price=100.0, stop_loss=102.0, take_profit_1=96.0,
            take_profit_2=90.0, risk_reward=2.0, timestamp_ms=0, reasons=[],
        )
        pos = await ex.open_position(sig, EfloudConfig())

        assert pos is not None
        assert pos.direction == "SHORT"
        # Entry order side should be SELL
        entry_call = gateway.place_entry_order.call_args
        assert entry_call.kwargs["side"] == "SELL"
        assert entry_call.kwargs["position_side"] == "SHORT"
        # SL/TP close side should be BUY (close short = buy)
        sl_call = gateway.place_sl_order.call_args
        assert sl_call.kwargs["side"] == "BUY"

    async def test_entry_rejection_returns_none_and_no_seal(self):
        client = _FakeClient()
        gateway = MagicMock()
        gateway.place_entry_order = AsyncMock(return_value={
            "rejected": True, "reason": "kill switch active",
        })
        gateway.place_sl_order = AsyncMock()
        gateway.place_tp_order = AsyncMock()
        seal_service = _seal_service()

        ex = EfloudExecutor(client=client, gateway=gateway, seal_service=seal_service)
        pos = await ex.open_position(_signal(), EfloudConfig())
        assert pos is None
        gateway.place_sl_order.assert_not_awaited()
        gateway.place_tp_order.assert_not_awaited()
        seal_service.seal.assert_not_awaited()

    async def test_zero_balance_skips_entry(self):
        client = _FakeClient(balance=0.0)
        gateway = MagicMock()
        gateway.place_entry_order = AsyncMock()
        seal_service = _seal_service()

        ex = EfloudExecutor(client=client, gateway=gateway, seal_service=seal_service)
        pos = await ex.open_position(_signal(), EfloudConfig())
        assert pos is None
        gateway.place_entry_order.assert_not_awaited()

    async def test_account_fetch_failure_aborts(self):
        client = _FakeClient()
        async def boom():
            raise RuntimeError("network")
        client.get_account = boom

        gateway = MagicMock()
        gateway.place_entry_order = AsyncMock()
        seal_service = _seal_service()

        ex = EfloudExecutor(client=client, gateway=gateway, seal_service=seal_service)
        pos = await ex.open_position(_signal(), EfloudConfig())
        assert pos is None
        gateway.place_entry_order.assert_not_awaited()

    async def test_seal_failure_does_not_lose_position(self):
        # If seal raises, the position is still in lifecycle (orders are placed).
        # Caller / monitoring needs to surface the seal failure.
        client = _FakeClient()
        gateway = _gateway_with_filled_entry()
        seal_service = MagicMock()
        seal_service.seal = AsyncMock(side_effect=RuntimeError("db down"))

        ex = EfloudExecutor(client=client, gateway=gateway, seal_service=seal_service)
        pos = await ex.open_position(_signal(), EfloudConfig())
        assert pos is not None  # position recorded despite seal failure
        assert pos.is_open
        seal_service.seal.assert_awaited_once()


@pytest.mark.asyncio
class TestEfloudExecutorPaper:
    async def test_paper_mode_no_gateway_calls_records_in_ledger(self):
        ex = EfloudExecutor(client=None, gateway=None, seal_service=None)
        pos = await ex.open_position(_signal(), EfloudConfig())

        assert pos is not None
        assert pos.is_open
        assert isinstance(ex.paper_ledger, _PaperLedger)
        assert len(ex.paper_ledger.entries) == 1

        ledger_entry = ex.paper_ledger.entries[0]
        assert ledger_entry["symbol"] == "BTCUSDT"
        assert ledger_entry["direction"] == "LONG"
        assert ledger_entry["entry"] == 100.0
        assert ledger_entry["sl"] == 98.0

    async def test_paper_mode_short_records_short_direction(self):
        ex = EfloudExecutor(client=None, gateway=None, seal_service=None)
        sig = SignalResult(
            symbol="ETHUSDT", direction="short", confluence_score=70,
            entry_price=2000.0, stop_loss=2050.0, take_profit_1=1900.0,
            take_profit_2=1800.0, risk_reward=2.0, timestamp_ms=0, reasons=[],
        )
        pos = await ex.open_position(sig, EfloudConfig())
        assert pos is not None
        assert pos.direction == "SHORT"
        assert ex.paper_ledger.entries[0]["direction"] == "SHORT"
        assert ex.paper_ledger.entries[0]["symbol"] == "ETHUSDT"

    async def test_paper_mode_zero_qty_skips(self):
        # Zero SL distance → qty=0 → no record
        ex = EfloudExecutor(client=None, gateway=None, seal_service=None)
        bad_sig = SignalResult(
            symbol="BTCUSDT", direction="long", confluence_score=70,
            entry_price=100.0, stop_loss=100.0, take_profit_1=110.0,
            take_profit_2=120.0, risk_reward=0, timestamp_ms=0, reasons=[],
        )
        pos = await ex.open_position(bad_sig, EfloudConfig())
        assert pos is None
        assert ex.paper_ledger.entries == []

    async def test_paper_mode_partial_deps_still_paper(self):
        # If only client is None but gateway is set → still paper (we need ALL three)
        ex = EfloudExecutor(client=None, gateway=MagicMock(), seal_service=MagicMock())
        pos = await ex.open_position(_signal(), EfloudConfig())
        assert pos is not None
        assert len(ex.paper_ledger.entries) == 1  # paper path
