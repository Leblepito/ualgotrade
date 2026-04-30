"""AI Strategy Generation API endpoints."""

from __future__ import annotations

import asyncio
import json
import logging
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

from src.api.rate_limit import limiter
from src.config import settings
from src.services.db import db_pool

logger = logging.getLogger(__name__)

router = APIRouter()


def _get_user_id(request: Request) -> str:
    """Extract user ID from request state (set by auth middleware)."""
    return getattr(request.state, "user_id", "") or request.headers.get("x-user-id", "")


def _require_arq_pool_or_503(request: Request) -> None:
    """In strict mode, raise 503 if the ARQ pool is unavailable.

    Returns None in non-strict mode so the caller can proceed to sync fallback.
    """
    if not settings.arq_strict_mode:
        return None
    pool = getattr(request.app.state, "arq_pool", None)
    if pool is None:
        raise HTTPException(
            status_code=503,
            detail="Backtest worker unavailable. Retry shortly.",
            headers={"Retry-After": "30"},
        )
    return None


# ---------------------------------------------------------------------------
# Request / Response models
# ---------------------------------------------------------------------------


class GenerateStrategyRequest(BaseModel):
    user_id: str
    prompt: str = Field(..., min_length=10, max_length=4000)
    conversation_history: list[dict] = Field(default_factory=list)
    model: str = "claude-sonnet-4-5-20250929"


class UpdateStrategyRequest(BaseModel):
    prompt: str = Field(..., min_length=10, max_length=4000)
    conversation_history: list[dict] = Field(default_factory=list)
    model: str = "claude-sonnet-4-5-20250929"


class BacktestRequest(BaseModel):
    symbol: str = Field(..., min_length=2, max_length=20)
    timeframe: str = Field(..., pattern=r"^(1m|3m|5m|15m|30m|1h|2h|4h|6h|8h|12h|1d|3d|1w)$")
    start_date: str  # ISO date string
    end_date: str    # ISO date string


class OptimizeRequest(BaseModel):
    symbol: str = Field(..., min_length=2, max_length=20)
    timeframe: str = Field(..., pattern=r"^(1m|3m|5m|15m|30m|1h|2h|4h|6h|8h|12h|1d|3d|1w)$")
    start_date: str
    end_date: str
    param_ranges: list[dict] = Field(..., min_length=1, max_length=10,
        description="List of {name, min, max, step} dicts")
    train_pct: float = Field(0.70, ge=0.5, le=0.9)
    initial_capital: float = Field(1000.0, gt=0)
    slippage_pct: float = Field(0.0005, ge=0, le=0.01)
    commission_pct: float = Field(0.001, ge=0, le=0.01)


class EWSMCBacktestRequest(BaseModel):
    symbol: str = Field(..., min_length=2, max_length=20)
    timeframe: str = Field(..., pattern=r"^(1m|3m|5m|15m|30m|1h|2h|4h|6h|8h|12h|1d|3d|1w)$")
    start_date: str
    end_date: str
    initial_capital: float = Field(10000.0, gt=0, le=1000000)
    risk_per_trade_pct: float = Field(2.0, gt=0, le=2.0)
    enabled_setups: list[str] = Field(
        default=["wave3_ob_entry", "wave5_reversal", "corrective_fvg", "breaker_wave"],
        description="Setup types to scan: wave3_ob_entry, wave5_reversal, corrective_fvg, breaker_wave",
    )
    confluence_mode: str = Field("THRESHOLD", pattern=r"^(AND|OR|THRESHOLD)$")
    min_confluence: int = Field(2, ge=1, le=5)
    min_confidence: float = Field(0.80, ge=0.0, le=1.0)
    min_risk_reward: float = Field(2.0, ge=1.0, le=10.0)
    max_daily_trades: int = Field(10, ge=1, le=50)
    entry_mode: str = Field("long_short", pattern=r"^(long_short|long_only|short_only)$")


