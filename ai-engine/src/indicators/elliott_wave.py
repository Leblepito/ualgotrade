"""Elliott Wave detection — Fibonacci-validated wave counting with ZigZag.

Optimized parameters from grid search + Bayesian optimization:
  ZigZag Depth: 12, Deviation: 5%, Backstep: 3
  Min Wave 1: 45 pip, Max W2 Retrace: 61.80%, Min W3 Extension: 161.80%
  Wave 4 Max Retrace: 38.20%, Wave 5 vs W1: 100%
  Fib Tolerance: 2.50%, Min Bars Between: 3, ADX Min: 25
"""

import numpy as np


# ── Optimized defaults (from optimization log best result) ──────────────
DEFAULT_ZIGZAG_DEPTH = 12
DEFAULT_ZIGZAG_DEVIATION = 0.05   # 5%
DEFAULT_ZIGZAG_BACKSTEP = 3
DEFAULT_MIN_BARS_BETWEEN = 3

# Fibonacci rules for wave validation
FIB_W2_MAX_RETRACE = 0.618       # Wave 2 max 61.8% retrace of W1
FIB_W3_MIN_EXTENSION = 1.618     # Wave 3 min 161.8% of W1
FIB_W4_MAX_RETRACE = 0.382       # Wave 4 max 38.2% retrace of W3
FIB_W5_VS_W1 = 1.0               # Wave 5 ~ 100% of W1
FIB_TOLERANCE = 0.025             # 2.5% tolerance


def detect_elliott_wave(
    closes: np.ndarray,
    highs: np.ndarray | None = None,
    lows: np.ndarray | None = None,
    min_wave_pct: float = 0.02,
    zigzag_depth: int = DEFAULT_ZIGZAG_DEPTH,
    zigzag_deviation: float = DEFAULT_ZIGZAG_DEVIATION,
    zigzag_backstep: int = DEFAULT_ZIGZAG_BACKSTEP,
) -> dict:
    """Detect Elliott Wave patterns with Fibonacci validation.

    Uses ZigZag to identify pivots, then validates wave structure against
    classical Fibonacci relationships.

    Returns:
        dict with wave_count, pivots, trend, fibonacci_levels, wave_quality, etc.
    """
    if len(closes) < 30:
        return _empty_result()

    if highs is None:
        highs = closes
    if lows is None:
        lows = closes

    # Step 1: Find pivots using ZigZag algorithm
    pivots = _zigzag_pivots(highs, lows, closes, zigzag_depth, zigzag_deviation, zigzag_backstep)

    if len(pivots) < 4:
        return {**_empty_result(), "pivots": pivots}

    # Step 2: Identify waves from pivots
    waves = _identify_waves(pivots, min_wave_pct)

    if len(waves) < 2:
        return {**_empty_result(), "pivots": pivots[-10:], "total_waves_detected": len(waves)}

    # Step 3: Validate wave structure with Fibonacci rules
    validation = _validate_fibonacci(waves)

    # Step 4: Determine current wave position
    wave_count = _determine_wave_position(waves, validation)

    # Step 5: Calculate Fibonacci projection levels for next wave
    fib_levels = _calculate_fib_projections(waves, pivots, closes[-1])

    # Step 6: Determine trend
    if len(pivots) >= 2:
        trend = "bullish" if pivots[-1]["price"] > pivots[-2]["price"] else "bearish"
    else:
        trend = "unknown"

    # Step 7: ADX-like trend strength (simple directional movement)
    trend_strength = _estimate_trend_strength(closes, period=14)

    # Current wave type
    if wave_count <= 5:
        current_wave_type = "impulse"
    else:
        current_wave_type = "correction"

    return {
        "wave_count": wave_count,
        "total_waves_detected": len(waves),
        "pivots": pivots[-10:],
        "trend": trend,
        "trend_strength": round(trend_strength, 2),
        "current_wave_type": current_wave_type,
        "fibonacci_levels": fib_levels,
        "wave_quality": round(validation.get("quality", 0.0), 4),
        "waves": waves[-6:],
        "fib_validation": {
            "w2_retrace": validation.get("w2_retrace"),
            "w3_extension": validation.get("w3_extension"),
            "w4_retrace": validation.get("w4_retrace"),
            "w5_vs_w1": validation.get("w5_vs_w1"),
            "valid": validation.get("valid", False),
        },
    }


# ── ZigZag Pivot Detection ──────────────────────────────────────────────

