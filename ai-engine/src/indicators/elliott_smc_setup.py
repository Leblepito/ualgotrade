"""Elliott Wave + SMC Confluence Setup — Combined strategy for consistent monthly returns.

This module combines Elliott Wave pattern detection with Smart Money Concepts
(Order Blocks, Fair Value Gaps, Breaker Blocks) to create high-probability
trade setups. The goal is to identify institutional-grade entries where wave
structure and smart money footprints align.

Setup Logic:
1. Detect current Elliott Wave position (waves 2, 4 endings for entries; wave 5 for exits)
2. Confirm with SMC zones (Order Blocks at wave reversal points)
3. Use FVG as precision entry zones within the wave structure
4. Calculate ATR-based SL/TP with wave-aware targets
5. Score each setup for monthly 5%+ USDT return potential

Key Setups Generated:
- WAVE3_OB_ENTRY: Wave 2 correction ending at a bullish Order Block → ride wave 3
- WAVE5_REVERSAL: Wave 5 terminal at a bearish Order Block → catch ABC correction
- CORRECTIVE_FVG: ABC correction ending inside a Fair Value Gap → new impulse
- BREAKER_WAVE: Wave structure break confirmed by breaker block → trend reversal
"""

import logging
from dataclasses import dataclass, field
from enum import Enum

import numpy as np

from src.observability import track_execution_time
from src.indicators.bollinger import compute_bollinger
from src.indicators.elliott_wave import detect_elliott_wave
from src.indicators.rsi import compute_rsi
from src.indicators.smc import (
    detect_breaker_blocks,
    detect_bos,
    detect_choch,
    detect_fvg,
    detect_liquidity_sweep,
    detect_order_blocks,
    detect_premium_discount,
    get_full_smc_analysis,
)
from src.indicators.support_resistance import detect_support_resistance

logger = logging.getLogger(__name__)

# ── ATR-based SL/TP multipliers (tuned from live demo results) ──
# Widened TP targets improve R:R ratio from ~1.3 to ~1.7+
TP1_ATR_MULTIPLIER = 2.5   # was 2.0 — wider TP1 for better R:R
TP2_ATR_MULTIPLIER = 4.0   # was 3.0-3.5 — trend capture
# TP split: how much position to close at TP1 vs TP2
TP1_SPLIT_RATIO = 0.50     # was 0.60 — smaller TP1, more for trend
TP2_SPLIT_RATIO = 0.50     # was 0.40 — larger TP2 exposure


class SetupType(str, Enum):
    WAVE3_OB_ENTRY = "wave3_ob_entry"
    WAVE5_REVERSAL = "wave5_reversal"
    CORRECTIVE_FVG = "corrective_fvg"
    BREAKER_WAVE = "breaker_wave"


class SetupDirection(str, Enum):
    LONG = "LONG"
    SHORT = "SHORT"


@dataclass
class TradeSetup:
    """A scored trade setup combining Elliott Wave + SMC signals."""

    setup_type: SetupType
    direction: SetupDirection
    entry_price: float
    stop_loss: float
    take_profit_1: float
    take_profit_2: float
    take_profit_3: float
    confidence: float  # 0.0 - 1.0
    risk_reward: float
    score: float  # composite quality score 0-100
    reasoning: list[str] = field(default_factory=list)
    indicators: dict = field(default_factory=dict)
    wave_context: dict = field(default_factory=dict)
    smc_context: dict = field(default_factory=dict)
    confirming_indicators: list[str] = field(default_factory=list)  # Which indicators confirmed this setup

    def to_dict(self) -> dict:
        return {
            "setup_type": self.setup_type.value,
            "direction": self.direction.value,
            "entry_price": round(self.entry_price, 8),
            "stop_loss": round(self.stop_loss, 8),
            "take_profit_1": round(self.take_profit_1, 8),
            "take_profit_2": round(self.take_profit_2, 8),
            "take_profit_3": round(self.take_profit_3, 8),
            "confidence": round(self.confidence, 4),
            "risk_reward": round(self.risk_reward, 2),
            "score": round(self.score, 2),
            "reasoning": self.reasoning,
            "indicators": self.indicators,
            "wave_context": self.wave_context,
            "smc_context": self.smc_context,
            "confirming_indicators": self.confirming_indicators,
            "confluence_count": len(self.confirming_indicators),
        }


# Minimum requirements for setup generation
MIN_CANDLES = 60
MIN_CONFIDENCE = 0.55
MIN_RISK_REWARD = 1.5
MONTHLY_TARGET_PCT = 5.0  # 5% monthly target

# Weight allocation for composite scoring
SCORE_WEIGHTS = {
    "wave_alignment": 0.30,   # Elliott Wave position quality
    "smc_confirmation": 0.25, # SMC zone confirmation
    "momentum": 0.15,         # RSI / momentum alignment
    "volatility": 0.10,       # Bollinger / ATR regime suitability
    "risk_reward": 0.20,      # R:R ratio quality
}


