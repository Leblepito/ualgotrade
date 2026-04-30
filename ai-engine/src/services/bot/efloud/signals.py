"""efloud 4-timeframe confluence signal pipeline.

Public API:
  compute_signal(symbol, ohlcv_by_tf, config)  -> SignalResult | None  (best)
  compute_signals(symbol, ohlcv_by_tf, config) -> list[SignalResult]

`ohlcv_by_tf` keys: "1d" (optional macro filter), "4h" (HTF bias),
"1h" (MTF confirmation), "15m" (entry). Each value is a Binance kline
list: [open_time_ms, open, high, low, close, volume, ...].

The 4-TF algorithm is ported from efloud-bot/engine/signals.py:
  1. Daily macro bias (optional, +5 score / strict reject if mismatch)
  2. HTF analyze + slope fallback for UNDEF
  3. MTF CHoCH confirmation
  4. Entry CHoCH + confluence + R:R + recency cutoff
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Literal, Optional, List

import pandas as pd

from .config import EfloudConfig
from ._confluence import calc_confluence
from ._smc import SMCEngine

log = logging.getLogger(__name__)

Direction = Literal["long", "short"]


@dataclass
class SignalResult:
    """A confluence-scored entry signal ready for risk validation + execution."""

    symbol: str
    direction: Direction
    confluence_score: int
    entry_price: float
    stop_loss: float
    take_profit_1: float
    take_profit_2: float
    risk_reward: float
    timestamp_ms: int
    reasons: list[str]


@dataclass
class _EfloudSignal:
    """Internal port of efloud-bot's Signal dataclass; never crosses the public boundary."""

    direction: str  # "LONG" | "SHORT"
    entry: float
    sl: float
    tp1: float
    tp2: float
    rr1: float
    rr2: float
    confluence: int
    reasons: List[str] = field(default_factory=list)
    timestamp: str = ""
    in_ote: bool = False
    in_ob: bool = False
    has_sfp: bool = False
    zone: str = ""


def _ohlcv_to_df(klines: list) -> pd.DataFrame:
    """Convert a Binance kline list into the OHLC DataFrame the SMC engine expects.

    Index becomes the open_time_ms (int) so SMCEngine._ts() yields a
    parseable timestamp string per bar — used to populate
    SignalResult.timestamp_ms downstream.
    """
    if not klines:
        return pd.DataFrame(columns=["open", "high", "low", "close"])

    rows = [
        (int(k[0]), float(k[1]), float(k[2]), float(k[3]), float(k[4]))
        for k in klines
    ]
    df = pd.DataFrame(rows, columns=["timestamp_ms", "open", "high", "low", "close"])
    return df.set_index("timestamp_ms")


def _to_signal_result(symbol: str, sig: _EfloudSignal) -> SignalResult:
    """Map internal efloud signal → public SignalResult."""
    try:
        ts_ms = int(sig.timestamp) if sig.timestamp else 0
    except ValueError:
        ts_ms = 0
    return SignalResult(
        symbol=symbol,
        direction="long" if sig.direction == "LONG" else "short",
        confluence_score=sig.confluence,
        entry_price=sig.entry,
        stop_loss=sig.sl,
        take_profit_1=sig.tp1,
        take_profit_2=sig.tp2,
        risk_reward=sig.rr1,
        timestamp_ms=ts_ms,
        reasons=list(sig.reasons),
    )


