"""Tests for Elliott Wave quality bonus scoring."""


def test_fib_alignment_bonus():
    from src.indicators.elliott_wave import calculate_wave_quality_bonus

    bonus = calculate_wave_quality_bonus(
        w2_retrace_pct=0.55, w3_extension=1.0,
        multi_tf_aligned=False, volume_confirms=False,
    )
    assert bonus == 0.10


def test_wave3_extension_bonus():
    from src.indicators.elliott_wave import calculate_wave_quality_bonus

    bonus = calculate_wave_quality_bonus(
        w2_retrace_pct=0.0, w3_extension=2.8,
        multi_tf_aligned=False, volume_confirms=False,
    )
    assert bonus == 0.05


def test_multi_tf_bonus():
    from src.indicators.elliott_wave import calculate_wave_quality_bonus

    bonus = calculate_wave_quality_bonus(
        w2_retrace_pct=0.0, w3_extension=1.0,
        multi_tf_aligned=True, volume_confirms=False,
    )
    assert bonus == 0.15


def test_volume_bonus():
    from src.indicators.elliott_wave import calculate_wave_quality_bonus

    bonus = calculate_wave_quality_bonus(
        w2_retrace_pct=0.0, w3_extension=1.0,
        multi_tf_aligned=False, volume_confirms=True,
    )
    assert bonus == 0.10


def test_all_bonuses_stack():
    from src.indicators.elliott_wave import calculate_wave_quality_bonus

    bonus = calculate_wave_quality_bonus(
        w2_retrace_pct=0.55, w3_extension=2.8,
        multi_tf_aligned=True, volume_confirms=True,
    )
    assert bonus == 0.40


def test_no_bonus():
    from src.indicators.elliott_wave import calculate_wave_quality_bonus

    bonus = calculate_wave_quality_bonus(
        w2_retrace_pct=0.30, w3_extension=1.0,
        multi_tf_aligned=False, volume_confirms=False,
    )
    assert bonus == 0.0


def test_w2_exact_boundary_050():
    from src.indicators.elliott_wave import calculate_wave_quality_bonus

    bonus = calculate_wave_quality_bonus(
        w2_retrace_pct=0.50, w3_extension=1.0,
        multi_tf_aligned=False, volume_confirms=False,
    )
    assert bonus == 0.10


def test_w2_exact_boundary_0618():
    from src.indicators.elliott_wave import calculate_wave_quality_bonus

    bonus = calculate_wave_quality_bonus(
        w2_retrace_pct=0.618, w3_extension=1.0,
        multi_tf_aligned=False, volume_confirms=False,
    )
    assert bonus == 0.10


def test_w2_outside_range():
    from src.indicators.elliott_wave import calculate_wave_quality_bonus

    bonus = calculate_wave_quality_bonus(
        w2_retrace_pct=0.62, w3_extension=1.0,
        multi_tf_aligned=False, volume_confirms=False,
    )
    assert bonus == 0.0
