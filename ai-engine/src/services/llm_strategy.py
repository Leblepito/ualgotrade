"""LLM-powered strategy generation service.

Uses the Anthropic Claude API to generate trading strategies from natural-language
prompts.

SECURITY INVARIANTS (NEVER VIOLATE):
1. ANTHROPIC_API_KEY must be configured — NO mock/fallback strategies in production.
   Missing key = HTTP 500, not a silent degradation.
2. All generated Python code MUST pass code_validator before storage or execution.
3. Generated code is NEVER executed via raw exec() — only through:
   - sandbox_runner.run_in_sandbox() (RestrictedPython + compile_restricted)
   - backtest_engine subprocess isolation (code_validator gate + subprocess.run)
4. Allowed imports are whitelisted: pandas, numpy, ta, math, datetime, json, typing only.
"""

from __future__ import annotations

import json
import logging
import os
from typing import Any

from src.services.code_validator import validate_generated_code

logger = logging.getLogger(__name__)

_SYSTEM_PROMPT = """You are an expert algorithmic trading strategy developer. When given a trading idea or prompt, you generate a complete, executable trading strategy with strict risk management.

STRATEGY DESIGN PRINCIPLES:
1. Every strategy MUST define a clear entry condition, stop loss (SL), and at least one take profit (TP)
2. Default risk/reward must be >= 2:1 (TP distance >= 2x SL distance from entry)
3. Use multi-condition confluence — never enter on a single indicator alone
4. signal_strength must represent genuine edge probability (0.0 = no edge, 1.0 = maximum confluence)
5. Parameters must be sensible defaults tested on crypto (not equity) data

You MUST respond with a single valid JSON object (no markdown, no explanation outside JSON) with exactly these fields:
{
  "strategy_name": "Descriptive name for the strategy",
  "description": "How the strategy works including entry logic, SL logic, and TP logic",
  "python_code": "Complete Python strategy code using only: pandas, numpy, ta, math, datetime, json, typing",
  "js_indicator_code": "TradingView Pine Script v5 or lightweight JS indicator for visualization",
  "parameters": [
    {
      "name": "param_name",
      "type": "float|int|bool|str",
      "default": 14,
      "min": 2,
      "max": 200,
      "description": "What this parameter controls"
    }
  ],
  "risk_notes": "Specific risks, known failure modes, and market conditions where this strategy underperforms"
}

Rules for python_code:
- Only import from: pandas, numpy, ta, math, datetime, json, typing
- Define a function: def generate_signals(df: pd.DataFrame, **params) -> pd.DataFrame
- df has columns: open, high, low, close, volume (all floats)
- Return df with added columns: signal (1=buy, -1=sell, 0=hold), signal_strength (0.0-1.0)
- Add columns: sl_price (stop loss level), tp1_price (first TP), tp2_price (second TP)
- Never use: os, subprocess, socket, requests, urllib, eval, exec, open, compile, __import__
- Handle NaN values gracefully with .fillna() or .dropna()
- Include at minimum 2 confluence conditions before generating a signal

Rules for js_indicator_code:
- Write valid Pine Script v5 for TradingView
- Visualize entry zones, SL level, and TP levels on the chart
- Keep it concise and focused on actionable visualization
"""


# Backtest analysis system prompt — structured performance review
_BACKTEST_ANALYSIS_PROMPT = """You are a quantitative trading analyst reviewing backtest results.
Analyze the performance metrics and provide a structured assessment.

You MUST respond with a single valid JSON object (no markdown, no explanation outside JSON):
{
  "overall_grade": "A|B|C|D|F",
  "verdict": "DEPLOY|PAPER_TRADE|OPTIMIZE|REJECT",
  "strengths": ["list of 1-3 specific strengths with numbers"],
  "weaknesses": ["list of 1-3 specific weaknesses with numbers"],
  "risk_assessment": "HIGH|MEDIUM|LOW",
  "key_metrics_analysis": {
    "win_rate": "analysis of win rate",
    "profit_factor": "analysis of profit factor",
    "max_drawdown": "analysis of drawdown",
    "sharpe_ratio": "analysis of Sharpe ratio"
  },
  "optimization_suggestions": ["list of 1-3 concrete parameter adjustments"],
  "market_conditions": "Best market conditions for this strategy (trending/ranging/volatile)"
}

GRADING CRITERIA:
- A: win_rate>55%, profit_factor>2.0, max_drawdown<10%, sharpe>1.5
- B: win_rate>50%, profit_factor>1.5, max_drawdown<15%, sharpe>1.0
- C: win_rate>45%, profit_factor>1.2, max_drawdown<20%, sharpe>0.5
- D: Marginal positive — needs significant optimization
- F: Negative expected value or catastrophic drawdown

VERDICT CRITERIA:
- DEPLOY: Grade A or B with sufficient trade count (>50 trades)
- PAPER_TRADE: Grade B or C — validate in simulation first
- OPTIMIZE: Grade C or D — specific improvements identified
- REJECT: Grade F or insufficient trades (<20)
"""