class IndicatorBacktestRequest(BaseModel):
    symbol: str = Field(..., min_length=2, max_length=20)
    timeframe: str = Field(..., pattern=r"^(1m|3m|5m|15m|30m|1h|2h|4h|6h|8h|12h|1d|3d|1w)$")
    start_date: str
    end_date: str
    initial_capital: float = Field(10000.0, gt=0, le=1000000)
    risk_per_trade_pct: float = Field(2.0, gt=0, le=5.0)
    indicators: dict = Field(..., description="Indicator config: rsi, macd, bollinger with enabled/params")
    confluence_mode: str = Field("AND", pattern=r"^(AND|OR)$")
    min_confluence: int = Field(2, ge=1, le=5)
    entry_mode: str = Field("long_short", pattern=r"^(long_short|long_only|short_only)$")
    sl_atr_multiplier: float = Field(1.5, gt=0, le=5.0)
    tp_atr_multiplier: float = Field(2.5, gt=0, le=10.0)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _row_to_strategy(row) -> dict:
    """Convert a DB row to a serialisable dict."""
    d = dict(row)
    for key in ("parameters", "conversation_history"):
        if isinstance(d.get(key), str):
            try:
                d[key] = json.loads(d[key])
            except (json.JSONDecodeError, TypeError):
                d[key] = {} if key == "parameters" else []
    for key in ("created_at", "updated_at"):
        if hasattr(d.get(key), "isoformat"):
            d[key] = d[key].isoformat()
    if "id" in d and d["id"] is not None:
        d["id"] = str(d["id"])
    return d


async def _log_usage(user_id: str, action: str) -> None:
    """Append a usage log entry (fire-and-forget, non-blocking)."""
    try:
        await db_pool.execute(
            "INSERT INTO strategy_usage_logs (user_id, action) VALUES ($1, $2)",
            user_id, action,
        )
    except Exception as exc:
        logger.debug("Usage log insert failed (non-fatal): %s", exc)


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


@router.post("/generate")
@limiter.limit("5/minute")
async def generate_strategy(request: Request, body: GenerateStrategyRequest):
    """Generate a new trading strategy from a natural-language prompt."""
    from src.services.llm_strategy import generate_strategy as llm_generate, LLMConfigurationError

    try:
        result = await llm_generate(
            prompt=body.prompt,
            conversation_history=body.conversation_history,
            model=body.model,
        )
    except LLMConfigurationError as exc:
        logger.error("LLM not configured: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except Exception as exc:
        logger.error("Strategy generation failed: %s", exc)
        raise HTTPException(status_code=500, detail="Strategy generation failed")

    strategy_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)

    try:
        await db_pool.execute(
            """INSERT INTO strategies
               (id, user_id, name, prompt, generated_python, generated_js,
                parameters, conversation_history, status, model_used, version,
                created_at, updated_at)
               VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10,$11,$12,$13)""",
            strategy_id,
            body.user_id,
            result.get("strategy_name", "Untitled Strategy"),
            body.prompt,
            result.get("python_code"),
            result.get("js_indicator_code"),
            json.dumps(result.get("parameters", {})),
            json.dumps(body.conversation_history),
            "draft",
            result.get("model_used"),
            1,
            now,
            now,
        )
    except Exception as exc:
        logger.warning("Failed to persist strategy to DB: %s", exc)
        # Return result even if DB fails — don't block the user

    await _log_usage(body.user_id, "generate")

    return {
        "strategy_id": strategy_id,
        "strategy_name": result.get("strategy_name"),
        "description": result.get("description"),
        "python_code": result.get("python_code"),
        "js_indicator_code": result.get("js_indicator_code"),
        "parameters": result.get("parameters", []),
        "risk_notes": result.get("risk_notes"),
        "validation_passed": result.get("validation_passed", False),
        "validation_errors": result.get("validation_errors", []),
        "model_used": result.get("model_used"),
        "created_at": now.isoformat(),
    }


