"""Task 3.4 — EfloudOrchestrator.get_status() returns the enriched dict
produced by build_status_dict (TUZAK 8 fix)."""
import pytest

from src.services.bot.efloud.orchestrator import EfloudOrchestrator
from src.services.bot.efloud.config import EfloudConfig
from src.services.bot.efloud.safety import BreakerState


def test_get_status_returns_compatible_dict_when_idle():
    orch = EfloudOrchestrator(config=EfloudConfig())
    out = orch.get_status()
    for key in (
        "is_running", "strategy", "kill_switch_triggered",
        "signals_generated", "active_trades", "closed_trades",
        "total_pnl", "current_drawdown_pct",
    ):
        assert key in out
    assert out["strategy"] == "efloud"
    assert out["is_running"] is False
    assert out["kill_switch_triggered"] is False
    assert out["signals_generated"] == 0
    assert out["active_trades"] == 0
    assert out["closed_trades"] == 0


def test_get_status_after_breaker_tripped():
    orch = EfloudOrchestrator(config=EfloudConfig())
    orch._last_breaker = BreakerState(tripped=True, reason="daily_loss")
    orch._signal_count = 5
    orch._cycle_count = 12
    out = orch.get_status()
    assert out["kill_switch_triggered"] is True
    assert out["kill_switch_reason"] == "daily_loss"
    assert out["signals_generated"] == 5
    assert out["cycle_count"] == 12


def test_get_status_no_null_for_required_keys():
    """Soak monitor regex asserts these are integers/booleans, not nulls."""
    orch = EfloudOrchestrator(config=EfloudConfig())
    out = orch.get_status()
    REQUIRED_NON_NULL = (
        "is_running", "kill_switch_triggered",
        "signals_generated", "active_trades", "closed_trades",
        "total_pnl", "current_drawdown_pct",
    )
    for k in REQUIRED_NON_NULL:
        assert out[k] is not None, f"{k} is null — TUZAK 8 regression"
