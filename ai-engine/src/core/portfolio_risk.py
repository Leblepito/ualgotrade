"""Shared portfolio risk budget between EW-SMC and Hedge bots."""
from __future__ import annotations

from src.indicators.market_regime import RegimeResult


class PortfolioRiskManager:
    """Manages risk allocation across EW-SMC and Hedge bots.

    Rebalances budget based on market regime and enforces circuit breakers
    on drawdown thresholds.
    """

    ALLOCATIONS: dict[str, dict[str, float]] = {
        "TRENDING":   {"ew-smc": 0.75, "hedge": 0.25},
        "RANGING":    {"ew-smc": 0.35, "hedge": 0.65},
        "TRANSITION": {"ew-smc": 0.60, "hedge": 0.40},
    }
    DRAWDOWN_BLOCK = 3.0
    DRAWDOWN_KILL = 5.0

    def __init__(self, total_balance: float):
        self.total_balance = total_balance
        self._alloc = self.ALLOCATIONS["TRANSITION"].copy()
        self._drawdown_pct = 0.0
        self.kill_switch_active = False

    def rebalance(self, regime: RegimeResult):
        """Rebalance allocations based on detected market regime."""
        self._alloc = self.ALLOCATIONS.get(regime.regime, self._alloc).copy()

    def get_budget(self, bot_id: str) -> float:
        """Return the dollar budget allocated to *bot_id*."""
        return self.total_balance * self._alloc.get(bot_id, 0.0)

    def update_drawdown(self, pct: float):
        """Update current drawdown percentage and trigger circuit breakers."""
        self._drawdown_pct = pct
        if pct >= self.DRAWDOWN_KILL:
            self.kill_switch_active = True

    def can_open_position(self, bot_id: str) -> bool:
        """Return whether *bot_id* is allowed to open a new position."""
        if self.kill_switch_active:
            return False
        if self._drawdown_pct >= self.DRAWDOWN_BLOCK:
            return False
        return True

    def update_balance(self, new_balance: float):
        """Update the total portfolio balance (e.g. after PnL changes)."""
        self.total_balance = new_balance
