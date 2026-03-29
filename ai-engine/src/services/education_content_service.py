"""Education Content Service — module/lesson registry and quiz evaluation.

Provides structured course content (in-memory) and aggregates user progress
from the existing academy_progress DB table.
"""

from __future__ import annotations

import asyncio
import logging
from typing import Optional

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Module / Lesson registry (in-memory)
# ---------------------------------------------------------------------------

MODULES: list[dict] = [
    {
        "id": "technical-analysis",
        "title": "Technical Analysis Fundamentals",
        "description": "Learn to read charts, identify patterns, and use price action for trading decisions.",
        "difficulty": "beginner",
        "lessons": [
            {
                "slug": "candlestick-basics",
                "title": "Candlestick Basics",
                "order": 1,
                "content": (
                    "Candlestick charts show open, high, low, close (OHLC) for each time period. "
                    "The body represents the range between open and close. Wicks (shadows) show the "
                    "high and low extremes. A green/white candle closes higher than it opens (bullish). "
                    "A red/black candle closes lower than it opens (bearish). "
                    "Key patterns: Doji (open ≈ close — indecision), Hammer (long lower wick — "
                    "bullish reversal), Shooting Star (long upper wick — bearish reversal), "
                    "Engulfing (body fully engulfs prior candle — strong reversal signal)."
                ),
                "quiz": [
                    {
                        "id": "q1",
                        "question": "What does a long lower wick indicate?",
                        "options": [
                            "Strong selling pressure",
                            "Strong buying pressure",
                            "No activity",
                            "Market close",
                        ],
                        "correct": 1,
                        "explanation": "A long lower wick shows buyers pushed price back up from lows.",
                    },
                    {
                        "id": "q2",
                        "question": "What is a doji candle?",
                        "options": [
                            "Large body candle",
                            "Open equals close",
                            "Gap up candle",
                            "Trend candle",
                        ],
                        "correct": 1,
                        "explanation": "A doji forms when opening and closing prices are virtually equal.",
                    },
                ],
            },
            {
                "slug": "support-resistance",
                "title": "Support & Resistance",
                "order": 2,
                "content": (
                    "Support levels are price floors where buying interest prevents further decline. "
                    "Resistance levels are price ceilings where selling pressure halts advances. "
                    "These levels are identified by prior swing highs and lows, round numbers, and "
                    "high-volume price clusters. Role reversal: broken support often becomes resistance "
                    "and vice versa. The more times a level is tested without breaking, the stronger it "
                    "becomes — but a clean break with volume signals a genuine breakout."
                ),
                "quiz": [
                    {
                        "id": "q1",
                        "question": "What happens when support is broken?",
                        "options": [
                            "It becomes resistance",
                            "It disappears",
                            "Price always bounces",
                            "Volume drops",
                        ],
                        "correct": 0,
                        "explanation": "Broken support often becomes resistance (role reversal).",
                    },
                ],
            },
            {
                "slug": "trend-identification",
                "title": "Trend Identification",
                "order": 3,
                "content": (
                    "An uptrend consists of higher highs (HH) and higher lows (HL). "
                    "A downtrend consists of lower highs (LH) and lower lows (LL). "
                    "A sideways (ranging) market shows roughly equal highs and lows. "
                    "Trend confirmation tools: moving averages (price above MA200 = long-term uptrend), "
                    "trendlines connecting swing lows in uptrends, ADX above 25 signals strong trend. "
                    "Market Structure Break (MSB): a lower low in an uptrend signals potential reversal."
                ),
                "quiz": [
                    {
                        "id": "q1",
                        "question": "What defines an uptrend?",
                        "options": [
                            "Lower highs",
                            "Higher highs and higher lows",
                            "Flat prices",
                            "Decreasing volume",
                        ],
                        "correct": 1,
                        "explanation": "Uptrends are defined by a series of higher highs and higher lows.",
                    },
                ],
            },
        ],
    },
    {
        "id": "risk-management",
        "title": "Risk Management",
        "description": "Master position sizing, stop-loss placement, and portfolio risk control.",
        "difficulty": "beginner",
        "lessons": [
            {
                "slug": "position-sizing",
                "title": "Position Sizing",
                "order": 1,
                "content": (
                    "Position size = (Account * Risk%) / |Entry - StopLoss|. "
                    "Example: $10,000 account, 2% risk ($200), SL $100 away → 2 units. "
                    "Maximum risk per trade: 2% of account. "
                    "Maximum exposure per asset: 25% of account. "
                    "Kelly Criterion: f = (b*p - q) / b where b = win/loss ratio, p = win rate, q = 1-p. "
                    "Use Half-Kelly in practice: f/2. Never risk more than you can afford to lose."
                ),
                "quiz": [
                    {
                        "id": "q1",
                        "question": (
                            "With $10,000 account, 2% risk, $100 SL distance, "
                            "what is the position size?"
                        ),
                        "options": ["$100", "$200", "$2,000", "$1,000"],
                        "correct": 2,
                        "explanation": "($10,000 * 0.02) / $100 = 2 units, worth $2,000.",
                    },
                ],
            },
            {
                "slug": "stop-loss-strategies",
                "title": "Stop Loss Strategies",
                "order": 2,
                "content": (
                    "ATR-based stops adapt to market volatility: SL = Entry - 1.5 * ATR(14). "
                    "Structure-based stops: place below the nearest swing low (long) or above swing high (short). "
                    "Percentage-based stops: simple but ignores volatility context. "
                    "Trailing stops: lock in profits as price moves in your favor. "
                    "Kill switch: at 15% drawdown from peak, all positions must be closed. "
                    "After TP1 fills (60% of position), move SL to breakeven."
                ),
                "quiz": [
                    {
                        "id": "q1",
                        "question": "Why use ATR-based stop loss?",
                        "options": [
                            "It's simpler",
                            "Adapts to volatility",
                            "Always tighter",
                            "No slippage",
                        ],
                        "correct": 1,
                        "explanation": (
                            "ATR adjusts to current volatility, giving wider stops in volatile markets."
                        ),
                    },
                ],
            },
            {
                "slug": "risk-reward-ratio",
                "title": "Risk/Reward Ratio",
                "order": 3,
                "content": (
                    "A minimum 1:2 risk-reward ratio means potential profit is twice the risk. "
                    "With a 1:2 R/R and 40% win rate: (0.4 * 2) - (0.6 * 1) = +0.2 expectancy per trade. "
                    "Higher R/R allows profitability even with a lower win rate. "
                    "TP placement: TP1 at 1:1.5 (take 60%), TP2 at 1:3 (take remaining 40%). "
                    "Always define your R/R before entering a trade — never move your stop wider."
                ),
                "quiz": [
                    {
                        "id": "q1",
                        "question": "What is the minimum recommended risk/reward ratio?",
                        "options": ["1:0.5", "1:1", "1:2", "1:5"],
                        "correct": 2,
                        "explanation": (
                            "1:2 ensures profitability even with less than 50% win rate."
                        ),
                    },
                ],
            },
        ],
    },
    {
        "id": "indicators-101",
        "title": "Indicators 101",
        "description": "Understand RSI, MACD, Bollinger Bands, and how to combine them.",
        "difficulty": "intermediate",
        "lessons": [
            {
                "slug": "rsi-basics",
                "title": "RSI — Relative Strength Index",
                "order": 1,
                "content": (
                    "RSI measures momentum on a 0-100 scale. Above 70 = overbought, below 30 = oversold. "
                    "Formula: RSI = 100 - 100/(1 + RS), where RS = avg gain / avg loss over 14 periods. "
                    "Uses Wilder smoothing (not simple average). "
                    "Divergence: price makes new high but RSI does not → bearish divergence (reversal signal). "
                    "RSI can stay overbought in strong trends — use 80/20 levels in trending markets."
                ),
                "quiz": [
                    {
                        "id": "q1",
                        "question": "RSI above 70 indicates?",
                        "options": ["Oversold", "Overbought", "Neutral", "No signal"],
                        "correct": 1,
                        "explanation": "RSI > 70 suggests overbought conditions, potential reversal.",
                    },
                ],
            },
            {
                "slug": "macd-basics",
                "title": "MACD — Moving Average Convergence Divergence",
                "order": 2,
                "content": (
                    "MACD = EMA(12) - EMA(26). Signal line = EMA(MACD, 9). Histogram = MACD - Signal. "
                    "Bullish crossover: MACD crosses above signal line (buy signal). "
                    "Bearish crossover: MACD crosses below signal line (sell signal). "
                    "Zero line cross: MACD crossing above zero confirms bullish trend shift. "
                    "Histogram shrinking → momentum loss, potential crossover approaching. "
                    "Best used with trend-following — avoid MACD in ranging markets."
                ),
                "quiz": [
                    {
                        "id": "q1",
                        "question": "A bullish MACD crossover occurs when?",
                        "options": [
                            "MACD crosses below signal",
                            "MACD crosses above signal",
                            "Histogram is zero",
                            "MACD is negative",
                        ],
                        "correct": 1,
                        "explanation": "Bullish crossover: MACD line crosses above the signal line.",
                    },
                ],
            },
            {
                "slug": "bollinger-bands",
                "title": "Bollinger Bands",
                "order": 3,
                "content": (
                    "Bollinger Bands = SMA(20) ± 2 standard deviations. "
                    "Bandwidth = (Upper - Lower) / Middle. Squeeze = low volatility (narrow bands). "
                    "%B = (Price - Lower) / (Upper - Lower): 0 = at lower band, 1 = at upper band. "
                    "Squeeze signals a potential large move (direction unknown — watch for breakout). "
                    "Price touching upper band in uptrend = strength, not overbought. "
                    "Mean reversion: in ranging markets, fade touches of the outer bands."
                ),
                "quiz": [
                    {
                        "id": "q1",
                        "question": "What does a Bollinger Band squeeze indicate?",
                        "options": [
                            "High volatility",
                            "Low volatility, potential breakout",
                            "Trend reversal",
                            "Volume spike",
                        ],
                        "correct": 1,
                        "explanation": (
                            "A squeeze (narrow bands) signals low volatility often preceding a big move."
                        ),
                    },
                ],
            },
        ],
    },
    {
        "id": "elliott-wave",
        "title": "Elliott Wave Theory",
        "description": "Learn the 5-wave impulse and 3-wave correction patterns.",
        "difficulty": "advanced",
        "lessons": [
            {
                "slug": "wave-basics",
                "title": "Wave Structure Basics",
                "order": 1,
                "content": (
                    "Markets move in 5-wave impulse patterns followed by 3-wave corrections (A-B-C). "
                    "Impulse: Waves 1, 3, 5 move with the trend; Waves 2, 4 correct against it. "
                    "Corrective: Wave A drops, Wave B retraces partially, Wave C completes the correction. "
                    "Degrees: Grand Supercycle (centuries) down to minute (hours) — fractals at all scales. "
                    "Identifying the current wave degree requires context from higher timeframes."
                ),
                "quiz": [
                    {
                        "id": "q1",
                        "question": "How many waves in an impulse pattern?",
                        "options": ["3", "4", "5", "8"],
                        "correct": 2,
                        "explanation": (
                            "Impulse patterns have 5 waves: 3 motive (1,3,5) and 2 corrective (2,4)."
                        ),
                    },
                ],
            },
            {
                "slug": "fibonacci-waves",
                "title": "Fibonacci & Wave Relationships",
                "order": 2,
                "content": (
                    "Wave 2 typically retraces 50-61.8% of Wave 1. "
                    "Wave 3 extends to 161.8% of Wave 1 (minimum). "
                    "Wave 4 typically retraces 38.2% of Wave 3. "
                    "Wave 5 often equals Wave 1 in length (100% extension). "
                    "Corrective Wave A-B-C: Wave C often equals Wave A. "
                    "Key Fibonacci levels: 23.6%, 38.2%, 50%, 61.8%, 78.6% (retracements); "
                    "127.2%, 161.8%, 261.8% (extensions)."
                ),
                "quiz": [
                    {
                        "id": "q1",
                        "question": "Wave 3 typically extends to what Fibonacci level?",
                        "options": ["38.2%", "50%", "100%", "161.8%"],
                        "correct": 3,
                        "explanation": "Wave 3 commonly extends to 161.8% of Wave 1.",
                    },
                ],
            },
            {
                "slug": "wave-rules",
                "title": "Elliott Wave Rules & Guidelines",
                "order": 3,
                "content": (
                    "Rule 1: Wave 2 never retraces beyond the start of Wave 1. "
                    "Rule 2: Wave 3 is never the shortest among waves 1, 3, and 5. "
                    "Rule 3: Wave 4 never enters the price territory of Wave 1. "
                    "Guideline: Wave 3 is usually the longest and most powerful wave. "
                    "Guideline: Alternation — if Wave 2 is sharp, Wave 4 tends to be flat (and vice versa). "
                    "Invalidation: a violation of any rule means the wave count must be re-labeled."
                ),
                "quiz": [
                    {
                        "id": "q1",
                        "question": "Which wave is never the shortest?",
                        "options": ["Wave 1", "Wave 2", "Wave 3", "Wave 5"],
                        "correct": 2,
                        "explanation": "Wave 3 is never the shortest among waves 1, 3, and 5.",
                    },
                ],
            },
        ],
    },
    {
        "id": "trading-psychology",
        "title": "Trading Psychology",
        "description": "Master emotional discipline, FOMO management, and systematic decision-making.",
        "difficulty": "intermediate",
        "lessons": [
            {
                "slug": "emotional-discipline",
                "title": "Emotional Discipline",
                "order": 1,
                "content": (
                    "Fear and greed are the two primary emotions in trading. A trading plan removes emotion "
                    "from decisions. Fear causes: early exits, missing entries, over-tightening stops. "
                    "Greed causes: holding too long, oversizing, revenge trading after losses. "
                    "Solutions: write your plan before the market opens, define entry/exit rules precisely, "
                    "use a trading journal to identify emotional patterns, take breaks after large wins/losses. "
                    "Process-based thinking: judge trades by whether you followed your rules, not by P&L."
                ),
                "quiz": [
                    {
                        "id": "q1",
                        "question": "What is the best defense against emotional trading?",
                        "options": [
                            "Trading more",
                            "Following a written plan",
                            "Watching charts longer",
                            "Using leverage",
                        ],
                        "correct": 1,
                        "explanation": (
                            "A written trading plan with clear rules removes emotional decision-making."
                        ),
                    },
                ],
            },
            {
                "slug": "fomo-management",
                "title": "FOMO Management",
                "order": 2,
                "content": (
                    "FOMO (Fear Of Missing Out) leads to chasing entries at poor prices after a move has "
                    "already occurred. Symptoms: entering after a 10%+ move with no pullback, abandoning "
                    "your setup criteria, increasing size on impulsive entries. "
                    "Solutions: accept that you will miss some trades (this is normal), focus on setups "
                    "not outcomes, use limit orders so you are pulled in at your price, maintain a watchlist "
                    "of 5-10 instruments and trade only those. "
                    "Reminder: there is always another trade. Discipline compounds over hundreds of trades."
                ),
                "quiz": [
                    {
                        "id": "q1",
                        "question": "How to avoid FOMO trades?",
                        "options": [
                            "Enter immediately",
                            "Wait for your setup",
                            "Follow social media",
                            "Increase position size",
                        ],
                        "correct": 1,
                        "explanation": (
                            "Waiting for your predefined setup prevents FOMO-driven entries."
                        ),
                    },
                ],
            },
        ],
    },
]

