"""
U2Algo SMC Engine v2.1 — Smart Money + Efloud Price Action
Indicators, signals, backtest ve bot entegrasyonu için çekirdek motor.

Efloud konseptleri:
  - Order Block (sequential candle + body/wick + EQ + swing proximity)
  - Breaker Block (broken OB & structure → S/R)
  - Indecision Candle
  - Range / EQ / Premium-Discount / Deviation
  - Fibonacci OTE (0.618–0.786) + Extensions
  - SFP (Swing Failure Pattern)
  - Confluence Scoring (0–100)
"""

import pandas as pd
import numpy as np
from dataclasses import dataclass, field, asdict
from typing import Optional, List, Tuple
import logging

logger = logging.getLogger(__name__)


# ─── DATA MODELS ───

@dataclass
class SwingPoint:
    price: float
    bar_index: int
    timestamp: str = ""
    is_high: bool = True


@dataclass
class StructureBreak:
    break_type: str      # "CHoCH" | "BOS"
    direction: str       # "BULLISH" | "BEARISH"
    price: float
    bar_index: int
    timestamp: str = ""
    broken_level: float = 0.0


@dataclass
class FVG:
    top: float
    bottom: float
    bar_index: int
    timestamp: str = ""
    direction: str = "BULLISH"
    mitigated: bool = False
    mitigation_bar: Optional[int] = None


@dataclass
class OrderBlock:
    """Efloud style: sequential candles + breakout, internal EQ, swing proximity."""
    top: float
    bottom: float
    eq: float
    bar_index: int
    timestamp: str = ""
    direction: str = "BULLISH"
    candle_count: int = 1
    near_swing: bool = False
    trend_aligned: bool = False
    mitigated: bool = False
    became_breaker: bool = False
    body_mode: bool = True

    @property
    def zone_size_pct(self) -> float:
        if self.bottom == 0:
            return 0
        return abs(self.top - self.bottom) / self.bottom * 100


@dataclass
class BreakerBlock:
    price: float
    bar_index: int
    timestamp: str = ""
    direction: str = "BULLISH"
    source: str = "CHoCH"   # "CHoCH" | "broken_OB"


@dataclass
class IndecisionCandle:
    price: float
    bar_index: int
    timestamp: str = ""
    direction: str = "BULLISH"


@dataclass
class SFP:
    price: float
    sweep_level: float
    bar_index: int
    timestamp: str = ""
    direction: str = "BULLISH"


@dataclass
class RangeInfo:
    range_high: float
    range_low: float
    eq: float
    is_premium: bool
    is_discount: bool
    deviation_bull: bool = False
    deviation_bear: bool = False


@dataclass
class OTEZone:
    top: float
    bottom: float
    fib_ext_1272: float = 0.0
    fib_ext_1618: float = 0.0
    fib_ext_2618: float = 0.0
    direction: str = "BULLISH"


@dataclass
class EntrySignal:
    direction: str
    entry_price: float
    sl_price: float
    tp1_price: float
    tp2_price: float
    risk_reward_1: float
    risk_reward_2: float
    bar_index: int
    timestamp: str = ""
    htf_bias: str = ""
    confluence_score: int = 0
    reasons: List[str] = field(default_factory=list)
    in_ote: bool = False
    in_ob: bool = False
    ob_near_swing: bool = False
    ob_at_eq: bool = False
    in_fvg: bool = False
    has_sfp: bool = False
    zone: str = ""


# ─── ENGINE ───