@track_execution_time("scan_elliott_smc_setups")
def scan_elliott_smc_setups(
    candles: list[dict],
    min_confidence: float = MIN_CONFIDENCE,
    min_rr: float = MIN_RISK_REWARD,
    enabled_setups: list[str] | None = None,
    enabled_indicators: list[str] | None = None,
    funding_rate: float | None = None,
    confluence_mode: str = "THRESHOLD",
    min_confluence: int = 2,
) -> list[dict]:
    """Scan candle data for Elliott Wave + SMC confluence setups.

    Args:
        candles: List of OHLCV dicts with 'open', 'high', 'low', 'close', 'volume'
        min_confidence: Minimum confidence threshold (0-1)
        min_rr: Minimum risk/reward ratio
        enabled_setups: List of setup types to scan for (None = all)
        enabled_indicators: List of indicators to use (None = all)
        funding_rate: Current funding rate in percentage (e.g. 0.01 = 0.01%). None = skip.
        confluence_mode: How indicators must agree — "AND" (all), "OR" (any), "THRESHOLD" (min N)
        min_confluence: Minimum number of confirming indicators (only for THRESHOLD mode)

    Returns:
        List of TradeSetup dicts, sorted by score descending
    """
    if not candles or len(candles) < MIN_CANDLES:
        return []

    all_setups = ["wave3_ob_entry", "wave5_reversal", "corrective_fvg", "breaker_wave"]
    all_indicators = ["elliott_wave", "smc", "rsi", "bollinger", "support_resistance"]
    active_setups = set(enabled_setups) if enabled_setups else set(all_setups)
    active_indicators = set(enabled_indicators) if enabled_indicators else set(all_indicators)

    closes = np.array([c["close"] for c in candles], dtype=float)
    highs = np.array([c["high"] for c in candles], dtype=float)
    lows = np.array([c["low"] for c in candles], dtype=float)
    current_price = float(closes[-1])

    # Run indicators based on selection
    elliott = detect_elliott_wave(closes, highs=highs, lows=lows) if "elliott_wave" in active_indicators else {
        "wave_count": 0, "trend": "unknown", "trend_strength": 0, "current_wave_type": "unknown",
        "fibonacci_levels": {}, "wave_quality": 0, "waves": [], "fib_validation": {"valid": False},
    }

    if "smc" in active_indicators:
        smc = get_full_smc_analysis(candles)
    else:
        smc = {
            "order_blocks": {"bullish": [], "bearish": []},
            "fvg": {"bullish": [], "bearish": []},
            "breaker_blocks": [], "choch": [], "bos": [],
            "liquidity_sweeps": [],
            "premium_discount": {"zone": "equilibrium", "position_pct": 50},
        }
    order_blocks = smc["order_blocks"]
    fvg_zones = smc["fvg"]
    breaker_blocks = smc["breaker_blocks"]
    choch_signals = smc["choch"]
    bos_signals = smc["bos"]
    liquidity_sweeps = smc["liquidity_sweeps"]
    premium_discount = smc["premium_discount"]

    rsi_data = compute_rsi(closes) if "rsi" in active_indicators else {
        "values": [], "current": 50, "overbought": False, "oversold": False,
    }
    bb_data = compute_bollinger(closes) if "bollinger" in active_indicators else {
        "upper": current_price, "middle": current_price, "lower": current_price,
        "bandwidth": 0, "percent_b": 0.5,
    }
    sr_levels = detect_support_resistance(highs, lows, closes) if "support_resistance" in active_indicators else {
        "supports": [], "resistances": [], "nearest_support": None, "nearest_resistance": None,
    }
    atr = _compute_atr(highs, lows, closes)

    setups: list[TradeSetup] = []

    # --- SETUP 1: Wave 3 OB Entry ---
    if "wave3_ob_entry" in active_setups:
        wave3_setup = _check_wave3_ob_entry(
            elliott, order_blocks, fvg_zones, rsi_data, bb_data, sr_levels,
            current_price, atr, closes,
            choch_signals=choch_signals, premium_discount=premium_discount,
        )
        if wave3_setup:
            setups.append(wave3_setup)

    # --- SETUP 2: Wave 5 Reversal ---
    if "wave5_reversal" in active_setups:
        wave5_setup = _check_wave5_reversal(
            elliott, order_blocks, fvg_zones, rsi_data, bb_data,
            current_price, atr, closes,
            bos_signals=bos_signals, liquidity_sweeps=liquidity_sweeps,
        )
        if wave5_setup:
            setups.append(wave5_setup)

    # --- SETUP 3: Corrective FVG Entry ---
    if "corrective_fvg" in active_setups:
        corrective_setup = _check_corrective_fvg(
            elliott, fvg_zones, order_blocks, rsi_data, bb_data,
            current_price, atr, closes,
            premium_discount=premium_discount,
        )
        if corrective_setup:
            setups.append(corrective_setup)

    # --- SETUP 4: Breaker Wave ---
    if "breaker_wave" in active_setups:
        breaker_setup = _check_breaker_wave(
            elliott, breaker_blocks, order_blocks, rsi_data, bb_data,
            current_price, atr, closes,
            choch_signals=choch_signals, bos_signals=bos_signals,
        )
        if breaker_setup:
            setups.append(breaker_setup)

    # Funding Rate confluence bonus/penalty (enhanced scoring)
    # Funding rate is a powerful contrarian/confirmation indicator:
    # - Negative funding → shorts pay longs → market is short-biased → LONG is contrarian play
    # - Very high positive funding → longs overleveraged → SHORT is contrarian play
    # - Neutral funding (0 to 0.01%) → no edge from funding
    if funding_rate is not None and "funding_rate" in active_indicators:
        for s in setups:
            fr_bonus = 0.0
            abs_fr = abs(funding_rate)

            if s.direction == SetupDirection.LONG:
                if funding_rate < -0.005:
                    # Negative funding + LONG = shorts pay longs → strong bullish confluence
                    fr_bonus = min(12.0, abs_fr * 600)
                    s.reasoning.append(f"FR negative ({funding_rate:+.4f}%) — bullish edge +{fr_bonus:.1f}")
                elif funding_rate > 0.05:
                    # Very high positive funding + LONG = longs overleveraged, risky
                    fr_bonus = -8.0
                    s.reasoning.append(f"FR extreme positive ({funding_rate:+.4f}%) — LONG risky")
                elif funding_rate > 0.03:
                    # Elevated funding + LONG = moderate risk
                    fr_bonus = -3.0
                    s.reasoning.append(f"FR elevated ({funding_rate:+.4f}%) — LONG caution")
                elif funding_rate < 0:
                    # Slightly negative — mild bullish edge
                    fr_bonus = min(5.0, abs_fr * 300)
                    s.reasoning.append(f"FR slightly negative ({funding_rate:+.4f}%) — mild bullish +{fr_bonus:.1f}")
            else:  # SHORT
                if funding_rate > 0.03:
                    # High positive funding + SHORT = longs overleveraged → strong bearish confluence
                    fr_bonus = min(12.0, funding_rate * 300)
                    s.reasoning.append(f"FR high positive ({funding_rate:+.4f}%) — bearish edge +{fr_bonus:.1f}")
                elif funding_rate < -0.03:
                    # Very negative funding + SHORT = shorts overleveraged, risky
                    fr_bonus = -8.0
                    s.reasoning.append(f"FR extreme negative ({funding_rate:+.4f}%) — SHORT risky")
                elif funding_rate < -0.005:
                    # Moderately negative + SHORT = caution
                    fr_bonus = -3.0
                    s.reasoning.append(f"FR negative ({funding_rate:+.4f}%) — SHORT caution")
                elif funding_rate > 0.01:
                    # Mildly positive — mild bearish edge
                    fr_bonus = min(5.0, funding_rate * 200)
                    s.reasoning.append(f"FR mildly positive ({funding_rate:+.4f}%) — mild bearish +{fr_bonus:.1f}")

            s.score = max(0, s.score + fr_bonus)

    # Filter by minimum thresholds
    if setups:
        logger.info("[setup_scan] Pre-filter: %d setups found. Best: conf=%.2f rr=%.1f score=%.1f type=%s dir=%s",
                    len(setups), max(s.confidence for s in setups),
                    max(s.risk_reward for s in setups),
                    max(s.score for s in setups),
                    setups[0].setup_type.value if setups else "?",
                    setups[0].direction.value if setups else "?")
    filtered = [
        s for s in setups
        if s.confidence >= min_confidence and s.risk_reward >= min_rr
    ]

    # ── Confluence filtering ─────────────────────────────────────────
    # Determine which indicators confirmed each setup by parsing reasoning
    # and checking which indicator data was actually used in scoring.
    indicator_keywords = {
        "elliott_wave": ["wave", "elliott", "impulse", "corrective", "fibonacci"],
        "smc": ["order block", "fvg", "fair value", "breaker", "choch", "bos", "liquidity", "premium", "discount"],
        "rsi": ["rsi", "overbought", "oversold", "divergence"],
        "bollinger": ["bollinger", "squeeze", "bandwidth", "percent_b", "bb_"],
        "support_resistance": ["support", "resistance", "s/r", "level"],
        "funding_rate": ["funding rate", "funding"],
    }
    for s in filtered:
        confirming = []
        reasoning_lower = " ".join(s.reasoning).lower()
        for ind_name in active_indicators:
            keywords = indicator_keywords.get(ind_name, [])
            if any(kw in reasoning_lower for kw in keywords):
                confirming.append(ind_name)
        s.confirming_indicators = confirming

    # Apply confluence mode
    total_active = len(active_indicators)
    if confluence_mode == "AND":
        # ALL active indicators must confirm
        filtered = [s for s in filtered if len(s.confirming_indicators) >= total_active]
        if filtered:
            logger.info("[confluence] AND mode: %d/%d setups passed (need all %d indicators)",
                        len(filtered), len(setups), total_active)
    elif confluence_mode == "OR":
        # ANY single indicator is enough (most permissive — keep all)
        if filtered:
            logger.info("[confluence] OR mode: %d setups (any 1 indicator enough)", len(filtered))
    elif confluence_mode == "THRESHOLD":
        # At least min_confluence indicators must agree
        threshold = max(1, min(min_confluence, total_active))
        filtered = [s for s in filtered if len(s.confirming_indicators) >= threshold]
        if filtered:
            logger.info("[confluence] THRESHOLD mode: %d/%d setups passed (need >= %d indicators)",
                        len(filtered), len(setups), threshold)
    # ─────────────────────────────────────────────────────────────────

    # Sort by score descending
    filtered.sort(key=lambda s: s.score, reverse=True)

    # ── Timeframe Weighting (KingGemini Protocol) ──
    # High timeframe signals are more reliable. Add a small score bonus.
    for s in filtered:
        tf = s.get("wave_context", {}).get("timeframe", "15m")
        if tf == "4h":
            s["score"] = min(100, s["score"] + 5.0)  # +5 point bonus for 4h
            s["reasoning"].append("High-TF Bonus: 4H trend confirmation (+5.0)")
        elif tf == "1h":
            s["score"] = min(100, s["score"] + 2.5)  # +2.5 point bonus for 1h

    return [s for s in filtered]


