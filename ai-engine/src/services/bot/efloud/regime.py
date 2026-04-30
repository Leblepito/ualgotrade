"""efloud market regime detector.

Ported from efloud-bot/engine/regimes/__init__.py. The bot only trades
well in trending markets — other regimes change behavior:

  TRENDING       → normal entry rules apply
  RANGING        → CHoCH unreliable, only reversals
  VOLATILE       → no new positions, tighten stops
  REVERSAL       → existing positions reviewed, new entries cautious
  LOW_LIQUIDITY  → execution risky
  UNKNOWN        → insufficient data

Detection: Wilder's ADX (trend strength), Bollinger Band Width
(volatility / squeeze), ATR ratio (anomalous vol), HTF/MTF alignment.

Public surface:
  - RegimeAnalysis dataclass (regime, confidence, helpers)
  - RegimeDetector class (analyze)
  - detect_regime(ohlcv_4h, lookback_bars) — simple lowercase literal
    for backward-compat with the orchestrator scan path
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Literal, Optional

import numpy as np
import pandas as pd

log = logging.getLogger(__name__)

RegimeUpper = Literal[
    "TRENDING", "RANGING", "VOLATILE", "REVERSAL", "LOW_LIQUIDITY", "UNKNOWN"
]
Regime = Literal["trending", "ranging", "volatile", "unknown"]

_REGIME_TO_LITERAL: dict[str, Regime] = {
    "TRENDING": "trending",
    "RANGING": "ranging",
    "VOLATILE": "volatile",
    "REVERSAL": "trending",
    "LOW_LIQUIDITY": "unknown",
    "UNKNOWN": "unknown",
}


@dataclass
class RegimeAnalysis:
    regime: RegimeUpper
    confidence: int
    adx: float
    bb_width: float
    atr_ratio: float
    trend_alignment: bool
    notes: list = field(default_factory=list)

    @property
    def can_open_new_position(self) -> bool:
        return self.regime in ("TRENDING", "REVERSAL")

    @property
    def should_tighten_stops(self) -> bool:
        return self.regime in ("VOLATILE", "REVERSAL")


class RegimeDetector:
    def __init__(
        self,
        adx_period: int = 14,
        adx_trending_threshold: float = 25,
        adx_ranging_threshold: float = 20,
        atr_period: int = 14,
        volatile_atr_multiplier: float = 2.5,
        bb_period: int = 20,
        bb_squeeze_threshold: float = 0.5,
    ):
        self.adx_period = adx_period
        self.adx_trend = adx_trending_threshold
        self.adx_range = adx_ranging_threshold
        self.atr_period = atr_period
        self.vol_mult = volatile_atr_multiplier
        self.bb_period = bb_period
        self.bb_squeeze = bb_squeeze_threshold

    def analyze(
        self, df: pd.DataFrame, df_htf: Optional[pd.DataFrame] = None
    ) -> RegimeAnalysis:
        if len(df) < max(self.adx_period * 2, self.bb_period * 2):
            return RegimeAnalysis(
                "UNKNOWN", 0, 0.0, 0.0, 0.0, False, ["Insufficient data"]
            )

        adx_val = self._adx(df, self.adx_period)
        bb_w_ratio = self._bb_width_ratio(df, self.bb_period)
        atr_ratio = self._atr_ratio(df, self.atr_period)
        notes: list[str] = []

        htf_aligned = True
        if df_htf is not None and len(df_htf) > 20:
            htf_trend_up = df_htf["close"].iloc[-1] > df_htf["close"].iloc[-20]
            mtf_trend_up = df["close"].iloc[-1] > df["close"].iloc[-20]
            htf_aligned = htf_trend_up == mtf_trend_up

        bb_expansion = bb_w_ratio > 1.4
        if atr_ratio > self.vol_mult or (atr_ratio > 1.2 and bb_expansion):
            notes.append(f"ATR {atr_ratio:.1f}x + BBW {bb_w_ratio:.2f} — volatile")
            return RegimeAnalysis(
                "VOLATILE", 85, adx_val, bb_w_ratio, atr_ratio, htf_aligned, notes
            )

        if adx_val < self.adx_range and bb_w_ratio < self.bb_squeeze:
            notes.append(f"ADX {adx_val:.1f} + BB squeezing ({bb_w_ratio:.2f}) — ranging")
            return RegimeAnalysis(
                "RANGING", 75, adx_val, bb_w_ratio, atr_ratio, htf_aligned, notes
            )

        if not htf_aligned and self.adx_range <= adx_val <= self.adx_trend:
            notes.append(f"HTF/MTF diverging + ADX {adx_val:.1f} — possible reversal")
            return RegimeAnalysis(
                "REVERSAL", 70, adx_val, bb_w_ratio, atr_ratio, htf_aligned, notes
            )

        if adx_val >= self.adx_trend:
            notes.append(f"ADX {adx_val:.1f} — trending")
            return RegimeAnalysis(
                "TRENDING", 80, adx_val, bb_w_ratio, atr_ratio, htf_aligned, notes
            )

        notes.append(f"ADX {adx_val:.1f} — weak trend")
        return RegimeAnalysis(
            "TRENDING", 50, adx_val, bb_w_ratio, atr_ratio, htf_aligned, notes
        )

    @staticmethod
    def _adx(df: pd.DataFrame, period: int = 14) -> float:
        h = df["high"].values
        l = df["low"].values
        c = df["close"].values
        n = len(df)
        if n < period + 1:
            return 0.0

        tr = np.zeros(n)
        plus_dm = np.zeros(n)
        minus_dm = np.zeros(n)

        for i in range(1, n):
            tr[i] = max(
                h[i] - l[i],
                abs(h[i] - c[i - 1]),
                abs(l[i] - c[i - 1]),
            )
            up = h[i] - h[i - 1]
            dn = l[i - 1] - l[i]
            plus_dm[i] = up if (up > dn and up > 0) else 0
            minus_dm[i] = dn if (dn > up and dn > 0) else 0

        def smooth(arr):
            s = np.zeros(n)
            s[period] = np.sum(arr[1:period + 1])
            for i in range(period + 1, n):
                s[i] = s[i - 1] - (s[i - 1] / period) + arr[i]
            return s

        tr_s = smooth(tr)
        plus_s = smooth(plus_dm)
        minus_s = smooth(minus_dm)

        tr_s = np.where(tr_s == 0, 1e-10, tr_s)
        plus_di = 100 * plus_s / tr_s
        minus_di = 100 * minus_s / tr_s
        di_sum = plus_di + minus_di
        di_sum = np.where(di_sum == 0, 1e-10, di_sum)
        dx = 100 * np.abs(plus_di - minus_di) / di_sum

        adx = np.zeros(n)
        if n > 2 * period:
            adx[2 * period] = np.mean(dx[period + 1:2 * period + 1])
            for i in range(2 * period + 1, n):
                adx[i] = (adx[i - 1] * (period - 1) + dx[i]) / period

        return float(adx[-1]) if n > 2 * period else 0.0

    @staticmethod
    def _bb_width_ratio(df: pd.DataFrame, period: int = 20) -> float:
        if len(df) < period * 2:
            return 1.0
        close = df["close"]
        sma = close.rolling(period).mean()
        std = close.rolling(period).std()
        width = (std * 4) / sma
        current = float(width.iloc[-1])
        avg = float(width.iloc[-period * 2:].mean())
        return current / avg if avg > 0 else 1.0

    @staticmethod
    def _atr_ratio(df: pd.DataFrame, period: int = 14) -> float:
        if len(df) < period * 5:
            return 1.0
        h = df["high"].values
        l = df["low"].values
        c = df["close"].values
        tr = np.maximum(
            h[1:] - l[1:],
            np.maximum(abs(h[1:] - c[:-1]), abs(l[1:] - c[:-1])),
        )
        current = float(np.mean(tr[-period:]))
        baseline_end = len(tr) - period
        baseline_start = max(0, baseline_end - period * 3)
        baseline = float(np.mean(tr[baseline_start:baseline_end]))
        return current / baseline if baseline > 0 else 1.0


def _klines_to_df(klines: list) -> pd.DataFrame:
    """Binance kline list → OHLC DataFrame for regime analysis."""
    if not klines:
        return pd.DataFrame(columns=["open", "high", "low", "close"])
    rows = [
        (float(k[1]), float(k[2]), float(k[3]), float(k[4]))
        for k in klines
    ]
    return pd.DataFrame(rows, columns=["open", "high", "low", "close"])


def detect_regime(ohlcv_4h: list, lookback_bars: int = 50) -> Regime:
    """Simple lowercase regime classification for the orchestrator scan path.

    Returns "unknown" when bars < lookback_bars. Internally builds a DF and
    runs RegimeDetector; maps REVERSAL → "trending" and LOW_LIQUIDITY →
    "unknown" so callers see a stable 4-state literal.
    """
    if not ohlcv_4h or len(ohlcv_4h) < lookback_bars:
        return "unknown"
    df = _klines_to_df(ohlcv_4h)
    analysis = RegimeDetector().analyze(df)
    return _REGIME_TO_LITERAL.get(analysis.regime, "unknown")
