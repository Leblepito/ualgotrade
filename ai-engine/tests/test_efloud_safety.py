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
