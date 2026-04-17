"""Technical Analyst Agent — Multi-indicator analysis with Smart Money Concepts.

Role: Technical Analyst
Mission: Synthesize price action, momentum, structure, and volume signals into
         a single directional conviction with precise entry, stop-loss, and take-profit levels.

Indicator stack:
- RSI (momentum oscillator + divergence detection)
- Bollinger Bands (volatility envelope + percent_b + squeeze detection)
- Smart Money Concepts: Order Blocks + Fair Value Gaps + Breaker Blocks (institutional footprint)
- Elliott Wave (wave structure context with nuanced interpretation)
- Support / Resistance (key price levels)
- ATR (volatility-based position sizing with dynamic multipliers)

Signal synthesis: Weighted voting across all indicators with confidence normalization.
"""

import asyncio
import logging

import numpy as np

from src.agents.base_agent import BaseAgent
from src.indicators.bollinger import compute_bollinger
from src.indicators.elliott_wave import detect_elliott_wave
from src.indicators.rsi import compute_rsi
from src.indicators.smc import detect_order_blocks, detect_fvg, detect_breaker_blocks
from src.indicators.support_resistance import detect_support_resistance

logger = logging.getLogger(__name__)

# Minimum candles required for reliable analysis
MIN_CANDLES = 50

# Indicator weights in consensus — must sum to 1.0
INDICATOR_WEIGHTS = {
    "rsi": 0.18,
    "bollinger": 0.15,
    "order_block": 0.22,  # SMC — institutional bias, highest weight
    "fvg": 0.12,          # Fair Value Gaps — structural imbalances
    "breaker_block": 0.05, # Breaker Blocks — converted OB reversal zones
    "support_resistance": 0.15,
    "elliott_wave": 0.13,
}