def _zigzag_pivots(
    highs: np.ndarray,
    lows: np.ndarray,
    closes: np.ndarray,
    depth: int,
    deviation: float,
    backstep: int,
) -> list[dict]:
    """ZigZag indicator for finding significant swing points.

    depth: minimum bars between two pivots
    deviation: minimum price change (%) to form a new pivot
    backstep: bars to look back for confirmation
    """
    n = len(closes)
    if n < depth * 2:
        return []

    pivots = []
    last_pivot_type = None  # "high" or "low"
    last_pivot_price = 0.0
    last_pivot_idx = 0

    for i in range(depth, n - backstep):
        window_start = max(0, i - depth)
        window_end = min(n, i + backstep + 1)

        local_high = float(np.max(highs[window_start:window_end]))
        local_low = float(np.min(lows[window_start:window_end]))

        is_swing_high = float(highs[i]) == local_high
        is_swing_low = float(lows[i]) == local_low

        if is_swing_high and not is_swing_low:
            price = float(highs[i])
            if last_pivot_type == "high":
                # Same type — keep the higher one
                if price > last_pivot_price and pivots:
                    pivots[-1] = {"index": i, "price": price, "type": "high"}
                    last_pivot_price = price
                    last_pivot_idx = i
                continue

            if last_pivot_price > 0:
                change = abs(price - last_pivot_price) / last_pivot_price
                if change < deviation:
                    continue
                if i - last_pivot_idx < DEFAULT_MIN_BARS_BETWEEN:
                    continue

            pivots.append({"index": i, "price": price, "type": "high"})
            last_pivot_type = "high"
            last_pivot_price = price
            last_pivot_idx = i

        elif is_swing_low and not is_swing_high:
            price = float(lows[i])
            if last_pivot_type == "low":
                if price < last_pivot_price and pivots:
                    pivots[-1] = {"index": i, "price": price, "type": "low"}
                    last_pivot_price = price
                    last_pivot_idx = i
                continue

            if last_pivot_price > 0:
                change = abs(price - last_pivot_price) / last_pivot_price
                if change < deviation:
                    continue
                if i - last_pivot_idx < DEFAULT_MIN_BARS_BETWEEN:
                    continue

            pivots.append({"index": i, "price": price, "type": "low"})
            last_pivot_type = "low"
            last_pivot_price = price
            last_pivot_idx = i

    return pivots


def _identify_waves(pivots: list[dict], min_wave_pct: float) -> list[dict]:
    """Identify waves from ZigZag pivots."""
    waves = []
    for i in range(1, len(pivots)):
        prev = pivots[i - 1]
        curr = pivots[i]
        move_pct = abs(curr["price"] - prev["price"]) / prev["price"]

        if move_pct >= min_wave_pct:
            direction = "up" if curr["price"] > prev["price"] else "down"
            waves.append({
                "from_price": prev["price"],
                "to_price": curr["price"],
                "from_index": prev["index"],
                "to_index": curr["index"],
                "direction": direction,
                "move_pct": round(move_pct, 4),
                "move_abs": round(abs(curr["price"] - prev["price"]), 8),
            })
    return waves


# ── Fibonacci Validation ────────────────────────────────────────────────

def _validate_fibonacci(waves: list[dict]) -> dict:
    """Validate wave structure against Fibonacci rules.

    Returns quality score 0-1 based on how well the waves conform.
    """
    result: dict = {"valid": False, "quality": 0.0}
    if len(waves) < 2:
        return result

    scores = []

    # Wave 2 retrace of Wave 1
    if len(waves) >= 2:
        w1_move = waves[0]["move_abs"]
        w2_move = waves[1]["move_abs"]
        if w1_move > 0:
            w2_retrace = w2_move / w1_move
            result["w2_retrace"] = round(w2_retrace, 4)
            if w2_retrace <= FIB_W2_MAX_RETRACE + FIB_TOLERANCE:
                scores.append(1.0 - abs(w2_retrace - 0.618) / 0.618)
            else:
                scores.append(max(0, 0.5 - (w2_retrace - FIB_W2_MAX_RETRACE)))

    # Wave 3 extension of Wave 1
    if len(waves) >= 3:
        w1_move = waves[0]["move_abs"]
        w3_move = waves[2]["move_abs"]
        if w1_move > 0:
            w3_ext = w3_move / w1_move
            result["w3_extension"] = round(w3_ext, 4)
            if w3_ext >= FIB_W3_MIN_EXTENSION - FIB_TOLERANCE:
                scores.append(min(1.0, w3_ext / 2.618))
            else:
                scores.append(max(0, w3_ext / FIB_W3_MIN_EXTENSION * 0.5))

    # Wave 4 retrace of Wave 3
    if len(waves) >= 4:
        w3_move = waves[2]["move_abs"]
        w4_move = waves[3]["move_abs"]
        if w3_move > 0:
            w4_retrace = w4_move / w3_move
            result["w4_retrace"] = round(w4_retrace, 4)
            if w4_retrace <= FIB_W4_MAX_RETRACE + FIB_TOLERANCE:
                scores.append(1.0 - abs(w4_retrace - 0.382) / 0.382)
            else:
                scores.append(max(0, 0.5 - (w4_retrace - FIB_W4_MAX_RETRACE)))

    # Wave 5 vs Wave 1
    if len(waves) >= 5:
        w1_move = waves[0]["move_abs"]
        w5_move = waves[4]["move_abs"]
        if w1_move > 0:
            w5_ratio = w5_move / w1_move
            result["w5_vs_w1"] = round(w5_ratio, 4)
            scores.append(1.0 - min(1.0, abs(w5_ratio - FIB_W5_VS_W1)))

    if scores:
        result["quality"] = max(0, min(1.0, sum(scores) / len(scores)))
        result["valid"] = result["quality"] >= 0.5

    return result