@router.get("/")
async def list_strategies(
    user_id: str = Query(..., min_length=1),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    """List all strategies for a user, newest first."""
    rows = await db_pool.fetch(
        """SELECT * FROM strategies
           WHERE user_id = $1
           ORDER BY created_at DESC
           LIMIT $2 OFFSET $3""",
        user_id, limit, offset,
    )
    strategies = [_row_to_strategy(r) for r in rows]
    return {"strategies": strategies, "count": len(strategies)}


@router.get("/{strategy_id}")
async def get_strategy(strategy_id: str):
    """Retrieve a single strategy by ID."""
    row = await db_pool.fetchrow(
        "SELECT * FROM strategies WHERE id = $1",
        strategy_id,
    )
    if not row:
        raise HTTPException(status_code=404, detail="Strategy not found")
    return _row_to_strategy(row)


@router.put("/{strategy_id}")
@limiter.limit("5/minute")
async def update_strategy(request: Request, strategy_id: str, body: UpdateStrategyRequest):
    """Re-generate or iterate on an existing strategy with a new prompt."""
    from src.services.llm_strategy import generate_strategy as llm_generate, LLMConfigurationError

    # Verify strategy exists
    existing = await db_pool.fetchrow(
        "SELECT * FROM strategies WHERE id = $1",
        strategy_id,
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Strategy not found")

    user_id = existing["user_id"]

    try:
        result = await llm_generate(
            prompt=body.prompt,
            conversation_history=body.conversation_history,
            model=body.model,
        )
    except LLMConfigurationError as exc:
        logger.error("LLM not configured: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except Exception as exc:
        logger.error("Strategy update generation failed: %s", exc)
        raise HTTPException(status_code=500, detail="Strategy generation failed")

    now = datetime.now(timezone.utc)
    new_version = (existing.get("version") or 1) + 1

    try:
        await db_pool.execute(
            """UPDATE strategies SET
               name=$2, prompt=$3, generated_python=$4, generated_js=$5,
               parameters=$6::jsonb, conversation_history=$7::jsonb,
               status='draft', model_used=$8, version=$9, updated_at=$10
               WHERE id=$1""",
            strategy_id,
            result.get("strategy_name", existing.get("name", "Untitled Strategy")),
            body.prompt,
            result.get("python_code"),
            result.get("js_indicator_code"),
            json.dumps(result.get("parameters", {})),
            json.dumps(body.conversation_history),
            result.get("model_used"),
            new_version,
            now,
        )
    except Exception as exc:
        logger.warning("Failed to update strategy in DB: %s", exc)

    await _log_usage(user_id, "update")

    return {
        "strategy_id": strategy_id,
        "strategy_name": result.get("strategy_name"),
        "description": result.get("description"),
        "python_code": result.get("python_code"),
        "js_indicator_code": result.get("js_indicator_code"),
        "parameters": result.get("parameters", []),
        "risk_notes": result.get("risk_notes"),
        "validation_passed": result.get("validation_passed", False),
        "validation_errors": result.get("validation_errors", []),
        "model_used": result.get("model_used"),
        "version": new_version,
        "updated_at": now.isoformat(),
    }


@router.delete("/{strategy_id}")
async def delete_strategy(strategy_id: str, user_id: str = Query(...)):
    """Soft-delete a strategy by setting status to 'stopped'."""
    existing = await db_pool.fetchrow(
        "SELECT id, user_id FROM strategies WHERE id = $1",
        strategy_id,
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Strategy not found")
    if existing["user_id"] != user_id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this strategy")

    await db_pool.execute(
        "UPDATE strategies SET status='stopped', updated_at=$2 WHERE id=$1",
        strategy_id,
        datetime.now(timezone.utc),
    )
    await _log_usage(user_id, "delete")

    return {"deleted": True, "strategy_id": strategy_id}


@router.post("/{strategy_id}/backtest")
@limiter.limit("100/minute")
async def run_backtest(request: Request, strategy_id: str, body: BacktestRequest):
    """Queue a backtest for async execution (or run sync if ARQ unavailable)."""
    strategy = await db_pool.fetchrow(
        "SELECT * FROM strategies WHERE id = $1",
        strategy_id,
    )
    if not strategy:
        raise HTTPException(status_code=404, detail="Strategy not found")

    python_code = strategy.get("generated_python")
    if not python_code:
        raise HTTPException(status_code=422, detail="Strategy has no generated Python code yet")

    # SECURITY: Re-validate stored code before backtest execution
    from src.services.code_validator import validate_code
    validation = validate_code(python_code)
    if not validation["valid"]:
        raise HTTPException(
            status_code=422,
            detail=f"Strategy code is unsafe: {validation['errors'][0]}",
        )

    try:
        start_dt = datetime.fromisoformat(body.start_date.replace("Z", "+00:00"))
        end_dt = datetime.fromisoformat(body.end_date.replace("Z", "+00:00"))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=f"Invalid date format: {exc}")

    if start_dt >= end_dt:
        raise HTTPException(status_code=422, detail="start_date must be before end_date")

    user_id = _get_user_id(request)

    # --- ARQ async queue path ---
    arq_pool = getattr(request.app.state, "arq_pool", None)
    if arq_pool and settings.use_arq_queue:
        job = await arq_pool.enqueue_job(
            "backtest_strategy",
            strategy_code=python_code,
            symbol=body.symbol,
            timeframe=body.timeframe,
            start_date=start_dt.isoformat(),
            end_date=end_dt.isoformat(),
            user_id=user_id or "",
            _queue_name="u2algo:backtest",
        )
        return {
            "task_id": job.job_id,
            "strategy_id": strategy_id,
            "status": "queued",
            "status_url": f"/backtest/task/{job.job_id}",
            "created_at": datetime.now(timezone.utc).isoformat(),
        }

    # --- Strict mode gate: in prod, never run sync in-process ---
    _require_arq_pool_or_503(request)

    # --- Sync fallback (ARQ unavailable) ---
    from src.services.backtest_engine import run_backtest as engine_run

    try:
        result = await engine_run(
            strategy_code=python_code,
            symbol=body.symbol,
            timeframe=body.timeframe,
            start_date=start_dt,
            end_date=end_dt,
        )
    except TimeoutError:
        raise HTTPException(status_code=408, detail="Backtest timed out (30s limit)")
    except Exception as exc:
        logger.error("Backtest execution failed: %s", exc)
        raise HTTPException(status_code=500, detail=f"Backtest failed: {str(exc)[:200]}")

    backtest_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)

    try:
        await db_pool.execute(
            """INSERT INTO backtest_results
               (id, strategy_id, symbol, timeframe, start_date, end_date,
                total_return, sharpe_ratio, sortino_ratio, calmar_ratio,
                max_drawdown, win_rate, total_trades, profit_factor,
                avg_win_pct, avg_loss_pct, payoff_ratio,
                var_95, expected_shortfall, recovery_factor,
                max_consecutive_wins, max_consecutive_losses,
                equity_curve, trade_log, monthly_returns,
                execution_time_ms, created_at)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23::jsonb,$24::jsonb,$25::jsonb,$26,$27)""",
            backtest_id,
            strategy_id,
            body.symbol,
            body.timeframe,
            start_dt,
            end_dt,
            result.get("total_return"),
            result.get("sharpe_ratio"),
            result.get("sortino_ratio"),
            result.get("calmar_ratio"),
            result.get("max_drawdown"),
            result.get("win_rate"),
            result.get("total_trades"),
            result.get("profit_factor"),
            result.get("avg_win_pct"),
            result.get("avg_loss_pct"),
            result.get("payoff_ratio"),
            result.get("var_95"),
            result.get("expected_shortfall"),
            result.get("recovery_factor"),
            result.get("max_consecutive_wins", 0),
            result.get("max_consecutive_losses", 0),
            json.dumps(result.get("equity_curve", [])),
            json.dumps(result.get("trade_log", [])),
            json.dumps(result.get("monthly_returns", [])),
            result.get("execution_time_ms"),
            now,
        )
        await db_pool.execute(
            "UPDATE strategies SET status='backtested', updated_at=$2 WHERE id=$1",
            strategy_id,
            now,
        )
    except Exception as exc:
        logger.warning("Failed to persist backtest result: %s", exc)

    return {
        "backtest_id": backtest_id,
        "strategy_id": strategy_id,
        "symbol": body.symbol,
        "timeframe": body.timeframe,
        **result,
        "created_at": now.isoformat(),
    }


@router.get("/backtest/task/{task_id}")
async def get_backtest_task_status(request: Request, task_id: str):
    """Poll backtest task progress. Returns status + result when complete.

    Security: validates that the requesting user owns the task via stored user_id
    in job kwargs. Returns 404 (not 403) for non-owned tasks to avoid ID enumeration.
    """
    from arq.jobs import Job, JobStatus

    arq_pool = getattr(request.app.state, "arq_pool", None)
    if not arq_pool:
        raise HTTPException(status_code=503, detail="Task queue unavailable")

    job = Job(task_id, redis=arq_pool)
    job_status = await job.status()

    if job_status == JobStatus.not_found:
        raise HTTPException(status_code=404, detail="Task not found")

    info = await job.info()
    if info is None:
        raise HTTPException(status_code=404, detail="Task not found")

    # Ownership check: compare requesting user with task's user_id
    requesting_user = _get_user_id(request)
    task_user = (info.kwargs or {}).get("user_id", "")
    if requesting_user and task_user and requesting_user != task_user:
        raise HTTPException(status_code=404, detail="Task not found")

    status_map = {
        JobStatus.deferred: "queued",
        JobStatus.queued: "queued",
        JobStatus.in_progress: "running",
        JobStatus.complete: "complete",
    }
    status = status_map.get(job_status, job_status.value)

    response: dict = {
        "task_id": task_id,
        "status": status,
    }

    if job_status == JobStatus.complete:
        result_info = await job.result_info()
        if result_info is not None:
            if result_info.success:
                response["result"] = result_info.result
            else:
                response["status"] = "failed"
                response["error"] = (
                    str(result_info.result) if result_info.result else "Unknown error"
                )
    elif job_status == JobStatus.in_progress:
        response["started_at"] = info.enqueue_time.isoformat() if info.enqueue_time else None

    return response


@router.post("/{strategy_id}/optimize")
@limiter.limit("3/minute")
async def optimize_strategy(request: Request, strategy_id: str, body: OptimizeRequest):
    """Run parameter optimization with walk-forward validation.

    Grid searches parameter combinations on training data,
    validates best params on out-of-sample test data,
    and returns an overfitting risk score.
    """
    from src.services.strategy_optimizer import strategy_optimizer

    strategy = await db_pool.fetchrow(
        "SELECT * FROM strategies WHERE id = $1",
        strategy_id,
    )
    if not strategy:
        raise HTTPException(status_code=404, detail="Strategy not found")

    python_code = strategy.get("generated_python")
    if not python_code:
        raise HTTPException(status_code=422, detail="Strategy has no generated Python code")

    try:
        start_dt = datetime.fromisoformat(body.start_date.replace("Z", "+00:00"))
        end_dt = datetime.fromisoformat(body.end_date.replace("Z", "+00:00"))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=f"Invalid date: {exc}")

    if start_dt >= end_dt:
        raise HTTPException(status_code=422, detail="start_date must be before end_date")

    try:
        result = await asyncio.wait_for(
            strategy_optimizer.optimize(
                strategy_code=python_code,
                symbol=body.symbol,
                timeframe=body.timeframe,
                start_date=start_dt,
                end_date=end_dt,
                param_ranges=body.param_ranges,
                train_pct=body.train_pct,
                initial_capital=body.initial_capital,
                slippage_pct=body.slippage_pct,
                commission_pct=body.commission_pct,
            ),
            timeout=180,
        )
    except asyncio.TimeoutError:
        raise HTTPException(status_code=408, detail="Optimization timed out (3min limit)")
    except Exception as exc:
        logger.error("Optimization failed: %s", exc)
        raise HTTPException(status_code=500, detail=f"Optimization failed: {str(exc)[:200]}")

    return {
        "strategy_id": strategy_id,
        **result,
    }


@router.post("/indicator-backtest")
@limiter.limit("5/minute")
async def indicator_backtest(request: Request, body: IndicatorBacktestRequest) -> dict:
    """Run indicator-based backtest with REAL Binance OHLCV data.

    No synthetic/mock data. Returns real backtest results with:
    - Full metrics (Sharpe, Sortino, drawdown, profit factor)
    - Trade log with entry/exit/SL/TP/duration/indicators
    - Per-indicator signal stats (win rate per indicator)
    - Equity curve for charting
    """
    from src.services.indicator_backtest import run_indicator_backtest

    try:
        start_dt = datetime.fromisoformat(body.start_date.replace("Z", "+00:00"))
        end_dt = datetime.fromisoformat(body.end_date.replace("Z", "+00:00"))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=f"Invalid date: {exc}")

    if start_dt >= end_dt:
        raise HTTPException(status_code=422, detail="start_date must be before end_date")

    # Validate at least one indicator is enabled
    enabled = [k for k, v in body.indicators.items() if isinstance(v, dict) and v.get("enabled")]
    if not enabled:
        raise HTTPException(status_code=422, detail="At least one indicator must be enabled")

    # --- ARQ async queue path ---
    arq_pool = getattr(request.app.state, "arq_pool", None)
    if arq_pool and settings.use_arq_queue:
        job = await arq_pool.enqueue_job(
            "backtest_indicator",
            symbol=body.symbol,
            timeframe=body.timeframe,
            start_date=start_dt.isoformat(),
            end_date=end_dt.isoformat(),
            indicators=body.indicators,
            initial_capital=body.initial_capital,
            risk_per_trade_pct=body.risk_per_trade_pct,
            confluence_mode=body.confluence_mode,
            min_confluence=body.min_confluence,
            entry_mode=body.entry_mode,
            sl_atr_multiplier=body.sl_atr_multiplier,
            tp_atr_multiplier=body.tp_atr_multiplier,
            _queue_name="u2algo:backtest",
        )
        return {
            "task_id": job.job_id,
            "status": "queued",
            "status_url": f"/backtest/task/{job.job_id}",
            "created_at": datetime.now(timezone.utc).isoformat(),
        }

    _require_arq_pool_or_503(request)

    try:
        result = await asyncio.wait_for(
            run_indicator_backtest(
                symbol=body.symbol,
                timeframe=body.timeframe,
                start_date=start_dt,
                end_date=end_dt,
                indicators=body.indicators,
                initial_capital=body.initial_capital,
                risk_per_trade_pct=body.risk_per_trade_pct,
                confluence_mode=body.confluence_mode,
                min_confluence=body.min_confluence,
                entry_mode=body.entry_mode,
                sl_atr_multiplier=body.sl_atr_multiplier,
                tp_atr_multiplier=body.tp_atr_multiplier,
            ),
            timeout=120,
        )
    except asyncio.TimeoutError:
        raise HTTPException(status_code=408, detail="Backtest timed out (2min limit)")
    except RuntimeError as exc:
        # Binance fetch failure
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        logger.error("Indicator backtest failed: %s", exc)
        raise HTTPException(status_code=500, detail=f"Backtest failed: {str(exc)[:200]}")

    return result


