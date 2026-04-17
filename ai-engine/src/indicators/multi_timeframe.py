"""Multi-timeframe analysis orchestrator.

Accepts a dict mapping timeframe labels to close-price arrays and runs RSI,
MACD, and Bollinger Bands on each.  Returns per-timeframe results plus a
consensus direction and strength score.
"""

import numpy as np
from src.indicators.rsi import compute_rsi
from src.indicators.macd import compute_macd
from src.indicators.bollinger import compute_bollinger

# Minimum bars required before any analysis is attempted for a timeframe
_MIN_BARS = 30


def _sma(closes: np.ndarray, period: int) -> float:
    """Return the simple moving average of the last ``period`` values."""
    if len(closes) < period:
        return float(closes[-1]) if len(closes) > 0 else 0.0
    return float(np.mean(closes[-period:]))


def _classify_trend(closes: np.ndarray, rsi_current: float) -> str:
    """Classify the current trend as bullish, bearish, or neutral.

    Rules:
        bullish  – close > SMA(50) AND RSI > 50
        bearish  – close < SMA(50) AND RSI < 50
        neutral  – everything else
    """
    if len(closes) == 0:
        return "neutral"

    close = float(closes[-1])
    sma50 = _sma(closes, 50)

    if close > sma50 and rsi_current > 50.0:
        return "bullish"
    if close < sma50 and rsi_current < 50.0:
        return "bearish"
    return "neutral"


def analyze_multi_timeframe(tf_data: dict[str, np.ndarray]) -> dict:
    """Run technical analysis across multiple timeframes and produce consensus.

    Args:
        tf_data: Mapping of timeframe label (e.g. "1m", "5m", "1h") to a 1-D
                 numpy array of closing prices, oldest first.  Timeframes with
                 fewer than 30 bars are skipped (a warning key is added to
                 their sub-dict instead of indicator results).

    Returns:
        dict with keys:
            timeframes  – dict of tf_label -> per-timeframe result dict
                          Each result contains: rsi, macd, bollinger, trend,
                          close, and optionally "warning" when data is sparse.
            consensus   – "bullish" | "bearish" | "neutral"
            strength    – float 0.0-1.0: fraction of timeframes that agree
                          with the consensus direction
    """
    if not tf_data:
        return {
            "timeframes": {},
            "consensus": "neutral",
            "strength": 0.0,
        }

    timeframes: dict = {}
    trend_votes: list[str] = []

    for label, closes in tf_data.items():
        closes_arr = np.asarray(closes, dtype=float)

        if len(closes_arr) < _MIN_BARS:
            timeframes[label] = {
                "warning": f"Insufficient data: {len(closes_arr)} bars (minimum {_MIN_BARS})",
                "close": round(float(closes_arr[-1]), 8) if len(closes_arr) > 0 else 0.0,
                "trend": "neutral",
            }
            trend_votes.append("neutral")
            continue

        rsi_result = compute_rsi(closes_arr)
        macd_result = compute_macd(closes_arr)
        bollinger_result = compute_bollinger(closes_arr)
        trend = _classify_trend(closes_arr, rsi_result["current"])

        timeframes[label] = {
            "rsi": rsi_result,
            "macd": macd_result,
            "bollinger": bollinger_result,
            "trend": trend,
            "close": round(float(closes_arr[-1]), 8),
        }
        trend_votes.append(trend)

    # Build consensus from votes (ignoring "neutral" votes for direction count)
    total = len(trend_votes)
    if total == 0:
        return {"timeframes": timeframes, "consensus": "neutral", "strength": 0.0}

    bull_count = trend_votes.count("bullish")
    bear_count = trend_votes.count("bearish")

    if bull_count > bear_count:
        consensus = "bullish"
        strength = round(bull_count / total, 4)
    elif bear_count > bull_count:
        consensus = "bearish"
        strength = round(bear_count / total, 4)
    else:
        consensus = "neutral"
        # Both are equal (or both zero) — strength reflects non-neutral fraction
        non_neutral = bull_count + bear_count
        strength = round(non_neutral / total / 2.0, 4)

    return {
        "timeframes": timeframes,
        "consensus": consensus,
        "strength": strength,
    }
