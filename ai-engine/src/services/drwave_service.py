"""Dr. Wave AI Tutor — trading education assistant.

Primary: Google Gemini API
Fallback: Template-based responses for 30+ trading concepts
"""

import logging
from typing import Optional

import httpx

from src.config import settings

logger = logging.getLogger(__name__)

# System prompt for Dr. Wave persona
DR_WAVE_SYSTEM_PROMPT = """You are Dr. Wave, the AI trading tutor for u2Algo platform.
Your role:
- Explain trading concepts clearly with examples
- Guide students to understand, don't just give answers
- Use analogies to make complex concepts accessible
- When giving hints, be progressively more specific based on hint_level
- Always relate concepts back to practical trading scenarios
- Be encouraging but honest about risks
- NEVER give financial advice — always educational context only
- u2coin is a virtual currency (NOT real money) used for gamification

Your expertise: Technical analysis, risk management, Elliott Wave, Smart Money Concepts (SMC),
indicators (RSI, MACD, Bollinger Bands), candlestick patterns, trading psychology.
"""

# Template responses for common concepts (fallback when LLM unavailable)
CONCEPT_TEMPLATES: dict[str, dict] = {
    "rsi": {
        "title": "RSI (Relative Strength Index)",
        "explanation": "RSI measures the speed and magnitude of price changes on a scale of 0-100. Values above 70 suggest overbought conditions (potential sell), while values below 30 suggest oversold (potential buy). RSI uses Wilder's smoothing: RSI = 100 - 100/(1+RS), where RS = average gain / average loss over the period (default 14).",
        "key_points": ["Overbought > 70, Oversold < 30", "Wilder smoothing for calculation", "Divergence between price and RSI signals potential reversals", "Period default: 14"],
        "related": ["macd", "divergence", "momentum"],
    },
    "macd": {
        "title": "MACD (Moving Average Convergence Divergence)",
        "explanation": "MACD measures the relationship between two EMAs. MACD Line = EMA(12) - EMA(26). Signal Line = EMA(MACD, 9). Histogram = MACD - Signal. A bullish crossover occurs when MACD crosses above Signal; bearish when below.",
        "key_points": ["MACD Line = EMA(12) - EMA(26)", "Signal = EMA(MACD, 9)", "Histogram shows momentum", "Crossovers signal entries/exits"],
        "related": ["ema", "rsi", "momentum"],
    },
    "bollinger-bands": {
        "title": "Bollinger Bands",
        "explanation": "Bollinger Bands consist of a middle band (SMA 20) with upper and lower bands at ±2 standard deviations. When bands squeeze (narrow), low volatility signals a potential breakout. %B measures where price is relative to the bands (0=lower, 1=upper).",
        "key_points": ["Middle = SMA(20)", "Upper/Lower = SMA ± 2*StdDev", "Squeeze = low volatility", "%B shows position within bands"],
        "related": ["volatility", "atr", "squeeze"],
    },
    "elliott-wave": {
        "title": "Elliott Wave Theory",
        "explanation": "Markets move in predictable wave patterns: 5-wave impulse (trend direction) followed by 3-wave correction (A-B-C). Wave 3 is typically the longest and strongest. Key rules: Wave 2 never retraces beyond Wave 1 start, Wave 3 is never the shortest, Wave 4 never overlaps Wave 1.",
        "key_points": ["5 impulse waves + 3 corrective waves", "Wave 3 is never the shortest", "Fibonacci ratios define wave relationships", "Wave 2 retraces 50-61.8% of Wave 1"],
        "related": ["fibonacci", "wave-rules", "correction"],
    },
    "fibonacci": {
        "title": "Fibonacci Retracement & Extension",
        "explanation": "Fibonacci levels are derived from the mathematical sequence. Key retracement levels: 23.6%, 38.2%, 50%, 61.8%, 78.6%. Extension levels: 127.2%, 161.8%, 261.8%. Traders use these to identify potential support/resistance and profit targets.",
        "key_points": ["Retracement: 23.6%, 38.2%, 50%, 61.8%, 78.6%", "Extension: 127.2%, 161.8%, 261.8%", "61.8% is the 'golden ratio'", "Used for S/R and TP levels"],
        "related": ["elliott-wave", "support-resistance", "golden-ratio"],
    },
    "smc": {
        "title": "Smart Money Concepts (SMC)",
        "explanation": "SMC analyzes how institutional traders ('smart money') operate. Key concepts: Order Blocks (areas of institutional orders), Fair Value Gaps (FVG — price imbalances), Break of Structure (BOS), Change of Character (CHoCH), and liquidity sweeps (stop hunts).",
        "key_points": ["Order Blocks: institutional entry zones", "FVG: 3-candle imbalance patterns", "BOS: trend continuation signal", "Liquidity sweeps target stop losses"],
        "related": ["order-blocks", "fvg", "liquidity", "market-structure"],
    },
    "position-sizing": {
        "title": "Position Sizing",
        "explanation": "Position size determines how much capital to risk on each trade. Formula: Position Size = (Account * Risk%) / |Entry - StopLoss|. Never risk more than 2% per trade. This ensures survival through losing streaks.",
        "key_points": ["Max 2% risk per trade", "Formula: (Account * Risk%) / |Entry - SL|", "Adjust for volatility (ATR)", "Kelly Criterion for optimal sizing"],
        "related": ["risk-management", "stop-loss", "kelly-criterion"],
    },
    "atr": {
        "title": "ATR (Average True Range)",
        "explanation": "ATR measures market volatility. True Range = max(High-Low, |High-PrevClose|, |Low-PrevClose|). ATR = average of TR over N periods (default 14). Used for dynamic SL/TP: SL = Entry - 1.5*ATR, TP = Entry + 2.0*ATR.",
        "key_points": ["Measures volatility, not direction", "Default period: 14", "Dynamic SL: 1.5 * ATR", "Dynamic TP: 2.0 * ATR"],
        "related": ["volatility", "stop-loss", "position-sizing"],
    },
    "support-resistance": {
        "title": "Support & Resistance",
        "explanation": "Support is a price level where buying pressure prevents further decline. Resistance is where selling pressure prevents further advance. When broken, support becomes resistance and vice versa (role reversal). Types: horizontal (fixed), dynamic (moving averages), trendlines.",
        "key_points": ["Support = buying floor", "Resistance = selling ceiling", "Role reversal on breakout", "Dynamic S/R from moving averages"],
        "related": ["trendlines", "breakout", "price-action"],
    },
    "candlestick-patterns": {
        "title": "Candlestick Patterns",
        "explanation": "Candlestick patterns reveal market sentiment. Bullish: Hammer, Engulfing, Morning Star. Bearish: Shooting Star, Engulfing, Evening Star. Doji indicates indecision. Patterns are more reliable at key S/R levels.",
        "key_points": ["Hammer/Shooting Star: single candle reversal", "Engulfing: strong reversal signal", "Doji: indecision/potential reversal", "Context matters: patterns at S/R are stronger"],
        "related": ["price-action", "support-resistance", "reversal"],
    },
    "divergence": {
        "title": "Divergence (RSI/MACD)",
        "explanation": "Divergence occurs when price and an indicator move in opposite directions. Bullish divergence: price makes lower low, RSI/MACD makes higher low (potential reversal up). Bearish divergence: price makes higher high, indicator makes lower high (potential reversal down).",
        "key_points": ["Bullish: lower price low + higher indicator low", "Bearish: higher price high + lower indicator high", "Hidden divergence confirms trend continuation", "Best used with other confirmations"],
        "related": ["rsi", "macd", "reversal", "momentum"],
    },
    "risk-reward": {
        "title": "Risk/Reward Ratio",
        "explanation": "Risk/Reward ratio compares potential loss to potential profit. A 1:2 ratio means risking $1 to make $2. With 1:2 R:R, you only need 34% win rate to be profitable. Always aim for minimum 1:2.",
        "key_points": ["Minimum 1:2 ratio recommended", "1:2 R:R needs only 34% win rate", "Calculate before entering trade", "Adjust TP/SL to meet ratio"],
        "related": ["position-sizing", "stop-loss", "take-profit"],
    },
    "kill-switch": {
        "title": "Kill Switch (Drawdown Protection)",
        "explanation": "A kill switch automatically stops all trading when drawdown exceeds a threshold (typically 15%). Must be persisted in database (not in-memory) to survive restarts. This is the last line of defense against catastrophic losses.",
        "key_points": ["Default threshold: 15% drawdown", "Must persist in DB, not memory", "Stops all new trades immediately", "Requires manual reset after review"],
        "related": ["risk-management", "drawdown", "position-sizing"],
    },
    "vwap": {
        "title": "VWAP (Volume Weighted Average Price)",
        "explanation": "VWAP = cumulative(typical_price * volume) / cumulative(volume). Typical price = (H+L+C)/3. Institutional traders use VWAP as a benchmark. Price above VWAP = bullish bias, below = bearish bias.",
        "key_points": ["Resets each trading session", "Institutional benchmark price", "Above VWAP = bullish", "Below VWAP = bearish"],
        "related": ["volume", "institutional-trading", "support-resistance"],
    },
    "ema": {
        "title": "EMA (Exponential Moving Average)",
        "explanation": "EMA gives more weight to recent prices than SMA. Multiplier = 2/(period+1). Common periods: 9, 21, 50, 200. EMA crossovers (e.g., 9/21) signal trend changes. Golden cross (50 above 200) = bullish; death cross = bearish.",
        "key_points": ["More responsive than SMA", "Golden cross: 50 EMA above 200 EMA", "Death cross: 50 EMA below 200 EMA", "Common: 9, 21, 50, 200 periods"],
        "related": ["sma", "macd", "trend"],
    },
    "order-blocks": {
        "title": "Order Blocks (SMC)",
        "explanation": "Order blocks are areas where institutional traders placed large orders, causing a strong move. Bullish OB: last bearish candle before a strong bullish move. Bearish OB: last bullish candle before a strong bearish move. Price tends to revisit these zones.",
        "key_points": ["Last opposing candle before strong move", "Institutional entry zones", "Price often returns to test OB", "Best with volume confirmation"],
        "related": ["smc", "fvg", "liquidity"],
    },
    "fvg": {
        "title": "Fair Value Gap (FVG)",
        "explanation": "FVG is a 3-candle pattern where the wicks of candle 1 and candle 3 don't overlap, leaving a gap. This represents an imbalance that price often returns to fill. Bullish FVG: gap between candle 1 high and candle 3 low. Bearish FVG: gap between candle 1 low and candle 3 high.",
        "key_points": ["3-candle imbalance pattern", "Price tends to fill the gap", "Bullish: gap above, Bearish: gap below", "Combine with order blocks for confluence"],
        "related": ["smc", "order-blocks", "price-action"],
    },
    "kelly-criterion": {
        "title": "Kelly Criterion (Position Sizing)",
        "explanation": "Kelly Criterion calculates optimal bet size: f = (bp - q) / b, where b = win/loss ratio, p = win probability, q = 1-p. Half-Kelly (f/2) is recommended for trading to reduce volatility. Never use full Kelly in live trading.",
        "key_points": ["f = (bp - q) / b", "Half-Kelly recommended for trading", "Prevents over-sizing positions", "Requires accurate win rate estimation"],
        "related": ["position-sizing", "risk-management", "bankroll"],
    },
    "drawdown": {
        "title": "Drawdown",
        "explanation": "Drawdown is the peak-to-trough decline in account equity. Max drawdown measures the worst decline. Recovery requires larger gains: 20% loss needs 25% gain, 50% loss needs 100% gain. Professional target: max drawdown under 15-20%.",
        "key_points": ["Peak-to-trough equity decline", "50% loss needs 100% gain to recover", "Professional max DD: 15-20%", "Kill switch triggers at threshold"],
        "related": ["risk-management", "kill-switch", "equity-curve"],
    },
    "sharpe-ratio": {
        "title": "Sharpe Ratio",
        "explanation": "Sharpe Ratio = (Return - Risk-Free Rate) / Standard Deviation. Measures risk-adjusted return. Above 1.0 = acceptable, above 2.0 = good, above 3.0 = excellent. Higher Sharpe means better return per unit of risk.",
        "key_points": ["> 1.0 acceptable, > 2.0 good, > 3.0 excellent", "Risk-adjusted performance metric", "Penalizes volatile returns", "Compare strategies fairly"],
        "related": ["sortino-ratio", "performance", "risk-management"],
    },
}

