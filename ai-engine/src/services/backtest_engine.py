"""Simple MVP backtest engine for AI-generated strategies.

Executes strategy Python code against synthetic OHLCV data in an isolated
subprocess with a 30-second timeout. Calculates standard trading metrics.
"""

from __future__ import annotations

import asyncio
import json
import logging
import math
import subprocess
import sys
import tempfile
import textwrap
import time
from datetime import datetime, timedelta, timezone
from typing import Any

logger = logging.getLogger(__name__)

# Execution safety limits
_TIMEOUT_SECONDS = 30
_SLIPPAGE_PCT = 0.0005   # ±0.05%
_COMMISSION_PCT = 0.001  # 0.1% per side


# ---------------------------------------------------------------------------
# OHLCV data generation (synthetic, deterministic for reproducibility)
# ---------------------------------------------------------------------------


def _generate_synthetic_ohlcv(
    symbol: str,
    timeframe: str,
    start_date: datetime,
    end_date: datetime,
) -> list[dict]:
    """Generate synthetic OHLCV data for backtesting.

    Uses a seeded random walk so results are deterministic for the same
    symbol/timeframe/date range combination.
    """
    tf_minutes = {
        "1m": 1, "3m": 3, "5m": 5, "15m": 15, "30m": 30,
        "1h": 60, "2h": 120, "4h": 240, "6h": 360, "8h": 480, "12h": 720,
        "1d": 1440, "3d": 4320, "1w": 10080,
    }
    interval = timedelta(minutes=tf_minutes.get(timeframe, 60))

    # Seed based on symbol and date for reproducibility
    import random
    seed = hash(f"{symbol}{timeframe}{start_date.date()}") & 0xFFFFFFFF
    rng = random.Random(seed)

    # Starting price based on symbol name hash
    price = 1000.0 + (hash(symbol) % 50000) / 10.0
    candles = []
    current = start_date.replace(tzinfo=timezone.utc) if start_date.tzinfo is None else start_date

    while current < end_date:
        # Random walk
        pct_move = rng.gauss(0, 0.008)  # ~0.8% std per candle
        close = price * (1 + pct_move)

        # Build OHLC
        high_extra = abs(rng.gauss(0, 0.004)) * price
        low_extra = abs(rng.gauss(0, 0.004)) * price
        open_price = price
        high = max(open_price, close) + high_extra
        low = min(open_price, close) - low_extra
        volume = abs(rng.gauss(1000, 300)) * (price / 100)

        candles.append({
            "timestamp": current.isoformat(),
            "open": round(open_price, 8),
            "high": round(high, 8),
            "low": round(low, 8),
            "close": round(close, 8),
            "volume": round(volume, 2),
        })

        price = close
        current += interval

    return candles


# ---------------------------------------------------------------------------
# Real OHLCV fetch from Binance (with synthetic fallback)
# ---------------------------------------------------------------------------


