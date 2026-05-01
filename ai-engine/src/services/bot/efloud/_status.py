"""Pure mapper: efloud runtime state → BotOrchestrator-compatible status dict.

The dict shape MUST match the keys produced by
`src.services.bot.orchestrator_core.BotOrchestrator.get_status()` so the
existing /bot/status route, soak monitors, and frontend can consume both
strategies without conditional branches.

This is intentionally a pure function — no I/O, no globals — so it is
trivially testable and reused by `EfloudOrchestrator.get_status()`.
"""
from __future__ import annotations

from typing import Any

from .config import EfloudConfig
from .lifecycle import LivePosition
from .safety import BreakerState


def _drawdown_pct(breaker: BreakerState) -> float:
    """current_drawdown_pct as a positive percentage (matches EW+SMC)."""
    if breaker.peak_balance <= 0 or breaker.current_balance <= 0:
        return 0.0
    delta = breaker.peak_balance - breaker.current_balance
    if delta <= 0:
        return 0.0
    return round(delta / breaker.peak_balance * 100.0, 4)


def build_status_dict(
    *,
    config: EfloudConfig,
    is_running: bool,
    cycle_count: int,
    signal_count: int,
    position_count: int,
    breaker: BreakerState,
    positions: list[LivePosition],
) -> dict[str, Any]:
    """Map efloud runtime state to a BotOrchestrator-compatible dict.

    Every key the soak monitor + frontend depend on MUST be populated as
    a non-null value. None is acceptable only where the underlying field
    is unset (e.g. `kill_switch_activated_at` when breaker.tripped=False
    — BreakerState has no timestamp field).
    """
    open_positions = [p for p in positions if p.is_open]
    closed_positions = [p for p in positions if not p.is_open]
    realized = sum(p.realized_pnl for p in positions)
    win_count = sum(1 for p in closed_positions if p.realized_pnl > 0)
    loss_count = sum(1 for p in closed_positions if p.realized_pnl <= 0)
    total = win_count + loss_count

    return {
        # Identity
        "strategy": "efloud",
        "mode": "live",
        "is_running": is_running,

        # Lifecycle counters
        "cycle_count": cycle_count,
        "signals_generated": signal_count,
        "active_trades": len(open_positions),
        "closed_trades": len(closed_positions),

        # PnL + scoring
        "total_pnl": round(realized, 4),
        "win_count": win_count,
        "loss_count": loss_count,
        "win_rate": round(win_count / max(1, total) * 100.0, 1),

        # Kill switch / breaker
        "kill_switch_triggered": bool(breaker.tripped),
        "kill_switch_reason": breaker.reason if breaker.tripped else None,
        "kill_switch_activated_at": None,  # BreakerState has no timestamp
        "current_drawdown_pct": _drawdown_pct(breaker),
        "consecutive_losses": int(breaker.consecutive_losses),
        "daily_loss_pct": round(breaker.daily_loss_pct, 4),
        "weekly_drawdown_pct": round(breaker.weekly_drawdown_pct, 4),

        # Config snapshot (panel + soak monitor read these)
        "is_testnet": bool(config.testnet),
        "symbols": list(config.symbols),
        "min_confluence": config.min_confluence,
        "min_rr": config.min_rr,
        "risk_per_trade_pct": config.risk_per_trade_pct,
        "daily_loss_limit_pct": config.daily_loss_limit_pct,
        "weekly_drawdown_limit_pct": config.weekly_drawdown_limit_pct,
        "max_position_notional_pct": config.max_position_notional_pct,
    }
