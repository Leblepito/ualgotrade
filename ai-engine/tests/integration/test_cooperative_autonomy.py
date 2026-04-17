"""End-to-end integration test for cooperative autonomy between bots."""
import pytest
import asyncio


@pytest.mark.asyncio
async def test_full_event_flow():
    """EW-SMC opens position -> Hedge receives event."""
    from src.core.message_bus import message_bus, TOPIC_POSITION_OPENED, AgentMessage
    received = []

    async def handler(msg):
        received.append(msg)

    message_bus.subscribe(TOPIC_POSITION_OPENED, handler)
    await message_bus.publish(AgentMessage(
        sender="ew-smc",
        topic=TOPIC_POSITION_OPENED,
        payload={
            "symbol": "BTCUSDT", "direction": "LONG",
            "qty": 0.01, "entry": 70000, "sl": 68000, "tp1": 72000, "tp2": 74000,
        },
    ))
    await asyncio.sleep(0.05)
    assert len(received) == 1
    assert received[0].payload["symbol"] == "BTCUSDT"
    message_bus.unsubscribe(TOPIC_POSITION_OPENED, handler)


@pytest.mark.asyncio
async def test_wave_context_event_flow():
    """Wave context published -> subscribers receive it."""
    from src.core.message_bus import message_bus, TOPIC_EW_WAVE_CONTEXT, AgentMessage
    received = []

    async def handler(msg):
        received.append(msg)

    message_bus.subscribe(TOPIC_EW_WAVE_CONTEXT, handler)
    await message_bus.publish(AgentMessage(
        sender="ew-smc",
        topic=TOPIC_EW_WAVE_CONTEXT,
        payload={
            "symbol": "BTCUSDT", "wave_count": 5, "trend": "bullish", "confidence": 0.75,
        },
    ))
    await asyncio.sleep(0.05)
    assert len(received) == 1
    assert received[0].payload["wave_count"] == 5
    message_bus.unsubscribe(TOPIC_EW_WAVE_CONTEXT, handler)


def test_risk_budget_blocks_when_drawdown():
    """Both bots blocked when drawdown exceeds 3%."""
    from src.core.portfolio_risk import PortfolioRiskManager
    rm = PortfolioRiskManager(total_balance=10000)
    rm.update_drawdown(4.0)
    assert rm.can_open_position("ew-smc") is False
    assert rm.can_open_position("hedge") is False


def test_shared_wallet_reflects_updates():
    """Shared wallet reflects latest balance."""
    from src.services.shared_wallet import shared_wallet
    shared_wallet.update(total_balance=15000, available_balance=12000, positions=[])
    snap = shared_wallet.snapshot()
    assert snap["total_balance"] == 15000


def test_market_regime_detection():
    """Market regime returns valid result."""
    from src.indicators.market_regime import detect_regime
    candles = [
        {"open": 100 + i * 3, "high": 103 + i * 3, "low": 99 + i * 3, "close": 102 + i * 3, "volume": 1000}
        for i in range(30)
    ]
    result = detect_regime(candles)
    assert result.regime in ("TRENDING", "RANGING", "TRANSITION")
    assert 0.0 <= result.position_scale <= 1.0


def test_setup_grading():
    """Setup grading classifies correctly."""
    from src.services.bot.scanner import classify_setup_grade
    assert classify_setup_grade(0.85).label == "A+"
    assert classify_setup_grade(0.45).should_trade is False


def test_wave_quality_bonus():
    """Wave quality bonuses stack."""
    from src.indicators.elliott_wave import calculate_wave_quality_bonus
    bonus = calculate_wave_quality_bonus(0.55, 3.0, True, True)
    assert abs(bonus - 0.40) < 0.01


def test_range_confluence_bonus():
    """Range confluence bonus works."""
    from src.indicators.elliott_smc_setup import apply_range_confluence_bonus
    bonus = apply_range_confluence_bonus(68200, "LONG", 68000, 72000, 2)
    assert bonus > 0


def test_hedge_conflict_resolution():
    """Higher priority signal wins."""
    from src.agents.hedge_agent import resolve_hedge_conflicts, HedgeSignal
    signals = [
        HedgeSignal(
            symbol="BTC", action="hedge", direction="SHORT",
            reason="wave5_protective:test", urgency="high", suggested_size_pct=30,
        ),
        HedgeSignal(
            symbol="BTC", action="tighten", direction="LONG",
            reason="funding_drag:test", urgency="medium", suggested_size_pct=0,
        ),
    ]
    result = resolve_hedge_conflicts(signals)
    assert len(result) == 1
    assert "wave5" in result[0].reason


def test_combined_backtest_module_exists():
    """Combined backtest module is importable and has required functions."""
    from src.services.combined_backtest import simulate_ew_smc_trades
    assert callable(simulate_ew_smc_trades)
