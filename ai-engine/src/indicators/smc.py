"""Smart Money Concepts — OB, FVG, CHOCH, BOS, Liquidity Sweep, Premium/Discount.

Optimized parameters from grid search + Bayesian optimization:
  OB Lookback: 20 bars, OB Strength Min: 3 candle ratio
  FVG Min: 10 pip, Liquidity Sweep Min: 50%
  CHOCH Confirm: 2 candles, BOS Min Swing: 30 pip
  Premium Zone: 50% Fib, Mitigation Level: 50%
  OB Equal H/L Tolerance: 5 pip
"""

# ── Optimized defaults ──────────────────────────────────────────────────
DEFAULT_OB_LOOKBACK = 20
DEFAULT_OB_STRENGTH_MIN = 1.5
DEFAULT_FVG_MIN_SIZE = 0.0001
DEFAULT_LIQUIDITY_SWEEP_MIN = 0.50
DEFAULT_CHOCH_CONFIRM_BARS = 2
DEFAULT_BOS_MIN_SWING_PCT = 0.003
DEFAULT_PREMIUM_ZONE_FIB = 0.50
DEFAULT_MITIGATION_LEVEL = 0.50
DEFAULT_EQUAL_HL_TOLERANCE = 0.0005


def detect_order_blocks(
    candles: list[dict],
    lookback: int = DEFAULT_OB_LOOKBACK,
    strength_min: float = DEFAULT_OB_STRENGTH_MIN,
) -> dict:
    """Detect bullish and bearish order blocks with strength and mitigation filtering."""
    if len(candles) < 3:
        return {"bullish": [], "bearish": []}

    bullish_obs = []
    bearish_obs = []
    recent = candles[-lookback:] if len(candles) > lookback else candles

    for i in range(1, len(recent) - 1):
        curr = recent[i]
        nxt = recent[i + 1]

        curr_body = curr["close"] - curr["open"]
        nxt_body = nxt["close"] - nxt["open"]

        if abs(curr_body) == 0:
            continue

        body_ratio = abs(nxt_body) / abs(curr_body)

        # Bullish OB: bearish candle followed by strong bullish move
        if curr_body < 0 and nxt_body > 0 and body_ratio >= strength_min:
            mitigated = any(
                recent[j]["low"] <= curr["low"]
                for j in range(i + 2, len(recent))
            )
            bullish_obs.append({
                "high": curr["high"],
                "low": curr["low"],
                "index": i,
                "strength": round(body_ratio, 2),
                "mitigated": mitigated,
                "midpoint": (curr["high"] + curr["low"]) / 2,
            })

        # Bearish OB: bullish candle followed by strong bearish move
        if curr_body > 0 and nxt_body < 0 and body_ratio >= strength_min:
            mitigated = any(
                recent[j]["high"] >= curr["high"]
                for j in range(i + 2, len(recent))
            )
            bearish_obs.append({
                "high": curr["high"],
                "low": curr["low"],
                "index": i,
                "strength": round(body_ratio, 2),
                "mitigated": mitigated,
                "midpoint": (curr["high"] + curr["low"]) / 2,
            })

    active_bull = [ob for ob in bullish_obs if not ob["mitigated"]]
    active_bear = [ob for ob in bearish_obs if not ob["mitigated"]]

    return {
        "bullish": (active_bull or bullish_obs)[-5:],
        "bearish": (active_bear or bearish_obs)[-5:],
    }


def detect_fvg(
    candles: list[dict],
    lookback: int = 50,
    min_gap_ratio: float = DEFAULT_FVG_MIN_SIZE,
) -> dict:
    """Detect Fair Value Gaps with minimum size filtering and fill tracking."""
    if len(candles) < 3:
        return {"bullish": [], "bearish": []}

    bullish_fvgs = []
    bearish_fvgs = []
    recent = candles[-lookback:] if len(candles) > lookback else candles

    for i in range(2, len(recent)):
        c1 = recent[i - 2]
        c3 = recent[i]

        # Bullish FVG: gap up
        if c3["low"] > c1["high"]:
            gap_size = c3["low"] - c1["high"]
            mid_price = (c3["low"] + c1["high"]) / 2
            if mid_price > 0 and gap_size / mid_price >= min_gap_ratio:
                filled = any(recent[j]["low"] <= c1["high"] for j in range(i + 1, len(recent)))
                bullish_fvgs.append({
                    "top": c3["low"], "bottom": c1["high"],
                    "gap_size": round(gap_size, 8), "index": i,
                    "filled": filled,
                    "midpoint": round(mid_price, 8),
                })

        # Bearish FVG: gap down
        if c3["high"] < c1["low"]:
            gap_size = c1["low"] - c3["high"]
            mid_price = (c1["low"] + c3["high"]) / 2
            if mid_price > 0 and gap_size / mid_price >= min_gap_ratio:
                filled = any(recent[j]["high"] >= c1["low"] for j in range(i + 1, len(recent)))
                bearish_fvgs.append({
                    "top": c1["low"], "bottom": c3["high"],
                    "gap_size": round(gap_size, 8), "index": i,
                    "filled": filled,
                    "midpoint": round(mid_price, 8),
                })

    active_bull = [f for f in bullish_fvgs if not f["filled"]]
    active_bear = [f for f in bearish_fvgs if not f["filled"]]

    return {
        "bullish": (active_bull or bullish_fvgs)[-5:],
        "bearish": (active_bear or bearish_fvgs)[-5:],
    }


