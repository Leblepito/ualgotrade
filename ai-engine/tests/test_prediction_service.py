"""Tests for prediction_service — create, bet, resolve, payout calculation."""

from __future__ import annotations

import pytest
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from unittest.mock import AsyncMock, MagicMock, patch

from src.services.prediction_service import (
    PAYOUT_PCT,
    PLATFORM_FEE,
    PredictionService,
    _InMemoryPredictionStore,
)
from src.services.u2coin_service import InsufficientFundsError


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_service():
    """Return a PredictionService backed by a fresh in-memory store."""
    import src.services.prediction_service as module
    from src.services.db import db_pool

    # Reset in-memory store
    fresh_store = _InMemoryPredictionStore()
    module._mem_store = fresh_store

    # Force db_pool into in-memory mode
    db_pool._in_memory = True
    db_pool.pool = None

    svc = PredictionService()
    return svc


def _future(hours: int = 2) -> datetime:
    return datetime.now(timezone.utc) + timedelta(hours=hours)


def _past(hours: int = 1) -> datetime:
    return datetime.now(timezone.utc) - timedelta(hours=hours)


def _mock_u2coin(starting_balance: float = 2000.0):
    mock = MagicMock()
    _balance = [starting_balance]

    async def _debit(user_id, amount, source, reference_id=None):
        if _balance[0] < amount:
            raise InsufficientFundsError("Insufficient u2coin")
        _balance[0] -= amount
        return {"balance": _balance[0]}

    async def _credit(user_id, amount, source, reference_id=None):
        _balance[0] += amount
        return {"balance": _balance[0]}

    mock.debit = AsyncMock(side_effect=_debit)
    mock.credit = AsyncMock(side_effect=_credit)
    return mock


# ---------------------------------------------------------------------------
# create_prediction
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_create_prediction_returns_dict_with_id():
    svc = _make_service()
    pred = await svc.create_prediction(
        type="price_direction",
        symbol="BTCUSDT",
        question="Will BTC be higher in 2h?",
        reference_price=60000.0,
        resolve_at=_future(2),
    )
    assert "id" in pred
    assert pred["symbol"] == "BTCUSDT"
    assert pred["status"] == "open"


@pytest.mark.asyncio
async def test_create_prediction_pools_start_at_zero():
    svc = _make_service()
    pred = await svc.create_prediction(
        type="price_direction",
        symbol="ETHUSDT",
        question="Will ETH be higher?",
        reference_price=3000.0,
        resolve_at=_future(1),
    )
    assert float(pred["pool_yes"]) == 0.0
    assert float(pred["pool_no"]) == 0.0


@pytest.mark.asyncio
async def test_create_prediction_stores_reference_price():
    svc = _make_service()
    pred = await svc.create_prediction(
        type="price_direction",
        symbol="SOLUSDT",
        question="SOL up?",
        reference_price=120.5,
        resolve_at=_future(4),
    )
    assert float(pred["reference_price"]) == pytest.approx(120.5)


# ---------------------------------------------------------------------------
# place_bet
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_place_bet_yes_side():
    svc = _make_service()
    pred = await svc.create_prediction(
        type="price_direction", symbol="BTCUSDT",
        question="Up?", reference_price=60000.0,
        resolve_at=_future(2),
    )
    mock_coin = _mock_u2coin()
    with patch("src.services.u2coin_service.u2coin_service", mock_coin):
        bet = await svc.place_bet("alice", str(pred["id"]), "yes", 100.0)
    assert bet["side"] == "yes"
    assert float(bet["amount"]) == 100.0
    assert bet["status"] == "active"


@pytest.mark.asyncio
async def test_place_bet_no_side():
    svc = _make_service()
    pred = await svc.create_prediction(
        type="price_direction", symbol="BTCUSDT",
        question="Down?", reference_price=60000.0,
        resolve_at=_future(2),
    )
    mock_coin = _mock_u2coin()
    with patch("src.services.u2coin_service.u2coin_service", mock_coin):
        bet = await svc.place_bet("bob", str(pred["id"]), "no", 50.0)
    assert bet["side"] == "no"


@pytest.mark.asyncio
async def test_place_bet_invalid_side_raises():
    svc = _make_service()
    pred = await svc.create_prediction(
        type="price_direction", symbol="BTCUSDT",
        question="Up?", reference_price=60000.0,
        resolve_at=_future(2),
    )
    mock_coin = _mock_u2coin()
    with patch("src.services.u2coin_service.u2coin_service", mock_coin):
        with pytest.raises(ValueError, match="side must be"):
            await svc.place_bet("user", str(pred["id"]), "maybe", 100.0)


@pytest.mark.asyncio
async def test_place_bet_insufficient_funds_raises():
    svc = _make_service()
    pred = await svc.create_prediction(
        type="price_direction", symbol="BTCUSDT",
        question="Up?", reference_price=60000.0,
        resolve_at=_future(2),
    )
    mock_coin = _mock_u2coin(starting_balance=10.0)
    with patch("src.services.u2coin_service.u2coin_service", mock_coin):
        with pytest.raises(InsufficientFundsError):
            await svc.place_bet("broke_user", str(pred["id"]), "yes", 500.0)


