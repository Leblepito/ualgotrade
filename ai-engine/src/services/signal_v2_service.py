"""Signal Engine v2 — multi-timeframe confluence + indicator combo scoring.

Generates enriched trading signals by checking RSI, MACD, Bollinger across
1h/4h/1d timeframes and computing confluence-based confidence scores.
"""

import asyncio
import logging
from datetime import datetime, timezone

import httpx
import numpy as np

from src.indicators.rsi import compute_rsi
from src.indicators.macd import compute_macd
from src.indicators.bollinger import compute_bollinger

logger = logging.getLogger(__name__)

BINANCE_KLINES_URL = "https://api.binance.com/api/v3/klines"
CONFLUENCE_TIMEFRAMES = ["1h", "4h", "1d"]


async def _fetch_closes(symbol: str, interval: str, limit: int = 100) -> np.ndarray:
    """Fetch closing prices from Binance REST API."""
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                BINANCE_KLINES_URL,
                params={"symbol": symbol.upper(), "interval": interval, "limit": limit},
            )
            if resp.status_code == 200:
                klines = resp.json()
                return np.array([float(k[4]) for k in klines], dtype=float)
    except Exception as e:
        logger.warning("Binance fetch failed for %s %s: %s", symbol, interval, e)
    return np.array([], dtype=float)