def _generate_signals(
    engine: SMCEngine,
    df_htf: pd.DataFrame,
    df_mtf: pd.DataFrame,
    df_entry: pd.DataFrame,
    *,
    min_confluence: int,
    min_rr: float,
    fib_ext: float = 1.618,
    recency_bars: int = 40,
    df_daily: Optional[pd.DataFrame] = None,
    daily_filter_strict: bool = False,
) -> List[_EfloudSignal]:
    """Direct port of efloud-bot/engine/signals.py:generate_signals.

    Walks each entry-TF CHoCH break that aligns with HTF bias and is
    within the recency window, scores confluence, projects SL/TP, and
    keeps only setups that clear min_confluence + min_rr.
    """
    htf = engine.analyze(df_htf)
    htf_bias = htf["trend"]
    htf_fvgs = htf["active_fvgs"]

    if htf_bias == "UNDEF":
        if len(df_htf) >= 40:
            recent_close = float(df_htf["close"].iloc[-1])
            past_close = float(df_htf["close"].iloc[-40])
            change_pct = (recent_close - past_close) / past_close * 100
            if change_pct > 2.0:
                htf_bias = "BULL"
            elif change_pct < -2.0:
                htf_bias = "BEAR"
            else:
                return []
        else:
            return []

    daily_bias = "UNDEF"
    if df_daily is not None and len(df_daily) >= 30:
        d_analysis = engine.analyze(df_daily)
        daily_bias = d_analysis["trend"]
        if daily_bias == "UNDEF":
            d_close_now = float(df_daily["close"].iloc[-1])
            d_close_past = float(df_daily["close"].iloc[-30])
            d_change = (d_close_now - d_close_past) / d_close_past * 100
            if d_change > 5.0:
                daily_bias = "BULL"
            elif d_change < -5.0:
                daily_bias = "BEAR"

        if daily_filter_strict and daily_bias != "UNDEF" and daily_bias != htf_bias:
            return []

    mtf_sh, mtf_sl = engine.swings(df_mtf)
    mtf_brks = engine.structure(df_mtf, mtf_sh, mtf_sl)
    mtf_chochs = [b for b in mtf_brks if b.kind == "CHoCH"]

    e_sh, e_sl = engine.swings(df_entry)
    e_brks = engine.structure(df_entry, e_sh, e_sl)
    e_trend = e_brks[-1].direction if e_brks else "UNDEF"
    e_obs = engine.order_blocks(df_entry, e_sh, e_sl, e_trend)
    e_sfps = engine.sfps(df_entry, e_sh, e_sl)
    e_range = engine.range_info(df_entry)
    e_ote = engine.ote(e_sh, e_sl, e_trend)
    a_obs = [o for o in e_obs if not o.mitigated]

    signals: List[_EfloudSignal] = []
    last_bar_idx = len(df_entry) - 1
    recent_cutoff = last_bar_idx - recency_bars

    for brk in e_brks:
        if brk.kind != "CHoCH" or brk.direction != htf_bias:
            continue
        if brk.idx < recent_cutoff:
            continue

        is_long = brk.direction == "BULL"
        price = brk.price

        in_htf_fvg = any(
            f.direction == htf_bias and f.bot <= price <= f.top
            for f in htf_fvgs
        )
        in_ote = False
        if e_ote:
            lo, hi = min(e_ote.top, e_ote.bot), max(e_ote.top, e_ote.bot)
            in_ote = lo <= price <= hi

        mtf_conf = any(m.direction == htf_bias for m in mtf_chochs[-5:])

        has_sfp = any(
            s.direction == brk.direction and abs(s.idx - brk.idx) < 10
            for s in e_sfps
        )

        in_ob = ob_ns = ob_eq = False
        for ob in a_obs:
            if ob.direction == brk.direction and ob.bot <= price <= ob.top:
                in_ob = True
                ob_ns = ob.near_swing
                ob_eq = abs(price - ob.eq) / max(ob.eq, 1e-10) < 0.003
                break

        correct_zone = (is_long and e_range.discount) or (not is_long and e_range.premium)
        has_dev = (is_long and e_range.dev_bull) or (not is_long and e_range.dev_bear)

        score, reasons = calc_confluence(
            is_long, htf_bias, in_htf_fvg, in_ote, mtf_conf,
            has_sfp, in_ob, ob_ns, ob_eq, correct_zone, has_dev,
        )

        if daily_bias != "UNDEF":
            if daily_bias == htf_bias:
                score = min(100, score + 5)
                reasons.append(f"Daily aligned ({daily_bias})")
            elif daily_bias != htf_bias:
                score = max(0, score - 5)
                reasons.append(f"Daily diverging ({daily_bias} vs {htf_bias})")

        if score < min_confluence:
            continue

        if is_long:
            sl_c = [s for s in e_sl if s.idx < brk.idx]
            sl = sl_c[-1].price if sl_c else price * 0.99
            risk_tmp = abs(price - sl)
            min_tp_long = price + risk_tmp * min_rr
            htf_above_targets = [
                f.top for f in htf_fvgs
                if f.direction == "BULL" and f.top >= min_tp_long
            ]
            htf_above_targets += [
                s.price for s in htf["swing_highs"]
                if s.price >= min_tp_long
            ]
            tp1 = min(htf_above_targets) if htf_above_targets else min_tp_long
        else:
            sl_c = [s for s in e_sh if s.idx < brk.idx]
            sl = sl_c[-1].price if sl_c else price * 1.01
            risk_tmp = abs(price - sl)
            min_tp_short = price - risk_tmp * min_rr
            htf_below_targets = [
                f.bot for f in htf_fvgs
                if f.direction == "BEAR" and f.bot <= min_tp_short
            ]
            htf_below_targets += [
                s.price for s in htf["swing_lows"]
                if s.price <= min_tp_short
            ]
            tp1 = max(htf_below_targets) if htf_below_targets else min_tp_short

        risk = abs(price - sl)
        if risk == 0:
            continue
        tp2 = (price + risk * fib_ext) if is_long else (price - risk * fib_ext)
        rr1 = round(abs(tp1 - price) / risk, 2)
        rr2 = round(abs(tp2 - price) / risk, 2)

        if is_long and tp1 <= price:
            continue
        if not is_long and tp1 >= price:
            continue
        if rr1 < min_rr:
            continue

        signals.append(_EfloudSignal(
            direction="LONG" if is_long else "SHORT",
            entry=round(price, 8), sl=round(sl, 8),
            tp1=round(tp1, 8), tp2=round(tp2, 8),
            rr1=rr1, rr2=rr2, confluence=score,
            reasons=reasons, timestamp=brk.ts,
            in_ote=in_ote, in_ob=in_ob, has_sfp=has_sfp,
            zone="DISCOUNT" if e_range.discount else "PREMIUM",
        ))

    return signals


