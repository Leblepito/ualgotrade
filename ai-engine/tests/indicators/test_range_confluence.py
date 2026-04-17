"""Tests for range confluence bonus — Phase 3B: Range-Informed EW-SMC."""

import pytest


def test_range_support_wave2_confluence():
    """Wave 2 + LONG near range support → +0.15 bonus."""
    from src.indicators.elliott_smc_setup import apply_range_confluence_bonus

    bonus = apply_range_confluence_bonus(
        setup_entry=100.0,
        setup_direction="LONG",
        range_support=100.0,
        range_resistance=110.0,
        wave_count=2,
    )
    assert bonus == pytest.approx(0.15)


def test_no_range_no_bonus():
    """No range context (None support/resistance) → 0.0 bonus."""
    from src.indicators.elliott_smc_setup import apply_range_confluence_bonus

    bonus = apply_range_confluence_bonus(
        setup_entry=100.0,
        setup_direction="LONG",
        range_support=None,
        range_resistance=None,
        wave_count=2,
    )
    assert bonus == 0.0


def test_range_break_boosts_wave3():
    """Entry above resistance + Wave 3 LONG → +0.10 bonus."""
    from src.indicators.elliott_smc_setup import apply_range_confluence_bonus

    bonus = apply_range_confluence_bonus(
        setup_entry=111.0,
        setup_direction="LONG",
        range_support=100.0,
        range_resistance=110.0,
        wave_count=3,
    )
    assert bonus == pytest.approx(0.10)


def test_wave2_short_near_resistance():
    """Wave 2 + SHORT near range resistance → +0.15 bonus."""
    from src.indicators.elliott_smc_setup import apply_range_confluence_bonus

    bonus = apply_range_confluence_bonus(
        setup_entry=109.5,
        setup_direction="SHORT",
        range_support=100.0,
        range_resistance=110.0,
        wave_count=2,
    )
    assert bonus == pytest.approx(0.15)


def test_far_from_support_no_bonus():
    """Wave 2 LONG but entry far from support → 0.0 bonus."""
    from src.indicators.elliott_smc_setup import apply_range_confluence_bonus

    bonus = apply_range_confluence_bonus(
        setup_entry=108.0,
        setup_direction="LONG",
        range_support=100.0,
        range_resistance=110.0,
        wave_count=2,
    )
    assert bonus == 0.0
