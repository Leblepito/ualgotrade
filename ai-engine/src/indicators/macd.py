"""MACD (Moving Average Convergence Divergence) indicator."""

import numpy as np


def _ema(data: np.ndarray, period: int) -> np.ndarray:
    """Compute EMA using the standard multiplier k = 2 / (period + 1).

    Returns an array of the same length as ``data``.  The first ``period - 1``
    values are seeded with the simple average of the first ``period`` elements
    so the output array is always fully populated.
    """
    if len(data) == 0:
        return np.array([], dtype=float)

    k = 2.0 / (period + 1)
    out = np.empty(len(data), dtype=float)

    # Seed: SMA of first `period` values (or all data if shorter)
    seed_end = min(period, len(data))
    seed = float(np.mean(data[:seed_end]))
    out[:seed_end] = seed

    for i in range(seed_end, len(data)):
        out[i] = float(data[i]) * k + out[i - 1] * (1.0 - k)

    return out


def compute_macd(
    closes: np.ndarray,
    fast: int = 12,
    slow: int = 26,
    signal_period: int = 9,
) -> dict:
    """Compute MACD line, signal line, histogram, and crossover status.

    Formula:
        MACD Line  = EMA(close, fast) - EMA(close, slow)
        Signal     = EMA(MACD Line, signal_period)
        Histogram  = MACD Line - Signal

    Args:
        closes:        1-D array of closing prices, oldest first.
        fast:          Fast EMA period (default 12).
        slow:          Slow EMA period (default 26).
        signal_period: Signal EMA period (default 9).

    Returns:
        dict with keys:
            macd_line          – list of up to last 20 MACD values
            signal_line        – list of up to last 20 signal values
            histogram          – list of up to last 20 histogram values
            current_macd       – latest MACD line value
            current_signal     – latest signal line value
            current_histogram  – latest histogram value
            crossover          – "bullish_cross" | "bearish_cross" | "none"
    """
    _default = {
        "macd_line": [],
        "signal_line": [],
        "histogram": [],
        "current_macd": 0.0,
        "current_signal": 0.0,
        "current_histogram": 0.0,
        "crossover": "none",
    }

    # Need at least slow + signal_period bars to produce meaningful output
    min_bars = slow + signal_period
    if len(closes) < min_bars:
        return _default

    closes_f = closes.astype(float)

    fast_ema = _ema(closes_f, fast)
    slow_ema = _ema(closes_f, slow)

    # Compute MACD line starting from index (slow - 1) to avoid warm-up noise
    macd_raw = fast_ema - slow_ema
    valid_start = slow - 1
    macd_series = macd_raw[valid_start:]

    # Signal line is EMA of the MACD series
    signal_series = _ema(macd_series, signal_period)
    histogram_series = macd_series - signal_series

    current_macd = float(macd_series[-1])
    current_signal = float(signal_series[-1])
    current_histogram = float(histogram_series[-1])

    # Crossover: check sign change in the last two histogram values
    crossover = "none"
    if len(histogram_series) >= 2:
        prev_hist = histogram_series[-2]
        curr_hist = histogram_series[-1]
        if prev_hist <= 0.0 and curr_hist > 0.0:
            crossover = "bullish_cross"
        elif prev_hist >= 0.0 and curr_hist < 0.0:
            crossover = "bearish_cross"

    tail = 20
    return {
        "macd_line": [round(float(v), 6) for v in macd_series[-tail:]],
        "signal_line": [round(float(v), 6) for v in signal_series[-tail:]],
        "histogram": [round(float(v), 6) for v in histogram_series[-tail:]],
        "current_macd": round(current_macd, 6),
        "current_signal": round(current_signal, 6),
        "current_histogram": round(current_histogram, 6),
        "crossover": crossover,
    }