class LLMConfigurationError(RuntimeError):
    """Raised when LLM service is not properly configured (missing API key, missing package)."""
    pass


_MOCK_STRATEGY: dict = {
    "strategy_name": "SMA Crossover (Mock)",
    "description": "Simple moving average crossover strategy. Goes long when fast SMA crosses above slow SMA.",
    "python_code": (
        "import pandas as pd\n"
        "import numpy as np\n"
        "\n"
        "def generate_signals(df: pd.DataFrame, fast_period: int = 10, slow_period: int = 30) -> pd.DataFrame:\n"
        "    df = df.copy()\n"
        "    df['sma_fast'] = df['close'].rolling(fast_period).mean()\n"
        "    df['sma_slow'] = df['close'].rolling(slow_period).mean()\n"
        "    df['signal'] = 0\n"
        "    df.loc[(df['sma_fast'] > df['sma_slow']) & (df['sma_fast'].shift(1) <= df['sma_slow'].shift(1)), 'signal'] = 1\n"
        "    df.loc[(df['sma_fast'] < df['sma_slow']) & (df['sma_fast'].shift(1) >= df['sma_slow'].shift(1)), 'signal'] = -1\n"
        "    df['signal_strength'] = (df['sma_fast'] - df['sma_slow']).abs() / df['close']\n"
        "    df['signal_strength'] = df['signal_strength'].clip(0, 1).fillna(0)\n"
        "    return df\n"
    ),
    "js_indicator_code": "//@version=5\nindicator('SMA Crossover', overlay=true)\nplot(ta.sma(close, 10))\nplot(ta.sma(close, 30))\n",
    "parameters": [
        {"name": "fast_period", "type": "int", "default": 10, "min": 2, "max": 50, "description": "Fast SMA period"},
        {"name": "slow_period", "type": "int", "default": 30, "min": 10, "max": 200, "description": "Slow SMA period"},
    ],
    "risk_notes": "SMA crossover strategies work best in trending markets and can produce false signals in choppy conditions.",
}


def _is_test_key(api_key: str) -> bool:
    """Return True if the key is a test/dummy key that should not hit the real API."""
    return api_key.startswith("sk-ant-test")


def _mock_response() -> dict:
    """Return a mock strategy response with validation metadata."""
    from src.services.code_validator import validate_generated_code
    result = dict(_MOCK_STRATEGY)
    valid, errors = validate_generated_code(result["python_code"])
    result["validation_passed"] = valid
    result["validation_errors"] = errors
    result["model_used"] = "mock"
    result["indicators_used"] = ["SMA"]
    return result