def estimate_monthly_return(
    setups: list[dict],
    win_rate: float = 0.55,
    avg_trades_per_month: int = 20,
    position_size_pct: float = 10.0,
) -> dict:
    """Estimate monthly return potential from a set of setups.

    Args:
        setups: List of TradeSetup dicts
        win_rate: Expected win rate (0-1)
        avg_trades_per_month: Average trades per month
        position_size_pct: Position size as % of portfolio

    Returns:
        Dict with estimated monthly return metrics
    """
    if not setups:
        return {
            "estimated_monthly_return_pct": 0.0,
            "meets_target": False,
            "target_pct": MONTHLY_TARGET_PCT,
        }

    avg_rr = np.mean([s.get("risk_reward", 1.5) for s in setups])
    avg_confidence = np.mean([s.get("confidence", 0.5) for s in setups])

    # Expected value per trade
    # EV = (win_rate * avg_win) - (loss_rate * avg_loss)
    # avg_win = position_size * TP_pct, avg_loss = position_size * SL_pct
    # With R:R ratio: avg_win = avg_rr * avg_loss
    risk_per_trade = position_size_pct / 100.0 * 0.02  # 2% risk per trade
    avg_win = risk_per_trade * avg_rr
    avg_loss = risk_per_trade

    ev_per_trade = (win_rate * avg_win) - ((1 - win_rate) * avg_loss)

    # Monthly estimate
    monthly_return_pct = ev_per_trade * avg_trades_per_month * 100
    meets_target = monthly_return_pct >= MONTHLY_TARGET_PCT

    return {
        "estimated_monthly_return_pct": round(monthly_return_pct, 2),
        "meets_target": meets_target,
        "target_pct": MONTHLY_TARGET_PCT,
        "avg_risk_reward": round(avg_rr, 2),
        "avg_confidence": round(avg_confidence, 4),
        "ev_per_trade_pct": round(ev_per_trade * 100, 4),
        "assumed_win_rate": win_rate,
        "assumed_trades_per_month": avg_trades_per_month,
        "setup_count": len(setups),
    }


