"""Combined backtest engine for EW-SMC + Hedge bot simulation.

STATUS: SKELETON — not wired to actual bot simulation yet.
run_combined_backtest() always returns zero PnL / zero trades.
Do NOT expose via API until actual bot integration is implemented.
"""
from __future__ import annotations
import math
from typing import Dict, List


def calculate_synergy_score(combined_pnl: float, ew_pnl: float, hedge_pnl: float) -> float:
    """Synergy score: combined vs sum of individuals."""
    individual_sum = ew_pnl + hedge_pnl
    if individual_sum <= 0:
        return 1.0 if combined_pnl >= 0 else 0.0
    return combined_pnl / individual_sum


def _daily_returns(equity_curve: list) -> list:
    if len(equity_curve) < 2:
        return []
    return [(equity_curve[i] - equity_curve[i-1]) / equity_curve[i-1]
            for i in range(1, len(equity_curve)) if equity_curve[i-1] > 0]


def _sharpe_ratio(returns: list, risk_free: float = 0.0) -> float:
    if not returns or len(returns) < 2:
        return 0.0
    mean_r = sum(returns) / len(returns)
    variance = sum((r - mean_r) ** 2 for r in returns) / (len(returns) - 1)
    std = math.sqrt(variance) if variance > 0 else 0.001
    return (mean_r - risk_free) / std * math.sqrt(252)


def _build_equity_curve(trades: list, initial_balance: float) -> list:
    equity = [initial_balance]
    running = initial_balance
    for t in trades:
        running += t.get("pnl", 0)
        equity.append(round(running, 2))
    return equity


def run_combined_backtest(
    candles: List[Dict],
    initial_balance: float,
    ew_smc_config: dict = None,
    hedge_config: dict = None,
) -> dict:
    """Run both bots on same candle data with shared balance.

    This is a skeleton -- actual bot simulation will be wired later.
    Returns metrics structure for UI integration.
    """
    ew_smc_config = ew_smc_config or {}
    hedge_config = hedge_config or {}

    # Placeholder: actual bot simulation will integrate existing backtest engines
    ew_trades = []  # Will use BacktestEngineService
    hedge_trades = []  # Will use HedgeBot simulation
    combined_trades = []  # Merged timeline

    ew_pnl = sum(t.get("pnl", 0) for t in ew_trades)
    hedge_pnl = sum(t.get("pnl", 0) for t in hedge_trades)
    combined_pnl = sum(t.get("pnl", 0) for t in combined_trades)

    equity_curve = _build_equity_curve(combined_trades, initial_balance)
    returns = _daily_returns(equity_curve)

    return {
        "combined_pnl": round(combined_pnl, 2),
        "ew_smc_pnl": round(ew_pnl, 2),
        "hedge_pnl": round(hedge_pnl, 2),
        "synergy_score": round(calculate_synergy_score(combined_pnl, ew_pnl, hedge_pnl), 4),
        "combined_sharpe": round(_sharpe_ratio(returns), 4),
        "equity_curve": equity_curve,
        "total_trades": len(combined_trades),
        "ew_smc_trades": len(ew_trades),
        "hedge_trades": len(hedge_trades),
    }
