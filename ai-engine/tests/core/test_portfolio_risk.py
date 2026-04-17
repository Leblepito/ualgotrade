"""Tests for PortfolioRiskManager — shared budget between EW-SMC and Hedge bots."""


def _make_regime(regime: str) -> "RegimeResult":
    from src.indicators.market_regime import RegimeResult

    return RegimeResult(
        regime=regime,
        adx_value=25.0,
        position_scale=0.5,
        plus_di=20.0,
        minus_di=15.0,
        trend_direction="neutral",
    )


def test_default_allocation():
    from src.core.portfolio_risk import PortfolioRiskManager

    mgr = PortfolioRiskManager(total_balance=10_000)
    assert mgr.get_budget("ew-smc") == 6_000
    assert mgr.get_budget("hedge") == 4_000


def test_trending_rebalance():
    from src.core.portfolio_risk import PortfolioRiskManager

    mgr = PortfolioRiskManager(total_balance=10_000)
    mgr.rebalance(_make_regime("TRENDING"))
    assert mgr.get_budget("ew-smc") == 7_500
    assert mgr.get_budget("hedge") == 2_500


def test_ranging_rebalance():
    from src.core.portfolio_risk import PortfolioRiskManager

    mgr = PortfolioRiskManager(total_balance=10_000)
    mgr.rebalance(_make_regime("RANGING"))
    assert mgr.get_budget("ew-smc") == 3_500
    assert mgr.get_budget("hedge") == 6_500


def test_circuit_breaker_3pct():
    from src.core.portfolio_risk import PortfolioRiskManager

    mgr = PortfolioRiskManager(total_balance=10_000)
    mgr.update_drawdown(3.5)
    assert mgr.can_open_position("ew-smc") is False
    assert mgr.can_open_position("hedge") is False


def test_circuit_breaker_5pct_kill():
    from src.core.portfolio_risk import PortfolioRiskManager

    mgr = PortfolioRiskManager(total_balance=10_000)
    mgr.update_drawdown(5.5)
    assert mgr.kill_switch_active is True
    assert mgr.can_open_position("ew-smc") is False


def test_total_never_exceeds_100():
    from src.core.portfolio_risk import PortfolioRiskManager

    mgr = PortfolioRiskManager(total_balance=10_000)
    for regime_name in ("TRENDING", "RANGING", "TRANSITION"):
        mgr.rebalance(_make_regime(regime_name))
        total = mgr.get_budget("ew-smc") + mgr.get_budget("hedge")
        assert total <= mgr.total_balance


def test_update_balance():
    from src.core.portfolio_risk import PortfolioRiskManager

    mgr = PortfolioRiskManager(total_balance=10_000)
    mgr.update_balance(20_000)
    assert mgr.get_budget("ew-smc") == 12_000
    assert mgr.get_budget("hedge") == 8_000
