"""Education Hub API endpoints — u2coin economy, academy, predictions, arena."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from src.services.academy_service import academy_service
from src.services.education_content_service import education_content_service
from src.services.prediction_service import prediction_service
from src.services.u2coin_service import InsufficientFundsError, u2coin_service

router = APIRouter()


# ---------------------------------------------------------------------------
# Request / Response models
# ---------------------------------------------------------------------------

class XpConvertRequest(BaseModel):
    user_id: str
    xp_amount: int = Field(gt=0, description="XP to convert")


class CompleteLessonRequest(BaseModel):
    user_id: str
    quiz_score: Optional[int] = Field(None, ge=0, le=100, description="Quiz score 0-100")


class PlaceBetRequest(BaseModel):
    user_id: str
    side: str = Field(..., description="'yes' or 'no'")
    amount: float = Field(gt=0, description="u2coin amount to bet")


class QuizEvaluateRequest(BaseModel):
    module_id: str
    lesson_slug: str
    answers: dict[str, int] = Field(
        ..., description="Map of question_id to selected option index"
    )
    user_id: str | None = None


# ---------------------------------------------------------------------------
# u2coin endpoints
# ---------------------------------------------------------------------------

@router.get("/u2coin/balance")
async def get_balance(user_id: str = Query(..., description="User ID")):
    """Return u2coin balance for a user (creates 1000 default if new user)."""
    bal = await u2coin_service.get_balance(user_id)
    return {
        "user_id": user_id,
        "balance": float(bal["balance"]),
        "total_earned": float(bal["total_earned"]),
        "total_spent": float(bal["total_spent"]),
    }


@router.post("/u2coin/convert-xp")
async def convert_xp(req: XpConvertRequest):
    """Convert XP points to u2coin using tiered level rates."""
    try:
        result = await u2coin_service.convert_xp(req.user_id, req.xp_amount)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return result


# ---------------------------------------------------------------------------
# Academy endpoints
# ---------------------------------------------------------------------------

@router.get("/academy/progress")
async def get_academy_progress(user_id: str = Query(..., description="User ID")):
    """Return lesson progress for all academy lessons."""
    progress = await academy_service.get_progress(user_id)
    return {"user_id": user_id, "lessons": progress}


@router.post("/academy/{slug}/complete")
async def complete_lesson(slug: str, req: CompleteLessonRequest):
    """Mark a lesson as complete and award u2coin.

    Idempotent — calling twice returns already_completed=true without re-awarding.
    """
    try:
        result = await academy_service.complete_lesson(
            req.user_id, slug, req.quiz_score
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return result


# ---------------------------------------------------------------------------
# Prediction endpoints
# ---------------------------------------------------------------------------

@router.get("/predictions/active")
async def get_active_predictions():
    """Return all open predictions that haven't reached their resolve time."""
    preds = await prediction_service.get_active_predictions()
    serialized = []
    for p in preds:
        serialized.append({
            k: str(v) if hasattr(v, "hex") else
               v.isoformat() if hasattr(v, "isoformat") else
               float(v) if hasattr(v, "__float__") and not isinstance(v, (int, float, str, bool, type(None))) else v
            for k, v in p.items()
        })
    return {"predictions": serialized}


@router.get("/predictions/{prediction_id}")
async def get_prediction(prediction_id: str):
    """Return a single prediction by ID."""
    pred = await prediction_service.get_prediction(prediction_id)
    if not pred:
        raise HTTPException(status_code=404, detail="Prediction not found")
    serialized = {
        k: str(v) if hasattr(v, "hex") else
           v.isoformat() if hasattr(v, "isoformat") else
           float(v) if hasattr(v, "__float__") and not isinstance(v, (int, float, str, bool, type(None))) else v
        for k, v in pred.items()
    }
    return serialized


@router.post("/predictions/{prediction_id}/bet")
async def place_bet(prediction_id: str, req: PlaceBetRequest):
    """Place a yes/no bet on a prediction. Deducts u2coin from balance."""
    try:
        bet = await prediction_service.place_bet(
            req.user_id, prediction_id, req.side, req.amount,
        )
    except InsufficientFundsError as e:
        raise HTTPException(status_code=402, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    return {
        "bet_id": str(bet["id"]),
        "prediction_id": prediction_id,
        "side": bet["side"],
        "amount": float(bet["amount"]),
        "odds_at_bet": float(bet["odds_at_bet"]),
        "status": bet["status"],
    }


# ---------------------------------------------------------------------------
# Arena / Leaderboard endpoints
# ---------------------------------------------------------------------------

@router.get("/leaderboard/{period}")
async def get_leaderboard(period: str):
    """Return arena leaderboard for the given period.

    period values: 'all', 'weekly', 'monthly'
    """
    valid_periods = {"all", "weekly", "monthly"}
    if period not in valid_periods:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid period {period!r}. Valid values: {sorted(valid_periods)}",
        )
    rows = await prediction_service.get_leaderboard(period)
    return {
        "period": period,
        "leaderboard": [
            {
                **{k: float(v) if hasattr(v, "__float__") and not isinstance(v, (int, float, str, bool, type(None))) else v
                   for k, v in r.items()},
            }
            for r in rows
        ],
    }


# ---------------------------------------------------------------------------
# Module content endpoints (SCHOOL terminal uses these)
# ---------------------------------------------------------------------------

@router.get("/modules")
async def get_modules():
    """Return all education modules with metadata."""
    modules = education_content_service.get_modules()
    return {"modules": modules}


@router.get("/modules/{module_id}/lessons")
async def get_module_lessons(module_id: str):
    """Return all lessons for a specific module."""
    try:
        lessons = education_content_service.get_module_lessons(module_id)
    except KeyError as e:
        raise HTTPException(status_code=404, detail=str(e))
    return {"module_id": module_id, "lessons": lessons}


@router.post("/quiz/evaluate")
async def evaluate_quiz(req: QuizEvaluateRequest):
    """Evaluate quiz answers and return score with explanations."""
    try:
        result = education_content_service.evaluate_quiz(
            req.module_id, req.lesson_slug, req.answers
        )
    except KeyError as e:
        raise HTTPException(status_code=404, detail=str(e))
    return result


@router.get("/progress/{user_id}")
async def get_user_progress(user_id: str):
    """Return module-level progress for a user."""
    progress = await education_content_service.get_user_progress(user_id)
    return progress