class SMCEngine:
    """
    v2.1 FINAL — Efloud kuralları:
    - "PA konseptleri çoklu değerlendirilmek zorunda" → Confluence
    - "OB swing bölgelerinde aranmalı" → swing proximity
    - "OB kendi içinde range kullanır" → internal EQ
    - "OTE = 0.618–0.786" → Fibonacci zone
    - "Trend > herşey, HTF > LTF" → MTF bias
    - "Hiçbir konsept %100 doğrudur diye düşünülmemeli" → min_confluence
    """

    def __init__(
        self,
        swing_lookback: int = 5,
        eq_threshold_pct: float = 0.1,
        min_rr: float = 1.5,
        min_confluence: int = 50,
        ob_sequential: int = 5,
        range_lookback: int = 50,
        body_mode: bool = True,
    ):
        self.swing_lookback = swing_lookback
        self.eq_threshold = eq_threshold_pct / 100.0
        self.min_rr = min_rr
        self.min_confluence = min_confluence
        self.ob_sequential = ob_sequential
        self.range_lookback = range_lookback
        self.body_mode = body_mode

    def _ts(self, df: pd.DataFrame) -> list:
        return df.index.astype(str).tolist() if hasattr(df.index, "astype") else [""] * len(df)

    # ── SWINGS ──

    def detect_swings(self, df: pd.DataFrame) -> Tuple[list, list]:
        highs, lows = df["high"].values, df["low"].values
        n, lb = len(df), self.swing_lookback
        ts = self._ts(df)
        sh, sl = [], []
        for i in range(lb, n - lb):
            if all(highs[i] > highs[i - j] and highs[i] > highs[i + j] for j in range(1, lb + 1)):
                sh.append(SwingPoint(float(highs[i]), i, ts[i] if i < len(ts) else "", True))
            if all(lows[i] < lows[i - j] and lows[i] < lows[i + j] for j in range(1, lb + 1)):
                sl.append(SwingPoint(float(lows[i]), i, ts[i] if i < len(ts) else "", False))
        return sh, sl

    # ── STRUCTURE BREAKS ──

    def detect_structure_breaks(self, df: pd.DataFrame, sh: list, sl: list) -> list:
        closes = df["close"].values
        ts = self._ts(df)
        breaks, trend = [], "UNDEFINED"
        last_sh, last_sl = None, None
        si, li = 0, 0
        for bar in range(len(closes)):
            while si < len(sh) and sh[si].bar_index <= bar:
                last_sh = sh[si]; si += 1
            while li < len(sl) and sl[li].bar_index <= bar:
                last_sl = sl[li]; li += 1
            if last_sh and closes[bar] > last_sh.price:
                bt = "CHoCH" if trend in ("BEARISH", "UNDEFINED") else "BOS"
                breaks.append(StructureBreak(bt, "BULLISH", float(closes[bar]), bar,
                    ts[bar] if bar < len(ts) else "", last_sh.price))
                trend = "BULLISH"; last_sh = None
            if last_sl and closes[bar] < last_sl.price:
                bt = "CHoCH" if trend in ("BULLISH", "UNDEFINED") else "BOS"
                breaks.append(StructureBreak(bt, "BEARISH", float(closes[bar]), bar,
                    ts[bar] if bar < len(ts) else "", last_sl.price))
                trend = "BEARISH"; last_sl = None
        return breaks

    # ── FVG ──

    def detect_fvgs(self, df: pd.DataFrame) -> list:
        h, l = df["high"].values, df["low"].values
        ts = self._ts(df)
        fvgs = []
        for i in range(2, len(df)):
            if l[i] > h[i - 2]:
                fvgs.append(FVG(float(l[i]), float(h[i - 2]), i - 1,
                    ts[i - 1] if (i - 1) < len(ts) else "", "BULLISH"))
            if h[i] < l[i - 2]:
                fvgs.append(FVG(float(l[i - 2]), float(h[i]), i - 1,
                    ts[i - 1] if (i - 1) < len(ts) else "", "BEARISH"))
        for fvg in fvgs:
            for j in range(fvg.bar_index + 2, len(df)):
                if fvg.direction == "BULLISH" and l[j] <= fvg.bottom:
                    fvg.mitigated, fvg.mitigation_bar = True, j; break
                elif fvg.direction == "BEARISH" and h[j] >= fvg.top:
                    fvg.mitigated, fvg.mitigation_bar = True, j; break
        return fvgs

    # ── ORDER BLOCK (Efloud v2.1) ──

    def detect_order_blocks(self, df: pd.DataFrame, sh: list, sl: list,
                             current_trend: str = "UNDEFINED") -> list:
        o, c, h, l = df["open"].values, df["close"].values, df["high"].values, df["low"].values
        ts = self._ts(df)
        atr = pd.Series(h - l).rolling(14).mean().values
        obs = []

        for i in range(self.ob_sequential + 1, len(df)):
            atr_val = atr[i] if not np.isnan(atr[i]) else 0
            body = abs(c[i] - o[i])

            # Bullish OB
            if c[i] > o[i] and body > 1.5 * atr_val:
                cnt, ob_t, ob_b = 0, 0.0, float("inf")
                for k in range(1, self.ob_sequential + 1):
                    idx = i - k
                    if idx < 0: break
                    if c[idx] < o[idx]:
                        ct = float(o[idx]) if self.body_mode else float(h[idx])
                        cb = float(c[idx]) if self.body_mode else float(l[idx])
                        if cnt == 0: ob_t, ob_b = ct, cb
                        else: ob_t, ob_b = max(ob_t, ct), min(ob_b, cb)
                        cnt += 1
                    else:
                        if cnt > 0: break
                if cnt >= 1 and ob_t > ob_b:
                    eq = (ob_t + ob_b) / 2.0
                    near = any(abs(ob_b - s.price) / s.price < 0.015
                               for s in sl if abs(s.bar_index - i) < 30)
                    aligned = current_trend in ("BULLISH", "UNDEFINED")
                    obs.append(OrderBlock(round(ob_t, 8), round(ob_b, 8), round(eq, 8),
                        i - cnt, ts[i - cnt] if (i - cnt) < len(ts) else "",
                        "BULLISH", cnt, near, aligned, body_mode=self.body_mode))

            # Bearish OB
            if c[i] < o[i] and body > 1.5 * atr_val:
                cnt, ob_t, ob_b = 0, 0.0, float("inf")
                for k in range(1, self.ob_sequential + 1):
                    idx = i - k
                    if idx < 0: break
                    if c[idx] > o[idx]:
                        ct = float(c[idx]) if self.body_mode else float(h[idx])
                        cb = float(o[idx]) if self.body_mode else float(l[idx])
                        if cnt == 0: ob_t, ob_b = ct, cb
                        else: ob_t, ob_b = max(ob_t, ct), min(ob_b, cb)
                        cnt += 1
                    else:
                        if cnt > 0: break
                if cnt >= 1 and ob_t > ob_b:
                    eq = (ob_t + ob_b) / 2.0
                    near = any(abs(ob_t - s.price) / s.price < 0.015
                               for s in sh if abs(s.bar_index - i) < 30)
                    aligned = current_trend in ("BEARISH", "UNDEFINED")
                    obs.append(OrderBlock(round(ob_t, 8), round(ob_b, 8), round(eq, 8),
                        i - cnt, ts[i - cnt] if (i - cnt) < len(ts) else "",
                        "BEARISH", cnt, near, aligned, body_mode=self.body_mode))

        # Mitigation + breaker
        for ob in obs:
            for j in range(ob.bar_index + 2, len(df)):
                if ob.direction == "BULLISH" and c[j] < ob.bottom:
                    ob.mitigated, ob.became_breaker = True, True; break
                elif ob.direction == "BEARISH" and c[j] > ob.top:
                    ob.mitigated, ob.became_breaker = True, True; break
        return obs

    # ── BREAKER BLOCKS ──

    def detect_breaker_blocks(self, breaks: list, obs: list) -> list:
        breakers = []
        for b in breaks:
            if b.break_type == "CHoCH" and b.broken_level > 0:
                breakers.append(BreakerBlock(b.broken_level, b.bar_index, b.timestamp, b.direction, "CHoCH"))
        for ob in obs:
            if ob.became_breaker:
                breakers.append(BreakerBlock(ob.eq, ob.bar_index, ob.timestamp, ob.direction, "broken_OB"))
        return breakers

    # ── INDECISION CANDLE ──

    def detect_indecision_candles(self, df: pd.DataFrame) -> list:
        o, c = df["open"].values, df["close"].values
        ts = self._ts(df)
        ics = []
        for i in range(2, len(df)):
            b0, b1, b2 = abs(c[i] - o[i]), abs(c[i-1] - o[i-1]), abs(c[i-2] - o[i-2])
            if c[i-2] > o[i-2] and c[i] > o[i] and c[i-1] < o[i-1] and b1 < b2 * 0.5:
                ics.append(IndecisionCandle(float(c[i-1]), i-1, ts[i-1] if (i-1) < len(ts) else "", "BULLISH"))
            if c[i-2] < o[i-2] and c[i] < o[i] and c[i-1] > o[i-1] and b1 < b2 * 0.5:
                ics.append(IndecisionCandle(float(c[i-1]), i-1, ts[i-1] if (i-1) < len(ts) else "", "BEARISH"))
        return ics

    # ── SFP ──

    def detect_sfp(self, df: pd.DataFrame, sh: list, sl: list) -> list:
        h, l, c = df["high"].values, df["low"].values, df["close"].values
        ts = self._ts(df)
        sfps = []
        for i in range(1, len(df)):
            for s in sl:
                if s.bar_index < i - 1 and s.bar_index > i - 50:
                    if l[i] < s.price and c[i] > s.price:
                        sfps.append(SFP(float(c[i]), s.price, i, ts[i] if i < len(ts) else "", "BULLISH"))
                        break
            for s in sh:
                if s.bar_index < i - 1 and s.bar_index > i - 50:
                    if h[i] > s.price and c[i] < s.price:
                        sfps.append(SFP(float(c[i]), s.price, i, ts[i] if i < len(ts) else "", "BEARISH"))
                        break
        return sfps

    # ── RANGE ──

    def calc_range(self, df: pd.DataFrame) -> RangeInfo:
        lb = min(self.range_lookback, len(df))
        r = df.iloc[-lb:]
        rh, rl = float(r["high"].max()), float(r["low"].min())
        eq = (rh + rl) / 2.0
        lc, ll, lh = float(df["close"].iloc[-1]), float(df["low"].iloc[-1]), float(df["high"].iloc[-1])
        return RangeInfo(rh, rl, eq, lc > eq, lc < eq, ll < rl and lc > rl, lh > rh and lc < rh)

    # ── OTE ──

    def calc_ote(self, sh: list, sl: list, trend: str) -> Optional[OTEZone]:
        if not sh or not sl: return None
        diff = sh[-1].price - sl[-1].price
        if diff <= 0: return None
        if trend == "BULLISH":
            # OTE zone: 61.8%–78.6% retracement measured up from swing_low
            # top (78.6% level) > bottom (61.8% level) — top > bottom guaranteed
            return OTEZone(sl[-1].price + diff * 0.786, sl[-1].price + diff * 0.618,
                sl[-1].price + diff * 1.272, sl[-1].price + diff * 1.618,
                sl[-1].price + diff * 2.618, "BULLISH")
        # BEARISH: 61.8%–78.6% retracement measured down from swing_high
        # top (61.8% level) > bottom (78.6% level) — top > bottom guaranteed
        return OTEZone(sh[-1].price - diff * 0.618, sh[-1].price - diff * 0.786,
            sh[-1].price - diff * 1.272, sh[-1].price - diff * 1.618,
            sh[-1].price - diff * 2.618, "BEARISH")

    # ── EQUAL LEVELS ──

    def detect_equal_levels(self, swings: list) -> list:
        eqs = []
        for i in range(len(swings)):
            for j in range(i + 1, min(i + 5, len(swings))):
                if swings[i].is_high != swings[j].is_high: continue
                if abs(swings[i].price - swings[j].price) / swings[i].price <= self.eq_threshold:
                    eqs.append({"price": round((swings[i].price + swings[j].price) / 2, 8),
                        "type": "equal_high" if swings[i].is_high else "equal_low",
                        "bar_start": swings[i].bar_index, "bar_end": swings[j].bar_index})
        return eqs

    # ── CONFLUENCE ──

    def calc_confluence(self, is_long: bool, htf_bias: str, in_htf_fvg: bool,
                         in_ote: bool, mtf_confirmed: bool, has_sfp: bool,
                         in_ob: bool, ob_near_swing: bool, ob_at_eq: bool,
                         range_info: RangeInfo, has_deviation: bool) -> Tuple[int, list]:
        score, reasons = 0, []
        if (is_long and htf_bias == "BULLISH") or (not is_long and htf_bias == "BEARISH"):
            score += 25; reasons.append(f"HTF bias aligned ({htf_bias})")
        if in_htf_fvg:
            score += 15; reasons.append("Price in HTF FVG zone")
        if in_ote:
            score += 10; reasons.append("Price in OTE (0.618-0.786)")
        if mtf_confirmed:
            score += 20; reasons.append("MTF CHoCH confirmation")
        if has_sfp:
            score += 10; reasons.append("SFP liquidity sweep")
        if in_ob:
            score += 10; reasons.append("Price at Order Block")
            if ob_near_swing:
                score += 5; reasons.append("OB near swing (high confidence)")
            if ob_at_eq:
                score += 3; reasons.append("Price at OB equilibrium")
        if (is_long and range_info.is_discount) or (not is_long and range_info.is_premium):
            score += 5; reasons.append("Correct premium/discount zone")
        if has_deviation:
            score += 5; reasons.append("Range deviation detected")
        return min(score, 100), reasons

    # ── SINGLE TF ANALYSIS ──

    def analyze_single_tf(self, df: pd.DataFrame) -> dict:
        sh, sl = self.detect_swings(df)
        breaks = self.detect_structure_breaks(df, sh, sl)
        trend = breaks[-1].direction if breaks else "UNDEFINED"
        fvgs = self.detect_fvgs(df)
        obs = self.detect_order_blocks(df, sh, sl, trend)
        breakers = self.detect_breaker_blocks(breaks, obs)
        ics = self.detect_indecision_candles(df)
        sfps = self.detect_sfp(df, sh, sl)
        eq_h, eq_l = self.detect_equal_levels(sh), self.detect_equal_levels(sl)
        range_info = self.calc_range(df)
        ote = self.calc_ote(sh, sl, trend)
        active_fvgs = [f for f in fvgs if not f.mitigated]
        active_obs = [o for o in obs if not o.mitigated]
        return {
            "trend": trend,
            "last_break": asdict(breaks[-1]) if breaks else None,
            "range": asdict(range_info),
            "ote": asdict(ote) if ote else None,
            "swing_highs": [asdict(s) for s in sh[-20:]],
            "swing_lows": [asdict(s) for s in sl[-20:]],
            "structure_breaks": [asdict(b) for b in breaks[-30:]],
            "active_fvgs": [asdict(f) for f in active_fvgs[-15:]],
            "active_order_blocks": [asdict(o) for o in active_obs[-10:]],
            "breaker_blocks": [asdict(b) for b in breakers[-10:]],
            "indecision_candles": [asdict(ic) for ic in ics[-10:]],
            "sfp_signals": [asdict(s) for s in sfps[-10:]],
            "equal_highs": eq_h[-10:],
            "equal_lows": eq_l[-10:],
            "stats": {
                "total_breaks": len(breaks),
                "choch_count": sum(1 for b in breaks if b.break_type == "CHoCH"),
                "bos_count": sum(1 for b in breaks if b.break_type == "BOS"),
                "active_fvg_count": len(active_fvgs),
                "active_ob_count": len(active_obs),
                "ob_near_swing_count": sum(1 for o in active_obs if o.near_swing),
                "breaker_count": len(breakers),
                "sfp_count": len(sfps),
            },
        }

    # ── MTF ANALYSIS + SIGNALS ──

    def analyze_mtf(self, df_htf: pd.DataFrame, df_mtf: pd.DataFrame,
                     df_entry: pd.DataFrame) -> dict:
        htf = self.analyze_single_tf(df_htf)
        htf_bias = htf["trend"]
        htf_fvgs = htf["active_fvgs"]

        mtf_sh, mtf_sl = self.detect_swings(df_mtf)
        mtf_breaks = self.detect_structure_breaks(df_mtf, mtf_sh, mtf_sl)
        mtf_chochs = [b for b in mtf_breaks if b.break_type == "CHoCH"]

        e_sh, e_sl = self.detect_swings(df_entry)
        e_breaks = self.detect_structure_breaks(df_entry, e_sh, e_sl)
        e_trend = e_breaks[-1].direction if e_breaks else "UNDEFINED"
        e_obs = self.detect_order_blocks(df_entry, e_sh, e_sl, e_trend)
        e_sfps = self.detect_sfp(df_entry, e_sh, e_sl)
        range_info = self.calc_range(df_entry)
        ote = self.calc_ote(e_sh, e_sl, e_trend)
        active_obs = [o for o in e_obs if not o.mitigated]

        signals = []
        for eb in e_breaks:
            if eb.break_type != "CHoCH" or eb.direction != htf_bias:
                continue
            is_long = eb.direction == "BULLISH"
            in_htf_fvg = any(f["direction"] == htf_bias and f["bottom"] <= eb.price <= f["top"] for f in htf_fvgs)
            in_ote = False
            if ote:
                lo, hi = min(ote.top, ote.bottom), max(ote.top, ote.bottom)
                in_ote = lo <= eb.price <= hi
            mtf_conf = any(mc.direction == htf_bias for mc in mtf_chochs[-5:])
            has_sfp = any(s.direction == eb.direction and abs(s.bar_index - eb.bar_index) < 10 for s in e_sfps)
            in_ob, ob_ns, ob_eq = False, False, False
            for ob in active_obs:
                if ob.direction == eb.direction and ob.bottom <= eb.price <= ob.top:
                    in_ob = True
                    ob_ns = ob.near_swing
                    ob_eq = abs(eb.price - ob.eq) / ob.eq * 100 < 0.3 if ob.eq > 0 else False
                    break
            has_dev = (is_long and range_info.deviation_bull) or (not is_long and range_info.deviation_bear)

            score, reasons = self.calc_confluence(is_long, htf_bias, in_htf_fvg, in_ote,
                mtf_conf, has_sfp, in_ob, ob_ns, ob_eq, range_info, has_dev)
            if score < self.min_confluence:
                continue

            direction = "LONG" if is_long else "SHORT"
            if is_long:
                sl_c = [s for s in e_sl if s.bar_index < eb.bar_index]
                tp1_c = [s for s in e_sh if s.bar_index < eb.bar_index]
                sl_p = sl_c[-1].price if sl_c else eb.price * 0.99
                tp1_p = tp1_c[-1].price if tp1_c else eb.price * 1.02
            else:
                sl_c = [s for s in e_sh if s.bar_index < eb.bar_index]
                tp1_c = [s for s in e_sl if s.bar_index < eb.bar_index]
                sl_p = sl_c[-1].price if sl_c else eb.price * 1.01
                tp1_p = tp1_c[-1].price if tp1_c else eb.price * 0.98

            risk = abs(eb.price - sl_p)
            tp2_p = (eb.price + risk * 1.618) if is_long else (eb.price - risk * 1.618)
            rr1 = round(abs(tp1_p - eb.price) / risk, 2) if risk > 0 else 0
            rr2 = round(abs(tp2_p - eb.price) / risk, 2) if risk > 0 else 0
            if rr1 < self.min_rr:
                continue

            signals.append(EntrySignal(
                direction, round(eb.price, 8), round(sl_p, 8),
                round(tp1_p, 8), round(tp2_p, 8), rr1, rr2,
                eb.bar_index, eb.timestamp, htf_bias, score, reasons,
                in_ote, in_ob, ob_ns, ob_eq, in_htf_fvg, has_sfp,
                "DISCOUNT" if range_info.is_discount else "PREMIUM"))

        return {
            "htf_bias": htf_bias,
            "htf_analysis": htf,
            "entry_range": asdict(range_info),
            "entry_ote": asdict(ote) if ote else None,
            "signals": [asdict(s) for s in signals[-10:]],
            "signal_count": len(signals),
            "latest_signal": asdict(signals[-1]) if signals else None,
        }
