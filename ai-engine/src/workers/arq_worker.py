"""ARQ worker for async backtest execution.

Run with: arq src.workers.arq_worker.WorkerSettings
"""

import logging
from datetime import datetime, timezone
from typing import Any

from arq import cron
from arq.connections import RedisSettings

from src.config import settings

logger = logging.getLogger(__name__)


async def backtest_strategy(
    ctx: dict[str, Any],
    strategy_code: str,
    symbol: str,
    timeframe: str,
    start_date: str,
    end_date: str,
    user_id: str = "",
) -> dict[str, Any]:
    """Execute a single strategy backtest in worker process."""
    from src.services.backtest_engine import run_backtest

    logger.info(
        "backtest_strategy: symbol=%s tf=%s user=%s",
        symbol, timeframe, user_id,
    )
    start = datetime.now(timezone.utc)

    result = await run_backtest(
        strategy_code=strategy_code,
        symbol=symbol,
        timeframe=timeframe,
        start_date=datetime.fromisoformat(start_date),
        end_date=datetime.fromisoformat(end_date),
    )

    elapsed_ms = int((datetime.now(timezone.utc) - start).total_seconds() * 1000)
    result["execution_time_ms"] = elapsed_ms
    result["completed_at"] = datetime.now(timezone.utc).isoformat()
    return result


async def backtest_ew_smc(
    ctx: dict[str, Any],
    symbol: str,
    timeframe: str,
    start_date: str,
    end_date: str,
) -> dict[str, Any]:
    """Execute EW+SMC combined backtest."""
    from src.services.combined_backtest import run_ew_smc_backtest

    logger.info("backtest_ew_smc: symbol=%s tf=%s", symbol, timeframe)
    start = datetime.now(timezone.utc)

    result = await run_ew_smc_backtest(
        symbol=symbol,
        timeframe=timeframe,
        start_date=datetime.fromisoformat(start_date),
        end_date=datetime.fromisoformat(end_date),
    )

    elapsed_ms = int((datetime.now(timezone.utc) - start).total_seconds() * 1000)
    result["execution_time_ms"] = elapsed_ms
    return result


async def backtest_indicator(
    ctx: dict[str, Any],
    symbol: str,
    timeframe: str,
    indicator: str,
    start_date: str,
    end_date: str,
) -> dict[str, Any]:
    """Execute indicator-based backtest (RSI, MACD, BB)."""
    from src.services.indicator_backtest import run_indicator_backtest

    logger.info("backtest_indicator: symbol=%s tf=%s ind=%s", symbol, timeframe, indicator)
    start = datetime.now(timezone.utc)

    result = await run_indicator_backtest(
        symbol=symbol,
        timeframe=timeframe,
        indicators={indicator.lower(): {"enabled": True}},
        start_date=datetime.fromisoformat(start_date),
        end_date=datetime.fromisoformat(end_date),
    )

    elapsed_ms = int((datetime.now(timezone.utc) - start).total_seconds() * 1000)
    result["execution_time_ms"] = elapsed_ms
    return result


def _parse_redis_url(url: str) -> RedisSettings:
    """Parse redis://host:port/db into RedisSettings."""
    from urllib.parse import urlparse

    parsed = urlparse(url)
    return RedisSettings(
        host=parsed.hostname or "localhost",
        port=parsed.port or 6379,
        database=int(parsed.path.lstrip("/") or "0"),
        password=parsed.password,
    )


class WorkerSettings:
    """ARQ worker configuration.

    Note: job_timeout here is the DEFAULT. Each task can override via
    _job_timeout parameter in enqueue_job(). Strategy=35s, indicator/ew-smc=125s.
    """

    functions = [backtest_strategy, backtest_ew_smc, backtest_indicator]
    redis_settings = _parse_redis_url(settings.redis_url)
    max_jobs = 2  # Match combined_backtest._MAX_CONCURRENT semaphore
    job_timeout = 125  # Max timeout (indicator/ew-smc need up to 120s)
    max_tries = 2  # 1 retry on failure
    health_check_interval = 30
    queue_name = "u2algo:backtest"