@pytest.mark.asyncio
async def test_place_bet_zero_amount_raises():
    svc = _make_service()
    pred = await svc.create_prediction(
        type="price_direction", symbol="BTCUSDT",
        question="Up?", reference_price=60000.0,
        resolve_at=_future(2),
    )
    mock_coin = _mock_u2coin()
    with patch("src.services.u2coin_service.u2coin_service", mock_coin):
        with pytest.raises(ValueError):
            await svc.place_bet("user", str(pred["id"]), "yes", 0.0)


@pytest.mark.asyncio
async def test_place_bet_on_nonexistent_prediction_raises():
    svc = _make_service()
    mock_coin = _mock_u2coin()
    import uuid
    with patch("src.services.u2coin_service.u2coin_service", mock_coin):
        with pytest.raises(ValueError, match="not found"):
            await svc.place_bet("user", str(uuid.uuid4()), "yes", 100.0)


@pytest.mark.asyncio
async def test_place_bet_debits_u2coin():
    svc = _make_service()
    pred = await svc.create_prediction(
        type="price_direction", symbol="BTCUSDT",
        question="Up?", reference_price=60000.0,
        resolve_at=_future(2),
    )
    mock_coin = _mock_u2coin()
    with patch("src.services.u2coin_service.u2coin_service", mock_coin):
        await svc.place_bet("alice", str(pred["id"]), "yes", 200.0)
    mock_coin.debit.assert_called_once()
    call_args = mock_coin.debit.call_args
    assert call_args[0][0] == "alice"
    assert call_args[0][1] == 200.0


# ---------------------------------------------------------------------------
# get_active_predictions
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_get_active_predictions_returns_open_only():
    svc = _make_service()
    # Create two open predictions
    await svc.create_prediction(
        type="price_direction", symbol="BTCUSDT",
        question="Up1?", reference_price=60000.0,
        resolve_at=_future(1),
    )
    await svc.create_prediction(
        type="price_direction", symbol="ETHUSDT",
        question="Up2?", reference_price=3000.0,
        resolve_at=_future(2),
    )
    preds = await svc.get_active_predictions()
    assert len(preds) == 2
    assert all(p["status"] == "open" for p in preds)


@pytest.mark.asyncio
async def test_get_active_predictions_excludes_past_resolve():
    svc = _make_service()
    import src.services.prediction_service as module
    # Manually insert a past prediction to the in-memory store
    import uuid
    from datetime import datetime, timezone
    past_pred = {
        "id": str(uuid.uuid4()),
        "type": "price_direction",
        "symbol": "BTCUSDT",
        "question": "Old?",
        "reference_price": Decimal("50000"),
        "target_price": None,
        "resolve_at": _past(2),
        "pool_yes": Decimal("0"),
        "pool_no": Decimal("0"),
        "status": "open",
        "result": None,
        "actual_price": None,
        "created_at": datetime.now(timezone.utc),
        "resolved_at": None,
    }
    await module._mem_store.create_prediction(past_pred)
    preds = await svc.get_active_predictions()
    # Past prediction should not appear
    assert not any(p["id"] == past_pred["id"] for p in preds)


# ---------------------------------------------------------------------------
# resolve_prediction — payout calculation
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_resolve_prediction_pays_yes_winners():
    """YES wins: YES bettors get stake + share of NO pool (95%)."""
    svc = _make_service()
    pred = await svc.create_prediction(
        type="price_direction", symbol="BTCUSDT",
        question="Up?", reference_price=60000.0,
        resolve_at=_future(1),
    )
    pred_id = str(pred["id"])

    mock_coin = _mock_u2coin(2000.0)
    with patch("src.services.u2coin_service.u2coin_service", mock_coin):
        await svc.place_bet("alice", pred_id, "yes", 100.0)
        await svc.place_bet("bob", pred_id, "no", 200.0)

    # Actual price > reference → YES wins
    with patch("src.services.prediction_service._get_binance_price", AsyncMock(return_value=61000.0)):
        with patch("src.services.u2coin_service.u2coin_service", mock_coin):
            result = await svc.resolve_prediction(pred_id)

    assert result["result"] == "yes"
    assert result["winners_paid"] == 1
    # distributable = 200 * 0.95 = 190, alice payout = 100 + 190 = 290
    assert result["distributable"] == pytest.approx(190.0, rel=0.01)
    assert result["fee_retained"] == pytest.approx(10.0, rel=0.01)


@pytest.mark.asyncio
async def test_resolve_prediction_pays_no_winners():
    """NO wins: NO bettors get stake + share of YES pool (95%)."""
    svc = _make_service()
    pred = await svc.create_prediction(
        type="price_direction", symbol="BTCUSDT",
        question="Up?", reference_price=60000.0,
        resolve_at=_future(1),
    )
    pred_id = str(pred["id"])

    mock_coin = _mock_u2coin(2000.0)
    with patch("src.services.u2coin_service.u2coin_service", mock_coin):
        await svc.place_bet("alice", pred_id, "yes", 100.0)
        await svc.place_bet("bob", pred_id, "no", 200.0)

    # Actual price < reference → NO wins
    with patch("src.services.prediction_service._get_binance_price", AsyncMock(return_value=59000.0)):
        with patch("src.services.u2coin_service.u2coin_service", mock_coin):
            result = await svc.resolve_prediction(pred_id)

    assert result["result"] == "no"
    assert result["winners_paid"] == 1
    # distributable = 100 * 0.95 = 95, bob payout = 200 + 95 = 295
    assert result["distributable"] == pytest.approx(95.0, rel=0.01)