def _determine_wave_position(waves: list[dict], validation: dict) -> int:
    """Determine current wave count (1-5 impulse, 6-8 for A-B-C correction)."""
    total = len(waves)
    if total == 0:
        return 0

    cycle_pos = total % 8
    if cycle_pos == 0:
        cycle_pos = 8

    if cycle_pos <= 5:
        return cycle_pos
    else:
        return cycle_pos  # 6=A, 7=B, 8=C in correction


def _calculate_fib_projections(
    waves: list[dict], pivots: list[dict], current_price: float
) -> dict:
    """Calculate Fibonacci projection levels for the next expected wave."""
    levels = {}
    if len(waves) < 1:
        return levels

    w1 = waves[0]
    w1_move = w1["move_abs"]

    if len(waves) == 1:
        # After wave 1 — project wave 2 retrace levels
        levels["w2_382"] = round(w1["to_price"] - w1_move * 0.382, 8) if w1["direction"] == "up" else round(w1["to_price"] + w1_move * 0.382, 8)
        levels["w2_500"] = round(w1["to_price"] - w1_move * 0.500, 8) if w1["direction"] == "up" else round(w1["to_price"] + w1_move * 0.500, 8)
        levels["w2_618"] = round(w1["to_price"] - w1_move * 0.618, 8) if w1["direction"] == "up" else round(w1["to_price"] + w1_move * 0.618, 8)

    elif len(waves) >= 2:
        # After wave 2 — project wave 3 extension targets
        w2_end = waves[1]["to_price"]
        sign = 1.0 if w1["direction"] == "up" else -1.0
        levels["w3_1618"] = round(w2_end + sign * w1_move * 1.618, 8)
        levels["w3_2000"] = round(w2_end + sign * w1_move * 2.000, 8)
        levels["w3_2618"] = round(w2_end + sign * w1_move * 2.618, 8)

    if len(waves) >= 4:
        # After wave 4 — project wave 5 targets
        w4_end = waves[3]["to_price"]
        sign = 1.0 if w1["direction"] == "up" else -1.0
        levels["w5_1000"] = round(w4_end + sign * w1_move * 1.000, 8)
        levels["w5_0618"] = round(w4_end + sign * w1_move * 0.618, 8)
        levels["w5_1618"] = round(w4_end + sign * w1_move * 1.618, 8)

    return levels


def calculate_wave_quality_bonus(
    w2_retrace_pct: float,
    w3_extension: float,
    multi_tf_aligned: bool,
    volume_confirms: bool,
) -> float:
    """Calculate confidence bonus based on wave quality indicators.

    Bonuses stack:
    - Fib alignment: W2 retrace 50-61.8% → +0.10
    - Strong W3: extension >= 2.618 → +0.05
    - Multi-timeframe alignment → +0.15
    - Volume confirmation → +0.10
    Max total bonus: 0.40
    """
    bonus = 0.0
    if 0.50 <= w2_retrace_pct <= 0.618:
        bonus += 0.10
    if w3_extension >= 2.618:
        bonus += 0.05
    if multi_tf_aligned:
        bonus += 0.15
    if volume_confirms:
        bonus += 0.10
    return bonus


def _estimate_trend_strength(closes: np.ndarray, period: int = 14) -> float:
    """Simplified ADX-like trend strength estimation (0-100)."""
    if len(closes) < period + 1:
        return 25.0

    changes = np.diff(closes[-period - 1:])
    pos_moves = np.sum(changes[changes > 0])
    neg_moves = np.abs(np.sum(changes[changes < 0]))
    total = pos_moves + neg_moves

    if total == 0:
        return 0.0

    directional = abs(pos_moves - neg_moves) / total
    return min(100.0, directional * 100)


def _empty_result() -> dict:
    return {
        "wave_count": 0,
        "total_waves_detected": 0,
        "pivots": [],
        "trend": "unknown",
        "trend_strength": 0,
        "current_wave_type": None,
        "fibonacci_levels": {},
        "wave_quality": 0.0,
        "waves": [],
        "fib_validation": {
            "w2_retrace": None, "w3_extension": None,
            "w4_retrace": None, "w5_vs_w1": None, "valid": False,
        },
    }
