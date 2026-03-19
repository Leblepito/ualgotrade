"""Tests for combined backtest engine."""
import pytest


def test_synergy_score_positive():
    from src.services.combined_backtest import calculate_synergy_score
    score = calculate_synergy_score(combined_pnl=1200, ew_pnl=800, hedge_pnl=300)
    assert score > 1.0


def test_synergy_score_zero_individual():
    from src.services.combined_backtest import calculate_synergy_score
    score = calculate_synergy_score(combined_pnl=100, ew_pnl=-50, hedge_pnl=-60)
    assert score == 1.0


def test_synergy_score_negative():
    from src.services.combined_backtest import calculate_synergy_score
    score = calculate_synergy_score(combined_pnl=-100, ew_pnl=-50, hedge_pnl=-60)
    assert score == 0.0


def test_build_equity_curve():
    from src.services.combined_backtest import _build_equity_curve
    trades = [{"pnl": 100}, {"pnl": -50}, {"pnl": 200}]
    curve = _build_equity_curve(trades, initial_balance=1000)
    assert curve == [1000, 1100, 1050, 1250]


def test_sharpe_ratio_basic():
    from src.services.combined_backtest import _sharpe_ratio
    returns = [0.01, 0.02, -0.005, 0.015, 0.01]
    sharpe = _sharpe_ratio(returns)
    assert sharpe > 0


def test_sharpe_ratio_empty():
    from src.services.combined_backtest import _sharpe_ratio
    assert _sharpe_ratio([]) == 0.0


def test_run_combined_backtest_structure():
    from src.services.combined_backtest import run_combined_backtest
    candles = [{"open": 100, "high": 105, "low": 95, "close": 102}]
    result = run_combined_backtest(candles=candles, initial_balance=10000)
    required_keys = [
        "combined_pnl", "ew_smc_pnl", "hedge_pnl",
        "synergy_score", "combined_sharpe", "equity_curve",
        "total_trades", "ew_smc_trades", "hedge_trades",
    ]
    for key in required_keys:
        assert key in result, f"Missing key: {key}"


def test_daily_returns():
    from src.services.combined_backtest import _daily_returns
    equity = [1000, 1100, 1050]
    returns = _daily_returns(equity)
    assert len(returns) == 2
    assert abs(returns[0] - 0.1) < 1e-9
    assert abs(returns[1] - (-50 / 1100)) < 1e-9
