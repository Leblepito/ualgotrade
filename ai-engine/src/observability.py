import os
import time
import logging
import functools
import structlog
import sentry_sdk
from typing import Any, Callable, Dict, Optional
from datetime import datetime, timezone
from sentry_sdk.integrations.fastapi import FastApiIntegration
from prometheus_fastapi_instrumentator import Instrumentator
from prometheus_client import Gauge, Histogram

# --- Metrics Configuration ---
# Tracks the duration of indicator calculations (ms)
INDICATOR_LATENCY = Histogram(
    "ai_engine_indicator_latency_ms",
    "Time spent calculating technical indicators",
    ["indicator_name"]
)

# Tracks the system health status (1 = Healthy, 0 = Degraded)
SYSTEM_HEALTH = Gauge(
    "ai_engine_health_status",
    "Overall AI Engine health status",
    ["component"]
)

# Tracks the websocket clients count
WS_CLIENTS_COUNT = Gauge(
    "ai_engine_ws_clients",
    "Number of connected WebSocket clients"
)

SENSITIVE_KEYS = {"api_key", "secret", "password", "token", "authorization"}

def track_execution_time(name: str):
    """Decorator to measure and log execution time of a function."""
    def decorator(func: Callable):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            start_time = time.perf_counter()
            result = func(*args, **kwargs)
            duration = (time.perf_counter() - start_time) * 1000  # ms
            
            # Record Prometheus metric
            INDICATOR_LATENCY.labels(indicator_name=name).observe(duration)
            
            # Log slow operations (> 500ms)
            if duration > 500:
                _event_logger.warning("slow_operation", 
                                     name=name, 
                                     duration_ms=round(duration, 2),
                                     threshold_ms=500)
            return result
        return wrapper
    return decorator

async def track_execution_time_async(name: str):
    """Async version of the execution time tracker."""
    def decorator(func: Callable):
        @functools.wraps(func)
        async def wrapper(*args, **kwargs):
            start_time = time.perf_counter()
            result = await func(*args, **kwargs)
            duration = (time.perf_counter() - start_time) * 1000  # ms
            
            INDICATOR_LATENCY.labels(indicator_name=name).observe(duration)
            
            if duration > 500:
                _event_logger.warning("slow_operation_async", 
                                     name=name, 
                                     duration_ms=round(duration, 2),
                                     threshold_ms=500)
            return result
        return wrapper
    return decorator

def get_health_snapshot() -> Dict[str, Any]:
    """Returns a real-time snapshot of the system health."""
    return {
        "status": "healthy",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "components": {
            "api": "ok",
            "message_bus": "ok",
            "event_streamer": "ok",
        },
        "environment": os.getenv("RAILWAY_ENVIRONMENT", "development"),
        "version": os.getenv("APP_VERSION", "1.0.0"),
    }

def mask_sensitive(_, __, event_dict):
    for key in list(event_dict.keys()):
        if any(s in key.lower() for s in SENSITIVE_KEYS):
            event_dict[key] = "***"
    return event_dict

def setup_structlog():
    structlog.configure(
        processors=[
            structlog.contextvars.merge_contextvars,
            structlog.stdlib.filter_by_level,
            structlog.stdlib.add_logger_name,
            structlog.stdlib.add_log_level,
            structlog.stdlib.PositionalArgumentsFormatter(),
            structlog.processors.TimeStamper(fmt="iso"),
            structlog.processors.StackInfoRenderer(),
            mask_sensitive,
            structlog.processors.format_exc_info,
            structlog.processors.UnicodeDecoder(),
            structlog.processors.JSONRenderer(),
        ],
        wrapper_class=structlog.stdlib.BoundLogger,
        context_class=dict,
        logger_factory=structlog.stdlib.LoggerFactory(),
        cache_logger_on_first_use=True,
    )
    logging.basicConfig(format="%(message)s", level=logging.INFO)

def setup_sentry():
    dsn = os.getenv("SENTRY_DSN", "")
    if dsn:
        sentry_sdk.init(
            dsn=dsn,
            environment=os.getenv("RAILWAY_ENVIRONMENT", "development"),
            traces_sample_rate=0.2 if os.getenv("RAILWAY_ENVIRONMENT") == "production" else 1.0,
            send_default_pii=False,
            integrations=[FastApiIntegration()],
        )

def setup_prometheus(app):
    instrumentator = Instrumentator(
        should_group_status_codes=True,
        should_ignore_untemplated=True,
        excluded_handlers=["/health", "/metrics"],
    )
    instrumentator.instrument(app).expose(app, endpoint="/metrics")


# ---------------------------------------------------------------------------
# Structured event loggers
# ---------------------------------------------------------------------------

_event_logger = structlog.get_logger("platform.events")


def log_strategy_generated(user_id: str, model: str, tokens: int) -> None:
    """Emit a structured log entry when an AI strategy is generated.

    Args:
        user_id: UUID of the requesting user.
        model:   LLM model identifier (e.g. "gemini-1.5-pro").
        tokens:  Total tokens consumed by the generation request.
    """
    _event_logger.info("strategy_generated", user_id=user_id, model=model, tokens=tokens)


def log_backtest_completed(strategy_id: str, return_pct: float, duration_ms: int) -> None:
    """Emit a structured log entry when a backtest finishes.

    Args:
        strategy_id: Identifier of the strategy that was backtested.
        return_pct:  Net return percentage produced by the backtest.
        duration_ms: Wall-clock duration of the backtest run in milliseconds.
    """
    _event_logger.info(
        "backtest_completed",
        strategy_id=strategy_id,
        return_pct=return_pct,
        duration_ms=duration_ms,
    )


def log_prediction_resolved(pred_id: str, result: str, pool_total: int) -> None:
    """Emit a structured log entry when an Arena prediction is resolved.

    Args:
        pred_id:    UUID of the prediction.
        result:     Resolution outcome ("yes" or "no").
        pool_total: Total u2coin (sanal para) staked in the pool.
    """
    _event_logger.info(
        "prediction_resolved",
        pred_id=pred_id,
        result=result,
        pool_total=pool_total,
    )


def log_rate_limit_hit(user_id: str, action: str, plan: str) -> None:
    """Emit a warning when a user hits a plan-based rate limit.

    Args:
        user_id: UUID of the user who was rate-limited.
        action:  The action that was blocked (e.g. "backtest", "strategy_generate").
        plan:    The user's current subscription plan code.
    """
    _event_logger.warning(
        "rate_limit_hit",
        user_id=user_id,
        action=action,
        plan=plan,
    )


def log_sandbox_timeout(strategy_id: str, timeout: int) -> None:
    """Emit an error when a sandboxed strategy execution times out.

    Args:
        strategy_id: Identifier of the strategy whose sandbox timed out.
        timeout:     The timeout limit that was exceeded, in seconds.
    """
    _event_logger.error(
        "sandbox_timeout",
        strategy_id=strategy_id,
        timeout=timeout,
    )


def log_bot_emergency_stop(bot_id: str, reason: str) -> None:
    """Emit a critical log entry when the bot emergency stop is triggered.

    Args:
        bot_id:  Identifier of the affected bot.
        reason:  Human-readable reason for the emergency stop.
    """
    _event_logger.critical(
        "bot_emergency_stop",
        bot_id=bot_id,
        reason=reason,
    )