class DrWaveService:
    """Dr. Wave AI tutor — Gemini primary + template fallback."""

    GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"

    async def ask(self, question: str, context: str | None = None, language: str = "en") -> dict:
        """Answer a student question using Gemini or template fallback."""
        # Try Gemini first
        gemini_response = await self._call_gemini(
            user_prompt=f"Student question: {question}\nContext: {context or 'General trading education'}\nLanguage: {language}",
        )
        if gemini_response:
            return {
                "answer": gemini_response,
                "source": "gemini",
                "confidence": 0.85,
                "related_concepts": self._extract_related_concepts(question),
            }

        # Fallback: template-based
        concept = self._match_concept(question)
        if concept:
            template = CONCEPT_TEMPLATES[concept]
            return {
                "answer": template["explanation"],
                "source": "template",
                "confidence": 0.7,
                "related_concepts": template.get("related", []),
            }

        return {
            "answer": "I don't have specific information about that topic yet. Try asking about RSI, MACD, Bollinger Bands, Elliott Wave, SMC, Fibonacci, risk management, or other trading concepts.",
            "source": "template",
            "confidence": 0.3,
            "related_concepts": ["rsi", "macd", "risk-management"],
        }

    async def hint(self, question: str, wrong_answer: str, correct_answer: str,
                   hint_level: int = 1, language: str = "en") -> dict:
        """Provide progressive hints for wrong quiz answers."""
        # Build hint prompt based on level
        level_instructions = {
            1: "Give a subtle, general hint that points the student in the right direction WITHOUT revealing the answer. Be encouraging.",
            2: "Give a medium hint that narrows down the possibilities. Mention the relevant concept or formula but don't give the answer directly.",
            3: "Give a detailed explanation of why the correct answer is right and why the student's answer was wrong. Be educational and encouraging.",
        }

        prompt = f"""Student answered a quiz question incorrectly.
Question: {question}
Student's answer: {wrong_answer}
Correct answer: {correct_answer}
Hint level: {hint_level}/3

{level_instructions.get(hint_level, level_instructions[3])}
Language: {language}"""

        gemini_response = await self._call_gemini(user_prompt=prompt)
        if gemini_response:
            return {
                "hint": gemini_response,
                "hint_level": hint_level,
                "source": "gemini",
                "has_next_hint": hint_level < 3,
            }

        # Template fallback hints
        fallback_hints = {
            1: f"Think about this concept carefully. What do you know about the relationship described in the question?",
            2: f"You're close! Consider the key principle being tested here. The answer relates to a fundamental trading concept.",
            3: f"The correct answer is: {correct_answer}. {question} — this is an important concept to review.",
        }

        return {
            "hint": fallback_hints.get(hint_level, fallback_hints[3]),
            "hint_level": hint_level,
            "source": "template",
            "has_next_hint": hint_level < 3,
        }

    async def explain_concept(self, concept: str, language: str = "en") -> dict:
        """Explain a trading concept."""
        # Check template first for known concepts
        normalized = concept.lower().replace(" ", "-").replace("_", "-")
        template = CONCEPT_TEMPLATES.get(normalized)

        if template:
            # Try Gemini for enriched explanation
            gemini_response = await self._call_gemini(
                user_prompt=f"Explain the trading concept '{template['title']}' in detail with a practical example. Language: {language}",
            )
            if gemini_response:
                return {
                    "concept": normalized,
                    "title": template["title"],
                    "explanation": gemini_response,
                    "key_points": template["key_points"],
                    "related_concepts": template.get("related", []),
                    "source": "gemini",
                }

            return {
                "concept": normalized,
                "title": template["title"],
                "explanation": template["explanation"],
                "key_points": template["key_points"],
                "related_concepts": template.get("related", []),
                "source": "template",
            }

        # Unknown concept — try Gemini
        gemini_response = await self._call_gemini(
            user_prompt=f"Explain the trading/finance concept '{concept}' simply and clearly with a practical example. Language: {language}",
        )
        if gemini_response:
            return {
                "concept": normalized,
                "title": concept.title(),
                "explanation": gemini_response,
                "key_points": [],
                "related_concepts": self._extract_related_concepts(concept),
                "source": "gemini",
            }

        raise ValueError(f"Unknown concept: {concept}. Try: {', '.join(list(CONCEPT_TEMPLATES.keys())[:10])}")

    async def _call_gemini(self, user_prompt: str) -> str | None:
        """Call Gemini API. Returns None on failure (triggers template fallback)."""
        api_key = settings.gemini_api_key
        if not api_key or api_key == "test-gemini-key":
            return None

        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    self.GEMINI_API_URL,
                    headers={"x-goog-api-key": api_key},
                    json={
                        "system_instruction": {"parts": [{"text": DR_WAVE_SYSTEM_PROMPT}]},
                        "contents": [{"parts": [{"text": user_prompt}]}],
                        "generationConfig": {
                            "temperature": 0.7,
                            "maxOutputTokens": 1024,
                        },
                    },
                )
                if resp.status_code != 200:
                    logger.warning("Gemini API error %d: %s", resp.status_code, resp.text[:200])
                    return None
                data = resp.json()
                candidates = data.get("candidates", [])
                if candidates:
                    parts = candidates[0].get("content", {}).get("parts", [])
                    if parts:
                        return parts[0].get("text", "").strip()
        except Exception as e:
            logger.warning("Gemini API call failed: %s", e)
        return None

    def _match_concept(self, text: str) -> str | None:
        """Find the best matching concept template for a question."""
        text_lower = text.lower()
        best_match = None
        best_score = 0

        for key, template in CONCEPT_TEMPLATES.items():
            score = 0
            # Check key in text
            key_words = key.replace("-", " ").split()
            for word in key_words:
                if word in text_lower:
                    score += 2
            # Check title words
            title_words = template["title"].lower().split()
            for word in title_words:
                if len(word) > 2 and word in text_lower:
                    score += 1
            if score > best_score:
                best_score = score
                best_match = key

        return best_match if best_score >= 2 else None

    def _extract_related_concepts(self, text: str) -> list[str]:
        """Extract concept keywords from text."""
        text_lower = text.lower()
        related = []
        for key in CONCEPT_TEMPLATES:
            if key.replace("-", " ") in text_lower or key in text_lower:
                related.append(key)
        return related[:5]


drwave_service = DrWaveService()
