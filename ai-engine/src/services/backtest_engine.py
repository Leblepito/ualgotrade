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
# Metrics calculation
# ---------------------------------------------------------------------------


def _calculate_metrics(
    candles: list[dict],
    signals: list[dict],
) -> dict[str, Any]:
    """Calculate standard backtest performance metrics.

    Simulates long-only entries. Entry on buy signal, exit on sell signal.
    Applies slippage and commission.
    """
    equity = 1000.0  # Starting equity in USD
    position_size = 0.0
    entry_price = 0.0
    in_position = False

    equity_curve: list[dict] = [{"i": 0, "equity": equity}]
    trade_log: list[dict] = []
    returns: list[float] = []

    for i, (candle, sig) in enumerate(zip(candles, signals)):
        close = float(sig.get("close", candle.get("close", 0)))
        signal = int(sig.get("signal", 0))

        if not in_position and signal == 1:
            # Enter long with slippage + commission
            fill_price = close * (1 + _SLIPPAGE_PCT)
            commission = fill_price * _COMMISSION_PCT
            position_size = (equity - commission) / fill_price
            entry_price = fill_price
            in_position = True

        elif in_position and signal == -1:
            # Exit long with slippage + commission
            fill_price = close * (1 - _SLIPPAGE_PCT)
            commission = fill_price * _COMMISSION_PCT * position_size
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
                "bar": i,
            })

            equity = exit_equity
            position_size = 0.0
            entry_price = 0.0
            in_position = False

        # Mark-to-market equity for open position
        if in_position:
            mtm_equity = equity + (close - entry_price) * position_size
        else:
            mtm_equity = equity

        equity_curve.append({"i": i + 1, "equity": round(mtm_equity, 4)})

    # Close any open position at the last candle
    if in_position and candles:
        last_close = float(candles[-1].get("close", 0))
        fill_price = last_close * (1 - _SLIPPAGE_PCT)
        commission = fill_price * _COMMISSION_PCT * position_size
        gross_pnl = (fill_price - entry_price) * position_size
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
        sharpe = 0.0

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

    return {
        "total_return": round(total_return, 4),
        "sharpe_ratio": round(sharpe, 3),
        "max_drawdown": round(max_drawdown_pct, 3),
        "win_rate": round(win_rate, 2),
        "total_trades": total_trades,
        "profit_factor": round(profit_factor, 3),
        "equity_curve": equity_curve[::max(1, len(equity_curve) // 200)],  # Downsample for storage
        "trade_log": trade_log,
        "final_equity": round(equity, 4),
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
) -> dict[str, Any]:
    """Run a full backtest for a strategy.

    Args:
        strategy_code: Python code containing generate_signals(df) function.
        symbol: Trading pair symbol (e.g. 'BTCUSDT').
        timeframe: Candle interval (e.g. '1h', '4h').
        start_date: Backtest start datetime.
        end_date: Backtest end datetime.

    Returns:
        Dict with total_return, sharpe_ratio, max_drawdown, win_rate,
        total_trades, profit_factor, equity_curve, trade_log, execution_time_ms.

    Raises:
        TimeoutError: If execution exceeds 30 seconds.
        RuntimeError: If the strategy code crashes.
    """
    t_start = time.monotonic()

    candles = _generate_synthetic_ohlcv(symbol, timeframe, start_date, end_date)

    if not candles:
        raise ValueError("No candles generated for the given date range")

    signals = await _execute_strategy_in_subprocess(strategy_code, candles)

    metrics = _calculate_metrics(candles, signals)

    execution_time_ms = int((time.monotonic() - t_start) * 1000)
    metrics["execution_time_ms"] = execution_time_ms

    logger.info(
        "Backtest complete: symbol=%s tf=%s candles=%d trades=%d return=%.2f%% time=%dms",
        symbol, timeframe, len(candles),
        metrics["total_trades"], metrics["total_return"], execution_time_ms,
    )

    return metrics
