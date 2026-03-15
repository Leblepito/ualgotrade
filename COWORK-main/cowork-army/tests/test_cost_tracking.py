import pytest
from cost_tracking import calculate_cost, PRICING


def test_pricing_has_known_models():
    assert "claude-sonnet-4-20250514" in PRICING
    assert "gemini-2.5-pro" in PRICING


def test_calculate_cost_anthropic():
    cost = calculate_cost("claude-sonnet-4-20250514", 1000, 500)
    assert cost > 0


def test_calculate_cost_unknown():
    assert calculate_cost("unknown", 1000, 500) == 0.0


def test_calculate_cost_zero():
    assert calculate_cost("claude-sonnet-4-20250514", 0, 0) == 0.0