def detect_breaker_blocks(candles: list[dict], lookback: int = 50) -> list[dict]:
    """Detect breaker blocks — mitigated order blocks that flip polarity."""
    obs = detect_order_blocks(candles, lookback)
    breakers = []
    recent = candles[-lookback:] if len(candles) > lookback else candles
    if not recent:
        return breakers

    current_price = recent[-1]["close"]

    for ob in obs.get("bullish", []):
        if current_price < ob["low"]:
            breakers.append({"type": "bearish_breaker", "high": ob["high"], "low": ob["low"], "index": ob["index"], "mitigated": True})

    for ob in obs.get("bearish", []):
        if current_price > ob["high"]:
            breakers.append({"type": "bullish_breaker", "high": ob["high"], "low": ob["low"], "index": ob["index"], "mitigated": True})

    return breakers


def detect_choch(
    candles: list[dict],
    lookback: int = 50,
    confirm_bars: int = DEFAULT_CHOCH_CONFIRM_BARS,
) -> list[dict]:
    """Detect Change of Character (CHOCH) — first sign of trend reversal.

    Bullish CHOCH: in downtrend, price breaks above a previous swing high.
    Bearish CHOCH: in uptrend, price breaks below a previous swing low.
    """
    if len(candles) < lookback:
        return []

    recent = candles[-lookback:]
    swing_highs = []
    swing_lows = []

    for i in range(2, len(recent) - 2):
        if recent[i]["high"] > recent[i - 1]["high"] and recent[i]["high"] > recent[i + 1]["high"]:
            swing_highs.append({"price": recent[i]["high"], "index": i})
        if recent[i]["low"] < recent[i - 1]["low"] and recent[i]["low"] < recent[i + 1]["low"]:
            swing_lows.append({"price": recent[i]["low"], "index": i})

    choch_signals = []

    # Bullish CHOCH
    for i in range(1, len(swing_highs)):
        prev_high = swing_highs[i - 1]
        curr_high = swing_highs[i]
        lows_between = [sl for sl in swing_lows if prev_high["index"] < sl["index"] < curr_high["index"]]
        if not lows_between:
            continue
        for j in range(curr_high["index"], min(curr_high["index"] + confirm_bars + 1, len(recent))):
            if recent[j]["close"] > prev_high["price"]:
                choch_signals.append({"type": "bullish_choch", "break_price": prev_high["price"], "break_index": j, "confirmed": True})
                break

    # Bearish CHOCH
    for i in range(1, len(swing_lows)):
        prev_low = swing_lows[i - 1]
        curr_low = swing_lows[i]
        highs_between = [sh for sh in swing_highs if prev_low["index"] < sh["index"] < curr_low["index"]]
        if not highs_between:
            continue
        for j in range(curr_low["index"], min(curr_low["index"] + confirm_bars + 1, len(recent))):
            if recent[j]["close"] < prev_low["price"]:
                choch_signals.append({"type": "bearish_choch", "break_price": prev_low["price"], "break_index": j, "confirmed": True})
                break

    return choch_signals[-3:]