# ---------------------------------------------------------------------------
# Private: Setup detection functions
# ---------------------------------------------------------------------------


def _check_wave3_ob_entry(
    elliott: dict,
    order_blocks: dict,
    fvg_zones: dict,
    rsi_data: dict,
    bb_data: dict,
    sr_levels: dict,
    current_price: float,
    atr: float,
    closes: np.ndarray,
    *,
    choch_signals: list | None = None,
    premium_discount: dict | None = None,
) -> TradeSetup | None:
    """Detect Wave 2 ending at bullish Order Block → Wave 3 entry.

    Wave 3 is the strongest and longest impulse wave. Entering at the end
    of wave 2 correction when price sits at a bullish Order Block provides
    a high-probability long entry with excellent R:R.
    """
    wave_count = elliott.get("wave_count", 0)
    wave_trend = elliott.get("trend", "unknown")
    bullish_obs = order_blocks.get("bullish", [])
    current_rsi = rsi_data.get("current", 50)

    # Wave 2 correction ending (wave_count == 2) in bullish trend
    if wave_count != 2:
        return None

    if not bullish_obs:
        return None

    # Check if price is near a bullish OB
    best_ob = None
    best_proximity = float("inf")
    for ob in bullish_obs[-3:]:
        ob_high = ob.get("high", 0)
        ob_low = ob.get("low", 0)
        if ob_high > 0 and current_price <= ob_high * 1.01 and current_price >= ob_low * 0.99:
            proximity = abs(current_price - ob_high) / current_price
            if proximity < best_proximity:
                best_proximity = proximity
                best_ob = ob

    if best_ob is None:
        # Check slightly above OB too (approaching)
        for ob in bullish_obs[-3:]:
            ob_high = ob.get("high", 0)
            if 0 < (current_price - ob_high) / current_price < 0.015:
                best_ob = ob
                best_proximity = (current_price - ob_high) / current_price
                break

    if best_ob is None:
        return None

    reasoning = [
        f"Elliott Wave 2 correction ending — Wave 3 (strongest impulse) expected",
        f"Price at bullish Order Block zone {best_ob.get('low', 0):.2f}-{best_ob.get('high', 0):.2f}",
    ]

    # Momentum confirmation (RSI in lower half but not extreme)
    momentum_score = 0.5
    if 30 <= current_rsi <= 45:
        momentum_score = 0.8
        reasoning.append(f"RSI confirming oversold bounce ({current_rsi:.1f})")
    elif current_rsi < 30:
        momentum_score = 0.9
        reasoning.append(f"RSI deeply oversold ({current_rsi:.1f}) — strong bounce expected")
    elif current_rsi < 50:
        momentum_score = 0.6
        reasoning.append(f"RSI below midline ({current_rsi:.1f}) — room to run up")

    # FVG bonus: price inside bullish FVG adds confluence
    fvg_bonus = 0.0
    bullish_fvgs = fvg_zones.get("bullish", [])
    for fvg in bullish_fvgs[-3:]:
        gap_top = fvg.get("top", fvg.get("high", 0))
        gap_bottom = fvg.get("bottom", fvg.get("low", 0))
        if gap_bottom > 0 and gap_bottom <= current_price <= gap_top:
            fvg_bonus = 0.10
            reasoning.append(f"Price inside bullish FVG {gap_bottom:.2f}-{gap_top:.2f} — extra confluence")
            break

    # S/R confirmation
    sr_bonus = 0.0
    nearest_support = sr_levels.get("nearest_support")
    if nearest_support and abs(current_price - nearest_support) / current_price < 0.01:
        sr_bonus = 0.05
        reasoning.append(f"Near support level {nearest_support:.2f}")

    # Bollinger position
    bb_lower = bb_data.get("lower", 0)
    bb_bonus = 0.0
    if bb_lower > 0 and current_price <= bb_lower * 1.005:
        bb_bonus = 0.05
        reasoning.append("Price at/below Bollinger lower band — mean reversion support")

    # Premium/Discount zone: buying in discount zone adds confluence
    pd_bonus = 0.0
    if premium_discount and premium_discount.get("zone") == "discount":
        pd_bonus = 0.08
        reasoning.append(f"Price in DISCOUNT zone ({premium_discount.get('position_pct', 0):.1f}% of range) — institutional buying area")

    # CHOCH confirmation: bullish CHOCH near entry strengthens the case
    choch_bonus = 0.0
    if choch_signals:
        for cs in choch_signals:
            if cs.get("type") == "bullish_choch" and cs.get("confirmed"):
                choch_bonus = 0.10
                reasoning.append(f"Bullish CHOCH confirmed at {cs.get('break_price', 0):.2f} — trend reversal signal")
                break

    # Wave quality from Fibonacci validation
    wave_quality_bonus = 0.0
    fib_valid = elliott.get("fib_validation", {})
    if fib_valid.get("valid"):
        wave_quality_bonus = 0.05
        reasoning.append(f"Fibonacci-validated wave structure (quality: {elliott.get('wave_quality', 0):.2f})")

    # Calculate levels — use Fibonacci projections for wave 3 targets
    ob_strength = best_ob.get("strength", 1.5)
    sl_multiplier = max(1.2, min(2.0, 3.0 - ob_strength * 0.3))
    stop_loss = current_price - sl_multiplier * atr

    fib_levels = elliott.get("fibonacci_levels", {})
    tp1 = fib_levels.get("w3_1618", current_price + TP1_ATR_MULTIPLIER * atr)
    tp2 = fib_levels.get("w3_2000", current_price + TP2_ATR_MULTIPLIER * atr)
    tp3 = fib_levels.get("w3_2618", current_price + 5.5 * atr)

    sl_dist = abs(current_price - stop_loss)
    tp_dist = abs(tp1 - current_price)
    risk_reward = tp_dist / sl_dist if sl_dist > 0 else 0

    # Composite score
    wave_score = 0.85 + wave_quality_bonus  # Wave 2→3 is the highest probability EW setup
    smc_score = min(0.95, 0.60 + ob_strength * 0.05 + fvg_bonus + sr_bonus + pd_bonus + choch_bonus)
    rr_score = min(1.0, risk_reward / 3.0)

    confidence = (
        SCORE_WEIGHTS["wave_alignment"] * wave_score
        + SCORE_WEIGHTS["smc_confirmation"] * smc_score
        + SCORE_WEIGHTS["momentum"] * momentum_score
        + SCORE_WEIGHTS["volatility"] * (0.7 + bb_bonus)
        + SCORE_WEIGHTS["risk_reward"] * rr_score
    )

    score = confidence * 100

    return TradeSetup(
        setup_type=SetupType.WAVE3_OB_ENTRY,
        direction=SetupDirection.LONG,
        entry_price=current_price,
        stop_loss=stop_loss,
        take_profit_1=tp1,
        take_profit_2=tp2,
        take_profit_3=tp3,
        confidence=confidence,
        risk_reward=risk_reward,
        score=score,
        reasoning=reasoning,
        indicators={
            "rsi": current_rsi,
            "atr": round(atr, 8),
            "bb_lower": round(bb_lower, 8) if bb_lower else None,
        },
        wave_context={
            "wave_count": wave_count,
            "trend": wave_trend,
            "total_waves": elliott.get("total_waves_detected", 0),
        },
        smc_context={
            "ob_zone": {"low": best_ob.get("low"), "high": best_ob.get("high")},
            "ob_strength": ob_strength,
            "fvg_confluence": fvg_bonus > 0,
        },
    )


