"""Contract tests for efloud CircuitBreaker.

Pins kill-switch invariants (CLAUDE.md #1: survives restart via store);
the full 5-layer trip detector ports in a follow-up.
"""


class _MemStore:
    """In-memory BreakerStore for tests (real impl is DB-backed)."""

    def __init__(self):
        from src.services.bot.efloud.safety import BreakerState
        self._state = BreakerState()

    def load(self):
        return self._state

    def save(self, state):
        self._state = state


class TestCircuitBreakerLifecycle:
    def test_starts_untripped(self):
        from src.services.bot.efloud.safety import CircuitBreaker

        cb = CircuitBreaker(_MemStore())
        assert cb.can_open_position() is True
        assert cb.state().tripped is False
        assert cb.state().reason == "none"

    def test_trip_blocks_new_positions(self):
        from src.services.bot.efloud.safety import CircuitBreaker

        cb = CircuitBreaker(_MemStore())
        cb.trip(reason="daily_loss", detail="-3.2% today")
        assert cb.can_open_position() is False
        assert cb.state().reason == "daily_loss"

    def test_reset_clears_trip(self):
        from src.services.bot.efloud.safety import CircuitBreaker

        cb = CircuitBreaker(_MemStore())
        cb.trip(reason="manual")
        assert cb.can_open_position() is False
        cb.reset()
        assert cb.can_open_position() is True
        assert cb.state().reason == "none"


class TestKillSwitchPersistence:
    def test_state_survives_new_breaker_instance(self):
        """Invariant #1: breaker state must persist across restarts.

        Two CircuitBreaker instances sharing the same store simulate the
        process-restart scenario.
        """
        from src.services.bot.efloud.safety import CircuitBreaker

        store = _MemStore()
        cb1 = CircuitBreaker(store)
        cb1.trip(reason="weekly_drawdown")

        # Process restart — new CircuitBreaker, same store
        cb2 = CircuitBreaker(store)
        assert cb2.state().tripped is True
        assert cb2.state().reason == "weekly_drawdown"
        assert cb2.can_open_position() is False


class TestTripDetector:
    """5-layer trip evaluator — pure function, no persistence side effects."""

    def test_no_conditions_met_returns_no_trip(self):
        from src.services.bot.efloud.safety import (
            BreakerConfig, evaluate_trip_conditions,
        )

        cfg = BreakerConfig()
        decision = evaluate_trip_conditions(
            config=cfg,
            current_balance=10000.0,
            peak_balance=10000.0,
            trades_today=[],
            consecutive_losses=0,
        )
        assert decision.should_trip is False
        assert decision.reason == "none"

    def test_daily_loss_limit_trips(self):
        """Daily loss exceeding daily_loss_limit_pct triggers daily_loss trip."""
        from src.services.bot.efloud.safety import (
            BreakerConfig, evaluate_trip_conditions,
        )

        cfg = BreakerConfig(daily_loss_pct_limit=3.0, starting_balance=10000.0)
        # Trades today: -$350 cumulative = -3.5% > -3.0% limit
        trades = [
            {"pnl": -150.0},
            {"pnl": -200.0},
        ]
        decision = evaluate_trip_conditions(
            config=cfg,
            current_balance=9650.0,
            peak_balance=10000.0,
            trades_today=trades,
            consecutive_losses=0,
        )
        assert decision.should_trip is True
        assert decision.reason == "daily_loss"
        assert "-3.5" in decision.detail or "-3.50" in decision.detail

    def test_weekly_drawdown_trips(self):
        """Drawdown from peak exceeding weekly_dd_limit triggers weekly_drawdown."""
        from src.services.bot.efloud.safety import (
            BreakerConfig, evaluate_trip_conditions,
        )

        cfg = BreakerConfig(weekly_drawdown_pct_limit=8.0)
        # Peak 10k, current 9.1k → 9% drawdown > 8% limit
        decision = evaluate_trip_conditions(
            config=cfg,
            current_balance=9100.0,
            peak_balance=10000.0,
            trades_today=[],
            consecutive_losses=0,
        )
        assert decision.should_trip is True
        assert decision.reason == "weekly_drawdown"

    def test_consecutive_losses_trips(self):
        from src.services.bot.efloud.safety import (
            BreakerConfig, evaluate_trip_conditions,
        )

        cfg = BreakerConfig(consecutive_loss_limit=3)
        decision = evaluate_trip_conditions(
            config=cfg,
            current_balance=10000.0,
            peak_balance=10000.0,
            trades_today=[],
            consecutive_losses=3,
        )
        assert decision.should_trip is True
        assert decision.reason == "consecutive_losses"

    def test_emergency_balance_trips_with_manual_reason(self):
        """Absolute USDT floor → manual trip with emergency detail."""
        from src.services.bot.efloud.safety import (
            BreakerConfig, evaluate_trip_conditions,
        )

        cfg = BreakerConfig(emergency_balance_threshold=5000.0)
        decision = evaluate_trip_conditions(
            config=cfg,
            current_balance=4500.0,
            peak_balance=10000.0,
            trades_today=[],
            consecutive_losses=0,
        )
        assert decision.should_trip is True
        assert decision.reason == "manual"
        assert "emergency" in decision.detail.lower()

    def test_emergency_takes_priority_over_other_layers(self):
        """When emergency AND daily_loss both fire, emergency wins."""
        from src.services.bot.efloud.safety import (
            BreakerConfig, evaluate_trip_conditions,
        )

        cfg = BreakerConfig(
            daily_loss_pct_limit=3.0,
            emergency_balance_threshold=5000.0,
            starting_balance=10000.0,
        )
        decision = evaluate_trip_conditions(
            config=cfg,
            current_balance=4500.0,
            peak_balance=10000.0,
            trades_today=[{"pnl": -1000.0}],  # also -10% daily
            consecutive_losses=5,  # also consecutive trip
            )
        assert decision.reason == "manual"  # emergency takes priority


