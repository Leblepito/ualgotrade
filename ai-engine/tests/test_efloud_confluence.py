"""Confluence scoring tests for efloud SMC pipeline.

Ported from efloud-bot/engine/confluence.py — pins the exact point values
so any refactor (renaming, flag reordering) can't silently change the
trade-eligibility threshold.
"""


class TestBiasAlignment:
    def test_long_with_bull_htf_adds_25(self):
        from src.services.bot.efloud._confluence import calc_confluence

        score, reasons = calc_confluence(
            is_long=True, htf_bias="BULL",
            in_htf_fvg=False, in_ote=False, mtf_choch=False,
            has_sfp=False, in_ob=False, ob_near_swing=False, ob_at_eq=False,
            correct_zone=False, has_deviation=False,
        )
        assert score == 25
        assert any("HTF bias aligned" in r for r in reasons)

    def test_short_with_bear_htf_adds_25(self):
        from src.services.bot.efloud._confluence import calc_confluence

        score, _ = calc_confluence(
            is_long=False, htf_bias="BEAR",
            in_htf_fvg=False, in_ote=False, mtf_choch=False,
            has_sfp=False, in_ob=False, ob_near_swing=False, ob_at_eq=False,
            correct_zone=False, has_deviation=False,
        )
        assert score == 25

    def test_bias_mismatch_adds_zero(self):
        from src.services.bot.efloud._confluence import calc_confluence

        score, reasons = calc_confluence(
            is_long=True, htf_bias="BEAR",
            in_htf_fvg=False, in_ote=False, mtf_choch=False,
            has_sfp=False, in_ob=False, ob_near_swing=False, ob_at_eq=False,
            correct_zone=False, has_deviation=False,
        )
        assert score == 0
        assert reasons == []


class TestIndividualContributions:
    def test_mtf_choch_adds_20(self):
        from src.services.bot.efloud._confluence import calc_confluence

        score, reasons = calc_confluence(
            is_long=True, htf_bias="BEAR",  # no bias bonus
            in_htf_fvg=False, in_ote=False, mtf_choch=True,
            has_sfp=False, in_ob=False, ob_near_swing=False, ob_at_eq=False,
            correct_zone=False, has_deviation=False,
        )
        assert score == 20
        assert any("MTF CHoCH" in r for r in reasons)

    def test_htf_fvg_adds_15(self):
        from src.services.bot.efloud._confluence import calc_confluence

        score, _ = calc_confluence(
            is_long=True, htf_bias="BEAR",
            in_htf_fvg=True, in_ote=False, mtf_choch=False,
            has_sfp=False, in_ob=False, ob_near_swing=False, ob_at_eq=False,
            correct_zone=False, has_deviation=False,
        )
        assert score == 15

    def test_ote_adds_10(self):
        from src.services.bot.efloud._confluence import calc_confluence

        score, _ = calc_confluence(
            is_long=True, htf_bias="BEAR",
            in_htf_fvg=False, in_ote=True, mtf_choch=False,
            has_sfp=False, in_ob=False, ob_near_swing=False, ob_at_eq=False,
            correct_zone=False, has_deviation=False,
        )
        assert score == 10

    def test_sfp_adds_10(self):
        from src.services.bot.efloud._confluence import calc_confluence

        score, _ = calc_confluence(
            is_long=True, htf_bias="BEAR",
            in_htf_fvg=False, in_ote=False, mtf_choch=False,
            has_sfp=True, in_ob=False, ob_near_swing=False, ob_at_eq=False,
            correct_zone=False, has_deviation=False,
        )
        assert score == 10

    def test_correct_zone_adds_5(self):
        from src.services.bot.efloud._confluence import calc_confluence

        score, _ = calc_confluence(
            is_long=True, htf_bias="BEAR",
            in_htf_fvg=False, in_ote=False, mtf_choch=False,
            has_sfp=False, in_ob=False, ob_near_swing=False, ob_at_eq=False,
            correct_zone=True, has_deviation=False,
        )
        assert score == 5

    def test_deviation_adds_5(self):
        from src.services.bot.efloud._confluence import calc_confluence

        score, _ = calc_confluence(
            is_long=True, htf_bias="BEAR",
            in_htf_fvg=False, in_ote=False, mtf_choch=False,
            has_sfp=False, in_ob=False, ob_near_swing=False, ob_at_eq=False,
            correct_zone=False, has_deviation=True,
        )
        assert score == 5