def _check_wave5_reversal(
    elliott: dict,
    order_blocks: dict,
    fvg_zones: dict,
    rsi_data: dict,
    bb_data: dict,
    current_price: float,
    atr: float,
    closes: np.ndarray,
    *,
    bos_signals: list | None = None,
    liquidity_sweeps: list | None = None,
) -> TradeSetup | None:
    """Detect Wave 5 terminal at bearish Order Block → SHORT for ABC correction.

    Wave 5 is the final impulse wave. After it completes, an ABC corrective
    wave follows. If wave 5 ends near a bearish Order Block, this is a
    high-probability short entry.
    """
    wave_count = elliott.get("wave_count", 0)
    wave_trend = elliott.get("trend", "unknown")
    bearish_obs = order_blocks.get("bearish", [])
    current_rsi = rsi_data.get("current", 50)

    if wave_count != 5:
        return None

    reasoning = ["Elliott Wave 5 terminal — ABC correction imminent"]

    # Check bearish OB proximity
    best_ob = None
    for ob in bearish_obs[-3:]:
        ob_low = ob.get("low", float("inf"))
        ob_high = ob.get("high", 0)
        if ob_low < float("inf") and current_price >= ob_low * 0.99:
            best_ob = ob
            reasoning.append(f"Price at bearish Order Block {ob_low:.2f}-{ob_high:.2f}")
            break

    # Also check bullish trend (wave 5 in bullish = short opportunity)
    if wave_trend == "bullish":
        direction = SetupDirection.SHORT
        reasoning.append("Bullish wave 5 exhaustion — reversal short")
    elif wave_trend == "bearish":
        direction = SetupDirection.LONG
        reasoning.append("Bearish wave 5 exhaustion — reversal long")
    else:
        return None

    # RSI overbought/oversold confirmation
    momentum_score = 0.5
    if direction == SetupDirection.SHORT and current_rsi > 65:
        momentum_score = 0.85
        reasoning.append(f"RSI overbought ({current_rsi:.1f}) — confirms short bias")
    elif direction == SetupDirection.LONG and current_rsi < 35:
        momentum_score = 0.85
        reasoning.append(f"RSI oversold ({current_rsi:.1f}) — confirms long bias")

    # Bollinger confirmation
    bb_upper = bb_data.get("upper", float("inf"))
    bb_lower = bb_data.get("lower", 0)
    bb_bonus = 0.0
    if direction == SetupDirection.SHORT and current_price >= bb_upper * 0.995:
        bb_bonus = 0.05
        reasoning.append("Price at Bollinger upper band — overextended")
    elif direction == SetupDirection.LONG and current_price <= bb_lower * 1.005:
        bb_bonus = 0.05
        reasoning.append("Price at Bollinger lower band — oversold")

    # Bearish FVG bonus
    fvg_bonus = 0.0
    target_fvgs = fvg_zones.get("bearish" if direction == SetupDirection.SHORT else "bullish", [])
    for fvg in target_fvgs[-3:]:
        gap_top = fvg.get("top", fvg.get("high", 0))
        gap_bottom = fvg.get("bottom", fvg.get("low", 0))
        if gap_bottom > 0 and gap_bottom <= current_price <= gap_top:
            fvg_bonus = 0.08
            reasoning.append(f"Price in FVG zone {gap_bottom:.2f}-{gap_top:.2f}")
            break

    # Liquidity sweep confirmation — wave 5 ending with a sweep is very strong
    sweep_bonus = 0.0
    if liquidity_sweeps:
        for sweep in liquidity_sweeps:
            if direction == SetupDirection.SHORT and sweep.get("type") == "bearish_sweep":
                sweep_bonus = 0.12
                reasoning.append(f"Bearish liquidity sweep at {sweep.get('level', 0):.2f} — smart money distribution")
                break
            if direction == SetupDirection.LONG and sweep.get("type") == "bullish_sweep":
                sweep_bonus = 0.12
                reasoning.append(f"Bullish liquidity sweep at {sweep.get('level', 0):.2f} — smart money accumulation")
                break

    # BOS confirmation — break of structure at wave 5 end strengthens reversal
    bos_bonus = 0.0
    if bos_signals:
        for bs in bos_signals:
            if direction == SetupDirection.SHORT and bs.get("type") == "bearish_bos":
                bos_bonus = 0.08
                reasoning.append(f"Bearish BOS at {bs.get('break_price', 0):.2f} — structure broken")
                break
            if direction == SetupDirection.LONG and bs.get("type") == "bullish_bos":
                bos_bonus = 0.08
                reasoning.append(f"Bullish BOS at {bs.get('break_price', 0):.2f} — structure broken")
                break

    # Use Fibonacci projection for wave 5 targets
    fib_levels = elliott.get("fibonacci_levels", {})

    # Calculate levels
    if direction == SetupDirection.SHORT:
        stop_loss = current_price + 1.5 * atr
        tp1 = current_price - TP1_ATR_MULTIPLIER * atr
        tp2 = current_price - TP2_ATR_MULTIPLIER * atr
        tp3 = current_price - 5.0 * atr
    else:
        stop_loss = current_price - 1.5 * atr
        tp1 = current_price + TP1_ATR_MULTIPLIER * atr
        tp2 = current_price + TP2_ATR_MULTIPLIER * atr
        tp3 = current_price + 5.0 * atr

    sl_dist = abs(current_price - stop_loss)
    tp_dist = abs(tp1 - current_price)
    risk_reward = tp_dist / sl_dist if sl_dist > 0 else 0

    # Scoring
    wave_score = 0.75  # Wave 5 reversal is good but riskier than wave 3
    smc_score = min(0.95, 0.50 + (0.30 if best_ob else 0.0) + fvg_bonus + sweep_bonus + bos_bonus)
    rr_score = min(1.0, risk_reward / 3.0)

    confidence = (
        SCORE_WEIGHTS["wave_alignment"] * wave_score
        + SCORE_WEIGHTS["smc_confirmation"] * smc_score
        + SCORE_WEIGHTS["momentum"] * momentum_score
        + SCORE_WEIGHTS["volatility"] * (0.65 + bb_bonus)
        + SCORE_WEIGHTS["risk_reward"] * rr_score
    )

    score = confidence * 100

    return TradeSetup(
        setup_type=SetupType.WAVE5_REVERSAL,
        direction=direction,
        entry_price=current_price,
        stop_loss=stop_loss,
        take_profit_1=tp1,
        take_profit_2=tp2,
        take_profit_3=tp3,
        confidence=confidence,
        risk_reward=risk_reward,
        score=score,
        reasoning=reasoning,
        indicators={
            "rsi": current_rsi,
            "atr": round(atr, 8),
        },
        wave_context={
            "wave_count": wave_count,
            "trend": wave_trend,
            "total_waves": elliott.get("total_waves_detected", 0),
        },
        smc_context={
            "ob_present": best_ob is not None,
            "fvg_confluence": fvg_bonus > 0,
        },
    )