class TestPositionNotionalGuard:
    def test_under_cap_returns_no_trip(self):
        from src.services.bot.efloud.safety import evaluate_position_notional

        decision = evaluate_position_notional(
            symbol_notional=200.0,
            total_balance=10000.0,
            max_position_pct=3.0,
        )
        assert decision.should_trip is False

    def test_over_cap_trips_with_position_notional(self):
        from src.services.bot.efloud.safety import evaluate_position_notional

        decision = evaluate_position_notional(
            symbol_notional=400.0,  # 4% of 10k > 3% cap
            total_balance=10000.0,
            max_position_pct=3.0,
        )
        assert decision.should_trip is True
        assert decision.reason == "position_notional"

    def test_zero_balance_trips_defensively(self):
        from src.services.bot.efloud.safety import evaluate_position_notional

        decision = evaluate_position_notional(
            symbol_notional=100.0,
            total_balance=0.0,
            max_position_pct=3.0,
        )
        assert decision.should_trip is True


class TestBreakerEngineIntegration:
    """Glue: detector + CircuitBreaker (DB-persisted)."""

    def test_engine_trips_breaker_on_daily_loss(self):
        from src.services.bot.efloud.safety import (
            BreakerConfig, BreakerEngine, CircuitBreaker,
        )

        cb = CircuitBreaker(_MemStore())
        engine = BreakerEngine(
            breaker=cb,
            config=BreakerConfig(daily_loss_pct_limit=3.0, starting_balance=10000.0),
        )
        assert cb.can_open_position() is True

        # Simulate -3.5% daily loss
        engine.evaluate(
            current_balance=9650.0,
            peak_balance=10000.0,
            trades_today=[{"pnl": -350.0}],
            consecutive_losses=0,
        )
        assert cb.can_open_position() is False
        assert cb.state().reason == "daily_loss"

    def test_engine_no_op_when_no_condition_fires(self):
        from src.services.bot.efloud.safety import (
            BreakerConfig, BreakerEngine, CircuitBreaker,
        )

        cb = CircuitBreaker(_MemStore())
        engine = BreakerEngine(breaker=cb, config=BreakerConfig())
        engine.evaluate(
            current_balance=10000.0,
            peak_balance=10000.0,
            trades_today=[],
            consecutive_losses=0,
        )
        assert cb.can_open_position() is True
        assert cb.state().reason == "none"
