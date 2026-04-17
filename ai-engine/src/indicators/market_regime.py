"""ADX-based market regime detection.

Classifies markets as TRENDING, RANGING, or TRANSITION using Average
Directional Index with Wilder's smoothing.
"""

from dataclasses import dataclass
from typing import List


@dataclass
class RegimeResult:
    """Result of market regime detection."""
    regime: str            # "TRENDING" | "RANGING" | "TRANSITION"
    adx_value: float
    position_scale: float  # 0.0 (trending) / 0.5 (transition) / 1.0 (ranging)
    plus_di: float
    minus_di: float
    trend_direction: str   # "bullish" | "bearish" | "neutral"


def detect_regime(
    candles: List[dict],
    adx_period: int = 14,
    trending_threshold: float = 25.0,
    ranging_threshold: float = 20.0,
) -> RegimeResult:
    """Detect market regime from OHLC candles using ADX(period).

    Args:
        candles: list of dicts with keys: open, high, low, close
        adx_period: lookback period for ADX calculation
        trending_threshold: ADX above this → TRENDING
        ranging_threshold: ADX below this → RANGING
            Between ranging and trending → TRANSITION

    Returns:
        RegimeResult dataclass

    Raises:
        ValueError: if insufficient candles (need at least adx_period + 1)
    """
    n = len(candles)
    if n < adx_period + 1:
        raise ValueError(
            f"insufficient candles: got {n}, need at least {adx_period + 1}"
        )

    # Extract OHLC arrays
    highs = [float(c["high"]) for c in candles]
    lows = [float(c["low"]) for c in candles]
    closes = [float(c["close"]) for c in candles]

    # --- Step 1: True Range, +DM, -DM for each bar (starting at index 1) ---
    tr_list: list[float] = []
    plus_dm_list: list[float] = []
    minus_dm_list: list[float] = []

    for i in range(1, n):
        h = highs[i]
        l = lows[i]
        prev_c = closes[i - 1]
        prev_h = highs[i - 1]
        prev_l = lows[i - 1]

        tr = max(h - l, abs(h - prev_c), abs(l - prev_c))
        tr_list.append(tr)

        up_move = h - prev_h
        down_move = prev_l - l

        pdm = up_move if (up_move > down_move and up_move > 0) else 0.0
        mdm = down_move if (down_move > up_move and down_move > 0) else 0.0
        plus_dm_list.append(pdm)
        minus_dm_list.append(mdm)

    # --- Step 2: Wilder's smoothing for ATR, +DM, -DM (first value = SMA) ---
    p = adx_period

    atr = sum(tr_list[:p]) / p
    smooth_pdm = sum(plus_dm_list[:p]) / p
    smooth_mdm = sum(minus_dm_list[:p]) / p

    # We need at least p values of DX to compute ADX, so iterate further
    dx_list: list[float] = []

    # First +DI/-DI/DX from the initial smoothed values
    plus_di = (smooth_pdm / atr * 100.0) if atr != 0 else 0.0
    minus_di = (smooth_mdm / atr * 100.0) if atr != 0 else 0.0
    di_sum = plus_di + minus_di
    dx = (abs(plus_di - minus_di) / di_sum * 100.0) if di_sum != 0 else 0.0
    dx_list.append(dx)

    # Continue Wilder's smoothing for remaining bars
    for i in range(p, len(tr_list)):
        atr = (atr * (p - 1) + tr_list[i]) / p
        smooth_pdm = (smooth_pdm * (p - 1) + plus_dm_list[i]) / p
        smooth_mdm = (smooth_mdm * (p - 1) + minus_dm_list[i]) / p

        plus_di = (smooth_pdm / atr * 100.0) if atr != 0 else 0.0
        minus_di = (smooth_mdm / atr * 100.0) if atr != 0 else 0.0
        di_sum = plus_di + minus_di
        dx = (abs(plus_di - minus_di) / di_sum * 100.0) if di_sum != 0 else 0.0
        dx_list.append(dx)

    # --- Step 3: ADX = Wilder-smoothed DX ---
    if len(dx_list) >= p:
        adx = sum(dx_list[:p]) / p
        for i in range(p, len(dx_list)):
            adx = (adx * (p - 1) + dx_list[i]) / p
    else:
        # Not enough DX values for full smoothing; use simple average
        adx = sum(dx_list) / len(dx_list) if dx_list else 0.0

    # --- Step 4: Classify regime ---
    if adx > trending_threshold:
        regime = "TRENDING"
        position_scale = 0.0
    elif adx < ranging_threshold:
        regime = "RANGING"
        position_scale = 1.0
    else:
        regime = "TRANSITION"
        position_scale = 0.5

    # --- Step 5: Trend direction from latest +DI / -DI ---
    if plus_di > minus_di:
        trend_direction = "bullish"
    elif minus_di > plus_di:
        trend_direction = "bearish"
    else:
        trend_direction = "neutral"

    return RegimeResult(
        regime=regime,
        adx_value=round(adx, 4),
        position_scale=position_scale,
        plus_di=round(plus_di, 4),
        minus_di=round(minus_di, 4),
        trend_direction=trend_direction,
    )
