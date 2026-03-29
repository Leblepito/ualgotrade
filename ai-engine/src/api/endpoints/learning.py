"""AI Learning Loop API endpoints — insights and performance metrics."""

import logging

from fastapi import APIRouter, HTTPException, Query, Request

from src.api.rate_limit import limiter
from src.services.learning_insights_service import learning_insights_service

logger = logging.getLogger(__name__)

router = APIRouter()


@router.get("/insights/{symbol}")
@limiter.limit("60/minute")
async def get_symbol_insights(
    request: Request,
    symbol: str,
    lookback_days: int = Query(30, ge=1, le=365, description="Lookback period in days"),
) -> dict:
    """Get AI learning insights for a specific symbol.

    Returns aggregated lessons: stop categories, regime breakdown,
    top recommendations with confidence scores, and pattern summary.
    """
    try:
        result = await learning_insights_service.get_symbol_insights(
            symbol=symbol.upper(),
            lookback_days=lookback_days,
        )
        return result
    except Exception as e:
        logger.error("Learning insights failed for %s: %s", symbol, e)
        raise HTTPException(status_code=500, detail="Failed to fetch learning insights")


@router.get("/performance")
@limiter.limit("30/minute")
async def get_learning_performance(request: Request) -> dict:
    """Get overall AI learning loop performance metrics.

    Returns: total lessons, velocity, top symbols, category distribution,
    and agent voting accuracy.
    """
    try:
        result = await learning_insights_service.get_learning_performance()
        return result
    except Exception as e:
        logger.error("Learning performance query failed: %s", e)
        raise HTTPException(status_code=500, detail="Failed to fetch learning performance")