def _check_corrective_fvg(
    elliott: dict,
    fvg_zones: dict,
    order_blocks: dict,
    rsi_data: dict,
    bb_data: dict,
    current_price: float,
    atr: float,
    closes: np.ndarray,
    *,
    premium_discount: dict | None = None,
) -> TradeSetup | None:
    """Detect ABC correction ending inside a Fair Value Gap → new impulse entry.

    After a 5-wave impulse, the ABC correction often retraces to fill a
    Fair Value Gap. When price enters a FVG during the corrective phase,
    it provides a precision entry for the next impulse wave.
    """
    wave_count = elliott.get("wave_count", 0)
    wave_trend = elliott.get("trend", "unknown")
    current_rsi = rsi_data.get("current", 50)

    # Corrective phase: wave_count > 5 means in correction (simplified model)
    # Also wave_count in {1,2,3} could be ABC (mapped as wave_count % 8 > 5)
    total_waves = elliott.get("total_waves_detected", 0)
    current_wave_type = elliott.get("current_wave_type", "unknown")

    is_corrective = current_wave_type == "correction" or wave_count > 5
    if not is_corrective and wave_count not in (1, 2):
        return None

    # Only proceed if we're in early correction or wave 2
    if wave_count == 2:
        # Wave 2 correction with FVG — valid setup
        pass
    elif not is_corrective:
        return None

    # Check FVG zones
    bullish_fvgs = fvg_zones.get("bullish", [])
    bearish_fvgs = fvg_zones.get("bearish", [])

    target_fvg = None
    direction = None

    # If bearish trend correcting → look for bullish FVG (price falling into FVG = long)
    for fvg in bullish_fvgs[-3:]:
        gap_top = fvg.get("top", fvg.get("high", 0))
        gap_bottom = fvg.get("bottom", fvg.get("low", 0))
        if gap_bottom > 0 and gap_bottom <= current_price <= gap_top:
            target_fvg = fvg
            direction = SetupDirection.LONG
            break
        if gap_bottom > 0 and 0 < (current_price - gap_top) / current_price < 0.008:
            target_fvg = fvg
            direction = SetupDirection.LONG
            break

    if target_fvg is None:
        for fvg in bearish_fvgs[-3:]:
            gap_top = fvg.get("top", fvg.get("high", 0))
            gap_bottom = fvg.get("bottom", fvg.get("low", 0))
            if gap_top > 0 and gap_bottom <= current_price <= gap_top:
                target_fvg = fvg
                direction = SetupDirection.SHORT
                break
            if gap_bottom > 0 and 0 < (gap_bottom - current_price) / current_price < 0.008:
                target_fvg = fvg
                direction = SetupDirection.SHORT
                break

    if target_fvg is None or direction is None:
        return None

    gap_top = target_fvg.get("top", target_fvg.get("high", 0))
    gap_bottom = target_fvg.get("bottom", target_fvg.get("low", 0))

    reasoning = [
        f"Corrective wave ending in FVG zone {gap_bottom:.2f}-{gap_top:.2f}",
        f"Wave count: {wave_count}, trend: {wave_trend}",
        "FVG fill provides precision entry for next impulse",
    ]

    # OB confirmation bonus
    ob_bonus = 0.0
    target_obs = order_blocks.get(
        "bullish" if direction == SetupDirection.LONG else "bearish", []
    )
    for ob in target_obs[-3:]:
        ob_high = ob.get("high", 0)
        ob_low = ob.get("low", 0)
        if ob_high > 0 and abs(current_price - ob_high) / current_price < 0.015:
            ob_bonus = 0.10
            reasoning.append(f"Order Block confirmation at {ob_low:.2f}-{ob_high:.2f}")
            break

    # RSI confirmation
    momentum_score = 0.5
    if direction == SetupDirection.LONG and current_rsi < 40:
        momentum_score = 0.75
        reasoning.append(f"RSI supports long entry ({current_rsi:.1f})")
    elif direction == SetupDirection.SHORT and current_rsi > 60:
        momentum_score = 0.75
        reasoning.append(f"RSI supports short entry ({current_rsi:.1f})")

    # Premium/Discount zone alignment
    pd_bonus = 0.0
    if premium_discount:
        zone = premium_discount.get("zone", "unknown")
        if direction == SetupDirection.LONG and zone == "discount":
            pd_bonus = 0.08
            reasoning.append(f"Buying in DISCOUNT zone ({premium_discount.get('position_pct', 0):.1f}%) — optimal entry zone")
        elif direction == SetupDirection.SHORT and zone == "premium":
            pd_bonus = 0.08
            reasoning.append(f"Selling in PREMIUM zone ({premium_discount.get('position_pct', 0):.1f}%) — optimal entry zone")

    # Calculate levels
    if direction == SetupDirection.LONG:
        stop_loss = min(gap_bottom, current_price) - 1.2 * atr
        tp1 = current_price + TP1_ATR_MULTIPLIER * atr
        tp2 = current_price + TP2_ATR_MULTIPLIER * atr
        tp3 = current_price + 5.0 * atr
    else:
        stop_loss = max(gap_top, current_price) + 1.2 * atr
        tp1 = current_price - TP1_ATR_MULTIPLIER * atr
        tp2 = current_price - TP2_ATR_MULTIPLIER * atr
        tp3 = current_price - 5.0 * atr

    sl_dist = abs(current_price - stop_loss)
    tp_dist = abs(tp1 - current_price)
    risk_reward = tp_dist / sl_dist if sl_dist > 0 else 0

    # Scoring
    wave_score = 0.65
    smc_score = min(0.95, 0.70 + ob_bonus + pd_bonus)
    rr_score = min(1.0, risk_reward / 3.0)

    confidence = (
        SCORE_WEIGHTS["wave_alignment"] * wave_score
        + SCORE_WEIGHTS["smc_confirmation"] * smc_score
        + SCORE_WEIGHTS["momentum"] * momentum_score
        + SCORE_WEIGHTS["volatility"] * 0.65
        + SCORE_WEIGHTS["risk_reward"] * rr_score
    )

    score = confidence * 100

    return TradeSetup(
        setup_type=SetupType.CORRECTIVE_FVG,
        direction=direction,
        entry_price=current_price,
        stop_loss=stop_loss,
        take_profit_1=tp1,
        take_profit_2=tp2,
        take_profit_3=tp3,
        confidence=confidence,
        risk_reward=risk_reward,
        score=score,
        reasoning=reasoning,
        indicators={"rsi": current_rsi, "atr": round(atr, 8)},
        wave_context={
            "wave_count": wave_count,
            "trend": wave_trend,
            "current_wave_type": current_wave_type,
        },
        smc_context={
            "fvg_zone": {"top": gap_top, "bottom": gap_bottom},
            "ob_confirmation": ob_bonus > 0,
        },
    )