class TestOrderBlockTiers:
    def test_in_ob_alone_adds_10(self):
        from src.services.bot.efloud._confluence import calc_confluence

        score, _ = calc_confluence(
            is_long=True, htf_bias="BEAR",
            in_htf_fvg=False, in_ote=False, mtf_choch=False,
            has_sfp=False, in_ob=True, ob_near_swing=False, ob_at_eq=False,
            correct_zone=False, has_deviation=False,
        )
        assert score == 10

    def test_ob_near_swing_adds_5_more(self):
        from src.services.bot.efloud._confluence import calc_confluence

        score, _ = calc_confluence(
            is_long=True, htf_bias="BEAR",
            in_htf_fvg=False, in_ote=False, mtf_choch=False,
            has_sfp=False, in_ob=True, ob_near_swing=True, ob_at_eq=False,
            correct_zone=False, has_deviation=False,
        )
        assert score == 15  # 10 (in_ob) + 5 (near_swing)

    def test_ob_at_eq_adds_3_more(self):
        from src.services.bot.efloud._confluence import calc_confluence

        score, _ = calc_confluence(
            is_long=True, htf_bias="BEAR",
            in_htf_fvg=False, in_ote=False, mtf_choch=False,
            has_sfp=False, in_ob=True, ob_near_swing=False, ob_at_eq=True,
            correct_zone=False, has_deviation=False,
        )
        assert score == 13  # 10 (in_ob) + 3 (at_eq)

    def test_ob_full_stack_adds_18(self):
        from src.services.bot.efloud._confluence import calc_confluence

        score, _ = calc_confluence(
            is_long=True, htf_bias="BEAR",
            in_htf_fvg=False, in_ote=False, mtf_choch=False,
            has_sfp=False, in_ob=True, ob_near_swing=True, ob_at_eq=True,
            correct_zone=False, has_deviation=False,
        )
        assert score == 18  # 10 + 5 + 3

    def test_ob_bonuses_skipped_when_in_ob_false(self):
        """near_swing/at_eq must NOT contribute if in_ob is False."""
        from src.services.bot.efloud._confluence import calc_confluence

        score, _ = calc_confluence(
            is_long=True, htf_bias="BEAR",
            in_htf_fvg=False, in_ote=False, mtf_choch=False,
            has_sfp=False, in_ob=False, ob_near_swing=True, ob_at_eq=True,
            correct_zone=False, has_deviation=False,
        )
        assert score == 0


class TestCumulativeAndCap:
    def test_full_alignment_max_score(self):
        """All factors aligned LONG should give 25+20+15+10+5+3+10+10+5+5 = 108 → capped 100."""
        from src.services.bot.efloud._confluence import calc_confluence

        score, reasons = calc_confluence(
            is_long=True, htf_bias="BULL",
            in_htf_fvg=True, in_ote=True, mtf_choch=True,
            has_sfp=True, in_ob=True, ob_near_swing=True, ob_at_eq=True,
            correct_zone=True, has_deviation=True,
        )
        assert score == 100
        assert len(reasons) >= 8  # all factors should produce a reason

    def test_no_factors_returns_zero(self):
        from src.services.bot.efloud._confluence import calc_confluence

        score, reasons = calc_confluence(
            is_long=True, htf_bias="UNDEF",
            in_htf_fvg=False, in_ote=False, mtf_choch=False,
            has_sfp=False, in_ob=False, ob_near_swing=False, ob_at_eq=False,
            correct_zone=False, has_deviation=False,
        )
        assert score == 0
        assert reasons == []