@router.post("/ew-smc-backtest")
@limiter.limit("2/minute")
async def ew_smc_backtest(request: Request, body: EWSMCBacktestRequest) -> dict:
    """Run EW+SMC combined backtest with REAL Binance OHLCV data.

    Scans for Elliott Wave + Smart Money Concepts confluence setups,
    simulates trades with 3-stage exit (TP1 partial → TP2 close → SL trailing).
    Returns per-setup-type breakdown and confidence calibration.
    """
    from src.services.combined_backtest import run_ew_smc_backtest

    try:
        start_dt = datetime.fromisoformat(body.start_date.replace("Z", "+00:00"))
        end_dt = datetime.fromisoformat(body.end_date.replace("Z", "+00:00"))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=f"Invalid date: {exc}")

    if start_dt >= end_dt:
        raise HTTPException(status_code=422, detail="start_date must be before end_date")

    # --- ARQ async queue path ---
    arq_pool = getattr(request.app.state, "arq_pool", None)
    if arq_pool and settings.use_arq_queue:
        job = await arq_pool.enqueue_job(
            "backtest_ew_smc",
            symbol=body.symbol,
            timeframe=body.timeframe,
            start_date=start_dt.isoformat(),
            end_date=end_dt.isoformat(),
            initial_capital=body.initial_capital,
            risk_per_trade_pct=body.risk_per_trade_pct,
            enabled_setups=body.enabled_setups,
            confluence_mode=body.confluence_mode,
            min_confluence=body.min_confluence,
            min_confidence=body.min_confidence,
            min_risk_reward=body.min_risk_reward,
            max_daily_trades=body.max_daily_trades,
            entry_mode=body.entry_mode,
            _queue_name="u2algo:backtest",
        )
        return {
            "task_id": job.job_id,
            "status": "queued",
            "status_url": f"/backtest/task/{job.job_id}",
            "created_at": datetime.now(timezone.utc).isoformat(),
        }

    _require_arq_pool_or_503(request)

    try:
        result = await asyncio.wait_for(
            run_ew_smc_backtest(
                symbol=body.symbol,
                timeframe=body.timeframe,
                start_date=start_dt,
                end_date=end_dt,
                initial_capital=body.initial_capital,
                risk_per_trade_pct=body.risk_per_trade_pct,
                enabled_setups=body.enabled_setups,
                confluence_mode=body.confluence_mode,
                min_confluence=body.min_confluence,
                min_confidence=body.min_confidence,
                min_risk_reward=body.min_risk_reward,
                max_daily_trades=body.max_daily_trades,
                entry_mode=body.entry_mode,
            ),
            timeout=120,
        )
    except asyncio.TimeoutError:
        raise HTTPException(status_code=408, detail="EW+SMC backtest timed out (2min limit)")
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        logger.error("EW+SMC backtest failed: %s", exc)
        raise HTTPException(status_code=500, detail=f"Backtest failed: {str(exc)[:200]}")

    return result