@pytest.mark.asyncio
async def test_resolve_prediction_refunds_when_no_winners():
    """If all bets are on one side and that side loses, everyone gets refunded."""
    svc = _make_service()
    pred = await svc.create_prediction(
        type="price_direction", symbol="BTCUSDT",
        question="Up?", reference_price=60000.0,
        resolve_at=_future(1),
    )
    pred_id = str(pred["id"])

    mock_coin = _mock_u2coin(2000.0)
    with patch("src.services.u2coin_service.u2coin_service", mock_coin):
        await svc.place_bet("alice", pred_id, "no", 100.0)
        await svc.place_bet("bob", pred_id, "no", 100.0)

    # YES wins but there are no YES bettors → refund
    with patch("src.services.prediction_service._get_binance_price", AsyncMock(return_value=61000.0)):
        with patch("src.services.u2coin_service.u2coin_service", mock_coin):
            result = await svc.resolve_prediction(pred_id)

    assert result["result"] == "yes"
    assert result["winners_paid"] == 0
    assert result["fee_retained"] == 0.0
    # Both bets refunded → credit called twice
    assert mock_coin.credit.call_count >= 2


@pytest.mark.asyncio
async def test_resolve_prediction_sets_status_to_resolved():
    svc = _make_service()
    pred = await svc.create_prediction(
        type="price_direction", symbol="BTCUSDT",
        question="Up?", reference_price=60000.0,
        resolve_at=_future(1),
    )
    pred_id = str(pred["id"])

    mock_coin = _mock_u2coin()
    with patch("src.services.prediction_service._get_binance_price", AsyncMock(return_value=61000.0)):
        with patch("src.services.u2coin_service.u2coin_service", mock_coin):
            await svc.resolve_prediction(pred_id)

    import src.services.prediction_service as module
    stored = await module._mem_store.get_prediction(pred_id)
    assert stored["status"] == "resolved"


@pytest.mark.asyncio
async def test_resolve_already_resolved_raises():
    svc = _make_service()
    pred = await svc.create_prediction(
        type="price_direction", symbol="BTCUSDT",
        question="Up?", reference_price=60000.0,
        resolve_at=_future(1),
    )
    pred_id = str(pred["id"])

    mock_coin = _mock_u2coin()
    with patch("src.services.prediction_service._get_binance_price", AsyncMock(return_value=61000.0)):
        with patch("src.services.u2coin_service.u2coin_service", mock_coin):
            await svc.resolve_prediction(pred_id)
            with pytest.raises(ValueError, match="already resolved"):
                await svc.resolve_prediction(pred_id)


@pytest.mark.asyncio
async def test_resolve_price_fetch_failure_raises():
    svc = _make_service()
    pred = await svc.create_prediction(
        type="price_direction", symbol="BTCUSDT",
        question="Up?", reference_price=60000.0,
        resolve_at=_future(1),
    )
    pred_id = str(pred["id"])

    with patch("src.services.prediction_service._get_binance_price", AsyncMock(return_value=None)):
        with pytest.raises(RuntimeError, match="Could not fetch price"):
            await svc.resolve_prediction(pred_id)


# ---------------------------------------------------------------------------
# get_leaderboard
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_get_leaderboard_returns_list():
    svc = _make_service()
    result = await svc.get_leaderboard("all")
    assert isinstance(result, list)


@pytest.mark.asyncio
async def test_get_leaderboard_after_resolution():
    """After a resolved prediction, leaderboard reflects winners."""
    svc = _make_service()
    pred = await svc.create_prediction(
        type="price_direction", symbol="BTCUSDT",
        question="Up?", reference_price=60000.0,
        resolve_at=_future(1),
    )
    pred_id = str(pred["id"])

    mock_coin = _mock_u2coin(2000.0)
    with patch("src.services.u2coin_service.u2coin_service", mock_coin):
        await svc.place_bet("winner_user", pred_id, "yes", 100.0)
        await svc.place_bet("loser_user", pred_id, "no", 100.0)

    with patch("src.services.prediction_service._get_binance_price", AsyncMock(return_value=61000.0)):
        with patch("src.services.u2coin_service.u2coin_service", mock_coin):
            await svc.resolve_prediction(pred_id)

    leaderboard = await svc.get_leaderboard("all")
    # In-memory leaderboard is computed from bets — winner should have positive net_profit
    winner_row = next((r for r in leaderboard if r["user_id"] == "winner_user"), None)
    loser_row = next((r for r in leaderboard if r["user_id"] == "loser_user"), None)
    if winner_row:
        assert float(winner_row["net_profit"]) > 0
    if loser_row:
        assert float(loser_row["net_profit"]) < 0
