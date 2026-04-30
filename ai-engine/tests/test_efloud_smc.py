"""SMC engine tests for efloud — swings, structure, FVG, OB, range, OTE.

Ported from efloud-bot/engine/smc.py. Focus: synthetic OHLCV with known
features so the port's algorithm fidelity is auditable, not just typing.
"""

import pandas as pd


def _make_df(rows: list[tuple[float, float, float, float]]) -> pd.DataFrame:
    """Build an OHLCV DataFrame from (open, high, low, close) tuples."""
    return pd.DataFrame(rows, columns=["open", "high", "low", "close"])


class TestDataclasses:
    def test_swing_fields(self):
        from src.services.bot.efloud._smc import Swing

        s = Swing(price=100.0, idx=5, ts="2026-01-01", is_high=True)
        assert s.price == 100.0
        assert s.idx == 5
        assert s.is_high is True

    def test_struct_break_fields(self):
        from src.services.bot.efloud._smc import StructBreak

        b = StructBreak(kind="CHoCH", direction="BULL", price=101.0, idx=10)
        assert b.kind == "CHoCH"
        assert b.direction == "BULL"

    def test_fvg_fields(self):
        from src.services.bot.efloud._smc import FVG

        f = FVG(top=105.0, bot=100.0, idx=3, direction="BULL")
        assert f.mitigated is False  # default
        assert f.direction == "BULL"

    def test_order_block_fields(self):
        from src.services.bot.efloud._smc import OrderBlock

        ob = OrderBlock(top=110.0, bot=100.0, eq=105.0, idx=4, direction="BULL")
        assert ob.eq == 105.0
        assert ob.mitigated is False
        assert ob.became_breaker is False

    def test_range_info_fields(self):
        from src.services.bot.efloud._smc import RangeInfo

        r = RangeInfo(hi=110.0, lo=90.0, eq=100.0, premium=True, discount=False)
        assert r.premium is True
        assert r.discount is False

    def test_ote_fields(self):
        from src.services.bot.efloud._smc import OTE

        o = OTE(top=108.0, bot=106.0, direction="BULL")
        assert o.direction == "BULL"


class TestSwings:
    def test_detects_a_peak_and_a_trough(self):
        """With swing_lb=2, a clear high at idx=3 and low at idx=7 must register."""
        from src.services.bot.efloud._smc import SMCEngine

        rows = [
            (100, 101, 99, 100),    # 0
            (100, 102, 100, 101),   # 1
            (101, 103, 101, 102),   # 2
            (102, 110, 102, 109),   # 3 — peak (high=110)
            (109, 108, 105, 106),   # 4
            (106, 107, 104, 105),   # 5
            (105, 105, 102, 103),   # 6
            (103, 104, 95, 96),     # 7 — trough (low=95)
            (96, 100, 96, 99),      # 8
            (99, 102, 98, 101),     # 9
            (101, 103, 99, 102),    # 10
        ]
        df = _make_df(rows)
        engine = SMCEngine(swing_lb=2)
        sh, sl = engine.swings(df)

        peak_indices = [s.idx for s in sh]
        trough_indices = [s.idx for s in sl]
        assert 3 in peak_indices
        assert 7 in trough_indices


class TestStructure:
    def test_first_break_after_undef_is_choch(self):
        """First break of a swing high (after UNDEF trend) is a CHoCH, not BOS."""
        from src.services.bot.efloud._smc import SMCEngine

        # Build a setup where price forms a swing high then breaks above it.
        rows = [
            (100, 101, 99, 100),    # 0
            (100, 102, 100, 101),   # 1
            (101, 103, 101, 102),   # 2
            (102, 110, 102, 109),   # 3 — swing high (high=110)
            (109, 108, 105, 106),   # 4
            (106, 107, 104, 105),   # 5
            (105, 109, 105, 108),   # 6
            (108, 109, 105, 106),   # 7 (under prior high)
            (106, 112, 106, 111),   # 8 — break above 110 (close=111)
            (111, 113, 110, 112),   # 9
            (112, 114, 111, 113),   # 10
        ]
        df = _make_df(rows)
        engine = SMCEngine(swing_lb=2)
        sh, sl = engine.swings(df)
        breaks = engine.structure(df, sh, sl)

        # First break must exist and be a CHoCH (not BOS).
        assert len(breaks) >= 1
        assert breaks[0].kind == "CHoCH"
        assert breaks[0].direction == "BULL"


