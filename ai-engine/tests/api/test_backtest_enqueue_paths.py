"""Verify /indicator-backtest and /ew-smc-backtest enqueue to ARQ when pool is up."""

import pytest
from unittest.mock import AsyncMock, MagicMock
from starlette.requests import Request
from starlette.datastructures import State


def _fake_request_with_pool():
    """Build a real Starlette Request whose app.state.arq_pool returns a fake job."""
    fake_job = MagicMock(job_id="fake-job-id-123")
    fake_pool = MagicMock()
    fake_pool.enqueue_job = AsyncMock(return_value=fake_job)

    app = MagicMock()
    app.state = State()
    app.state.arq_pool = fake_pool

    scope = {
        "type": "http",
        "method": "POST",
        "headers": [],
        "path": "/strategies/indicator-backtest",
        "query_string": b"",
        "app": app,
        "state": {},
        "client": ("127.0.0.1", 0),
    }
    request = Request(scope)
    return request, fake_pool, fake_job


def test_backtest_indicator_wrapper_accepts_indicators_dict():
    """arq wrapper must accept a full indicators dict (endpoint payload shape)."""
    from src.workers.arq_worker import backtest_indicator
    import inspect
    sig = inspect.signature(backtest_indicator)
    params = sig.parameters
    assert "indicators" in params
    assert params["indicators"].default is None
    # Backwards-compat: old single-indicator kwarg still accepted
    assert "indicator" in params


def test_backtest_ew_smc_wrapper_accepts_full_params():
    """arq wrapper must accept all EW+SMC tuning kwargs the endpoint passes."""
    from src.workers.arq_worker import backtest_ew_smc
    import inspect
    sig = inspect.signature(backtest_ew_smc)
    required = {
        "initial_capital", "risk_per_trade_pct", "enabled_setups",
        "confluence_mode", "min_confluence", "min_confidence",
        "min_risk_reward", "max_daily_trades", "entry_mode",
    }
    assert required.issubset(sig.parameters.keys())


@pytest.mark.asyncio
async def test_indicator_backtest_enqueues_to_arq_when_pool_up(monkeypatch):
    """When arq_pool is up + use_arq_queue=True, endpoint returns queued status."""
    from src.api.endpoints import strategies as strategies_module

    monkeypatch.setattr(strategies_module.settings, "use_arq_queue", True, raising=False)

    request, fake_pool, _ = _fake_request_with_pool()

    # Minimal valid body
    body = MagicMock()
    body.start_date = "2026-03-01T00:00:00Z"
    body.end_date = "2026-03-02T00:00:00Z"
    body.symbol = "BTCUSDT"
    body.timeframe = "1h"
    body.indicators = {"rsi": {"enabled": True}}
    body.initial_capital = 10000.0
    body.risk_per_trade_pct = 2.0
    body.confluence_mode = "AND"
    body.min_confluence = 2
    body.entry_mode = "long_short"
    body.sl_atr_multiplier = 1.5
    body.tp_atr_multiplier = 2.5

    result = await strategies_module.indicator_backtest(request, body)

    assert result["status"] == "queued"
    assert result["task_id"] == "fake-job-id-123"
    fake_pool.enqueue_job.assert_awaited_once()
    call = fake_pool.enqueue_job.await_args
    assert call.args[0] == "backtest_indicator"
    assert call.kwargs["_queue_name"] == "u2algo:backtest"
    assert call.kwargs["indicators"] == {"rsi": {"enabled": True}}


@pytest.mark.asyncio
async def test_ew_smc_backtest_enqueues_to_arq_when_pool_up(monkeypatch):
    """When arq_pool is up + use_arq_queue=True, endpoint returns queued status."""
    from src.api.endpoints import strategies as strategies_module

    monkeypatch.setattr(strategies_module.settings, "use_arq_queue", True, raising=False)

    request, fake_pool, _ = _fake_request_with_pool()

    body = MagicMock()
    body.start_date = "2026-03-01T00:00:00Z"
    body.end_date = "2026-03-02T00:00:00Z"
    body.symbol = "BTCUSDT"
    body.timeframe = "1h"
    body.initial_capital = 10000.0
    body.risk_per_trade_pct = 2.0
    body.enabled_setups = None
    body.confluence_mode = "THRESHOLD"
    body.min_confluence = 2
    body.min_confidence = 0.80
    body.min_risk_reward = 2.0
    body.max_daily_trades = 10
    body.entry_mode = "long_short"

    result = await strategies_module.ew_smc_backtest(request, body)

    assert result["status"] == "queued"
    assert result["task_id"] == "fake-job-id-123"
    fake_pool.enqueue_job.assert_awaited_once()
    call = fake_pool.enqueue_job.await_args
    assert call.args[0] == "backtest_ew_smc"
    assert call.kwargs["_queue_name"] == "u2algo:backtest"