async def _fetch_binance_ohlcv(
    symbol: str,
    timeframe: str,
    start_date: datetime,
    end_date: datetime,
) -> list[dict]:
    """Fetch historical OHLCV from Binance. Falls back to synthetic on failure."""
    import httpx

    tf_map = {
        "1m": "1m", "3m": "3m", "5m": "5m", "15m": "15m", "30m": "30m",
        "1h": "1h", "2h": "2h", "4h": "4h", "6h": "6h", "8h": "8h",
        "12h": "12h", "1d": "1d", "3d": "3d", "1w": "1w",
    }
    interval = tf_map.get(timeframe)
    if not interval:
        logger.warning("Unknown timeframe %s, using synthetic data", timeframe)
        return _generate_synthetic_ohlcv(symbol, timeframe, start_date, end_date)

    start_ms = int(start_date.timestamp() * 1000)
    end_ms = int(end_date.timestamp() * 1000)

    all_candles = []
    current_start = start_ms

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            while current_start < end_ms:
                resp = await client.get(
                    "https://api.binance.com/api/v3/klines",
                    params={
                        "symbol": symbol.upper(),
                        "interval": interval,
                        "startTime": current_start,
                        "endTime": end_ms,
                        "limit": 1000,
                    },
                )
                if resp.status_code != 200:
                    logger.warning("Binance klines fetch failed: %d", resp.status_code)
                    break

                klines = resp.json()
                if not klines:
                    break

                for k in klines:
                    all_candles.append({
                        "timestamp": datetime.fromtimestamp(k[0] / 1000, tz=timezone.utc).isoformat(),
                        "open": round(float(k[1]), 8),
                        "high": round(float(k[2]), 8),
                        "low": round(float(k[3]), 8),
                        "close": round(float(k[4]), 8),
                        "volume": round(float(k[5]), 2),
                    })

                # Move to next batch
                current_start = int(klines[-1][0]) + 1

                if len(klines) < 1000:
                    break  # No more data
    except Exception as e:
        logger.error("Binance OHLCV fetch failed: %s", e)
        raise RuntimeError(f"Failed to fetch real Binance data for {symbol}: {e}") from e

    if all_candles:
        # Warn if data appears incomplete (non-200 mid-pagination)
        tf_minutes = {
            "1m": 1, "3m": 3, "5m": 5, "15m": 15, "30m": 30,
            "1h": 60, "2h": 120, "4h": 240, "6h": 360, "8h": 480,
            "12h": 720, "1d": 1440, "3d": 4320, "1w": 10080,
        }
        expected = max(1, (end_ms - start_ms) / (tf_minutes.get(timeframe, 60) * 60 * 1000))
        coverage = len(all_candles) / expected
        if coverage < 0.8:
            logger.warning(
                "Partial Binance data: got %d candles (%.0f%% of expected %d) for %s %s",
                len(all_candles), coverage * 100, int(expected), symbol, timeframe,
            )
        else:
            logger.info("Fetched %d real candles from Binance for %s %s", len(all_candles), symbol, timeframe)
        return all_candles

    raise RuntimeError(f"No real candle data available for {symbol} {timeframe} in the given date range")


# ---------------------------------------------------------------------------
# Subprocess execution harness
# ---------------------------------------------------------------------------


_HARNESS_TEMPLATE = textwrap.dedent("""
import sys
import json
import pandas as pd
import numpy as np

# Inject the strategy code
{strategy_code}

# Load OHLCV data
candles = json.loads(sys.stdin.read())
df = pd.DataFrame(candles)
df['open'] = df['open'].astype(float)
df['high'] = df['high'].astype(float)
df['low'] = df['low'].astype(float)
df['close'] = df['close'].astype(float)
df['volume'] = df['volume'].astype(float)

# Run the strategy
result_df = generate_signals(df)

# Output signals as JSON
output = result_df[['close', 'signal', 'signal_strength']].copy()
output = output.fillna(0)
print(json.dumps(output.to_dict(orient='records')))
""")


