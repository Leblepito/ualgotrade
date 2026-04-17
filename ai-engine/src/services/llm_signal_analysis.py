"""LLM-powered trading signal analysis service.

SECURITY: ANTHROPIC_API_KEY required; falls back to NEUTRAL if missing.
No exec/eval -- JSON parsing only.
"""

from __future__ import annotations
import asyncio
import json
import logging
import os
from typing import Any

logger = logging.getLogger(__name__)

_SIGNAL_SYSTEM_PROMPT = """You are a professional crypto technical analyst and trading strategist.
You receive raw indicator data. Analyze it and produce a trading signal in the exact JSON format below.

ANALYSIS RULES:
1. Priority order: Market structure > Trend > Support/Resistance > Indicators
2. Multi-timeframe confirmation mandatory: at least 2 timeframes must agree
3. Risk/Reward minimum 2:1
4. Provide a confidence score (0-100) for every signal
5. Give EXACT numeric values for entry, stop_loss, take_profit_1, take_profit_2
6. If insufficient confluence, return direction="NEUTRAL"

OUTPUT FORMAT (valid JSON only, no markdown, no extra text):
{
  "symbol": "BTCUSDT",
  "direction": "LONG|SHORT|NEUTRAL",
  "confidence": 0-100,
  "entry": number,
  "stop_loss": number,
  "take_profit_1": number,
  "take_profit_2": number,
  "risk_reward": number,
  "timeframes_aligned": "X/Y",
  "reasoning": "Max 3 sentences. Concrete justification only.",
  "indicators_used": ["RSI", "MACD", "BB"]
}

FORBIDDEN:
- Vague language: probably, maybe, could be, might
- Confidence < 50 for LONG or SHORT -- return NEUTRAL
- Missing stop_loss (null FORBIDDEN)
- risk_reward < 2.0 -- return NEUTRAL
"""


class LLMSignalAnalysis:
    """Produce structured trading signals from raw indicator data via Anthropic."""

    async def analyze(
        self,
        symbol: str,
        indicator_data: dict,
        model: str = "claude-sonnet-4-6",
    ) -> dict:
        api_key = os.getenv("ANTHROPIC_API_KEY", "")
        if not api_key or api_key.startswith("sk-ant-test"):
            return self._neutral(symbol, "LLM unavailable")

        try:
            from anthropic import AsyncAnthropic
        except ImportError:
            return self._neutral(symbol, "anthropic not installed")

        user_message = self._build_user_message(symbol, indicator_data)
        try:
            client = AsyncAnthropic(api_key=api_key)
            response = await asyncio.wait_for(
                client.messages.create(
                    model=model,
                    max_tokens=1024,
                    system=_SIGNAL_SYSTEM_PROMPT,
                    messages=[{"role": "user", "content": user_message}],
                ),
                timeout=30.0,
            )
        except asyncio.TimeoutError:
            logger.error("Anthropic signal analysis timed out for %s", symbol)
            return self._neutral(symbol, "LLM timeout")
        except Exception as exc:
            logger.error("Anthropic signal analysis failed for %s: %s", symbol, exc)
            return self._neutral(symbol, str(exc))

        raw_text = response.content[0].text if response.content else ""
        return self._parse_response(symbol, raw_text)

    def _build_user_message(self, symbol: str, indicator_data: dict) -> str:
        LABELS = {
            "direction": "Direction", "rsi": "RSI", "macd_signal": "MACD signal",
            "bb_position": "Bollinger position", "trend": "Trend",
            "support": "Support", "resistance": "Resistance", "current_price": "Current price",
        }
        lines = [f"Symbol: {symbol}", ""]
        for tf, data in indicator_data.items():
            lines.append(f"## {tf} Timeframe")
            for key, value in data.items():
                label = LABELS.get(key)
                if label:
                    val = value.get("value") if isinstance(value, dict) else value
                    lines.append(f"  {label}: {val}")
            lines.append("")
        lines.append("Produce a structured signal based on the data above.")
        return "\n".join(lines)

    def _parse_response(self, symbol: str, raw_text: str) -> dict:
        import re
        match = re.search(r"\{[\s\S]*\}", raw_text.strip())
        if not match:
            return self._neutral(symbol, "No JSON in LLM response")
        try:
            parsed: dict = json.loads(match.group())
        except json.JSONDecodeError as exc:
            logger.warning("JSON parse failed for %s: %s", symbol, exc)
            return self._neutral(symbol, "JSON parse error")

        direction = parsed.get("direction", "NEUTRAL").upper()
        try:
            confidence = float(parsed.get("confidence", 0))
        except (TypeError, ValueError):
            return self._neutral(symbol, "confidence is not numeric")
        stop_loss = parsed.get("stop_loss")
        try:
            risk_reward = float(parsed.get("risk_reward", 0))
        except (TypeError, ValueError):
            return self._neutral(symbol, "risk_reward is not numeric")

        if direction in ("LONG", "SHORT"):
            if confidence < 50:
                return self._neutral(symbol, f"confidence {confidence} below 50")
            if stop_loss is None:
                return self._neutral(symbol, "stop_loss missing")
            if risk_reward < 2.0:
                return self._neutral(symbol, f"risk_reward {risk_reward:.2f} below 2.0")

        parsed.update(direction=direction, symbol=symbol, source="llm")
        return parsed

    @staticmethod
    def _neutral(symbol: str, reason: str) -> dict:
        return {
            "symbol": symbol, "direction": "NEUTRAL", "confidence": 0,
            "entry": None, "stop_loss": None, "take_profit_1": None, "take_profit_2": None,
            "risk_reward": 0, "timeframes_aligned": "0/3",
            "reasoning": reason, "indicators_used": [], "source": "fallback",
        }


llm_signal_analysis = LLMSignalAnalysis()
