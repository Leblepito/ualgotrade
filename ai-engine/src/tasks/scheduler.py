"""APScheduler — Periodic task scheduling for agent scan cycles and signal engine."""

import logging

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger

from src.config import settings

logger = logging.getLogger(__name__)

_scheduler: AsyncIOScheduler | None = None


def start_scheduler():
    """Initialize and start the APScheduler."""
    global _scheduler
    _scheduler = AsyncIOScheduler()

    # Alpha Scout + Technical Analyst: scan every 60s
    _scheduler.add_job(
        _run_scan_cycle,
        "interval",
        seconds=settings.scan_interval_seconds,
        id="scan_cycle",
        name="Agent Scan Cycle",
    )

    # Risk Sentinel: check every 5s
    _scheduler.add_job(
        _run_risk_check,
        "interval",
        seconds=settings.risk_check_interval_seconds,
        id="risk_check",
        name="Risk Check",
    )

    # Quant Lab: nightly optimization at 00:00 UTC
    _scheduler.add_job(
        _run_optimization,
        "cron",
        hour=0,
        minute=0,
        id="nightly_optimization",
        name="Nightly Optimization",
    )

    # Agent heartbeat: every 30s
    _scheduler.add_job(
        _run_heartbeats,
        "interval",
        seconds=30,
        id="heartbeats",
        name="Agent Heartbeats",
    )

    # Prediction auto-resolver: every 60s
    _scheduler.add_job(
        _run_prediction_resolver,
        "interval",
        seconds=60,
        id="prediction_resolver",
        name="Prediction Auto-Resolver",
    )

    # ------------------------------------------------------------------
    # Signal Engine jobs — one per supported timeframe.
    # Cron triggers ensure alignment with bar close.
    # Jobs are staggered by a few seconds (second=N) so they never all
    # fire at the same instant and compete for the DB pool.
    # ------------------------------------------------------------------

    # 1-minute bars: fire 2 s after every minute boundary
    _scheduler.add_job(
        _check_1m_signals,
        CronTrigger(minute="*", second=2),
        id="signal_1m",
        name="Signal Check 1m",
        max_instances=1,
        coalesce=True,
    )

    # 5-minute bars: fire 3 s after every 5-minute mark
    _scheduler.add_job(
        _check_5m_signals,
        CronTrigger(minute="0,5,10,15,20,25,30,35,40,45,50,55", second=3),
        id="signal_5m",
        name="Signal Check 5m",
        max_instances=1,
        coalesce=True,
    )

    # 15-minute bars: fire 4 s after every 15-minute mark
    _scheduler.add_job(
        _check_15m_signals,
        CronTrigger(minute="0,15,30,45", second=4),
        id="signal_15m",
        name="Signal Check 15m",
        max_instances=1,
        coalesce=True,
    )

    # 1-hour bars: fire at minute=1 of every hour
    _scheduler.add_job(
        _check_1h_signals,
        CronTrigger(minute=1),
        id="signal_1h",
        name="Signal Check 1h",
        max_instances=1,
        coalesce=True,
    )

    # 4-hour bars: fire at minute=2 of every 4-hour mark
    _scheduler.add_job(
        _check_4h_signals,
        CronTrigger(hour="0,4,8,12,16,20", minute=2),
        id="signal_4h",
        name="Signal Check 4h",
        max_instances=1,
        coalesce=True,
    )

    # Daily bars: fire at 00:03 UTC
    _scheduler.add_job(
        _check_1d_signals,
        CronTrigger(hour=0, minute=3),
        id="signal_1d",
        name="Signal Check 1d",
        max_instances=1,
        coalesce=True,
    )

    _scheduler.start()
    logger.info("Scheduler started with all jobs (including signal engine)")


def stop_scheduler():
    """Shut down the scheduler."""
    global _scheduler
    if _scheduler:
        _scheduler.shutdown()
        _scheduler = None
        logger.info("Scheduler stopped")


def _get_bot_symbols() -> list[str]:
    """Return symbols from the running bot config, falling back to settings."""
    try:
        from src.services.ew_smc_bot import _bot_instance
        if _bot_instance and _bot_instance.config.symbols:
            return _bot_instance.config.symbols
    except Exception:
        pass
    return settings.default_symbols


async def _run_scan_cycle():
    """Run a full scan cycle for all configured symbols."""
    try:
        from src.agents.orchestrator import orchestrator
        for symbol in _get_bot_symbols():
            await orchestrator.run_scan_cycle(symbol)
    except Exception as e:
        logger.error(f"Scan cycle error: {e}")


async def _run_risk_check():
    """Run risk sentinel check."""
    try:
        from src.agents.risk_sentinel import risk_sentinel
        for symbol in _get_bot_symbols():
            await risk_sentinel.run_with_tracking(symbol)
    except Exception as e:
        logger.error(f"Risk check error: {e}")


async def _run_optimization():
    """Run nightly optimization."""
    try:
        from src.agents.quant_lab import quant_lab
        await quant_lab.run_optimization()
    except Exception as e:
        logger.error(f"Optimization error: {e}")


async def _run_heartbeats():
    """Send heartbeats for all agents."""
    try:
        from src.agents.alpha_scout import alpha_scout
        from src.agents.orchestrator import orchestrator
        from src.agents.quant_lab import quant_lab
        from src.agents.risk_sentinel import risk_sentinel
        from src.agents.technical_analyst import technical_analyst

        for agent in [alpha_scout, technical_analyst, risk_sentinel, orchestrator, quant_lab]:
            await agent.heartbeat()
    except Exception as e:
        logger.error(f"Heartbeat error: {e}")


async def _run_prediction_resolver():
    """Resolve all expired predictions and distribute pools."""
    try:
        from src.services.prediction_service import prediction_service
        await prediction_service.resolve_expired_predictions()
    except Exception as exc:
        logger.error(f"Prediction resolver error: {exc}")


# ------------------------------------------------------------------
# Signal Engine jobs — thin wrappers so APScheduler can call them
# ------------------------------------------------------------------

async def _check_signals_for_timeframe(timeframe: str) -> None:
    """Generic dispatcher — imported per-timeframe by the typed wrappers below."""
    try:
        from src.services.signal_engine import signal_engine
        signals = await signal_engine.check_signals(timeframe)
        if signals:
            logger.info("Signal check complete: timeframe=%s new_signals=%d", timeframe, len(signals))
    except Exception as exc:
        logger.error("Signal check error: timeframe=%s error=%s", timeframe, exc)


async def _check_1m_signals() -> None:
    """Check signals for 1-minute bars."""
    await _check_signals_for_timeframe("1m")


async def _check_5m_signals() -> None:
    """Check signals for 5-minute bars."""
    await _check_signals_for_timeframe("5m")


async def _check_15m_signals() -> None:
    """Check signals for 15-minute bars."""
    await _check_signals_for_timeframe("15m")


async def _check_1h_signals() -> None:
    """Check signals for 1-hour bars."""
    await _check_signals_for_timeframe("1h")


async def _check_4h_signals() -> None:
    """Check signals for 4-hour bars."""
    await _check_signals_for_timeframe("4h")


async def _check_1d_signals() -> None:
    """Check signals for daily bars."""
    await _check_signals_for_timeframe("1d")