async def _execute_strategy_in_subprocess(
    strategy_code: str,
    candles: list[dict],
) -> list[dict]:
    """Run strategy code in an isolated subprocess with timeout.

    Returns list of dicts with keys: close, signal, signal_strength.
    Raises TimeoutError if execution exceeds _TIMEOUT_SECONDS.
    Raises RuntimeError if the subprocess exits with an error.
    """
    harness = _HARNESS_TEMPLATE.format(strategy_code=strategy_code)

    with tempfile.NamedTemporaryFile(
        mode="w", suffix=".py", delete=False, encoding="utf-8"
    ) as f:
        f.write(harness)
        script_path = f.name

    stdin_data = json.dumps(candles).encode("utf-8")

    loop = asyncio.get_event_loop()

    def _run_subprocess():
        return subprocess.run(
            [sys.executable, script_path],
            input=stdin_data,
            capture_output=True,
            timeout=_TIMEOUT_SECONDS,
        )

    try:
        proc = await asyncio.wait_for(
            loop.run_in_executor(None, _run_subprocess),
            timeout=_TIMEOUT_SECONDS + 2,
        )
    except (asyncio.TimeoutError, subprocess.TimeoutExpired):
        raise TimeoutError(f"Strategy execution exceeded {_TIMEOUT_SECONDS}s timeout")
    finally:
        import os as _os
        try:
            _os.unlink(script_path)
        except OSError:
            pass

    if proc.returncode != 0:
        stderr = proc.stderr.decode("utf-8", errors="replace")[:500]
        raise RuntimeError(f"Strategy execution error: {stderr}")

    try:
        return json.loads(proc.stdout.decode("utf-8"))
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"Strategy produced invalid output: {exc}") from exc


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _calculate_grade(
    sharpe: float,
    profit_factor: float,
    max_drawdown_pct: float,
    win_rate: float,
    total_trades: int,
) -> tuple[str, str]:
    """Score a backtest and return (grade A-F, verdict)."""
    if total_trades < 5:
        return "F", "REJECT"
    score = 0
    # Sharpe (0-3 pts)
    if sharpe >= 2.0:    score += 3
    elif sharpe >= 1.5:  score += 2
    elif sharpe >= 1.0:  score += 1
    # Profit Factor (0-3 pts)
    if profit_factor >= 2.0:    score += 3
    elif profit_factor >= 1.5:  score += 2
    elif profit_factor >= 1.0:  score += 1
    # Max Drawdown (0-2 pts) — lower is better
    if max_drawdown_pct <= 10:   score += 2
    elif max_drawdown_pct <= 20: score += 1
    # Win Rate (0-2 pts)
    if win_rate >= 60:   score += 2
    elif win_rate >= 50: score += 1
    # Map score (max=10) → grade
    if score >= 8:   return "A", "DEPLOY"
    elif score >= 6: return "B", "PAPER_TRADE"
    elif score >= 4: return "C", "OPTIMIZE"
    elif score >= 2: return "D", "OPTIMIZE"
    else:            return "F", "REJECT"