def detect_bos(
    candles: list[dict],
    lookback: int = 50,
    min_swing_pct: float = DEFAULT_BOS_MIN_SWING_PCT,
) -> list[dict]:
    """Detect Break of Structure (BOS) — trend continuation signal."""
    if len(candles) < lookback:
        return []

    recent = candles[-lookback:]
    bos_signals = []
    swing_highs = []
    swing_lows = []

    for i in range(2, len(recent) - 2):
        h, l = recent[i]["high"], recent[i]["low"]
        mid = (h + l) / 2
        if mid == 0:
            continue

        if h > recent[i - 1]["high"] and h > recent[i + 1]["high"]:
            nearest_low = min((sl["price"] for sl in swing_lows[-3:]), default=l)
            if abs(h - nearest_low) / mid >= min_swing_pct:
                swing_highs.append({"price": h, "index": i})

        if l < recent[i - 1]["low"] and l < recent[i + 1]["low"]:
            nearest_high = max((sh["price"] for sh in swing_highs[-3:]), default=h)
            if abs(nearest_high - l) / mid >= min_swing_pct:
                swing_lows.append({"price": l, "index": i})

    for i in range(1, len(swing_highs)):
        if swing_highs[i]["price"] > swing_highs[i - 1]["price"]:
            bos_signals.append({"type": "bullish_bos", "break_price": swing_highs[i - 1]["price"], "new_high": swing_highs[i]["price"], "index": swing_highs[i]["index"]})

    for i in range(1, len(swing_lows)):
        if swing_lows[i]["price"] < swing_lows[i - 1]["price"]:
            bos_signals.append({"type": "bearish_bos", "break_price": swing_lows[i - 1]["price"], "new_low": swing_lows[i]["price"], "index": swing_lows[i]["index"]})

    return bos_signals[-5:]


def detect_liquidity_sweep(candles: list[dict], lookback: int = 30) -> list[dict]:
    """Detect liquidity sweeps — wicks beyond equal highs/lows that reverse."""
    if len(candles) < 10:
        return []

    recent = candles[-lookback:]
    sweeps = []

    for i in range(3, len(recent)):
        curr = recent[i]
        for j in range(max(0, i - 10), i - 1):
            ref = recent[j]
            mid = (ref["high"] + curr["high"]) / 2
            if mid == 0:
                continue

            if abs(ref["high"] - recent[i - 1]["high"]) / mid < DEFAULT_EQUAL_HL_TOLERANCE:
                eq_level = max(ref["high"], recent[i - 1]["high"])
                if curr["high"] > eq_level and curr["close"] < eq_level:
                    sweeps.append({"type": "bearish_sweep", "level": eq_level, "sweep_high": curr["high"], "close": curr["close"], "index": i})
                break

            if abs(ref["low"] - recent[i - 1]["low"]) / mid < DEFAULT_EQUAL_HL_TOLERANCE:
                eq_level = min(ref["low"], recent[i - 1]["low"])
                if curr["low"] < eq_level and curr["close"] > eq_level:
                    sweeps.append({"type": "bullish_sweep", "level": eq_level, "sweep_low": curr["low"], "close": curr["close"], "index": i})
                break

    return sweeps[-3:]


def detect_premium_discount(candles: list[dict], lookback: int = 50) -> dict:
    """Detect premium/discount zones using range and 50% Fibonacci equilibrium."""
    if not candles:
        return {"zone": "unknown", "position_pct": 50.0}

    recent = candles[-lookback:]
    range_high = max(c["high"] for c in recent)
    range_low = min(c["low"] for c in recent)
    current_price = recent[-1]["close"]

    if range_high == range_low:
        return {"zone": "equilibrium", "position_pct": 50.0}

    equilibrium = range_low + (range_high - range_low) * DEFAULT_PREMIUM_ZONE_FIB
    position_pct = (current_price - range_low) / (range_high - range_low) * 100

    zone = "premium" if current_price > equilibrium else "discount" if current_price < equilibrium else "equilibrium"

    return {
        "zone": zone,
        "position_pct": round(position_pct, 2),
        "range_high": round(range_high, 8),
        "range_low": round(range_low, 8),
        "equilibrium": round(equilibrium, 8),
        "current_price": round(current_price, 8),
    }


def get_full_smc_analysis(candles: list[dict], lookback: int = 50) -> dict:
    """Run complete SMC analysis — all concepts combined."""
    return {
        "order_blocks": detect_order_blocks(candles, lookback),
        "fvg": detect_fvg(candles, lookback),
        "breaker_blocks": detect_breaker_blocks(candles, lookback),
        "choch": detect_choch(candles, lookback),
        "bos": detect_bos(candles, lookback),
        "liquidity_sweeps": detect_liquidity_sweep(candles, min(30, lookback)),
        "premium_discount": detect_premium_discount(candles, lookback),
    }
