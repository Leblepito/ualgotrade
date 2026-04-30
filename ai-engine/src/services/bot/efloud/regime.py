"""efloud regime detector — classifies market state per symbol.

Skeleton interface; full ADX/ATR-based logic is ported from
efloud-bot/engine/regimes/__init__.py in a follow-up commit.
"""

from typing import Literal

Regime = Literal["trending", "ranging", "volatile", "unknown"]


def detect_regime(ohlcv_4h: list, lookback_bars: int = 50) -> Regime:
    """Classify the current market regime from 4h OHLCV.

    efloud's policy: skip new entries while regime is 'ranging' or 'volatile'.
    Skeleton: returns 'unknown' until the ADX/ATR pipeline is ported.
    """
    if not ohlcv_4h or len(ohlcv_4h) < lookback_bars:
        return "unknown"
    return "unknown"