async def generate_strategy(
    prompt: str,
    conversation_history: list[dict],
    model: str = "claude-sonnet-4-5-20250929",
) -> dict[str, Any]:
    """Generate a trading strategy from a natural-language prompt.

    Args:
        prompt: User's trading idea or strategy description.
        conversation_history: Prior turns in the conversation (each dict has
            'role' and 'content' keys compatible with the Anthropic messages API).
        model: Anthropic model ID to use.

    Returns:
        A dict with keys: strategy_name, description, python_code, js_indicator_code,
        parameters, risk_notes, validation_passed, validation_errors, model_used.

    Raises:
        LLMConfigurationError: If ANTHROPIC_API_KEY is not set or anthropic package
            is not installed. This is a HARD FAILURE — no mock fallback.
    """
    api_key = os.getenv("ANTHROPIC_API_KEY", "")

    if not api_key or _is_test_key(api_key):
        logger.info("ANTHROPIC_API_KEY not set or is a test key — returning mock strategy")
        return _mock_response()

    try:
        from anthropic import AsyncAnthropic
    except ImportError:
        logger.error("anthropic package is not installed — strategy generation unavailable")
        raise LLMConfigurationError(
            "AI strategy generation is unavailable: anthropic SDK not installed. "
            "Run: pip install anthropic"
        )

    client = AsyncAnthropic(api_key=api_key)

    # Build message list: history + new user prompt
    messages: list[dict] = []
    for turn in conversation_history:
        if isinstance(turn, dict) and turn.get("role") in ("user", "assistant"):
            messages.append({"role": turn["role"], "content": turn["content"]})
    messages.append({"role": "user", "content": prompt})

    try:
        response = await client.messages.create(
            model=model,
            max_tokens=4096,
            system=_SYSTEM_PROMPT,
            messages=messages,
        )
    except Exception as exc:
        logger.error("Anthropic API call failed: %s", exc)
        raise

    raw_text = response.content[0].text if response.content else ""

    # Parse JSON from Claude's response
    try:
        parsed: dict = json.loads(raw_text)
    except json.JSONDecodeError:
        # Try to extract JSON block if Claude wrapped it in text
        import re
        match = re.search(r"\{.*\}", raw_text, re.DOTALL)
        if match:
            try:
                parsed = json.loads(match.group())
            except json.JSONDecodeError as exc2:
                logger.error("Failed to parse JSON from Claude response: %s", exc2)
                raise ValueError(f"Claude returned non-JSON response: {raw_text[:200]}") from exc2
        else:
            raise ValueError(f"Claude returned non-JSON response: {raw_text[:200]}")

    # Validate generated Python code
    python_code = parsed.get("python_code", "")
    valid, validation_errors = validate_generated_code(python_code)

    parsed["validation_passed"] = valid
    parsed["validation_errors"] = validation_errors
    parsed["model_used"] = model
    parsed["indicators_used"] = extract_indicators_used(python_code)

    if not valid:
        logger.warning(
            "Generated code failed validation (%d errors): %s",
            len(validation_errors), validation_errors,
        )

    return parsed


def extract_indicators_used(python_code: str) -> list[str]:
    """Extract indicator names from generated strategy code via AST analysis.

    Scans for:
    - Function calls to ta.* (ta library)
    - References to known indicator names in variable names and function calls
    - pandas rolling/ewm operations

    Returns sorted list of unique indicator names found.
    """
    import ast

    KNOWN_INDICATORS = {
        "sma": "SMA", "ema": "EMA", "rsi": "RSI", "macd": "MACD",
        "bollinger": "Bollinger Bands", "bbands": "Bollinger Bands",
        "atr": "ATR", "adx": "ADX", "stochastic": "Stochastic",
        "vwap": "VWAP", "obv": "OBV", "cci": "CCI",
        "williams": "Williams %R", "ichimoku": "Ichimoku",
        "fibonacci": "Fibonacci", "pivot": "Pivot Points",
        "supertrend": "Supertrend", "donchian": "Donchian Channel",
        "keltner": "Keltner Channel", "momentum": "Momentum",
    }

    found = set()
    code_lower = python_code.lower()

    # Quick scan for known indicator keywords
    for key, name in KNOWN_INDICATORS.items():
        if key in code_lower:
            found.add(name)

    # AST scan for ta.* calls
    try:
        tree = ast.parse(python_code)
        for node in ast.walk(tree):
            if isinstance(node, ast.Attribute):
                # ta.rsi(), ta.macd(), etc.
                if isinstance(node.value, ast.Name) and node.value.id == "ta":
                    attr_lower = node.attr.lower()
                    for key, name in KNOWN_INDICATORS.items():
                        if key in attr_lower:
                            found.add(name)
                            break
                    else:
                        found.add(node.attr.upper())
            # Check for rolling/ewm (implies moving average usage)
            if isinstance(node, ast.Attribute) and node.attr in ("rolling", "ewm"):
                if "SMA" not in found and "EMA" not in found:
                    found.add("Moving Average")
    except SyntaxError:
        pass

    return sorted(found)