def _check_breaker_wave(
    elliott: dict,
    breaker_blocks: list[dict],
    order_blocks: dict,
    rsi_data: dict,
    bb_data: dict,
    current_price: float,
    atr: float,
    closes: np.ndarray,
    *,
    choch_signals: list | None = None,
    bos_signals: list | None = None,
) -> TradeSetup | None:
    """Detect wave structure break confirmed by breaker block → trend reversal.

    A breaker block is an Order Block that has been mitigated (broken through).
    When this coincides with an Elliott Wave structure break, it signals a
    high-probability trend reversal.
    """
    if not breaker_blocks:
        return None

    wave_count = elliott.get("wave_count", 0)
    wave_trend = elliott.get("trend", "unknown")
    current_rsi = rsi_data.get("current", 50)

    best_breaker = None
    direction = None

    for bb in breaker_blocks[-3:]:
        bb_type = bb.get("type", "")
        bb_high = bb.get("high", 0)
        bb_low = bb.get("low", float("inf"))

        if "bullish" in bb_type and current_price <= bb_high * 1.01 and current_price >= bb_low * 0.99:
            best_breaker = bb
            direction = SetupDirection.LONG
            break
        elif "bearish" in bb_type and current_price >= bb_low * 0.99 and current_price <= bb_high * 1.01:
            best_breaker = bb
            direction = SetupDirection.SHORT
            break

    if best_breaker is None or direction is None:
        return None

    bb_high = best_breaker.get("high", 0)
    bb_low = best_breaker.get("low", 0)

    reasoning = [
        f"Breaker block at {bb_low:.2f}-{bb_high:.2f} — mitigated OB reversal zone",
        f"Wave structure context: wave {wave_count}, trend {wave_trend}",
    ]

    # Wave context bonus
    wave_bonus = 0.0
    if wave_count in (4, 5) and direction == SetupDirection.SHORT:
        wave_bonus = 0.10
        reasoning.append("Late wave structure supports reversal short")
    elif wave_count in (1, 2) and direction == SetupDirection.LONG:
        wave_bonus = 0.10
        reasoning.append("Early wave structure supports reversal long")

    # RSI confirmation
    momentum_score = 0.5
    if direction == SetupDirection.LONG and current_rsi < 45:
        momentum_score = 0.70
        reasoning.append(f"RSI supports long ({current_rsi:.1f})")
    elif direction == SetupDirection.SHORT and current_rsi > 55:
        momentum_score = 0.70
        reasoning.append(f"RSI supports short ({current_rsi:.1f})")

    # Bollinger confirmation
    bb_upper = bb_data.get("upper", float("inf"))
    bb_lower_band = bb_data.get("lower", 0)
    vol_bonus = 0.0
    if direction == SetupDirection.SHORT and current_price >= bb_upper * 0.99:
        vol_bonus = 0.05
    elif direction == SetupDirection.LONG and current_price <= bb_lower_band * 1.01:
        vol_bonus = 0.05

    # CHOCH confirmation — breaker + CHOCH = very high-probability reversal
    choch_bonus = 0.0
    if choch_signals:
        for cs in choch_signals:
            if direction == SetupDirection.LONG and cs.get("type") == "bullish_choch" and cs.get("confirmed"):
                choch_bonus = 0.12
                reasoning.append(f"Bullish CHOCH at {cs.get('break_price', 0):.2f} — confirms breaker block reversal")
                break
            if direction == SetupDirection.SHORT and cs.get("type") == "bearish_choch" and cs.get("confirmed"):
                choch_bonus = 0.12
                reasoning.append(f"Bearish CHOCH at {cs.get('break_price', 0):.2f} — confirms breaker block reversal")
                break

    # BOS confirmation
    bos_bonus_val = 0.0
    if bos_signals:
        for bs in bos_signals:
            if direction == SetupDirection.LONG and bs.get("type") == "bullish_bos":
                bos_bonus_val = 0.08
                reasoning.append(f"Bullish BOS at {bs.get('break_price', 0):.2f} — structure supports reversal")
                break
            if direction == SetupDirection.SHORT and bs.get("type") == "bearish_bos":
                bos_bonus_val = 0.08
                reasoning.append(f"Bearish BOS at {bs.get('break_price', 0):.2f} — structure supports reversal")
                break

    # Calculate levels
    if direction == SetupDirection.LONG:
        stop_loss = current_price - 1.5 * atr
        tp1 = current_price + TP1_ATR_MULTIPLIER * atr
        tp2 = current_price + TP2_ATR_MULTIPLIER * atr
        tp3 = current_price + 4.5 * atr
    else:
        stop_loss = current_price + 1.5 * atr
        tp1 = current_price - TP1_ATR_MULTIPLIER * atr
        tp2 = current_price - TP2_ATR_MULTIPLIER * atr
        tp3 = current_price - 4.5 * atr

    sl_dist = abs(current_price - stop_loss)
    tp_dist = abs(tp1 - current_price)
    risk_reward = tp_dist / sl_dist if sl_dist > 0 else 0

    # Scoring
    wave_score = 0.55 + wave_bonus
    smc_score = min(0.95, 0.75 + choch_bonus + bos_bonus_val)  # Breaker blocks are high-quality SMC signals
    rr_score = min(1.0, risk_reward / 3.0)

    confidence = (
        SCORE_WEIGHTS["wave_alignment"] * wave_score
        + SCORE_WEIGHTS["smc_confirmation"] * smc_score
        + SCORE_WEIGHTS["momentum"] * momentum_score
        + SCORE_WEIGHTS["volatility"] * (0.60 + vol_bonus)
        + SCORE_WEIGHTS["risk_reward"] * rr_score
    )

    score = confidence * 100

    return TradeSetup(
        setup_type=SetupType.BREAKER_WAVE,
        direction=direction,
        entry_price=current_price,
        stop_loss=stop_loss,
        take_profit_1=tp1,
        take_profit_2=tp2,
        take_profit_3=tp3,
        confidence=confidence,
        risk_reward=risk_reward,
        score=score,
        reasoning=reasoning,
        indicators={"rsi": current_rsi, "atr": round(atr, 8)},
        wave_context={
            "wave_count": wave_count,
            "trend": wave_trend,
        },
        smc_context={
            "breaker_type": best_breaker.get("type"),
            "breaker_zone": {"low": bb_low, "high": bb_high},
        },
    )