def _downsample_equity(curve: list[dict], target: int = 200) -> list[dict]:
    """Downsample equity curve preserving peak and trough."""
    if len(curve) <= target:
        return curve
    step = max(1, len(curve) // target)
    sampled = curve[::step]
    if curve:
        min_pt = min(curve, key=lambda p: p["equity"])
        max_pt = max(curve, key=lambda p: p["equity"])
        sampled_indices = {p["i"] for p in sampled}
        for pt in (min_pt, max_pt):
            if pt["i"] not in sampled_indices:
                sampled.append(pt)
        sampled.sort(key=lambda p: p["i"])
    return sampled


# ---------------------------------------------------------------------------
# Metrics calculation
# ---------------------------------------------------------------------------


def _calculate_metrics(
    candles: list[dict],
    signals: list[dict],
    slippage_pct: float = _SLIPPAGE_PCT,
    commission_pct: float = _COMMISSION_PCT,
) -> dict[str, Any]:
    """Calculate standard backtest performance metrics.

    Simulates both long and short entries. Entry on buy (1) or sell (-1) signal,
    exit when the opposing signal is received. Applies slippage and commission.
    """
    equity = 1000.0  # Starting equity in USD
    position_size = 0.0
    entry_price = 0.0
    in_position = False
    position_side: str | None = None  # "LONG" or "SHORT"

    equity_curve: list[dict] = [{"i": 0, "equity": equity}]
    trade_log: list[dict] = []
    returns: list[float] = []

    for i, (candle, sig) in enumerate(zip(candles, signals)):
        close = float(sig.get("close", candle.get("close", 0)))
        signal = int(sig.get("signal", 0))

        if not in_position and signal == 1 and close > 0:
            # Enter LONG with slippage + commission (per-position)
            fill_price = close * (1 + slippage_pct)
            if fill_price > 0:
                position_size = equity / (fill_price * (1 + commission_pct))
                entry_price = fill_price
                in_position = True
                position_side = "LONG"

        elif not in_position and signal == -1 and close > 0:
            # Enter SHORT with slippage + commission (per-position)
            fill_price = close * (1 - slippage_pct)
            if fill_price > 0:
                position_size = equity / (fill_price * (1 + commission_pct))
                entry_price = fill_price
                in_position = True
                position_side = "SHORT"

        elif in_position and position_side == "LONG" and signal == -1:
            # Exit LONG with slippage + commission
            fill_price = close * (1 - slippage_pct)
            commission = fill_price * commission_pct * position_size
            gross_pnl = (fill_price - entry_price) * position_size
            net_pnl = gross_pnl - commission

            exit_equity = equity + net_pnl
            pnl_pct = net_pnl / equity if equity > 0 else 0.0
            returns.append(pnl_pct)

            trade_log.append({
                "entry_price": round(entry_price, 8),
                "exit_price": round(fill_price, 8),
                "pnl": round(net_pnl, 4),
                "pnl_pct": round(pnl_pct * 100, 4),
                "win": net_pnl > 0,
                "side": "LONG",
                "bar": i,
            })

            equity = exit_equity
            position_size = 0.0
            entry_price = 0.0
            in_position = False
            position_side = None

        elif in_position and position_side == "SHORT" and signal == 1:
            # Exit SHORT with slippage + commission
            fill_price = close * (1 + slippage_pct)
            commission = fill_price * commission_pct * position_size
            gross_pnl = (entry_price - fill_price) * position_size
            net_pnl = gross_pnl - commission

            exit_equity = equity + net_pnl
            pnl_pct = net_pnl / equity if equity > 0 else 0.0
            returns.append(pnl_pct)

            trade_log.append({
                "entry_price": round(entry_price, 8),
                "exit_price": round(fill_price, 8),
                "pnl": round(net_pnl, 4),
                "pnl_pct": round(pnl_pct * 100, 4),
                "win": net_pnl > 0,
                "side": "SHORT",
                "bar": i,
            })

            equity = exit_equity
            position_size = 0.0
            entry_price = 0.0
            in_position = False
            position_side = None

        # Mark-to-market equity for open position
        if in_position and position_side == "LONG":
            mtm_equity = equity + (close - entry_price) * position_size
        elif in_position and position_side == "SHORT":
            mtm_equity = equity + (entry_price - close) * position_size
        else:
            mtm_equity = equity

        equity_curve.append({"i": i + 1, "equity": round(mtm_equity, 4)})

    # Close any open position at the last candle
    if in_position and candles:
        last_close = float(candles[-1].get("close", 0))
        if position_side == "LONG":
            fill_price = last_close * (1 - slippage_pct)
            commission = fill_price * commission_pct * position_size
            gross_pnl = (fill_price - entry_price) * position_size
        else:  # SHORT
            fill_price = last_close * (1 + slippage_pct)
            commission = fill_price * commission_pct * position_size
            gross_pnl = (entry_price - fill_price) * position_size
        net_pnl = gross_pnl - commission
        pnl_pct = net_pnl / equity if equity > 0 else 0.0
        returns.append(pnl_pct)
        equity += net_pnl
        trade_log.append({
            "entry_price": round(entry_price, 8),
            "exit_price": round(fill_price, 8),
            "pnl": round(net_pnl, 4),
            "pnl_pct": round(pnl_pct * 100, 4),
            "win": net_pnl > 0,
            "side": position_side,
            "bar": len(candles) - 1,
            "forced_close": True,
        })

    total_trades = len(trade_log)
    winning_trades = sum(1 for t in trade_log if t.get("win"))
    win_rate = (winning_trades / total_trades * 100) if total_trades > 0 else 0.0

    # Total return
    initial_equity = 1000.0
    total_return = ((equity - initial_equity) / initial_equity) * 100

    # Sharpe ratio (annualised, assuming daily returns; simplified)
    if len(returns) > 1:
        import statistics
        mean_r = statistics.mean(returns)
        std_r = statistics.stdev(returns)
        sharpe = (mean_r / std_r * math.sqrt(252)) if std_r > 0 else 0.0
    else:
        mean_r = returns[0] if returns else 0.0
        sharpe = 0.0

    # Sortino ratio — canonical downside deviation vs target=0
    # downside_dev = sqrt(mean(min(r, 0)^2)) across ALL returns
    if returns:
        downside_sq = sum(min(r, 0.0) ** 2 for r in returns) / len(returns)
        downside_dev = math.sqrt(downside_sq) if downside_sq > 0 else 0.0
        sortino = (mean_r / downside_dev * math.sqrt(252)) if downside_dev > 0 else 0.0
    else:
        sortino = 0.0

    # Max drawdown
    max_dd = 0.0
    peak = initial_equity
    for point in equity_curve:
        eq = point["equity"]
        if eq > peak:
            peak = eq
        dd = (peak - eq) / peak if peak > 0 else 0.0
        if dd > max_dd:
            max_dd = dd
    max_drawdown_pct = max_dd * 100

    # Profit factor
    gross_profit = sum(t["pnl"] for t in trade_log if t.get("pnl", 0) > 0)
    gross_loss = abs(sum(t["pnl"] for t in trade_log if t.get("pnl", 0) < 0))
    profit_factor = (gross_profit / gross_loss) if gross_loss > 0 else (
        float("inf") if gross_profit > 0 else 0.0
    )
    if profit_factor == float("inf"):
        profit_factor = 999.0  # Cap for JSON serialisability

    # --- Advanced metrics (QuantStats-inspired) ---
    avg_win = 0.0
    avg_loss = 0.0
    max_consecutive_wins = 0
    max_consecutive_losses = 0

    if trade_log:
        wins = [t["pnl_pct"] for t in trade_log if t.get("win")]
        losses = [t["pnl_pct"] for t in trade_log if not t.get("win")]
        avg_win = round(sum(wins) / len(wins), 3) if wins else 0.0
        avg_loss = round(sum(losses) / len(losses), 3) if losses else 0.0

        # Max consecutive wins/losses
        streak = 0
        for t in trade_log:
            if t.get("win"):
                streak = max(streak + 1, 1) if streak >= 0 else 1
                max_consecutive_wins = max(max_consecutive_wins, streak)
            else:
                streak = min(streak - 1, -1) if streak <= 0 else -1
                max_consecutive_losses = max(max_consecutive_losses, abs(streak))

    # Calmar ratio: annualized return / max drawdown
    calmar = round((total_return / max_drawdown_pct), 3) if max_drawdown_pct > 0 else 0.0

    # Value at Risk (95%) — parametric
    var_95 = 0.0
    expected_shortfall = 0.0
    if len(returns) > 1:
        import statistics
        _mean = statistics.mean(returns)
        _std = statistics.stdev(returns)
        var_95 = round((_mean - 1.645 * _std) * 100, 3)  # 95% VaR as percentage
        # Expected Shortfall (CVaR): average of returns below VaR
        var_threshold = _mean - 1.645 * _std
        tail_returns = [r for r in returns if r < var_threshold]
        if tail_returns:
            expected_shortfall = round(statistics.mean(tail_returns) * 100, 3)

    # Recovery factor: total return / max drawdown
    recovery_factor = round(total_return / max_drawdown_pct, 3) if max_drawdown_pct > 0 else 0.0

    # Payoff ratio: avg win / avg loss
    payoff_ratio = round(abs(avg_win / avg_loss), 3) if avg_loss != 0 else 0.0

    # Monthly returns breakdown (from equity curve)
    monthly_returns: list[dict] = []
    try:
        if len(equity_curve) > 30:
            step = max(1, len(equity_curve) // 12)
            for m in range(0, len(equity_curve) - step, step):
                start_eq = equity_curve[m]["equity"]
                end_eq = equity_curve[min(m + step, len(equity_curve) - 1)]["equity"]
                if start_eq > 0:
                    monthly_returns.append({
                        "period": m // step + 1,
                        "return_pct": round(((end_eq - start_eq) / start_eq) * 100, 2),
                    })
    except Exception:
        pass  # Non-critical, skip on error

    grade, verdict = _calculate_grade(
        sharpe=round(sharpe, 3),
        profit_factor=round(profit_factor, 3),
        max_drawdown_pct=max_drawdown_pct,
        win_rate=win_rate,
        total_trades=total_trades,
    )

    return {
        "total_return": round(total_return, 4),
        "sharpe_ratio": round(sharpe, 3),
        "sortino_ratio": round(sortino, 3),
        "calmar_ratio": calmar,
        "max_drawdown": round(max_drawdown_pct, 3),
        "win_rate": round(win_rate, 2),
        "total_trades": total_trades,
        "profit_factor": round(profit_factor, 3),
        "avg_win_pct": avg_win,
        "avg_loss_pct": avg_loss,
        "payoff_ratio": payoff_ratio,
        "max_consecutive_wins": max_consecutive_wins,
        "max_consecutive_losses": max_consecutive_losses,
        "var_95": var_95,
        "expected_shortfall": expected_shortfall,
        "recovery_factor": recovery_factor,
        "monthly_returns": monthly_returns,
        "equity_curve": _downsample_equity(equity_curve, 200),
        "trade_log": trade_log,
        "final_equity": round(equity, 4),
        "grade": grade,
        "verdict": verdict,
    }


# ---------------------------------------------------------------------------
# Public interface
# ---------------------------------------------------------------------------


async def run_backtest(
    strategy_code: str,
    symbol: str,
    timeframe: str,
    start_date: datetime,
    end_date: datetime,
    initial_capital: float = 1000.0,
    slippage_pct: float = 0.0005,
    commission_pct: float = 0.001,
) -> dict[str, Any]:
    """Run a full backtest for a strategy.

    Args:
        strategy_code: Python code containing generate_signals(df) function.
        symbol: Trading pair symbol (e.g. 'BTCUSDT').
        timeframe: Candle interval (e.g. '1h', '4h').
        start_date: Backtest start datetime.
        end_date: Backtest end datetime.
        initial_capital: Starting capital in USD (default 1000).
        slippage_pct: Slippage fraction applied per fill (default 0.05%).
        commission_pct: Commission fraction per side (default 0.1%).

    Returns:
        Dict with total_return, sharpe_ratio, sortino_ratio, max_drawdown, win_rate,
        total_trades, profit_factor, equity_curve, trade_log, execution_time_ms.

    Raises:
        TimeoutError: If execution exceeds 30 seconds.
        RuntimeError: If the strategy code crashes.
    """
    t_start = time.monotonic()

    # SECURITY: Validate strategy code before execution (prevents RCE)
    from src.services.code_validator import validate_code

    validation = validate_code(strategy_code)
    if not validation["valid"]:
        raise ValueError(
            f"Strategy code validation failed: {'; '.join(validation['errors'])}"
        )

    candles = await _fetch_binance_ohlcv(symbol, timeframe, start_date, end_date)

    if not candles:
        raise ValueError("No candles generated for the given date range")

    signals = await _execute_strategy_in_subprocess(strategy_code, candles)

    metrics = _calculate_metrics(candles, signals, slippage_pct=slippage_pct, commission_pct=commission_pct)

    execution_time_ms = int((time.monotonic() - t_start) * 1000)
    metrics["execution_time_ms"] = execution_time_ms

    logger.info(
        "Backtest complete: symbol=%s tf=%s candles=%d trades=%d return=%.2f%% time=%dms",
        symbol, timeframe, len(candles),
        metrics["total_trades"], metrics["total_return"], execution_time_ms,
    )

    return metrics