class TechnicalAnalystAgent(BaseAgent):
    """Multi-indicator technical analysis with Smart Money Concepts.

    Runs all indicators in sequence, weights their signals, and outputs:
    - Direction: LONG / SHORT / NEUTRAL
    - Confidence: 0.0-1.0 (weighted indicator agreement)
    - Entry, Stop-Loss, Take-Profit: ATR-based levels with dynamic multipliers
    - Risk/Reward: TP distance / SL distance
    - Confluence count for transparency
    - Full indicator breakdown for audit trail
    """

    def __init__(self):
        super().__init__(
            name="technical_analyst",
            role="Technical Analysis — SMC, RSI, Bollinger, Elliott, S/R, Breaker Blocks",
            version="2.0.0",
        )

    async def analyze(self, symbol: str, **kwargs) -> dict:
        """Run full technical analysis for a symbol.

        Args:
            symbol: Trading pair e.g. 'BTCUSDT'
            **kwargs:
                candles: list of dicts with 'open', 'high', 'low', 'close', 'volume'
                timeframe: str, e.g. '1h', '4h', '1d' (default '1h')

        Returns:
            Full analysis dict with direction, confidence, levels, and indicator breakdown.
        """
        candles: list[dict] = kwargs.get("candles", [])
        timeframe: str = kwargs.get("timeframe", "1h")

        if not candles or len(candles) < MIN_CANDLES:
            return {
                "agent": self.name,
                "symbol": symbol,
                "timeframe": timeframe,
                "direction": "NEUTRAL",
                "confidence": 0.0,
                "entry_price": None,
                "stop_loss": None,
                "take_profit": None,
                "risk_reward": None,
                "error": f"Insufficient candle data: {len(candles)} < {MIN_CANDLES} required",
            }

        closes = np.array([c["close"] for c in candles], dtype=float)
        highs = np.array([c["high"] for c in candles], dtype=float)
        lows = np.array([c["low"] for c in candles], dtype=float)

        current_price = float(closes[-1])
        atr = self._compute_atr(highs, lows, closes)

        # Run indicator groups in parallel as sub-agents
        indicator_results, pattern_results = await asyncio.gather(
            self._run_indicators(symbol, candles, closes, highs, lows, current_price),
            self._run_patterns(symbol, candles, closes, highs, lows, current_price),
        )
        # Merge sub_signals lists from both groups
        sub_signals: list[tuple[str, float, float, str]] = (
            indicator_results["sub_signals"] + pattern_results["sub_signals"]
        )

        # Synthesize all sub-signals into final direction + confidence
        direction, confidence, reasoning = self._synthesize_weighted(sub_signals)

        # Unpack indicator data needed for the result dict
        rsi_data = indicator_results["rsi_data"]
        bb_data = indicator_results["bb_data"]
        percent_b = indicator_results["percent_b"]
        bb_bandwidth = indicator_results["bb_bandwidth"]
        sr_levels = pattern_results["sr_levels"]
        bullish_obs = indicator_results["bullish_obs"]
        bearish_obs = indicator_results["bearish_obs"]
        breaker_blocks = indicator_results["breaker_blocks"]
        bullish_fvgs = indicator_results["bullish_fvgs"]
        bearish_fvgs = indicator_results["bearish_fvgs"]
        elliott = pattern_results["elliott"]
        zones = indicator_results["zones"]

        # Dynamic ATR multipliers based on volatility regime
        volatility_pct = atr / current_price if current_price > 0 else 0
        if volatility_pct > 0.03:  # High volatility (>3% ATR)
            atr_multiplier_sl = 2.0
            atr_multiplier_tp1 = 3.0
            atr_multiplier_tp2 = 5.0
            atr_multiplier_tp3 = 8.0
        elif volatility_pct < 0.01:  # Low volatility (<1% ATR)
            atr_multiplier_sl = 1.0
            atr_multiplier_tp1 = 1.5
            atr_multiplier_tp2 = 2.5
            atr_multiplier_tp3 = 4.0
        else:  # Normal volatility
            atr_multiplier_sl = 1.5
            atr_multiplier_tp1 = 2.0
            atr_multiplier_tp2 = 3.5
            atr_multiplier_tp3 = 5.5

        if direction == "LONG":
            stop_loss = current_price - atr_multiplier_sl * atr
            take_profit = current_price + atr_multiplier_tp1 * atr
            tp2 = current_price + atr_multiplier_tp2 * atr
            tp3 = current_price + atr_multiplier_tp3 * atr
        elif direction == "SHORT":
            stop_loss = current_price + atr_multiplier_sl * atr
            take_profit = current_price - atr_multiplier_tp1 * atr
            tp2 = current_price - atr_multiplier_tp2 * atr
            tp3 = current_price - atr_multiplier_tp3 * atr
        else:
            stop_loss = None
            take_profit = None
            tp2 = None
            tp3 = None

        sl_dist = abs(stop_loss - current_price) if stop_loss else 0
        tp_dist = abs(take_profit - current_price) if take_profit else 0
        risk_reward = round(tp_dist / sl_dist, 2) if sl_dist > 0 else None

        # Confluence count: how many indicators agree with the chosen direction
        confluence_count = sum(1 for d, c, w, _ in sub_signals if d == direction and c > 0.4)
        total_indicators = len(sub_signals)

        result = {
            "agent": self.name,
            "symbol": symbol,
            "timeframe": timeframe,
            "direction": direction,
            "confidence": round(confidence, 4),
            "entry_price": round(current_price, 8),
            "stop_loss": round(stop_loss, 8) if stop_loss else None,
            "take_profit": round(take_profit, 8) if take_profit else None,
            "tp2": round(tp2, 8) if tp2 else None,
            "tp3": round(tp3, 8) if tp3 else None,
            "risk_reward": risk_reward,
            "atr": round(atr, 8),
            "volatility_regime": (
                "high" if volatility_pct > 0.03
                else "low" if volatility_pct < 0.01
                else "normal"
            ),
            "confluence_count": confluence_count,
            "total_indicators": total_indicators,
            "indicators": {
                "rsi": {**rsi_data, "percent_b": round(percent_b, 4)},
                "bollinger": {
                    k: round(v, 8) if isinstance(v, float) else v
                    for k, v in bb_data.items()
                },
                "bollinger_extra": {
                    "percent_b": round(percent_b, 4),
                    "bandwidth": round(bb_bandwidth, 6),
                },
                "support_resistance": sr_levels,
                "order_blocks": {
                    "bullish_count": len(bullish_obs),
                    "bearish_count": len(bearish_obs),
                },
                "breaker_blocks": {
                    "count": len(breaker_blocks) if breaker_blocks else 0,
                },
                "fvg": {
                    "bullish_count": len(bullish_fvgs),
                    "bearish_count": len(bearish_fvgs),
                },
                "elliott_wave": elliott,
            },
            "reasoning": reasoning,
            "signal_count": len(sub_signals),
            "zones": zones,
            "wave_points": elliott.get("wave_points", []),
        }

        await self.memory.store_decision(symbol, {
            "direction": direction,
            "confidence": confidence,
            "entry_price": current_price,
            "timeframe": timeframe,
            "confluence_count": confluence_count,
        })

        return result

    async def _run_indicators(
        self,
        symbol: str,
        candles: list[dict],
        closes: np.ndarray,
        highs: np.ndarray,
        lows: np.ndarray,
        current_price: float,
    ) -> dict:
        """Sub-task: RSI, Bollinger, SMC Order Blocks, FVG, Breaker Blocks."""
        rsi_data = compute_rsi(closes)
        bb_data = compute_bollinger(closes)
        order_blocks = detect_order_blocks(candles)
        fvg_zones = detect_fvg(candles)
        breaker_blocks = detect_breaker_blocks(candles)

        sub_signals: list[tuple[str, float, float, str]] = []

        # --- RSI (14-period momentum + divergence) ---
        current_rsi = rsi_data.get("current", 50.0)
        if current_rsi < 30:
            sub_signals.append(("LONG", 0.80, INDICATOR_WEIGHTS["rsi"], f"RSI oversold ({current_rsi:.1f})"))
        elif current_rsi < 40:
            sub_signals.append(("LONG", 0.50, INDICATOR_WEIGHTS["rsi"], f"RSI approaching oversold ({current_rsi:.1f})"))
        elif current_rsi > 70:
            sub_signals.append(("SHORT", 0.80, INDICATOR_WEIGHTS["rsi"], f"RSI overbought ({current_rsi:.1f})"))
        elif current_rsi > 60:
            sub_signals.append(("SHORT", 0.50, INDICATOR_WEIGHTS["rsi"], f"RSI approaching overbought ({current_rsi:.1f})"))
        else:
            sub_signals.append(("NEUTRAL", 0.30, INDICATOR_WEIGHTS["rsi"], f"RSI neutral ({current_rsi:.1f})"))

        # RSI divergence detection
        rsi_values = rsi_data.get("values", [])
        if len(rsi_values) >= 20 and len(closes) >= 20:
            rsi_arr = np.array(rsi_values[-20:], dtype=float)
            price_arr = closes[-20:]
            divergence = self._detect_rsi_divergence(price_arr, rsi_arr)
            if divergence == "bullish":
                sub_signals.append(("LONG", 0.70, INDICATOR_WEIGHTS["rsi"] * 0.5,
                                    "RSI bullish divergence (price lower low, RSI higher low)"))
            elif divergence == "bearish":
                sub_signals.append(("SHORT", 0.70, INDICATOR_WEIGHTS["rsi"] * 0.5,
                                    "RSI bearish divergence (price higher high, RSI lower high)"))

        # --- Bollinger Bands (percent_b + bandwidth) ---
        bb_lower = bb_data.get("lower", 0)
        bb_upper = bb_data.get("upper", float("inf"))
        bb_middle = bb_data.get("middle", current_price)
        bb_bandwidth = (bb_upper - bb_lower) / bb_middle if bb_middle > 0 else 0
        percent_b = (current_price - bb_lower) / (bb_upper - bb_lower) if (bb_upper - bb_lower) > 0 else 0.5

        if percent_b <= 0.0:
            sub_signals.append(("LONG", 0.80, INDICATOR_WEIGHTS["bollinger"],
                                f"BB %B={percent_b:.2f} — below lower band, mean reversion"))
        elif percent_b <= 0.15:
            sub_signals.append(("LONG", 0.65, INDICATOR_WEIGHTS["bollinger"],
                                f"BB %B={percent_b:.2f} — near lower band"))
        elif percent_b >= 1.0:
            sub_signals.append(("SHORT", 0.80, INDICATOR_WEIGHTS["bollinger"],
                                f"BB %B={percent_b:.2f} — above upper band, mean reversion"))
        elif percent_b >= 0.85:
            sub_signals.append(("SHORT", 0.65, INDICATOR_WEIGHTS["bollinger"],
                                f"BB %B={percent_b:.2f} — near upper band"))
        elif bb_bandwidth < 0.015:
            sub_signals.append(("NEUTRAL", 0.40, INDICATOR_WEIGHTS["bollinger"],
                                f"BB squeeze (bandwidth={bb_bandwidth:.4f}) — breakout imminent"))
        else:
            sub_signals.append(("NEUTRAL", 0.20, INDICATOR_WEIGHTS["bollinger"],
                                f"BB mid-range (%B={percent_b:.2f}, bw={bb_bandwidth:.4f})"))

        # --- Order Blocks (Smart Money Concepts) — multi-OB proximity ---
        bullish_obs = order_blocks.get("bullish", [])
        bearish_obs = order_blocks.get("bearish", [])

        ob_signal_added = False
        for ob in bullish_obs[-3:]:  # Check 3 most recent
            ob_high = ob.get("high", 0)
            ob_low = ob.get("low", 0)
            if ob_high > 0 and current_price <= ob_high * 1.005:
                proximity = abs(current_price - ob_high) / current_price if current_price > 0 else 1
                strength_boost = min(ob.get("strength", 1.0) / 3.0, 0.15)
                sub_signals.append(("LONG", min(0.75 + strength_boost, 0.90), INDICATOR_WEIGHTS["order_block"],
                                    f"Bullish OB zone {ob_low:.2f}-{ob_high:.2f} (proximity: {proximity:.3%})"))
                ob_signal_added = True
                break  # Best OB found

        for ob in bearish_obs[-3:]:
            ob_low = ob.get("low", float("inf"))
            ob_high = ob.get("high", 0)
            if ob_low < float("inf") and current_price >= ob_low * 0.995:
                proximity = abs(current_price - ob_low) / current_price if current_price > 0 else 1
                strength_boost = min(ob.get("strength", 1.0) / 3.0, 0.15)
                sub_signals.append(("SHORT", min(0.75 + strength_boost, 0.90), INDICATOR_WEIGHTS["order_block"],
                                    f"Bearish OB zone {ob_low:.2f}-{ob_high:.2f} (proximity: {proximity:.3%})"))
                ob_signal_added = True
                break

        if not ob_signal_added and (bullish_obs or bearish_obs):
            sub_signals.append(("NEUTRAL", 0.30, INDICATOR_WEIGHTS["order_block"],
                                f"OBs present but price not near any ({len(bullish_obs)} bull, {len(bearish_obs)} bear)"))

        # --- Breaker Blocks (converted failed OBs — high-probability reversal zones) ---
        for bb in breaker_blocks[-3:] if breaker_blocks else []:
            bb_type = bb.get("type", "")
            bb_high = bb.get("high", 0)
            bb_low = bb.get("low", float("inf"))
            if "bullish" in bb_type and current_price <= bb_high * 1.005:
                sub_signals.append(("LONG", 0.65, INDICATOR_WEIGHTS["breaker_block"],
                                    f"Bullish breaker at {bb_low:.2f}-{bb_high:.2f}"))
                break
            elif "bearish" in bb_type and current_price >= bb_low * 0.995:
                sub_signals.append(("SHORT", 0.65, INDICATOR_WEIGHTS["breaker_block"],
                                    f"Bearish breaker at {bb_low:.2f}-{bb_high:.2f}"))
                break

        # --- Fair Value Gaps (proximity-aware scoring) ---
        bullish_fvgs = fvg_zones.get("bullish", [])
        bearish_fvgs = fvg_zones.get("bearish", [])
        fvg_signal_added = False

        for fvg in bullish_fvgs[-3:]:
            gap_top = fvg.get("top", fvg.get("high", 0))
            gap_bottom = fvg.get("bottom", fvg.get("low", 0))
            if gap_bottom > 0 and gap_top > gap_bottom:
                if gap_bottom <= current_price <= gap_top:
                    sub_signals.append(("LONG", 0.70, INDICATOR_WEIGHTS["fvg"],
                                        f"Price INSIDE bullish FVG {gap_bottom:.2f}-{gap_top:.2f}"))
                    fvg_signal_added = True
                    break
                elif 0 < (current_price - gap_top) / current_price < 0.01:
                    sub_signals.append(("LONG", 0.55, INDICATOR_WEIGHTS["fvg"],
                                        f"Price near bullish FVG fill zone {gap_top:.2f}"))
                    fvg_signal_added = True
                    break

        if not fvg_signal_added:
            for fvg in bearish_fvgs[-3:]:
                gap_top = fvg.get("top", fvg.get("high", 0))
                gap_bottom = fvg.get("bottom", fvg.get("low", 0))
                if gap_top > 0 and gap_top > gap_bottom:
                    if gap_bottom <= current_price <= gap_top:
                        sub_signals.append(("SHORT", 0.70, INDICATOR_WEIGHTS["fvg"],
                                            f"Price INSIDE bearish FVG {gap_bottom:.2f}-{gap_top:.2f}"))
                        fvg_signal_added = True
                        break
                    elif 0 < (gap_bottom - current_price) / current_price < 0.01:
                        sub_signals.append(("SHORT", 0.55, INDICATOR_WEIGHTS["fvg"],
                                            f"Price near bearish FVG fill zone {gap_bottom:.2f}"))
                        fvg_signal_added = True
                        break

        if not fvg_signal_added and (bullish_fvgs or bearish_fvgs):
            sub_signals.append(("NEUTRAL", 0.30, INDICATOR_WEIGHTS["fvg"],
                                f"FVGs present but not proximate ({len(bullish_fvgs)} bull, {len(bearish_fvgs)} bear)"))

        # Extract drawable zone coordinates for chart overlay
        zones = self._extract_zone_coordinates(order_blocks, fvg_zones, breaker_blocks, candles)

        return {
            "sub_signals": sub_signals,
            "rsi_data": rsi_data,
            "bb_data": bb_data,
            "percent_b": percent_b,
            "bb_bandwidth": bb_bandwidth,
            "bullish_obs": bullish_obs,
            "bearish_obs": bearish_obs,
            "breaker_blocks": breaker_blocks,
            "bullish_fvgs": bullish_fvgs,
            "bearish_fvgs": bearish_fvgs,
            "zones": zones,
        }

    def _extract_zone_coordinates(
        self,
        ob_result: dict,
        fvg_result: dict,
        breaker_blocks: list,
        candles: list[dict],
    ) -> list[dict]:
        """Extract drawable zone coordinates from raw indicator results.

        OB/FVG indices are relative to their respective recent slices
        (last 20 candles for OB, last 50 for FVG). We resolve candle_date
        by mapping index into the end of the full candle list.
        """
        zones = []
        ob_lookback = 20
        fvg_lookback = 50

        # Order Blocks (detect_order_blocks uses candles[-20:])
        ob_offset = max(0, len(candles) - ob_lookback)
        for ob in ob_result.get("bullish", []):
            idx = ob.get("index", 0)
            absolute_idx = ob_offset + idx
            candle_date = ""
            if absolute_idx < len(candles):
                c = candles[absolute_idx]
                candle_date = c.get("open_time", c.get("timestamp", ""))
            zones.append({
                "type": "order_block",
                "subtype": "bullish",
                "high": float(ob.get("high", 0)),
                "low": float(ob.get("low", 0)),
                "candle_date": str(candle_date),
                "is_mitigated": ob.get("mitigated", False),
            })

        for ob in ob_result.get("bearish", []):
            idx = ob.get("index", 0)
            absolute_idx = ob_offset + idx
            candle_date = ""
            if absolute_idx < len(candles):
                c = candles[absolute_idx]
                candle_date = c.get("open_time", c.get("timestamp", ""))
            zones.append({
                "type": "order_block",
                "subtype": "bearish",
                "high": float(ob.get("high", 0)),
                "low": float(ob.get("low", 0)),
                "candle_date": str(candle_date),
                "is_mitigated": ob.get("mitigated", False),
            })

        # FVG — uses top/bottom keys (detect_fvg uses candles[-50:])
        fvg_offset = max(0, len(candles) - fvg_lookback)
        for fvg in fvg_result.get("bullish", []):
            idx = fvg.get("index", 0)
            absolute_idx = fvg_offset + idx
            candle_date = ""
            if absolute_idx < len(candles):
                c = candles[absolute_idx]
                candle_date = c.get("open_time", c.get("timestamp", ""))
            zones.append({
                "type": "fvg",
                "subtype": "bullish",
                "high": float(fvg.get("top", fvg.get("high", 0))),
                "low": float(fvg.get("bottom", fvg.get("low", 0))),
                "candle_date": str(candle_date),
            })

        for fvg in fvg_result.get("bearish", []):
            idx = fvg.get("index", 0)
            absolute_idx = fvg_offset + idx
            candle_date = ""
            if absolute_idx < len(candles):
                c = candles[absolute_idx]
                candle_date = c.get("open_time", c.get("timestamp", ""))
            zones.append({
                "type": "fvg",
                "subtype": "bearish",
                "high": float(fvg.get("top", fvg.get("high", 0))),
                "low": float(fvg.get("bottom", fvg.get("low", 0))),
                "candle_date": str(candle_date),
            })

        # Breaker Blocks — flat list with type field "bullish_breaker"/"bearish_breaker"
        # Indices are from detect_order_blocks (ob_lookback=50 when called from detect_breaker_blocks)
        bb_lookback = 50
        bb_offset = max(0, len(candles) - bb_lookback)
        for bb in (breaker_blocks or []):
            bb_type = bb.get("type", "")
            subtype = "bullish" if "bullish" in bb_type else "bearish"
            idx = bb.get("index", 0)
            absolute_idx = bb_offset + idx
            candle_date = ""
            if absolute_idx < len(candles):
                c = candles[absolute_idx]
                candle_date = c.get("open_time", c.get("timestamp", ""))
            zones.append({
                "type": "breaker_block",
                "subtype": subtype,
                "high": float(bb.get("high", 0)),
                "low": float(bb.get("low", 0)),
                "candle_date": str(candle_date),
                "is_mitigated": bb.get("mitigated", False),
            })

        return zones

    async def _run_patterns(
        self,
        symbol: str,
        candles: list[dict],
        closes: np.ndarray,
        highs: np.ndarray,
        lows: np.ndarray,
        current_price: float,
    ) -> dict:
        """Sub-task: Elliott Wave and Support/Resistance."""
        sr_levels = detect_support_resistance(highs, lows, closes)
        elliott = detect_elliott_wave(closes)

        sub_signals: list[tuple[str, float, float, str]] = []

        # --- Support / Resistance ---
        nearest_support = sr_levels.get("nearest_support")
        nearest_resistance = sr_levels.get("nearest_resistance")

        if nearest_support and current_price <= nearest_support * 1.008:
            proximity_pct = abs(current_price - nearest_support) / current_price
            confidence = max(0.70 - proximity_pct * 10, 0.40)
            sub_signals.append(("LONG", confidence, INDICATOR_WEIGHTS["support_resistance"],
                                f"Near support {nearest_support:.4f} ({proximity_pct:.2%} away)"))
        elif nearest_resistance and current_price >= nearest_resistance * 0.992:
            proximity_pct = abs(current_price - nearest_resistance) / current_price
            confidence = max(0.70 - proximity_pct * 10, 0.40)
            sub_signals.append(("SHORT", confidence, INDICATOR_WEIGHTS["support_resistance"],
                                f"Near resistance {nearest_resistance:.4f} ({proximity_pct:.2%} away)"))

        # --- Elliott Wave (nuanced interpretation with trend context) ---
        wave_count = elliott.get("wave_count")
        wave_trend = elliott.get("trend", "unknown")
        if wave_count:
            if wave_count == 1 and wave_trend == "bullish":
                sub_signals.append(("LONG", 0.45, INDICATOR_WEIGHTS["elliott_wave"],
                                    "Elliott wave 1 start — early impulse (low confidence)"))
            elif wave_count == 2:
                sub_signals.append(("LONG", 0.65, INDICATOR_WEIGHTS["elliott_wave"],
                                    "Elliott wave 2 correction ending — wave 3 (strongest) expected"))
            elif wave_count == 3 and wave_trend == "bullish":
                sub_signals.append(("LONG", 0.55, INDICATOR_WEIGHTS["elliott_wave"],
                                    "Elliott wave 3 in progress — strongest impulse, ride the trend"))
            elif wave_count == 3 and wave_trend != "bullish":
                sub_signals.append(("SHORT", 0.45, INDICATOR_WEIGHTS["elliott_wave"],
                                    "Elliott wave 3 peak region — potential distribution"))
            elif wave_count == 4:
                sub_signals.append(("LONG", 0.55, INDICATOR_WEIGHTS["elliott_wave"],
                                    "Elliott wave 4 correction — wave 5 push expected"))
            elif wave_count == 5:
                sub_signals.append(("SHORT", 0.70, INDICATOR_WEIGHTS["elliott_wave"],
                                    "Elliott wave 5 terminal — ABC correction imminent"))
            else:
                sub_signals.append(("NEUTRAL", 0.35, INDICATOR_WEIGHTS["elliott_wave"],
                                    f"Elliott wave {wave_count} — corrective pattern"))

        return {
            "sub_signals": sub_signals,
            "sr_levels": sr_levels,
            "elliott": elliott,
        }

    def _detect_rsi_divergence(
        self, prices: np.ndarray, rsi_values: np.ndarray
    ) -> str | None:
        """Detect RSI divergence over a window of data.

        Returns 'bullish', 'bearish', or None.
        """
        if len(prices) < 10 or len(rsi_values) < 10:
            return None

        # Split into two halves and compare lows/highs
        mid = len(prices) // 2
        first_half_prices = prices[:mid]
        second_half_prices = prices[mid:]
        first_half_rsi = rsi_values[:mid]
        second_half_rsi = rsi_values[mid:]

        # Bullish divergence: price makes lower low, RSI makes higher low
        price_low1 = float(np.min(first_half_prices))
        price_low2 = float(np.min(second_half_prices))
        rsi_low1 = float(np.min(first_half_rsi))
        rsi_low2 = float(np.min(second_half_rsi))

        if price_low2 < price_low1 and rsi_low2 > rsi_low1:
            return "bullish"

        # Bearish divergence: price makes higher high, RSI makes lower high
        price_high1 = float(np.max(first_half_prices))
        price_high2 = float(np.max(second_half_prices))
        rsi_high1 = float(np.max(first_half_rsi))
        rsi_high2 = float(np.max(second_half_rsi))

        if price_high2 > price_high1 and rsi_high2 < rsi_high1:
            return "bearish"

        return None

    def _synthesize_weighted(
        self, signals: list[tuple[str, float, float, str]]
    ) -> tuple[str, float, list[str]]:
        """Synthesize weighted sub-signals into a single conviction.

        Args:
            signals: List of (direction, raw_confidence, weight, label) tuples

        Returns:
            (direction, confidence, list_of_reasoning_labels)
        """
        if not signals:
            return "NEUTRAL", 0.0, []

        long_score = sum(c * w for d, c, w, _ in signals if d == "LONG")
        short_score = sum(c * w for d, c, w, _ in signals if d == "SHORT")
        total = long_score + short_score

        reasoning = [label for _, _, _, label in signals]

        if total == 0:
            return "NEUTRAL", 0.25, reasoning

        if long_score > short_score:
            # Require meaningful lead (avoid noise trades)
            lead = (long_score - short_score) / total
            if lead < 0.08:
                return "NEUTRAL", 0.40, reasoning
            return "LONG", round(min(long_score / total, 0.95), 4), reasoning
        elif short_score > long_score:
            lead = (short_score - long_score) / total
            if lead < 0.08:
                return "NEUTRAL", 0.40, reasoning
            return "SHORT", round(min(short_score / total, 0.95), 4), reasoning
        else:
            return "NEUTRAL", 0.50, reasoning

    def _compute_atr(
        self, highs: np.ndarray, lows: np.ndarray, closes: np.ndarray, period: int = 14
    ) -> float:
        """Compute Average True Range for volatility-based level sizing."""
        if len(highs) < period + 1:
            return float(np.mean(highs - lows))

        tr = np.maximum(
            highs[1:] - lows[1:],
            np.maximum(
                np.abs(highs[1:] - closes[:-1]),
                np.abs(lows[1:] - closes[:-1]),
            ),
        )
        return float(np.mean(tr[-period:]))


    async def revise(self, own_r1, context):
        from src.core.pipeline import AgentAnalysis
        revised_confidence = own_r1.confidence
        alpha = context.analyses.get("alpha_scout")
        if alpha:
            if alpha.direction != own_r1.direction and alpha.confidence > 0.5:
                revised_confidence *= 0.80
            elif alpha.direction == own_r1.direction and alpha.confidence > 0.6:
                revised_confidence *= 1.10
        return AgentAnalysis(agent_name=self.name, direction=own_r1.direction,
            confidence=min(1.0, revised_confidence), key_levels=own_r1.key_levels,
            reasoning={**own_r1.reasoning, "r2_revised": True})


# Global singleton
technical_analyst = TechnicalAnalystAgent()
