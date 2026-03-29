"""Tests for Copy-Trade Signal Pipeline — leader analysis and signal generation."""

import pytest
from unittest.mock import patch

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

VALID_LEADER_TRADE = {
    "symbol": "BTCUSDT",
    "side": "LONG",
    "entry_price": 50000.0,
    "stop_loss": 49000.0,
    "take_profit": 52000.0,
    "quantity": 0.1,
    "current_price": 50100.0,  # within 0.5% slippage tolerance
}


# ---------------------------------------------------------------------------
# 1. analyze_leader — in-memory fallback returns mock analysis
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_analyze_leader(test_client):
    """POST /copy-trade/analyze-leader/{user_id} returns mock analysis when db is in-memory."""
    with patch("src.services.copy_trade_service.db_pool") as mock:
        mock.is_in_memory = True
        resp = await test_client.post("/copy-trade/analyze-leader/user123?lookback_days=90")
    assert resp.status_code == 200
    data = resp.json()
    assert data["user_id"] == "user123"
    assert data["total_trades"] == 50
    assert data["analysis_period_days"] == 90
    assert "analyzed_at" in data


# ---------------------------------------------------------------------------
# 2. risk_score is within 1-10
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_analyze_leader_risk_score_bounds(test_client):
    """risk_score must be in [1, 10]."""
    resp = await test_client.post("/copy-trade/analyze-leader/user456?lookback_days=30")
    assert resp.status_code == 200
    data = resp.json()
    assert 1 <= data["risk_score"] <= 10


# ---------------------------------------------------------------------------
# 3. grade is a valid letter grade
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_analyze_leader_grade_valid(test_client):
    """grade must be one of A, B, C, D, F."""
    resp = await test_client.post("/copy-trade/analyze-leader/user789?lookback_days=90")
    assert resp.status_code == 200
    data = resp.json()
    assert data["grade"] in ("A", "B", "C", "D", "F")


