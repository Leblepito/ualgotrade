"""Tests for setup quality grading system (A+/A/B/C)."""


def test_a_plus_grade():
    from src.services.bot.scanner import classify_setup_grade

    grade = classify_setup_grade(0.85)
    assert grade.label == "A+"
    assert grade.position_pct == 10.0
    assert grade.should_trade is True


def test_a_grade():
    from src.services.bot.scanner import classify_setup_grade

    grade = classify_setup_grade(0.70)
    assert grade.label == "A"
    assert grade.position_pct == 7.0
    assert grade.should_trade is True


def test_b_grade():
    from src.services.bot.scanner import classify_setup_grade

    grade = classify_setup_grade(0.58)
    assert grade.label == "B"
    assert grade.position_pct == 4.0
    assert grade.should_trade is True


def test_c_grade_skip():
    from src.services.bot.scanner import classify_setup_grade

    grade = classify_setup_grade(0.45)
    assert grade.label == "C"
    assert grade.position_pct == 0.0
    assert grade.should_trade is False


def test_boundary_080():
    from src.services.bot.scanner import classify_setup_grade

    grade = classify_setup_grade(0.80)
    assert grade.label == "A+"


def test_boundary_065():
    from src.services.bot.scanner import classify_setup_grade

    grade = classify_setup_grade(0.65)
    assert grade.label == "A"


def test_boundary_055():
    from src.services.bot.scanner import classify_setup_grade

    grade = classify_setup_grade(0.55)
    assert grade.label == "B"