# Build fast-access indexes
_MODULE_BY_ID: dict[str, dict] = {m["id"]: m for m in MODULES}


# ---------------------------------------------------------------------------
# Service
# ---------------------------------------------------------------------------

class EducationContentService:
    """Provides module/lesson content and quiz evaluation.

    Content is served from the in-memory MODULES registry.
    User progress is aggregated from the DB (academy_progress table) with an
    in-memory fallback when the DB is unavailable.
    """

    def __init__(self) -> None:
        self._db = None

    def _get_db(self):
        if self._db is None:
            from src.services.db import db_pool
            self._db = db_pool
        return self._db

    # ------------------------------------------------------------------
    # Module / Lesson access
    # ------------------------------------------------------------------

    def get_modules(self) -> list[dict]:
        """Return all module summaries (without full lesson content)."""
        summaries = []
        for module in MODULES:
            lesson_count = len(module["lessons"])
            quiz_count = sum(len(l["quiz"]) for l in module["lessons"])
            summaries.append({
                "id": module["id"],
                "title": module["title"],
                "description": module["description"],
                "difficulty": module["difficulty"],
                "lesson_count": lesson_count,
                "quiz_count": quiz_count,
            })
        return summaries

    def get_module_lessons(self, module_id: str) -> list[dict]:
        """Return all lessons for a module (content included, quiz included).

        Raises KeyError when module_id is not found.
        """
        module = _MODULE_BY_ID.get(module_id)
        if module is None:
            raise KeyError(f"Module not found: {module_id!r}")
        # Return a copy without mutating the registry
        return [
            {
                "slug": lesson["slug"],
                "title": lesson["title"],
                "order": lesson["order"],
                "content": lesson["content"],
                "quiz": lesson["quiz"],
                "module_id": module_id,
            }
            for lesson in sorted(module["lessons"], key=lambda l: l["order"])
        ]

    def evaluate_quiz(
        self,
        module_id: str,
        lesson_slug: str,
        answers: dict[str, int],
    ) -> dict:
        """Evaluate quiz answers and return score with per-question feedback.

        Args:
            module_id: ID of the module.
            lesson_slug: Slug of the lesson.
            answers: Mapping of question_id → selected option index (0-based).

        Returns:
            {score, total, percentage, results: list[{question_id, correct,
             selected, correct_answer, explanation}]}

        Raises:
            KeyError: Module or lesson not found.
        """
        module = _MODULE_BY_ID.get(module_id)
        if module is None:
            raise KeyError(f"Module not found: {module_id!r}")

        lesson = next(
            (l for l in module["lessons"] if l["slug"] == lesson_slug),
            None,
        )
        if lesson is None:
            raise KeyError(
                f"Lesson {lesson_slug!r} not found in module {module_id!r}"
            )

        quiz = lesson["quiz"]
        total = len(quiz)
        score = 0
        results = []

        for question in quiz:
            qid = question["id"]
            selected = answers.get(qid)
            # Clamp out-of-range answers to None (treated as unanswered)
            if selected is not None and not (0 <= selected < len(question["options"])):
                selected = None
            correct_index = question["correct"]
            is_correct = selected == correct_index

            if is_correct:
                score += 1

            results.append({
                "question_id": qid,
                "correct": is_correct,
                "selected": selected,
                "correct_answer": correct_index,
                "explanation": question["explanation"],
            })

        percentage = round((score / total) * 100) if total > 0 else 0

        return {
            "score": score,
            "total": total,
            "percentage": percentage,
            "results": results,
        }

    # ------------------------------------------------------------------
    # Progress aggregation
    # ------------------------------------------------------------------

    async def get_user_progress(self, user_id: str) -> dict:
        """Return module-level progress for a user.

        Aggregates completion data from the academy_progress table grouped by
        module. Since the existing academy lessons use their own slug space, we
        cross-reference the slugs defined in each module's lesson list.

        Returns:
            {
                user_id: str,
                modules: [
                    {
                        module_id, title, difficulty,
                        lesson_count, completed_count, percentage
                    }
                ]
            }
        """
        db = self._get_db()

        # Fetch all completed slugs for the user
        completed_slugs: set[str] = set()
        try:
            if db.is_in_memory:
                # In-memory mode — no academy_progress data; return zeros
                pass
            else:
                rows = await db.fetch(
                    "SELECT lesson_slug FROM academy_progress "
                    "WHERE user_id = $1 AND completed = true",
                    user_id,
                )
                completed_slugs = {r["lesson_slug"] for r in rows}
        except Exception as exc:
            logger.warning(
                "get_user_progress DB error for user=%s: %s", user_id, exc
            )

        module_progress = []
        for module in MODULES:
            lessons = module["lessons"]
            lesson_count = len(lessons)
            completed_count = sum(
                1 for l in lessons if l["slug"] in completed_slugs
            )
            percentage = (
                round((completed_count / lesson_count) * 100)
                if lesson_count > 0 else 0
            )
            module_progress.append({
                "module_id": module["id"],
                "title": module["title"],
                "difficulty": module["difficulty"],
                "lesson_count": lesson_count,
                "completed_count": completed_count,
                "percentage": percentage,
            })

        return {
            "user_id": user_id,
            "modules": module_progress,
        }


education_content_service = EducationContentService()