def compute_signals(
    *,
    symbol: str,
    ohlcv_by_tf: dict[str, list],
    config: EfloudConfig,
) -> list[SignalResult]:
    """Run the 4-TF pipeline. Returns all qualifying signals (possibly empty)."""
    if not ohlcv_by_tf:
        return []
    required = {config.htf, config.mtf, config.entry}
    if not required.issubset(ohlcv_by_tf.keys()):
        return []

    df_htf = _ohlcv_to_df(ohlcv_by_tf.get(config.htf, []))
    df_mtf = _ohlcv_to_df(ohlcv_by_tf.get(config.mtf, []))
    df_entry = _ohlcv_to_df(ohlcv_by_tf.get(config.entry, []))
    df_daily_raw = ohlcv_by_tf.get(config.daily, [])
    df_daily = _ohlcv_to_df(df_daily_raw) if df_daily_raw else None

    if len(df_htf) < 30 or len(df_mtf) < 30 or len(df_entry) < 20:
        return []

    engine = SMCEngine()
    raw = _generate_signals(
        engine, df_htf, df_mtf, df_entry,
        min_confluence=config.min_confluence,
        min_rr=config.min_rr,
        recency_bars=config.recency_bars,
        df_daily=df_daily,
        daily_filter_strict=config.daily_filter_strict,
    )
    return [_to_signal_result(symbol, s) for s in raw]


def compute_signal(
    *,
    symbol: str,
    ohlcv_by_tf: dict[str, list],
    config: EfloudConfig,
) -> SignalResult | None:
    """Return the best (max confluence) signal for the symbol, or None."""
    candidates = compute_signals(
        symbol=symbol, ohlcv_by_tf=ohlcv_by_tf, config=config,
    )
    if not candidates:
        return None
    return max(candidates, key=lambda s: s.confluence_score)
