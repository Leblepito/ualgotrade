"""Task 3.3 — pure status mapper from efloud runtime state to a
BotOrchestrator-compatible dict (TUZAK 8 fix prep)."""
import pytest

from src.services.bot.efloud._status import build_status_dict
from src.services.bot.efloud.config import EfloudConfig
from src.services.bot.efloud.safety import BreakerState
from src.services.bot.efloud.lifecycle import LivePosition, Entry, Exit


def test_build_status_dict_empty_runtime():
    cfg = EfloudConfig()
    out = build_status_dict(
        config=cfg, is_running=False,
        cycle_count=0, signal_count=0, position_count=0,
        breaker=BreakerState(),
        positions=[],
    )

    for key in (
        "is_running", "strategy", "mode", "kill_switch_triggered",
        "signals_generated", "active_trades", "closed_trades",
        "total_pnl", "current_drawdown_pct", "win_count", "loss_count",
        "win_rate", "is_testnet", "symbols", "min_confluence", "min_rr",
    ):
        assert key in out, f"missing key: {key}"

    assert out["strategy"] == "efloud"
    assert out["mode"] == "live"
    assert out["is_running"] is False
    assert out["kill_switch_triggered"] is False
    assert out["signals_generated"] == 0
    assert out["active_trades"] == 0
    assert out["closed_trades"] == 0
    assert out["total_pnl"] == 0.0
    assert out["current_drawdown_pct"] == 0.0
    assert out["win_count"] == 0
    assert out["loss_count"] == 0


def test_build_status_dict_breaker_tripped():
    out = build_status_dict(
        config=EfloudConfig(), is_running=True,
        cycle_count=10, signal_count=3, position_count=1,
        breaker=BreakerState(
            tripped=True, reason="daily_loss",
            consecutive_losses=2, daily_loss_pct=4.5,
            peak_balance=10000.0, current_balance=9500.0,
        ),
        positions=[],
    )
    assert out["kill_switch_triggered"] is True
    assert out["kill_switch_reason"] == "daily_loss"
    assert out["signals_generated"] == 3
    assert out["current_drawdown_pct"] == pytest.approx(5.0)


def test_build_status_dict_pnl_from_positions():
    p_open = LivePosition(
        id="p1", symbol="BTCUSDT", direction="LONG",
        entries=[Entry("e1", 50000.0, 0.001, "t", "initial")],
        opened_at="t",
    )
    p_closed_win = LivePosition(
        id="p2", symbol="ETHUSDT", direction="LONG",
        entries=[Entry("e1", 3000.0, 0.01, "t", "initial")],
        exits=[Exit("x1", 3100.0, 0.01, "t", "TP2", pnl=1.0)],
        opened_at="t", closed_at="t", tp2_hit=True,
    )
    p_closed_loss = LivePosition(
        id="p3", symbol="SOLUSDT", direction="SHORT",
        entries=[Entry("e1", 200.0, 1.0, "t", "initial")],
        exits=[Exit("x1", 210.0, 1.0, "t", "SL", pnl=-10.0)],
        opened_at="t", closed_at="t",
    )
    out = build_status_dict(
        config=EfloudConfig(), is_running=True,
        cycle_count=5, signal_count=2, position_count=3,
        breaker=BreakerState(),
        positions=[p_open, p_closed_win, p_closed_loss],
    )
    assert out["active_trades"] == 1
    assert out["closed_trades"] == 2
    assert out["total_pnl"] == pytest.approx(-9.0)
    assert out["win_count"] == 1
    assert out["loss_count"] == 1
    assert out["win_rate"] == pytest.approx(50.0, rel=1e-3)


def test_build_status_dict_includes_config_knobs():
    cfg = EfloudConfig(
        min_confluence=60, min_rr=2.0, risk_per_trade_pct=0.5,
        symbols=["BTCUSDT", "ETHUSDT"], testnet=True,
    )
    out = build_status_dict(
        config=cfg, is_running=True,
        cycle_count=0, signal_count=0, position_count=0,
        breaker=BreakerState(),
        positions=[],
    )
    assert out["min_confluence"] == 60
    assert out["min_rr"] == 2.0
    assert out["risk_per_trade_pct"] == 0.5
    assert out["symbols"] == ["BTCUSDT", "ETHUSDT"]
    assert out["is_testnet"] is True
