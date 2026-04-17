"""RSI Divergence detector — identifies bullish and bearish price/RSI divergences."""

import numpy as np
from src.indicators.rsi import compute_rsi


def _compute_rsi_series(closes: np.ndarray, period: int = 14) -> np.ndarray:
    """Return the full RSI value series aligned to the closes array.

    The output array has the same length as ``closes``.  Positions that cannot
    yet have an RSI value (the warm-up region) are filled with 50.0.
    """
    if len(closes) < period + 1:
        return np.full(len(closes), 50.0)

    deltas = np.diff(closes.astype(float))
    gains = np.where(deltas > 0, deltas, 0.0)
    losses = np.where(deltas < 0, -deltas, 0.0)

    avg_gain = float(np.mean(gains[:period]))
    avg_loss = float(np.mean(losses[:period]))

    # Output aligned to closes: indices 0..period map to 50, rest are real RSI
    rsi_out = np.full(len(closes), 50.0)

    for i in range(period, len(deltas)):
        avg_gain = (avg_gain * (period - 1) + gains[i]) / period
        avg_loss = (avg_loss * (period - 1) + losses[i]) / period
        if avg_loss == 0.0:
            rsi_out[i + 1] = 100.0
        else:
            rs = avg_gain / avg_loss
            rsi_out[i + 1] = 100.0 - (100.0 / (1.0 + rs))

    return rsi_out


def _find_pivot_lows(values: np.ndarray, window: int) -> list[int]:
    """Return indices of local minima within ``window`` bars on each side."""
    indices = []
    for i in range(window, len(values) - window):
        if values[i] == min(values[i - window : i + window + 1]):
            indices.append(i)
    return indices


def _find_pivot_highs(values: np.ndarray, window: int) -> list[int]:
    """Return indices of local maxima within ``window`` bars on each side."""
    indices = []
    for i in range(window, len(values) - window):
        if values[i] == max(values[i - window : i + window + 1]):
            indices.append(i)
    return indices


def detect_rsi_divergence(
    closes: np.ndarray,
    period: int = 14,
    pivot_window: int = 5,
) -> dict:
    """Detect bullish or bearish RSI divergence in the price series.

    Rules:
        Bullish divergence  – price makes a lower low, but RSI makes a higher
                              low at the same pivot pair (momentum is increasing
                              while price falls → potential reversal up).
        Bearish divergence  – price makes a higher high, but RSI makes a lower
                              high at the same pivot pair (momentum weakening
                              while price rises → potential reversal down).

    The detector inspects the last **two** confirmed pivot pairs.  If no
    confirmed pivot pair exists (insufficient data) it returns "none".

    Args:
        closes:       1-D array of closing prices, oldest first.
        period:       RSI look-back period (Wilder smoothing, default 14).
        pivot_window: Number of bars on each side required to confirm a pivot
                      (default 5).

    Returns:
        dict with keys:
            rsi              – output of compute_rsi() for the closes series
            divergence_type  – "bullish" | "bearish" | "none"
            pivots           – list of pivot dicts {index, price, rsi} used in
                               the detected divergence (empty when "none")
            description      – human-readable summary string
    """
    _default_rsi = compute_rsi(closes, period)

    _no_div: dict = {
        "rsi": _default_rsi,
        "divergence_type": "none",
        "pivots": [],
        "description": "No divergence detected.",
    }

    # Need enough bars for RSI + pivot detection on both sides
    min_bars = period + 1 + 2 * pivot_window + 1
    if len(closes) < min_bars:
        return _no_div

    closes_f = closes.astype(float)
    rsi_series = _compute_rsi_series(closes_f, period)

    # --- Check bearish divergence via price highs --------------------------
    high_idxs = _find_pivot_highs(closes_f, pivot_window)
    if len(high_idxs) >= 2:
        i1, i2 = high_idxs[-2], high_idxs[-1]
        price_higher_high = closes_f[i2] > closes_f[i1]
        rsi_lower_high = rsi_series[i2] < rsi_series[i1]
        if price_higher_high and rsi_lower_high:
            pivots = [
                {"index": int(i1), "price": round(float(closes_f[i1]), 6), "rsi": round(float(rsi_series[i1]), 2)},
                {"index": int(i2), "price": round(float(closes_f[i2]), 6), "rsi": round(float(rsi_series[i2]), 2)},
            ]
            return {
                "rsi": _default_rsi,
                "divergence_type": "bearish",
                "pivots": pivots,
                "description": (
                    f"Bearish divergence: price higher high "
                    f"({closes_f[i1]:.4f} → {closes_f[i2]:.4f}) "
                    f"but RSI lower high "
                    f"({rsi_series[i1]:.2f} → {rsi_series[i2]:.2f})."
                ),
            }

    # --- Check bullish divergence via price lows ---------------------------
    low_idxs = _find_pivot_lows(closes_f, pivot_window)
    if len(low_idxs) >= 2:
        i1, i2 = low_idxs[-2], low_idxs[-1]
        price_lower_low = closes_f[i2] < closes_f[i1]
        rsi_higher_low = rsi_series[i2] > rsi_series[i1]
        if price_lower_low and rsi_higher_low:
            pivots = [
                {"index": int(i1), "price": round(float(closes_f[i1]), 6), "rsi": round(float(rsi_series[i1]), 2)},
                {"index": int(i2), "price": round(float(closes_f[i2]), 6), "rsi": round(float(rsi_series[i2]), 2)},
            ]
            return {
                "rsi": _default_rsi,
                "divergence_type": "bullish",
                "pivots": pivots,
                "description": (
                    f"Bullish divergence: price lower low "
                    f"({closes_f[i1]:.4f} → {closes_f[i2]:.4f}) "
                    f"but RSI higher low "
                    f"({rsi_series[i1]:.2f} → {rsi_series[i2]:.2f})."
                ),
            }

    return _no_div