# ---------------------------------------------------------------------------
# 4. generate_copy_signal — valid trade is approved
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_generate_signal_approved(test_client):
    """Valid leader trade within slippage tolerance should return approved=True."""
    resp = await test_client.post(
        "/copy-trade/generate-signal",
        json={
            "leader_trade": VALID_LEADER_TRADE,
            "follower_balance": 10000.0,
            "risk_multiplier": 1.0,
            "slippage_tolerance": 0.005,
            "max_risk_pct": 0.02,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["approved"] is True
    assert data["symbol"] == "BTCUSDT"
    assert data["side"] == "LONG"
    assert data["quantity"] > 0
    assert data["stop_loss"] < data["entry_price"]  # SL below entry for LONG
    assert data["take_profit"] > data["entry_price"]  # TP above entry for LONG


# ---------------------------------------------------------------------------
# 5. SL/TP ratio preservation
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_sl_tp_ratio_preserved(test_client):
    """Follower SL/TP ratios (distance %) must match leader ratios."""
    leader = {
        "symbol": "ETHUSDT",
        "side": "LONG",
        "entry_price": 3000.0,
        "stop_loss": 2850.0,      # 5% SL
        "take_profit": 3300.0,    # 10% TP → RR = 2.0
        "quantity": 1.0,
        "current_price": 3000.0,  # exact entry, no slippage
    }
    resp = await test_client.post(
        "/copy-trade/generate-signal",
        json={
            "leader_trade": leader,
            "follower_balance": 10000.0,
            "risk_multiplier": 1.0,
            "slippage_tolerance": 0.01,
            "max_risk_pct": 0.02,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["approved"] is True
    # Risk reward should be ~2.0 (10% / 5%)
    assert abs(data["risk_reward"] - 2.0) < 0.1
    # SL distance ~5%, TP distance ~10%
    assert abs(data["sl_distance_pct"] - 5.0) < 0.1
    assert abs(data["tp_distance_pct"] - 10.0) < 0.1


# ---------------------------------------------------------------------------
# 6. Max 2% risk cap enforced
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_max_risk_cap_enforced(test_client):
    """risk_pct in response must never exceed 2.0% regardless of max_risk_pct input."""
    resp = await test_client.post(
        "/copy-trade/generate-signal",
        json={
            "leader_trade": VALID_LEADER_TRADE,
            "follower_balance": 10000.0,
            "risk_multiplier": 1.0,
            "slippage_tolerance": 0.005,
            "max_risk_pct": 0.02,  # max allowed by Pydantic Field is 0.02
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["approved"] is True
    assert data["risk_pct"] <= 2.0


@pytest.mark.asyncio
async def test_max_risk_pct_field_cap(test_client):
    """max_risk_pct > 0.02 must be rejected by Pydantic validation."""
    resp = await test_client.post(
        "/copy-trade/generate-signal",
        json={
            "leader_trade": VALID_LEADER_TRADE,
            "follower_balance": 10000.0,
            "risk_multiplier": 1.0,
            "slippage_tolerance": 0.005,
            "max_risk_pct": 0.05,  # exceeds 0.02 — should fail validation
        },
    )
    assert resp.status_code == 422  # Pydantic Field(le=0.02) rejects this


# ---------------------------------------------------------------------------
# 7. Slippage rejection
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_slippage_rejection(test_client):
    """current_price far from entry_price should return approved=False."""
    slippage_trade = {
        "symbol": "BTCUSDT",
        "side": "LONG",
        "entry_price": 50000.0,
        "stop_loss": 49000.0,
        "take_profit": 52000.0,
        "quantity": 0.1,
        "current_price": 51500.0,  # 3% deviation — exceeds 0.5% tolerance
    }
    resp = await test_client.post(
        "/copy-trade/generate-signal",
        json={
            "leader_trade": slippage_trade,
            "follower_balance": 10000.0,
            "risk_multiplier": 1.0,
            "slippage_tolerance": 0.005,
            "max_risk_pct": 0.02,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["approved"] is False
    assert "slippage" in data["reason"].lower() or "price" in data["reason"].lower()
    assert data["current_price"] == 51500.0
    assert data["leader_entry"] == 50000.0


# ---------------------------------------------------------------------------
# 8. Invalid leader data rejection
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_invalid_leader_data_no_symbol(test_client):
    """Missing symbol should return approved=False."""
    resp = await test_client.post(
        "/copy-trade/generate-signal",
        json={
            "leader_trade": {
                "symbol": "",
                "side": "LONG",
                "entry_price": 50000.0,
                "stop_loss": 49000.0,
                "take_profit": 52000.0,
                "quantity": 0.1,
            },
            "follower_balance": 10000.0,
            "risk_multiplier": 1.0,
            "slippage_tolerance": 0.005,
            "max_risk_pct": 0.02,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["approved"] is False
    assert "Invalid" in data["reason"]


@pytest.mark.asyncio
async def test_invalid_leader_data_zero_entry(test_client):
    """Zero entry_price should return approved=False."""
    resp = await test_client.post(
        "/copy-trade/generate-signal",
        json={
            "leader_trade": {
                "symbol": "BTCUSDT",
                "side": "LONG",
                "entry_price": 0.0,
                "stop_loss": 49000.0,
                "take_profit": 52000.0,
                "quantity": 0.1,
            },
            "follower_balance": 10000.0,
            "risk_multiplier": 1.0,
            "slippage_tolerance": 0.005,
            "max_risk_pct": 0.02,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["approved"] is False


@pytest.mark.asyncio
async def test_invalid_leader_data_no_stop_loss(test_client):
    """Missing stop_loss (0) should return approved=False."""
    resp = await test_client.post(
        "/copy-trade/generate-signal",
        json={
            "leader_trade": {
                "symbol": "BTCUSDT",
                "side": "LONG",
                "entry_price": 50000.0,
                "stop_loss": 0.0,
                "take_profit": 52000.0,
                "quantity": 0.1,
            },
            "follower_balance": 10000.0,
            "risk_multiplier": 1.0,
            "slippage_tolerance": 0.005,
            "max_risk_pct": 0.02,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["approved"] is False


# ---------------------------------------------------------------------------
# 9. risk_multiplier bounds — Pydantic field validation
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_risk_multiplier_too_low(test_client):
    """risk_multiplier < 0.1 should be rejected by Pydantic (422)."""
    resp = await test_client.post(
        "/copy-trade/generate-signal",
        json={
            "leader_trade": VALID_LEADER_TRADE,
            "follower_balance": 10000.0,
            "risk_multiplier": 0.05,  # below ge=0.1
            "slippage_tolerance": 0.005,
            "max_risk_pct": 0.02,
        },
    )
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_risk_multiplier_too_high(test_client):
    """risk_multiplier > 3.0 should be rejected by Pydantic (422)."""
    resp = await test_client.post(
        "/copy-trade/generate-signal",
        json={
            "leader_trade": VALID_LEADER_TRADE,
            "follower_balance": 10000.0,
            "risk_multiplier": 5.0,  # above le=3.0
            "slippage_tolerance": 0.005,
            "max_risk_pct": 0.02,
        },
    )
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_risk_multiplier_boundary_valid(test_client):
    """risk_multiplier at exactly 0.1 and 3.0 should be accepted."""
    for multiplier in (0.1, 3.0):
        resp = await test_client.post(
            "/copy-trade/generate-signal",
            json={
                "leader_trade": VALID_LEADER_TRADE,
                "follower_balance": 10000.0,
                "risk_multiplier": multiplier,
                "slippage_tolerance": 0.005,
                "max_risk_pct": 0.02,
            },
        )
        assert resp.status_code == 200, f"Expected 200 for risk_multiplier={multiplier}"
        data = resp.json()
        assert data["approved"] is True


# ---------------------------------------------------------------------------
# 10. Max 25% balance cap on quantity
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_max_25_percent_balance_cap(test_client):
    """Quantity must not exceed 25% of follower balance / current_price."""
    # Use a very high risk_multiplier to trigger the cap
    resp = await test_client.post(
        "/copy-trade/generate-signal",
        json={
            "leader_trade": VALID_LEADER_TRADE,
            "follower_balance": 10000.0,
            "risk_multiplier": 3.0,  # maximum multiplier to push quantity high
            "slippage_tolerance": 0.005,
            "max_risk_pct": 0.02,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["approved"] is True

    # Max quantity = 25% of balance / current_price
    current_price = data["entry_price"]
    max_allowed_qty = (10000.0 * 0.25) / current_price
    assert data["quantity"] <= max_allowed_qty + 1e-8  # tolerance for float rounding


@pytest.mark.asyncio
async def test_quantity_cap_large_balance(test_client):
    """With large balance, cap still applies — quantity <= 25% balance / price."""
    resp = await test_client.post(
        "/copy-trade/generate-signal",
        json={
            "leader_trade": VALID_LEADER_TRADE,
            "follower_balance": 1_000_000.0,
            "risk_multiplier": 3.0,
            "slippage_tolerance": 0.005,
            "max_risk_pct": 0.02,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["approved"] is True

    current_price = data["entry_price"]
    max_allowed_qty = (1_000_000.0 * 0.25) / current_price
    assert data["quantity"] <= max_allowed_qty + 1e-8


# ---------------------------------------------------------------------------
# Additional: lookback_days bounds validation
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_analyze_leader_lookback_min(test_client):
    """lookback_days < 7 should return 422."""
    resp = await test_client.post("/copy-trade/analyze-leader/user123?lookback_days=3")
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_analyze_leader_lookback_max(test_client):
    """lookback_days > 365 should return 422."""
    resp = await test_client.post("/copy-trade/analyze-leader/user123?lookback_days=400")
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_analyze_leader_lookback_custom(test_client):
    """Custom lookback_days within bounds should be reflected in response."""
    with patch("src.services.copy_trade_service.db_pool") as mock:
        mock.is_in_memory = True
        resp = await test_client.post("/copy-trade/analyze-leader/userX?lookback_days=180")
    assert resp.status_code == 200
    data = resp.json()
    assert data["analysis_period_days"] == 180


# ---------------------------------------------------------------------------
# Additional: SHORT side signal
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_generate_signal_short_side(test_client):
    """SHORT trade: SL should be above entry, TP below entry."""
    short_trade = {
        "symbol": "BTCUSDT",
        "side": "SHORT",
        "entry_price": 50000.0,
        "stop_loss": 51000.0,   # SL above entry for SHORT
        "take_profit": 48000.0,  # TP below entry for SHORT
        "quantity": 0.1,
        "current_price": 50000.0,
    }
    resp = await test_client.post(
        "/copy-trade/generate-signal",
        json={
            "leader_trade": short_trade,
            "follower_balance": 10000.0,
            "risk_multiplier": 1.0,
            "slippage_tolerance": 0.005,
            "max_risk_pct": 0.02,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["approved"] is True
    assert data["side"] == "SHORT"
    assert data["stop_loss"] > data["entry_price"]   # SL above entry for SHORT
    assert data["take_profit"] < data["entry_price"]  # TP below entry for SHORT


# ---------------------------------------------------------------------------
# Additional: response structure completeness
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_generate_signal_response_structure(test_client):
    """Approved signal must contain all required fields."""
    resp = await test_client.post(
        "/copy-trade/generate-signal",
        json={
            "leader_trade": VALID_LEADER_TRADE,
            "follower_balance": 10000.0,
            "risk_multiplier": 1.0,
            "slippage_tolerance": 0.005,
            "max_risk_pct": 0.02,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    required_fields = (
        "approved", "symbol", "side", "entry_price", "stop_loss", "take_profit",
        "quantity", "risk_amount", "risk_pct", "risk_reward", "sl_distance_pct",
        "tp_distance_pct", "risk_multiplier", "slippage_check", "leader",
    )
    for field in required_fields:
        assert field in data, f"Missing field: {field}"

    assert isinstance(data["slippage_check"], dict)
    assert data["slippage_check"]["passed"] is True
    assert isinstance(data["leader"], dict)
