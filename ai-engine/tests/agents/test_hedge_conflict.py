"""Tests for hedge conflict resolution and cooldown tracker."""


def test_priority_order():
    from src.agents.hedge_agent import (
        HedgeSignal,
        resolve_hedge_conflicts,
    )

    signals = [
        HedgeSignal(
            symbol="BTCUSDT",
            action="hedge",
            direction="SHORT",
            reason="funding_drag: +0.1200% rate eroding profit — tighten TP",
            urgency="medium",
            suggested_size_pct=0,
        ),
        HedgeSignal(
            symbol="BTCUSDT",
            action="hedge",
            direction="SHORT",
            reason="wave5_protective: bullish wave 5 complete — reversal risk",
            urgency="high",
            suggested_size_pct=30,
        ),
    ]
    result = resolve_hedge_conflicts(signals)
    assert len(result) == 1
    assert result[0].reason.startswith("wave5_protective")


def test_cooldown_blocks_duplicate():
    from src.agents.hedge_agent import HedgeCooldownTracker

    tracker = HedgeCooldownTracker(cooldown_seconds=60)
    assert tracker.can_trigger("BTCUSDT") is True
    tracker.record("BTCUSDT")
    assert tracker.can_trigger("BTCUSDT") is False


def test_different_symbols_no_cooldown():
    from src.agents.hedge_agent import HedgeCooldownTracker

    tracker = HedgeCooldownTracker(cooldown_seconds=60)
    tracker.record("BTCUSDT")
    assert tracker.can_trigger("ETHUSDT") is True


def test_unknown_priority_gets_99():
    from src.agents.hedge_agent import (
        HedgeSignal,
        resolve_hedge_conflicts,
    )

    signals = [
        HedgeSignal(
            symbol="BTCUSDT",
            action="hedge",
            direction="SHORT",
            reason="unknown_trigger: something happened",
            urgency="medium",
            suggested_size_pct=10,
        ),
        HedgeSignal(
            symbol="BTCUSDT",
            action="hedge",
            direction="SHORT",
            reason="correlation: high correlation detected",
            urgency="medium",
            suggested_size_pct=20,
        ),
    ]
    result = resolve_hedge_conflicts(signals)
    assert len(result) == 1
    assert result[0].reason.startswith("correlation")


def test_empty_signals():
    from src.agents.hedge_agent import resolve_hedge_conflicts

    result = resolve_hedge_conflicts([])
    assert result == []
