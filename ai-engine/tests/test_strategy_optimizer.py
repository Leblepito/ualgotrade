"""Tests for strategy optimization — grid search + walk-forward."""

import pytest
from datetime import datetime, timezone, timedelta

from src.services.strategy_optimizer import StrategyOptimizer


@pytest.fixture
def optimizer():
    return StrategyOptimizer()


class TestCombinationGeneration:
    def test_single_param(self, optimizer):
        combos = optimizer._generate_combinations([
            {"name": "period", "min": 10, "max": 30, "step": 10},
        ])
        assert len(combos) == 3  # 10, 20, 30
        assert combos[0] == {"period": 10}
        assert combos[2] == {"period": 30}

    def test_two_params(self, optimizer):
        combos = optimizer._generate_combinations([
            {"name": "fast", "min": 5, "max": 15, "step": 5},
            {"name": "slow", "min": 20, "max": 40, "step": 10},
        ])
        assert len(combos) == 9  # 3 * 3

    def test_empty_ranges(self, optimizer):
        combos = optimizer._generate_combinations([])
        assert combos == [{}]

    def test_float_params(self, optimizer):
        combos = optimizer._generate_combinations([
            {"name": "threshold", "min": 0.1, "max": 0.3, "step": 0.1},
        ])
        assert len(combos) == 3


class TestParamInjection:
    def test_inject_int_param(self, optimizer):
        code = "def generate_signals(df, fast_period=10, slow_period=30):\n    pass"
        modified = optimizer._inject_params(code, {"fast_period": 20})
        assert "fast_period=20" in modified or "fast_period= 20" in modified

    def test_inject_float_param(self, optimizer):
        code = "def generate_signals(df, threshold=0.5):\n    pass"
        modified = optimizer._inject_params(code, {"threshold": 0.8})
        assert "0.8" in modified


class TestRankScore:
    def test_good_strategy(self, optimizer):
        metrics = {"sharpe_ratio": 2.0, "total_return": 50, "win_rate": 60, "max_drawdown": 10, "total_trades": 30}
        score = optimizer._rank_score(metrics)
        assert score > 0

    def test_bad_strategy(self, optimizer):
        metrics = {"sharpe_ratio": -1.0, "total_return": -20, "win_rate": 20, "max_drawdown": 50, "total_trades": 30}
        score = optimizer._rank_score(metrics)
        assert score < 0

    def test_too_few_trades(self, optimizer):
        metrics = {"sharpe_ratio": 5.0, "total_return": 100, "win_rate": 100, "max_drawdown": 0, "total_trades": 2}
        score = optimizer._rank_score(metrics)
        assert score == -100


class TestOverfittingLabel:
    def test_low(self, optimizer):
        assert optimizer._overfitting_label(0.1) == "LOW"

    def test_moderate(self, optimizer):
        assert optimizer._overfitting_label(0.3) == "MODERATE"

    def test_high(self, optimizer):
        assert optimizer._overfitting_label(0.6) == "HIGH"

    def test_very_high(self, optimizer):
        assert optimizer._overfitting_label(0.9) == "VERY HIGH"