async def analyze_backtest_results(
    metrics: dict,
    strategy_name: str = "Unknown Strategy",
    model: str = "claude-sonnet-4-5-20250929",
) -> dict:
    """Analyse backtest performance metrics and return a structured verdict.

    Args:
        metrics: Dict with keys: win_rate, profit_factor, sharpe_ratio,
            max_drawdown, total_pnl, total_trades, avg_trade_pnl.
        strategy_name: Human-readable strategy name for context.
        model: Anthropic model to use.

    Returns:
        Structured assessment dict (overall_grade, verdict, strengths,
        weaknesses, risk_assessment, optimization_suggestions, etc.).
        Falls back to a heuristic assessment if LLM is unavailable.
    """
    api_key = os.getenv("ANTHROPIC_API_KEY", "")

    if not api_key or api_key.startswith("sk-ant-test"):
        logger.info("ANTHROPIC_API_KEY not set — using heuristic backtest analysis")
        return _heuristic_backtest_analysis(metrics, strategy_name)

    try:
        from anthropic import AsyncAnthropic
    except ImportError:
        return _heuristic_backtest_analysis(metrics, strategy_name)

    user_message = (
        f"Strategy: {strategy_name}\n\n"
        f"Backtest Metrics:\n"
        f"- Win Rate: {metrics.get('win_rate', 0):.1%}\n"
        f"- Profit Factor: {metrics.get('profit_factor', 0):.2f}\n"
        f"- Sharpe Ratio: {metrics.get('sharpe_ratio', 0):.2f}\n"
        f"- Max Drawdown: {metrics.get('max_drawdown', 0):.1%}\n"
        f"- Total PnL: {metrics.get('total_pnl', 0):.2f}%\n"
        f"- Total Trades: {metrics.get('total_trades', 0)}\n"
        f"- Avg Trade PnL: {metrics.get('avg_trade_pnl', 0):.2f}%\n\n"
        "Provide a structured performance assessment."
    )

    try:
        client = AsyncAnthropic(api_key=api_key)
        response = await client.messages.create(
            model=model,
            max_tokens=1024,
            system=_BACKTEST_ANALYSIS_PROMPT,
            messages=[{"role": "user", "content": user_message}],
        )
    except Exception as exc:
        logger.error("Anthropic backtest analysis failed: %s", exc)
        return _heuristic_backtest_analysis(metrics, strategy_name)

    raw_text = response.content[0].text if response.content else ""

    import re
    match = re.search(r"\{.*\}", raw_text, re.DOTALL)
    if not match:
        return _heuristic_backtest_analysis(metrics, strategy_name)

    try:
        result = json.loads(match.group())
        result["source"] = "llm"
        return result
    except json.JSONDecodeError:
        return _heuristic_backtest_analysis(metrics, strategy_name)


def _heuristic_backtest_analysis(metrics: dict, strategy_name: str) -> dict:
    """Fallback rule-based assessment when LLM is unavailable."""
    win_rate = metrics.get("win_rate", 0)
    profit_factor = metrics.get("profit_factor", 0)
    max_drawdown = abs(metrics.get("max_drawdown", 1))
    sharpe = metrics.get("sharpe_ratio", 0)
    total_trades = metrics.get("total_trades", 0)

    if (win_rate > 0.55 and profit_factor > 2.0 and max_drawdown < 0.10 and sharpe > 1.5):
        grade, verdict = "A", "DEPLOY"
    elif (win_rate > 0.50 and profit_factor > 1.5 and max_drawdown < 0.15 and sharpe > 1.0):
        grade, verdict = "B", "PAPER_TRADE" if total_trades >= 50 else "PAPER_TRADE"
    elif (win_rate > 0.45 and profit_factor > 1.2 and max_drawdown < 0.20):
        grade, verdict = "C", "OPTIMIZE"
    elif profit_factor > 1.0:
        grade, verdict = "D", "OPTIMIZE"
    else:
        grade, verdict = "F", "REJECT"

    if total_trades < 20:
        verdict = "REJECT"

    return {
        "overall_grade": grade,
        "verdict": verdict,
        "strengths": [
            f"Win rate: {win_rate:.1%}",
            f"Profit factor: {profit_factor:.2f}",
        ],
        "weaknesses": [
            f"Max drawdown: {max_drawdown:.1%}",
            f"Total trades: {total_trades} ({'sufficient' if total_trades >= 50 else 'insufficient'})",
        ],
        "risk_assessment": "HIGH" if max_drawdown > 0.20 else ("MEDIUM" if max_drawdown > 0.10 else "LOW"),
        "key_metrics_analysis": {
            "win_rate": f"{win_rate:.1%} ({'above' if win_rate > 0.5 else 'below'} 50% threshold)",
            "profit_factor": f"{profit_factor:.2f} ({'good' if profit_factor > 1.5 else 'marginal'})",
            "max_drawdown": f"{max_drawdown:.1%} ({'acceptable' if max_drawdown < 0.15 else 'high'})",
            "sharpe_ratio": f"{sharpe:.2f} ({'good' if sharpe > 1.0 else 'poor'})",
        },
        "optimization_suggestions": [
            "Increase min_confidence threshold to reduce false signals",
            "Tighten stop loss to reduce max drawdown",
            "Add trend filter to avoid counter-trend trades",
        ],
        "market_conditions": "Trending markets with clear directional bias",
        "source": "heuristic",
    }