# ---------------------------------------------------------------------------
# Utility
# ---------------------------------------------------------------------------

def _compute_atr(
    highs: np.ndarray, lows: np.ndarray, closes: np.ndarray, period: int = 14
) -> float:
    """Compute Average True Range."""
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


# ------------------------------------------------------------------
# Range confluence bonus (Phase 3B — Range-Informed EW-SMC)
# ------------------------------------------------------------------

def apply_range_confluence_bonus(
    setup_entry: float,
    setup_direction: str,
    range_support: float | None,
    range_resistance: float | None,
    wave_count: int,
) -> float:
    """Calculate confidence bonus from Hedge Bot range context.

    When the EW-SMC setup aligns with the hedge bot's detected range
    boundaries, the confluence increases confidence:
    - Wave 2 at range support (LONG) or resistance (SHORT) → +0.15
    - Wave 3 breaking out of range → +0.10 (momentum confirmation)
    """
    if range_support is None or range_resistance is None:
        return 0.0
    range_size = range_resistance - range_support
    if range_size <= 0:
        return 0.0

    bonus = 0.0

    # Wave 2 at range support → strong confluence
    if wave_count == 2 and setup_direction == "LONG":
        distance = abs(setup_entry - range_support) / range_size
        if distance < 0.10:
            bonus += 0.15

    if wave_count == 2 and setup_direction == "SHORT":
        distance = abs(setup_entry - range_resistance) / range_size
        if distance < 0.10:
            bonus += 0.15

    # Range breakout + Wave 3 = momentum
    if wave_count == 3:
        if setup_direction == "LONG" and setup_entry > range_resistance:
            bonus += 0.10
        elif setup_direction == "SHORT" and setup_entry < range_support:
            bonus += 0.10

    return bonus
