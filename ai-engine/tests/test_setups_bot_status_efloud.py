"""Task 3.5 — smoke test: /setups/bot/status returns the BotOrchestrator-
compatible payload when the active bot instance is an EfloudOrchestrator.

Guards the integration path:
    setups.py:get_bot_status → ew_smc_bot.bot_status
        → bot.orchestrator.bot_status (re-export)
            → bot.utils.bot_status (real impl, calls _bot_instance.get_status())

If any of those re-export chains break, this test catches it; otherwise
this is a no-op smoke test that verifies Task 3.4's enrichment reaches
the HTTP boundary.
"""
import pytest


def test_bot_status_returns_efloud_compatible_keys(monkeypatch):
    """When efloud is the active strategy, /setups/bot/status must return
    all fields the soak monitor regex + frontend depend on — never null."""
    from fastapi.testclient import TestClient
    from src.services.bot.efloud import EfloudConfig
    from src.services.bot.efloud.orchestrator import EfloudOrchestrator
    from src.services.bot import utils as bot_utils

    fake_orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT"]))
    monkeypatch.setattr(bot_utils, "_bot_instance", fake_orch)

    from src.main import app
    with TestClient(app) as client:
        resp = client.get("/setups/bot/status")
    assert resp.status_code == 200, resp.text
    body = resp.json()

    REQUIRED = (
        "is_running", "strategy", "kill_switch_triggered",
        "signals_generated", "active_trades", "closed_trades",
        "total_pnl", "current_drawdown_pct",
    )
    for k in REQUIRED:
        assert k in body, f"missing key: {k}"
        assert body[k] is not None, f"{k} is null — TUZAK 8 regression"
    assert body["strategy"] == "efloud"
