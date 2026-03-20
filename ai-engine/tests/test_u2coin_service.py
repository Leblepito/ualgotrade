"""Tests for u2coin_service — balance CRUD, credit/debit, XP conversion.

All tests run against the in-memory store — no PostgreSQL needed.
"""

from __future__ import annotations

import pytest
from decimal import Decimal

from src.services.u2coin_service import (
    InsufficientFundsError,
    U2CoinService,
    _InMemoryU2CoinStore,
    _xp_to_u2coin,
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_service() -> U2CoinService:
    """Return a U2CoinService wired to a fresh in-memory store."""
    import src.services.u2coin_service as module
    from src.services.db import db_pool

    fresh_store = _InMemoryU2CoinStore()
    module._mem_store = fresh_store

    # Force db_pool into in-memory mode
    db_pool._in_memory = True
    db_pool.pool = None

    svc = U2CoinService()
    svc._db = None  # reset so it picks up fresh db_pool
    return svc


# ---------------------------------------------------------------------------
# _xp_to_u2coin rate logic
# ---------------------------------------------------------------------------

def test_xp_to_u2coin_tier1_rate():
    # 100 XP at tier-1 rate (0.20)
    result = _xp_to_u2coin(100)
    assert result == Decimal("20.00")


def test_xp_to_u2coin_tier2_rate():
    # First 500 at 0.20 = 100, next 500 at 0.15 = 75 → 175
    result = _xp_to_u2coin(1000)
    assert result == Decimal("175.00")


def test_xp_to_u2coin_zero_returns_zero():
    assert _xp_to_u2coin(0) == Decimal("0.00")


def test_xp_to_u2coin_large_xp():
    # Should not raise and should return a positive value
    result = _xp_to_u2coin(100_000)
    assert result > Decimal("0")


# ---------------------------------------------------------------------------
# get_balance — creates default on first call
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_get_balance_creates_default_for_new_user():
    svc = _make_service()
    bal = await svc.get_balance("user_001")
    assert float(bal["balance"]) == 1000.0
    assert float(bal["total_earned"]) == 1000.0
    assert float(bal["total_spent"]) == 0.0


@pytest.mark.asyncio
async def test_get_balance_returns_same_record_on_repeat():
    svc = _make_service()
    bal1 = await svc.get_balance("user_002")
    bal2 = await svc.get_balance("user_002")
    assert float(bal1["balance"]) == float(bal2["balance"])


# ---------------------------------------------------------------------------
# credit
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_credit_increases_balance():
    svc = _make_service()
    await svc.get_balance("user_003")
    bal = await svc.credit("user_003", 200.0, source="test")
    assert float(bal["balance"]) == 1200.0


@pytest.mark.asyncio
async def test_credit_increases_total_earned():
    svc = _make_service()
    await svc.get_balance("user_004")
    bal = await svc.credit("user_004", 50.0, source="test")
    assert float(bal["total_earned"]) == 1050.0


@pytest.mark.asyncio
async def test_credit_does_not_change_total_spent():
    svc = _make_service()
    await svc.get_balance("user_005")
    bal = await svc.credit("user_005", 100.0, source="test")
    assert float(bal["total_spent"]) == 0.0


@pytest.mark.asyncio
async def test_credit_creates_balance_for_unknown_user():
    svc = _make_service()
    bal = await svc.credit("new_user_99", 100.0, source="test")
    # Started at 1000 (default) + 100 credit
    assert float(bal["balance"]) == 1100.0


@pytest.mark.asyncio
async def test_credit_multiple_times_accumulates():
    svc = _make_service()
    await svc.credit("user_006", 100.0, source="test")
    bal = await svc.credit("user_006", 200.0, source="test")
    # 1000 default + 100 + 200 = 1300
    assert float(bal["balance"]) == 1300.0


# ---------------------------------------------------------------------------
# debit
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_debit_decreases_balance():
    svc = _make_service()
    await svc.get_balance("user_010")
    bal = await svc.debit("user_010", 100.0, source="test")
    assert float(bal["balance"]) == 900.0


@pytest.mark.asyncio
async def test_debit_increases_total_spent():
    svc = _make_service()
    await svc.get_balance("user_011")
    bal = await svc.debit("user_011", 250.0, source="test")
    assert float(bal["total_spent"]) == 250.0


@pytest.mark.asyncio
async def test_debit_raises_insufficient_funds():
    svc = _make_service()
    await svc.get_balance("user_012")
    with pytest.raises(InsufficientFundsError):
        await svc.debit("user_012", 1001.0, source="test")


@pytest.mark.asyncio
async def test_debit_exact_balance_succeeds():
    svc = _make_service()
    await svc.get_balance("user_013")
    bal = await svc.debit("user_013", 1000.0, source="test")
    assert float(bal["balance"]) == 0.0


@pytest.mark.asyncio
async def test_debit_after_credit_reflects_correct_balance():
    svc = _make_service()
    await svc.credit("user_014", 500.0, source="test")
    bal = await svc.debit("user_014", 300.0, source="test")
    # 1000 default + 500 - 300 = 1200
    assert float(bal["balance"]) == 1200.0


# ---------------------------------------------------------------------------
# convert_xp
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_convert_xp_awards_coins_to_balance():
    svc = _make_service()
    result = await svc.convert_xp("user_020", 100)
    assert result["xp_converted"] == 100
    assert result["u2coin_awarded"] == pytest.approx(20.0, rel=0.01)
    # 1000 default + 20 from xp
    assert result["new_balance"] == pytest.approx(1020.0, rel=0.01)


@pytest.mark.asyncio
async def test_convert_xp_zero_raises():
    svc = _make_service()
    with pytest.raises(ValueError):
        await svc.convert_xp("user_021", 0)


@pytest.mark.asyncio
async def test_convert_xp_negative_raises():
    svc = _make_service()
    with pytest.raises(ValueError):
        await svc.convert_xp("user_022", -10)


# ---------------------------------------------------------------------------
# get_transactions
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_get_transactions_returns_most_recent_first():
    svc = _make_service()
    await svc.credit("user_030", 100.0, source="test_a")
    await svc.credit("user_030", 200.0, source="test_b")
    txs = await svc.get_transactions("user_030")
    assert len(txs) >= 2
    # Most recent should be the 200 credit
    assert float(txs[0]["amount"]) == 200.0


@pytest.mark.asyncio
async def test_get_transactions_empty_for_new_user():
    svc = _make_service()
    txs = await svc.get_transactions("brand_new_user_xyz")
    assert isinstance(txs, list)
    assert len(txs) == 0


@pytest.mark.asyncio
async def test_debit_transaction_has_negative_amount():
    svc = _make_service()
    await svc.debit("user_031", 50.0, source="bet")
    txs = await svc.get_transactions("user_031")
    debit_tx = next(t for t in txs if float(t["amount"]) < 0)
    assert float(debit_tx["amount"]) == -50.0
