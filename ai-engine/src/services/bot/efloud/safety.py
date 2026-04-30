"""efloud 5-layer circuit breaker — DB-persisted kill switch.

Honors CLAUDE.md invariant #1 (kill switch survives restart) by delegating
state persistence to the BreakerStore protocol. Trip reasons:
  1. Daily loss limit hit (BreakerConfig.daily_loss_pct_limit)
  2. Weekly drawdown hit (BreakerConfig.weekly_drawdown_pct_limit)
  3. Consecutive losses threshold
  4. Position notional cap exceeded (per-symbol guard)
  5. Manual operator trip / emergency balance floor

Layered design:
  - CircuitBreaker  — kill switch + DB persistence (raw on/off)
  - evaluate_trip_conditions — pure function evaluating layers 1-3 + emergency
  - evaluate_position_notional — pure function for layer 4 (position guard)
  - BreakerEngine — glue that runs detectors and trips CircuitBreaker

Detector logic ported from efloud-bot/engine/safety/breaker.py.
"""

from __future__ import annotations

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


# ───────────────────────────── 5-layer detector ─────────────────────────────


@dataclass
class BreakerConfig:
    """Knobs for the trip detector. Mirrors efloud-bot/safety/breaker.py."""

    daily_loss_pct_limit: float = 3.0
    weekly_drawdown_pct_limit: float = 8.0
    consecutive_loss_limit: int = 3
    starting_balance: float = 10000.0
    emergency_balance_threshold: float | None = None
    max_position_pct: float = 3.0


@dataclass
class TripDecision:
    """Outcome of a trip evaluation. Pure data — caller decides side effects."""

    should_trip: bool
    reason: TripReason
    detail: str = ""
    daily_loss_pct: float = 0.0
    weekly_drawdown_pct: float = 0.0
    current_balance: float = 0.0
    peak_balance: float = 0.0


def evaluate_trip_conditions(
    *,
    config: BreakerConfig,
    current_balance: float,
    peak_balance: float,
    trades_today: list[dict],
    consecutive_losses: int,
) -> TripDecision:
    """Evaluate layers 0-3 in priority order: emergency → daily → weekly → consecutive.

    Returns the FIRST matching condition (priority cascade); use
    `evaluate_position_notional` for the per-symbol layer.
    """
    # Layer 0: emergency absolute balance floor (highest priority)
    if (
        config.emergency_balance_threshold is not None
        and current_balance < config.emergency_balance_threshold
    ):
        return TripDecision(
            should_trip=True,
            reason="manual",
            detail=(
                f"emergency: balance ${current_balance:.2f} < "
                f"threshold ${config.emergency_balance_threshold:.2f}"
            ),
            current_balance=current_balance,
            peak_balance=peak_balance,
        )

    # Layer 1: daily loss
    daily_pnl = sum(t.get("pnl", 0.0) for t in trades_today)
    daily_pct = (daily_pnl / config.starting_balance) * 100 if config.starting_balance else 0.0
    if daily_pct <= -config.daily_loss_pct_limit:
        return TripDecision(
            should_trip=True,
            reason="daily_loss",
            detail=f"daily {daily_pct:.2f}% exceeds -{config.daily_loss_pct_limit}%",
            daily_loss_pct=daily_pct,
            current_balance=current_balance,
            peak_balance=peak_balance,
        )

    # Layer 2: weekly drawdown
    if peak_balance > 0:
        dd_pct = ((peak_balance - current_balance) / peak_balance) * 100
        if dd_pct >= config.weekly_drawdown_pct_limit:
            return TripDecision(
                should_trip=True,
                reason="weekly_drawdown",
                detail=f"drawdown {dd_pct:.2f}% reached limit {config.weekly_drawdown_pct_limit}%",
                weekly_drawdown_pct=dd_pct,
                current_balance=current_balance,
                peak_balance=peak_balance,
            )
    else:
        dd_pct = 0.0

    # Layer 3: consecutive losses
    if consecutive_losses >= config.consecutive_loss_limit:
        return TripDecision(
            should_trip=True,
            reason="consecutive_losses",
            detail=f"{consecutive_losses} consecutive losses",
            current_balance=current_balance,
            peak_balance=peak_balance,
        )

    return TripDecision(
        should_trip=False,
        reason="none",
        daily_loss_pct=daily_pct,
        weekly_drawdown_pct=dd_pct,
        current_balance=current_balance,
        peak_balance=peak_balance,
    )


def evaluate_position_notional(
    *,
    symbol_notional: float,
    total_balance: float,
    max_position_pct: float,
) -> TripDecision:
    """Layer 4: per-symbol position size cap.

    Defensive: if total_balance ≤ 0 we cannot reason about ratios, so trip.
    """
    if total_balance <= 0:
        return TripDecision(
            should_trip=True,
            reason="position_notional",
            detail="total_balance is zero or negative",
        )
    pct = (symbol_notional / total_balance) * 100
    if pct > max_position_pct:
        return TripDecision(
            should_trip=True,
            reason="position_notional",
            detail=f"position {pct:.2f}% exceeds cap {max_position_pct}%",
        )
    return TripDecision(should_trip=False, reason="none")


# ───────────────────────────── Engine glue ─────────────────────────────


class BreakerEngine:
    """Wires the detector to the persisted CircuitBreaker.

    The engine is stateless beyond its dependencies; the bot's per-cycle
    accounting (current_balance, peak_balance, trades_today, consecutive_losses)
    is passed in by the caller — that data lives in `state.py` / DB, not here.
    """

    def __init__(self, breaker: CircuitBreaker, config: BreakerConfig):
        self.breaker = breaker
        self.config = config

    def evaluate(
        self,
        *,
        current_balance: float,
        peak_balance: float,
        trades_today: list[dict],
        consecutive_losses: int,
    ) -> TripDecision:
        decision = evaluate_trip_conditions(
            config=self.config,
            current_balance=current_balance,
            peak_balance=peak_balance,
            trades_today=trades_today,
            consecutive_losses=consecutive_losses,
        )
        if decision.should_trip and self.breaker.can_open_position():
            self.breaker.trip(reason=decision.reason, detail=decision.detail)
        return decision

    def evaluate_position(
        self,
        *,
        symbol_notional: float,
        total_balance: float,
    ) -> TripDecision:
        decision = evaluate_position_notional(
            symbol_notional=symbol_notional,
            total_balance=total_balance,
            max_position_pct=self.config.max_position_pct,
        )
        if decision.should_trip and self.breaker.can_open_position():
            self.breaker.trip(reason=decision.reason, detail=decision.detail)
        return decision
