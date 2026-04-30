"""efloud 5-layer circuit breaker — DB-persisted kill switch.

Honors CLAUDE.md invariant #1 (kill switch survives restart) by delegating
state persistence to the BreakerStore protocol. Reasons that can trip:
1. Daily loss limit hit (config.daily_loss_limit_pct)
2. Weekly drawdown hit (config.weekly_drawdown_limit_pct)
3. Consecutive losses threshold
4. Position notional cap exceeded
5. Manual operator trip

Skeleton interface; the full breaker engine is ported from
efloud-bot/safety/circuit_breaker.py in a follow-up commit.
"""

from dataclasses import dataclass, field
from typing import Literal, Protocol

TripReason = Literal[
    "daily_loss",
    "weekly_drawdown",
    "consecutive_losses",
    "position_notional",
    "manual",
    "none",
]


@dataclass
class BreakerState:
    tripped: bool = False
    reason: TripReason = "none"
    consecutive_losses: int = 0
    peak_balance: float = 0.0
    current_balance: float = 0.0
    daily_loss_pct: float = 0.0
    weekly_drawdown_pct: float = 0.0
    detail: str = ""
    history: list[dict] = field(default_factory=list)


class BreakerStore(Protocol):
    """Persistence surface — DB-backed in production, in-memory in tests."""

    def load(self) -> BreakerState: ...
    def save(self, state: BreakerState) -> None: ...


class CircuitBreaker:
    """5-layer breaker; refuses new entries when tripped."""

    def __init__(self, store: BreakerStore):
        self._store = store

    def state(self) -> BreakerState:
        return self._store.load()

    def can_open_position(self) -> bool:
        return not self._store.load().tripped

    def trip(self, reason: TripReason, detail: str = "") -> BreakerState:
        state = self._store.load()
        state.tripped = True
        state.reason = reason
        state.detail = detail
        self._store.save(state)
        return state

    def reset(self) -> BreakerState:
        """Operator-only reset; clears trip state. Honors invariant #1
        (DB-persisted) — the store decides durability."""
        state = self._store.load()
        state.tripped = False
        state.reason = "none"
        state.detail = ""
        self._store.save(state)
        return state