class TestFVG:
    def test_detects_bullish_gap(self):
        """3-bar bullish FVG: bar i-2.high < bar i.low → BULL FVG with gap."""
        from src.services.bot.efloud._smc import SMCEngine

        rows = [
            (100, 100, 95, 99),     # 0 — high=100
            (99, 105, 99, 104),     # 1 — strong middle bar
            (104, 110, 106, 109),   # 2 — low=106 > bar 0 high=100 → BULL FVG
            (109, 111, 108, 110),   # 3
        ]
        df = _make_df(rows)
        engine = SMCEngine()
        fvg_list = engine.fvgs(df)

        bull_fvgs = [f for f in fvg_list if f.direction == "BULL"]
        assert len(bull_fvgs) >= 1
        gap = bull_fvgs[0]
        assert gap.bot == 100.0
        assert gap.top == 106.0


class TestRangeInfo:
    def test_close_above_eq_is_premium(self):
        from src.services.bot.efloud._smc import SMCEngine

        rows = [(100, 110, 90, 100)] * 49 + [(100, 110, 90, 105)]
        df = _make_df(rows)
        engine = SMCEngine(range_lb=50)
        r = engine.range_info(df)

        assert r.hi == 110.0
        assert r.lo == 90.0
        assert r.eq == 100.0
        assert r.premium is True
        assert r.discount is False

    def test_close_below_eq_is_discount(self):
        from src.services.bot.efloud._smc import SMCEngine

        rows = [(100, 110, 90, 100)] * 49 + [(100, 110, 90, 95)]
        df = _make_df(rows)
        engine = SMCEngine(range_lb=50)
        r = engine.range_info(df)

        assert r.discount is True
        assert r.premium is False


class TestOTE:
    def test_bull_ote_zone(self):
        """For BULL trend, OTE between SH - d*0.618 and SH - d*0.786."""
        from src.services.bot.efloud._smc import SMCEngine, Swing

        engine = SMCEngine()
        sh = [Swing(price=110.0, idx=10, is_high=True)]
        sl = [Swing(price=100.0, idx=5, is_high=False)]
        ote_zone = engine.ote(sh, sl, "BULL")

        assert ote_zone is not None
        assert ote_zone.direction == "BULL"
        # d = 10, so OTE top = 110 - 10*0.618 = 103.82, bot = 110 - 10*0.786 = 102.14
        assert abs(ote_zone.top - 103.82) < 0.01
        assert abs(ote_zone.bot - 102.14) < 0.01

    def test_returns_none_with_empty_swings(self):
        from src.services.bot.efloud._smc import SMCEngine

        engine = SMCEngine()
        assert engine.ote([], [], "BULL") is None


class TestAnalyze:
    def test_analyze_returns_expected_keys(self):
        """analyze() must return a dict with all SMC components."""
        from src.services.bot.efloud._smc import SMCEngine

        rows = [(100 + i * 0.1, 101 + i * 0.1, 99 + i * 0.1, 100 + i * 0.1)
                for i in range(60)]
        df = _make_df(rows)
        engine = SMCEngine()
        result = engine.analyze(df)

        expected_keys = {
            "trend", "last_break", "swing_highs", "swing_lows", "breaks",
            "active_fvgs", "active_obs", "sfps", "range", "ote",
            "eq_highs", "eq_lows",
        }
        assert expected_keys.issubset(result.keys())
        assert result["trend"] in {"BULL", "BEAR", "UNDEF"}


class TestEqualLevels:
    def test_detects_double_top(self):
        """Two highs at near-identical price within 5 indices → EQH."""
        from src.services.bot.efloud._smc import SMCEngine, Swing

        engine = SMCEngine(eq_thr=0.001)
        swings = [
            Swing(price=100.0, idx=0, is_high=True),
            Swing(price=100.05, idx=2, is_high=True),  # within eq_thr
        ]
        levels = engine.equal_levels(swings)

        eqh = [l for l in levels if l["type"] == "EQH"]
        assert len(eqh) >= 1
