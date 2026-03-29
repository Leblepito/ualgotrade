"""Dr. Wave AI Tutor API endpoints."""

import logging

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from src.api.rate_limit import limiter
from src.services.drwave_service import drwave_service

logger = logging.getLogger(__name__)

router = APIRouter()


class DrWaveAskRequest(BaseModel):
    question: str = Field(..., min_length=3, max_length=1000, description="Student question")
    context: str | None = Field(None, max_length=500, description="Lesson/module context")
    language: str = Field("en", description="Response language: en, tr")


class DrWaveHintRequest(BaseModel):
    question: str = Field(..., min_length=3, max_length=1000)
    wrong_answer: str = Field(..., max_length=500)
    correct_answer: str = Field(..., max_length=500)
    hint_level: int = Field(1, ge=1, le=3, description="Hint level 1-3 (subtle to direct)")
    language: str = Field("en")


@router.post("/ask")
@limiter.limit("10/minute")
async def drwave_ask(request: Request, body: DrWaveAskRequest) -> dict:
    """Ask Dr. Wave a trading/education question.

    Uses Gemini AI with template fallback for reliability.
    Rate limited to 10 requests per minute.
    """
    try:
        result = await drwave_service.ask(
            question=body.question,
            context=body.context,
            language=body.language,
        )
        return result
    except Exception as e:
        logger.error("Dr. Wave ask failed: %s", e)
        raise HTTPException(status_code=500, detail="Dr. Wave is temporarily unavailable")


@router.post("/hint")
@limiter.limit("10/minute")
async def drwave_hint(request: Request, body: DrWaveHintRequest) -> dict:
    """Get a progressive hint for a wrong quiz answer.

    hint_level: 1 = subtle, 2 = medium, 3 = direct explanation.
    """
    try:
        result = await drwave_service.hint(
            question=body.question,
            wrong_answer=body.wrong_answer,
            correct_answer=body.correct_answer,
            hint_level=body.hint_level,
            language=body.language,
        )
        return result
    except Exception as e:
        logger.error("Dr. Wave hint failed: %s", e)
        raise HTTPException(status_code=500, detail="Dr. Wave is temporarily unavailable")


@router.get("/explain/{concept}")
@limiter.limit("10/minute")
async def drwave_explain(request: Request, concept: str, language: str = "en") -> dict:
    """Get a detailed explanation of a trading concept.

    Known concepts: rsi, macd, bollinger-bands, elliott-wave, fibonacci, smc,
    position-sizing, atr, support-resistance, candlestick-patterns, divergence,
    risk-reward, kill-switch, vwap, ema, order-blocks, fvg, kelly-criterion,
    drawdown, sharpe-ratio
    """
    try:
        result = await drwave_service.explain_concept(
            concept=concept,
            language=language,
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error("Dr. Wave explain failed: %s", e)
        raise HTTPException(status_code=500, detail="Dr. Wave is temporarily unavailable")
