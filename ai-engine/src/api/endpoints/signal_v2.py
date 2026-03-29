"""Signal Engine v2 + Anomaly Detection + Agent Performance endpoints."""

import logging

from fastapi import APIRouter, HTTPException, Query, Request

from src.api.rate_limit import limiter
from src.services.signal_v2_service import signal_v2_service
from src.services.anomaly_service import anomaly_service
from src.services.agent_performance_service import agent_performance_service

logger = logging.getLogger(__name__)

router = APIRouter()


# ── Signal v2 ──────────────────────────────────────────────────────────

@router.get("/v2/{symbol}")
@limiter.limit("30/minute")
async def get_signal_v2(request: Request, symbol: str) -> dict:
    """Generate an enriched signal using multi-TF confluence.

    Checks 1h RSI + 4h MACD + 1d trend. Confidence based on alignment:
    3/3 = HIGH (0.85+), 2/3 = MEDIUM (0.6-0.85), 1/3 = LOW (<0.6).
    """
    try:
        result = await signal_v2_service.generate_signal(symbol)
        return result
    except Exception as e:
        logger.error("Signal v2 generation failed for %s: %s", symbol, e)
        raise HTTPException(status_code=500, detail="Signal generation failed")


# ── Anomaly Detection ──────────────────────────────────────────────────

@router.post("/anomaly/detect/{symbol}")
@limiter.limit("30/minute")
async def detect_anomalies(request: Request, symbol: str) -> dict:
    """Detect market anomalies for a symbol.

    Checks: volume spike (3x avg), BB deviation (%B outside 0-1),
    extreme funding rate (>0.1%), rapid price change (>2% in 5min).
    """
    try:
        result = await anomaly_service.detect(symbol)
        return result
    except Exception as e:
        logger.error("Anomaly detection failed for %s: %s", symbol, e)
        raise HTTPException(status_code=500, detail="Anomaly detection failed")


# ── Agent Performance ──────────────────────────────────────────────────

@router.get("/performance/metrics")
@limiter.limit("30/minute")
async def get_performance_metrics(request: Request) -> dict:
    """Get aggregate agent performance metrics.

    Returns: total signals, hit rate, avg confidence, best agent,
    direction split, status breakdown.
    """
    try:
        result = await agent_performance_service.get_overall_metrics()
        return result
    except Exception as e:
        logger.error("Performance metrics failed: %s", e)
        raise HTTPException(status_code=500, detail="Performance metrics failed")


@router.get("/performance/agent/{agent_name}")
@limiter.limit("30/minute")
async def get_agent_performance(
    request: Request,
    agent_name: str,
    lookback_days: int = Query(30, ge=1, le=365),
) -> dict:
    """Get detailed performance for a specific agent.

    Returns: accuracy, win rate, vote distribution, approved wins/losses.
    """
    try:
        result = await agent_performance_service.get_agent_metrics(
            agent_name=agent_name,
            lookback_days=lookback_days,
        )
        return result
    except Exception as e:
        logger.error("Agent performance failed for %s: %s", agent_name, e)
        raise HTTPException(status_code=500, detail="Agent performance query failed")
