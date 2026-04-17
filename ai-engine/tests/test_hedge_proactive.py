"""Tests for proactive hedge triggers — wave5 context & funding TP tightening."""

import pytest


@pytest.mark.asyncio
async def test_wave5_triggers_protective_short():
    """Wave 5 + LONG position → hedge signal with reduce_pct=30."""
    from src.agents.hedge_agent import HedgeAgent, HedgeSignal

    agent = HedgeAgent()
    wallet = {
        "positions": [
            {"symbol": "BTCUSDT", "side": "LONG", "unrealized_pnl": 10,
             "entry_price": 100, "position_amt": 1, "leverage": 1},
        ],
        "total_wallet_balance": 1000,
        "available_balance": 900,
    }
    funding = {"BTCUSDT": {"rate_pct": 0.01}}  # low funding, no existing trigger
    wave_context = {
        "BTCUSDT": {"wave_count": 5, "direction": "bullish", "confidence": 0.75},
    }

    signals = await agent.analyze_positions(
        active_trades=[], wallet_cache=wallet, funding_rates=funding,
        wave_context=wave_context,
    )

    wave_signals = [s for s in signals if s.reason.startswith("wave5_protective:")]
    assert len(wave_signals) == 1
    sig = wave_signals[0]
    assert sig.action == "hedge"
    assert sig.urgency == "high"
    assert sig.reduce_pct == 30
    assert sig.symbol == "BTCUSDT"


@pytest.mark.asyncio
async def test_no_wave_context_fallback():
    """wave_context=None → no wave signals emitted."""
    from src.agents.hedge_agent import HedgeAgent

    agent = HedgeAgent()
    wallet = {
        "positions": [
            {"symbol": "BTCUSDT", "side": "LONG", "unrealized_pnl": 0,
             "entry_price": 100, "position_amt": 1, "leverage": 1},
        ],
        "total_wallet_balance": 1000,
        "available_balance": 1000,
    }
    funding = {"BTCUSDT": {"rate_pct": 0.01}}

    signals = await agent.analyze_positions(
        active_trades=[], wallet_cache=wallet, funding_rates=funding,
        wave_context=None,
    )

    wave_signals = [s for s in signals if s.reason.startswith("wave5_protective:")]
    assert len(wave_signals) == 0


@pytest.mark.asyncio
async def test_funding_rate_tightens_tp():
    """Funding 0.04 + LONG → tighten signal with funding_drag: reason."""
    from src.agents.hedge_agent import HedgeAgent

    agent = HedgeAgent()
    wallet = {
        "positions": [
            {"symbol": "ETHUSDT", "side": "LONG", "unrealized_pnl": 5,
             "entry_price": 200, "position_amt": 1, "leverage": 1},
        ],
        "total_wallet_balance": 1000,
        "available_balance": 950,
    }
    funding = {"ETHUSDT": {"rate_pct": 0.04}}

    signals = await agent.analyze_positions(
        active_trades=[], wallet_cache=wallet, funding_rates=funding,
    )

    tighten_signals = [s for s in signals if s.reason.startswith("funding_drag:")]
    assert len(tighten_signals) == 1
    sig = tighten_signals[0]
    assert sig.action == "tighten"
    assert sig.urgency == "medium"


@pytest.mark.asyncio
async def test_wave5_low_confidence_no_trigger():
    """Wave 5 but confidence 0.40 → no trigger (below 0.60 threshold)."""
    from src.agents.hedge_agent import HedgeAgent

    agent = HedgeAgent()
    wallet = {
        "positions": [
            {"symbol": "BTCUSDT", "side": "LONG", "unrealized_pnl": 10,
             "entry_price": 100, "position_amt": 1, "leverage": 1},
        ],
        "total_wallet_balance": 1000,
        "available_balance": 900,
    }
    funding = {"BTCUSDT": {"rate_pct": 0.01}}
    wave_context = {
        "BTCUSDT": {"wave_count": 5, "direction": "bullish", "confidence": 0.40},
    }

    signals = await agent.analyze_positions(
        active_trades=[], wallet_cache=wallet, funding_rates=funding,
        wave_context=wave_context,
    )

    wave_signals = [s for s in signals if s.reason.startswith("wave5_protective:")]
    assert len(wave_signals) == 0


@pytest.mark.asyncio
async def test_wave5_bearish_short():
    """Wave 5 bearish + SHORT → hedge signal."""
    from src.agents.hedge_agent import HedgeAgent

    agent = HedgeAgent()
    wallet = {
        "positions": [
            {"symbol": "SOLUSDT", "side": "SHORT", "unrealized_pnl": 8,
             "entry_price": 50, "position_amt": 2, "leverage": 1},
        ],
        "total_wallet_balance": 1000,
        "available_balance": 900,
    }
    funding = {"SOLUSDT": {"rate_pct": -0.01}}
    wave_context = {
        "SOLUSDT": {"wave_count": 5, "direction": "bearish", "confidence": 0.70},
    }

    signals = await agent.analyze_positions(
        active_trades=[], wallet_cache=wallet, funding_rates=funding,
        wave_context=wave_context,
    )

    wave_signals = [s for s in signals if s.reason.startswith("wave5_protective:")]
    assert len(wave_signals) == 1
    sig = wave_signals[0]
    assert sig.action == "hedge"
    assert sig.urgency == "high"
    assert sig.reduce_pct == 30
    assert sig.symbol == "SOLUSDT"
