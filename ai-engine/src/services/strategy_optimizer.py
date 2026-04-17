"""Strategy parameter optimization via grid search + walk-forward validation.

Runs multiple backtest iterations with different parameter combinations,
applies walk-forward validation to detect overfitting, and returns
ranked results with an overfitting risk score.

Limits:
- Max 100 parameter combinations (prevents DoS)
- 120s timeout for entire optimization
- Uses sandbox execution for all strategy runs
"""

import asyncio
import itertools
import logging
import math
import re
import time
from datetime import datetime, timedelta, timezone
from typing import Any

from src.services.backtest_engine import run_backtest

logger = logging.getLogger(__name__)

MAX_COMBINATIONS = 100
OPTIMIZATION_TIMEOUT = 120  # seconds


class StrategyOptimizer:
    """Grid search + walk-forward optimization for trading strategies."""

    async def optimize(
        self,
        strategy_code: str,
        symbol: str,
        timeframe: str,
        start_date: datetime,
        end_date: datetime,
        param_ranges: list[dict],
        train_pct: float = 0.70,
        initial_capital: float = 1000.0,
        slippage_pct: float = 0.0005,
        commission_pct: float = 0.001,
    ) -> dict[str, Any]:
        """Run grid search optimization with walk-forward validation.

        Args:
            strategy_code: Python strategy code with generate_signals(df, **params)
            symbol: Trading pair (e.g. 'BTCUSDT')
            timeframe: Candle interval (e.g. '1h', '4h')
            start_date: Full period start
            end_date: Full period end
            param_ranges: List of param dicts with name, min, max, step
            train_pct: Fraction of data for training (default 0.70)
            initial_capital: Starting capital for each backtest
            slippage_pct: Slippage per trade
            commission_pct: Commission per side

        Returns:
            dict with: best_params, best_metrics, all_results, walk_forward,
            overfitting_score, total_combinations, execution_time_ms
        """
        t_start = time.monotonic()

        # Generate parameter combinations
        combinations = self._generate_combinations(param_ranges)
        if len(combinations) > MAX_COMBINATIONS:
            return {
                "error": f"Too many combinations ({len(combinations)}). Max is {MAX_COMBINATIONS}.",
                "suggestion": "Increase step sizes or reduce parameter ranges.",
                "total_combinations": len(combinations),
            }

        if not combinations:
            return {
                "error": "No parameter combinations generated. Check param_ranges format.",
                "total_combinations": 0,
            }

        # Split dates for walk-forward
        total_duration = end_date - start_date
        train_end = start_date + total_duration * train_pct
        test_start = train_end

        logger.info(
            "Starting optimization: %d combinations, train=%s->%s, test=%s->%s",
            len(combinations), start_date.date(), train_end.date(),
            test_start.date(), end_date.date(),
        )

        # Phase 1: Grid search on training period
        train_results = []
        for i, params in enumerate(combinations):
            try:
                modified_code = self._inject_params(strategy_code, params)

                # SECURITY: Re-validate after param injection to prevent code injection
                from src.services.code_validator import validate_code
                validation = validate_code(modified_code)
                if not validation["valid"]:
                    logger.debug(
                        "Combination %d produced invalid code after param injection: %s",
                        i, validation["errors"],
                    )
                    raise ValueError(f"Invalid params: {validation['errors'][0]}")

                result = await asyncio.wait_for(
                    run_backtest(
                        strategy_code=modified_code,
                        symbol=symbol,
                        timeframe=timeframe,
                        start_date=start_date,
                        end_date=train_end,
                        initial_capital=initial_capital,
                        slippage_pct=slippage_pct,
                        commission_pct=commission_pct,
                    ),
                    timeout=30,
                )
                train_results.append({
                    "params": params,
                    "metrics": result,
                    "rank_score": self._rank_score(result),
                })
            except (asyncio.TimeoutError, Exception) as e:
                logger.debug("Combination %d failed: %s", i, e)
                train_results.append({
                    "params": params,
                    "metrics": None,
                    "rank_score": -999,
                    "error": str(e)[:100],
                })

            # Overall timeout check
            if time.monotonic() - t_start > OPTIMIZATION_TIMEOUT:
                logger.warning("Optimization timeout after %d/%d combinations", i + 1, len(combinations))
                break

        # Sort by rank score (Sharpe-weighted composite)
        valid_results = [r for r in train_results if r["metrics"] is not None]
        valid_results.sort(key=lambda r: r["rank_score"], reverse=True)

        if not valid_results:
            return {
                "error": "All parameter combinations failed during backtesting.",
                "total_combinations": len(combinations),
                "execution_time_ms": int((time.monotonic() - t_start) * 1000),
            }

        best = valid_results[0]
        best_params = best["params"]

        # Phase 2: Walk-forward validation on test period
        walk_forward = {}
        overfitting_score = 0.5  # default moderate risk

        try:
            modified_code = self._inject_params(strategy_code, best_params)
            test_result = await asyncio.wait_for(
                run_backtest(
                    strategy_code=modified_code,
                    symbol=symbol,
                    timeframe=timeframe,
                    start_date=test_start,
                    end_date=end_date,
                    initial_capital=initial_capital,
                    slippage_pct=slippage_pct,
                    commission_pct=commission_pct,
                ),
                timeout=30,
            )

            train_sharpe = best["metrics"].get("sharpe_ratio", 0)
            test_sharpe = test_result.get("sharpe_ratio", 0)
            train_return = best["metrics"].get("total_return", 0)
            test_return = test_result.get("total_return", 0)

            # Overfitting score: 0.0 = no overfit, 1.0 = complete overfit
            if train_sharpe > 0:
                overfitting_score = max(0.0, min(1.0, 1.0 - (test_sharpe / train_sharpe)))
            elif test_sharpe <= 0:
                overfitting_score = 0.9  # Both bad = high risk
            else:
                overfitting_score = 0.1  # Test better than train = unlikely overfit

            walk_forward = {
                "train_sharpe": round(train_sharpe, 3),
                "test_sharpe": round(test_sharpe, 3),
                "train_return": round(train_return, 4),
                "test_return": round(test_return, 4),
                "train_max_drawdown": round(best["metrics"].get("max_drawdown", 0), 3),
                "test_max_drawdown": round(test_result.get("max_drawdown", 0), 3),
                "train_win_rate": round(best["metrics"].get("win_rate", 0), 2),
                "test_win_rate": round(test_result.get("win_rate", 0), 2),
                "train_trades": best["metrics"].get("total_trades", 0),
                "test_trades": test_result.get("total_trades", 0),
            }
        except Exception as e:
            logger.warning("Walk-forward validation failed: %s", e)
            walk_forward = {"error": str(e)[:200]}
            overfitting_score = 0.8  # Assume high risk if validation fails

        execution_time_ms = int((time.monotonic() - t_start) * 1000)

        # Top 5 results summary
        top_results = []
        for r in valid_results[:5]:
            top_results.append({
                "params": r["params"],
                "sharpe": round(r["metrics"].get("sharpe_ratio", 0), 3),
                "return_pct": round(r["metrics"].get("total_return", 0), 4),
                "win_rate": round(r["metrics"].get("win_rate", 0), 2),
                "max_drawdown": round(r["metrics"].get("max_drawdown", 0), 3),
                "trades": r["metrics"].get("total_trades", 0),
            })

        return {
            "best_params": best_params,
            "best_metrics": best["metrics"],
            "top_results": top_results,
            "walk_forward": walk_forward,
            "overfitting_score": round(overfitting_score, 3),
            "overfitting_risk": self._overfitting_label(overfitting_score),
            "total_combinations": len(combinations),
            "tested_combinations": len(valid_results),
            "execution_time_ms": execution_time_ms,
        }

    def _generate_combinations(self, param_ranges: list[dict]) -> list[dict]:
        """Generate all parameter combinations from ranges."""
        if not param_ranges:
            return [{}]

        param_values = {}
        for p in param_ranges:
            name = p.get("name", "")
            if not name:
                continue
            p_min = p.get("min", 0)
            p_max = p.get("max", 100)
            step = p.get("step", 1)

            if isinstance(p_min, float) or isinstance(p_max, float) or isinstance(step, float):
                # Float range
                values = []
                v = float(p_min)
                while v <= float(p_max) + 1e-9:
                    values.append(round(v, 6))
                    v += float(step)
            else:
                values = list(range(int(p_min), int(p_max) + 1, max(1, int(step))))

            param_values[name] = values

        if not param_values:
            return [{}]

        keys = list(param_values.keys())
        value_lists = [param_values[k] for k in keys]
        combos = []
        for vals in itertools.product(*value_lists):
            combos.append(dict(zip(keys, vals)))

        return combos

    def _inject_params(self, strategy_code: str, params: dict) -> str:
        """Inject parameter values into strategy code as default arguments.

        Replaces default values in the generate_signals function signature.
        For example: generate_signals(df, fast_period=10) -> generate_signals(df, fast_period=20)
        """
        modified = strategy_code
        for name, value in params.items():
            # Replace default value in function signature: name=OLD -> name=NEW
            pattern = rf'({name}\s*[=:]\s*)([^,\)]+)'
            replacement = rf'\g<1>{value}'
            modified = re.sub(pattern, replacement, modified, count=1)
        return modified

    def _rank_score(self, metrics: dict) -> float:
        """Composite ranking score for parameter optimization.

        Weights: Sharpe (40%), return (20%), win rate (20%), drawdown penalty (20%)
        """
        sharpe = metrics.get("sharpe_ratio", 0)
        total_return = metrics.get("total_return", 0)
        win_rate = metrics.get("win_rate", 0)
        max_dd = metrics.get("max_drawdown", 0)
        trades = metrics.get("total_trades", 0)

        if trades < 3:
            return -100  # Too few trades = unreliable

        score = (
            sharpe * 0.4 +
            (total_return / 100) * 0.2 +
            (win_rate / 100) * 0.2 -
            (max_dd / 100) * 0.2
        )
        return score

    def _overfitting_label(self, score: float) -> str:
        if score < 0.2:
            return "LOW"
        if score < 0.5:
            return "MODERATE"
        if score < 0.8:
            return "HIGH"
        return "VERY HIGH"


strategy_optimizer = StrategyOptimizer()