class SignalV2Service:
    """Multi-timeframe confluence signal generator."""

    async def generate_signal(self, symbol: str) -> dict:
        """Generate an enriched signal for a symbol using multi-TF confluence.

        Checks 1h RSI + 4h MACD + 1d trend across 3 timeframes.
        Confidence: 3/3 aligned = HIGH (0.85+), 2/3 = MEDIUM (0.6-0.85), 1/3 = LOW (<0.6)

        Returns:
            dict with: symbol, direction, confidence, entry, sl, tp1, tp2,
            timeframes_aligned, indicators_used, reasoning, tf_details
        """
        # Fetch data for all timeframes concurrently
        fetch_tasks = {
            tf: _fetch_closes(symbol, tf, 100)
            for tf in CONFLUENCE_TIMEFRAMES
        }
        tf_data: dict[str, np.ndarray] = {}
        results = await asyncio.gather(*fetch_tasks.values(), return_exceptions=True)
        for tf, result in zip(fetch_tasks.keys(), results):
            if isinstance(result, np.ndarray) and len(result) >= 30:
                tf_data[tf] = result

        if not tf_data:
            return self._no_signal(symbol, "Insufficient data for all timeframes")

        # Analyze each timeframe
        tf_analyses: dict[str, dict] = {}
        directions: list[str] = []
        indicators_used: set[str] = set()

        for tf, closes in tf_data.items():
            rsi = compute_rsi(closes)
            macd = compute_macd(closes)
            bb = compute_bollinger(closes)

            # Determine direction for this TF
            bullish_signals: float = 0
            bearish_signals: float = 0
            reasons: list[str] = []

            # RSI
            if rsi["oversold"]:
                bullish_signals += 1
                reasons.append(f"RSI oversold ({rsi['current']:.1f})")
                indicators_used.add("RSI")
            elif rsi["overbought"]:
                bearish_signals += 1
                reasons.append(f"RSI overbought ({rsi['current']:.1f})")
                indicators_used.add("RSI")

            # MACD
            if macd["crossover"] == "bullish_cross":
                bullish_signals += 1
                reasons.append("MACD bullish crossover")
                indicators_used.add("MACD")
            elif macd["crossover"] == "bearish_cross":
                bearish_signals += 1
                reasons.append("MACD bearish crossover")
                indicators_used.add("MACD")
            elif macd["current_histogram"] > 0:
                bullish_signals += 0.5
                indicators_used.add("MACD")
            elif macd["current_histogram"] < 0:
                bearish_signals += 0.5
                indicators_used.add("MACD")

            # Bollinger Bands
            if bb["percent_b"] < 0.0:
                bullish_signals += 1
                reasons.append(f"Below BB lower (%B={bb['percent_b']:.2f})")
                indicators_used.add("Bollinger Bands")
            elif bb["percent_b"] > 1.0:
                bearish_signals += 1
                reasons.append(f"Above BB upper (%B={bb['percent_b']:.2f})")
                indicators_used.add("Bollinger Bands")

            # Trend: close vs SMA50
            close = float(closes[-1])
            sma50 = float(np.mean(closes[-50:])) if len(closes) >= 50 else close
            if close > sma50:
                bullish_signals += 0.5
                reasons.append("Above SMA50 (uptrend)")
            elif close < sma50:
                bearish_signals += 0.5
                reasons.append("Below SMA50 (downtrend)")

            tf_direction = "LONG" if bullish_signals > bearish_signals else (
                "SHORT" if bearish_signals > bullish_signals else "NEUTRAL"
            )
            directions.append(tf_direction)

            tf_analyses[tf] = {
                "direction": tf_direction,
                "rsi": rsi["current"],
                "macd_histogram": macd["current_histogram"],
                "bb_percent_b": bb["percent_b"],
                "close": close,
                "sma50": round(sma50, 8),
                "bullish_score": bullish_signals,
                "bearish_score": bearish_signals,
                "reasons": reasons,
            }

        # Calculate confluence
        long_count = sum(1 for d in directions if d == "LONG")
        short_count = sum(1 for d in directions if d == "SHORT")
        total_tfs = len(directions)

        if long_count > short_count:
            direction = "LONG"
            aligned = long_count
        elif short_count > long_count:
            direction = "SHORT"
            aligned = short_count
        else:
            return self._no_signal(symbol, "No clear directional bias across timeframes")

        # Confidence from confluence
        confluence_ratio = aligned / total_tfs
        if confluence_ratio >= 1.0:
            base_confidence = 0.85
        elif confluence_ratio >= 0.67:
            base_confidence = 0.70
        else:
            base_confidence = 0.50

        # Indicator combo boost
        combo_boost = self._indicator_combo_score(tf_analyses, direction)
        confidence = min(0.95, base_confidence + combo_boost)

        # Entry, SL, TP from the primary timeframe (1h if available, else first)
        primary_tf = "1h" if "1h" in tf_data else list(tf_data.keys())[0]
        primary_closes = tf_data[primary_tf]
        entry = float(primary_closes[-1])

        # ATR-based SL/TP
        atr = self._calculate_atr(primary_closes)

        if direction == "LONG":
            sl = entry - 1.5 * atr
            tp1 = entry + 2.0 * atr
            tp2 = entry + 3.0 * atr
        else:
            sl = entry + 1.5 * atr
            tp1 = entry - 2.0 * atr
            tp2 = entry - 3.0 * atr

        risk_reward = abs(tp1 - entry) / abs(entry - sl) if abs(entry - sl) > 0 else 0

        return {
            "symbol": symbol.upper(),
            "direction": direction,
            "confidence": round(confidence, 4),
            "entry": round(entry, 8),
            "stop_loss": round(sl, 8),
            "take_profit_1": round(tp1, 8),
            "take_profit_2": round(tp2, 8),
            "risk_reward": round(risk_reward, 2),
            "timeframes_aligned": f"{aligned}/{total_tfs}",
            "confluence_level": "HIGH" if aligned == total_tfs else ("MEDIUM" if aligned >= 2 else "LOW"),
            "indicators_used": sorted(indicators_used),
            "reasoning": self._build_reasoning(tf_analyses, direction),
            "tf_details": tf_analyses,
            "generated_at": datetime.now(timezone.utc).isoformat(),
        }

    def _indicator_combo_score(self, tf_analyses: dict, direction: str) -> float:
        """Calculate additional confidence from indicator combinations."""
        boost = 0.0
        for tf, analysis in tf_analyses.items():
            rsi = analysis["rsi"]
            bb = analysis["bb_percent_b"]
            macd_hist = analysis["macd_histogram"]

            if direction == "LONG":
                # RSI oversold + BB below lower + MACD bullish = strong combo
                if rsi < 30 and bb < 0.0 and macd_hist > 0:
                    boost = max(boost, 0.10)
                elif (rsi < 30 and bb < 0.2) or (rsi < 30 and macd_hist > 0):
                    boost = max(boost, 0.05)
            else:  # SHORT
                if rsi > 70 and bb > 1.0 and macd_hist < 0:
                    boost = max(boost, 0.10)
                elif (rsi > 70 and bb > 0.8) or (rsi > 70 and macd_hist < 0):
                    boost = max(boost, 0.05)
        return boost

    def _calculate_atr(self, closes: np.ndarray, period: int = 14) -> float:
        """Simplified ATR from closes only (true range approximation)."""
        if len(closes) < period + 1:
            return float(closes[-1]) * 0.02  # fallback 2%
        diffs = np.abs(np.diff(closes[-period - 1:]))
        return float(np.mean(diffs))

    def _build_reasoning(self, tf_analyses: dict, direction: str) -> str:
        """Build human-readable reasoning string."""
        parts = []
        for tf, a in tf_analyses.items():
            if a["direction"] == direction:
                top_reasons = a["reasons"][:2]
                if top_reasons:
                    parts.append(f"{tf}: {', '.join(top_reasons)}")
        return "; ".join(parts) if parts else f"Confluence-based {direction} signal"

    def _no_signal(self, symbol: str, reason: str) -> dict:
        return {
            "symbol": symbol.upper(),
            "direction": "NEUTRAL",
            "confidence": 0.0,
            "entry": None,
            "stop_loss": None,
            "take_profit_1": None,
            "take_profit_2": None,
            "risk_reward": 0,
            "timeframes_aligned": "0/0",
            "confluence_level": "NONE",
            "indicators_used": [],
            "reasoning": reason,
            "tf_details": {},
            "generated_at": datetime.now(timezone.utc).isoformat(),
        }


signal_v2_service = SignalV2Service()
