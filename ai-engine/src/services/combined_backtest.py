"""EW+SMC Combined Backtest Engine — real Binance data, real setup detection.

Uses scan_elliott_smc_setups() to detect Elliott Wave + Smart Money Concepts
confluence setups on historical candles, then simulates trades with 3-stage
exit (TP1 partial close → TP2 close → SL trailing).

CRITICAL: This engine uses REAL Binance data only. No synthetic fallback.
"""

from __future__ import annotations

import asyncio
import logging
import math
import time
from datetime import datetime, timezone
from typing import Any

from src.indicators.elliott_smc_setup import scan_elliott_smc_setups
from src.services.indicator_backtest import fetch_binance_ohlcv_strict

logger = logging.getLogger(__name__)

_SLIPPAGE_PCT = 0.0005
_COMMISSION_PCT = 0.001
_MAX_CONCURRENT = asyncio.Semaphore(2)


# ── Helpers ────────────────────────────────────────────────────────


def _compute_atr(candles: list[dict], period: int = 14) -> list[float]:
    """Compute ATR for position sizing fallback."""
    if len(candles) < period + 1:
        return [0.0] * len(candles)
    trs: list[float] = [candles[0]["high"] - candles[0]["low"]]
    for i in range(1, len(candles)):
        h, l, pc = candles[i]["high"], candles[i]["low"], candles[i - 1]["close"]
        trs.append(max(h - l, abs(h - pc), abs(l - pc)))
    atr = [0.0] * len(candles)
    if period > 0:
        atr[period - 1] = sum(trs[:period]) / period
        for i in range(period, len(candles)):
            atr[i] = (atr[i - 1] * (period - 1) + trs[i]) / period
    return atr


def _downsample_equity(curve: list[dict], target: int = 200) -> list[dict]:
    if len(curve) <= target:
        return curve
    step = max(1, len(curve) // target)
    sampled = curve[::step]
    if curve:
        min_pt = min(curve, key=lambda p: p["equity"])
        max_pt = max(curve, key=lambda p: p["equity"])
        seen = {p["i"] for p in sampled}
        for pt in (min_pt, max_pt):
            if pt["i"] not in seen:
                sampled.append(pt)
        sampled.sort(key=lambda p: p["i"])
    return sampled


# ── Core Simulation ───────────────────────────────────────────────


def simulate_ew_smc_trades(
    candles: list[dict],
    *,
    enabled_setups: list[str] | None = None,
    confluence_mode: str = "THRESHOLD",
    min_confluence: int = 2,
    min_confidence: float = 0.80,
    min_risk_reward: float = 2.0,
    entry_mode: str = "long_short",
    initial_capital: float = 10000.0,
    risk_per_trade_pct: float = 2.0,
    max_daily_trades: int = 10,
    scan_interval: int = 1,
) -> dict[str, Any]:
    """Simulate EW+SMC trades on historical candles.

    Returns metrics dict with equity_curve, trade_log, setup_breakdown, etc.
    """
    # Hard caps (invariants)
    risk_per_trade_pct = min(risk_per_trade_pct, 2.0)
    _MAX_EXPOSURE_PCT = 25.0

    n = len(candles)
    window_size = max(100, min(200, n))
    atr_values = _compute_atr(candles)

    equity = initial_capital
    equity_curve: list[dict] = [{"i": 0, "equity": equity}]
    trade_log: list[dict] = []
    returns: list[float] = []

    # Position state
    in_position = False
    pos_side: str | None = None
    pos_entry = 0.0
    pos_qty = 0.0
    pos_sl = 0.0
    pos_tp1 = 0.0
    pos_tp2 = 0.0
    pos_tp3 = 0.0
    pos_tp1_hit = False
    pos_remaining_pct = 1.0  # fraction of position still open
    pos_setup_info: dict = {}
    pos_entry_bar = 0
    pos_symbol_exposure = 0.0  # USDT exposure on current symbol

    # Daily trade counter
    daily_trades = 0
    current_day = ""

    # Per-setup stats
    setup_stats: dict[str, dict] = {}
    # Confidence calibration
    confidence_buckets: dict[str, dict] = {
        "0.55-0.65": {"trades": 0, "wins": 0},
        "0.65-0.75": {"trades": 0, "wins": 0},
        "0.75+": {"trades": 0, "wins": 0},
    }

    for i in range(1, n):
        close = candles[i]["close"]
        high = candles[i]["high"]
        low = candles[i]["low"]
        ts = candles[i].get("timestamp", "")

        # Reset daily counter at UTC midnight
        day = ts[:10] if len(ts) >= 10 else ""
        if day != current_day:
            daily_trades = 0
            current_day = day

        # ── Check SL/TP if in position ──────────────────────────
        if in_position:
            hit = None
            exit_price = 0.0

            if pos_side == "LONG":
                if low <= pos_sl:
                    hit = "sl"
                    exit_price = pos_sl
                elif high >= pos_tp1 and not pos_tp1_hit:
                    hit = "tp1"
                    exit_price = pos_tp1
                elif pos_tp1_hit and pos_tp2 > 0 and high >= pos_tp2:
                    hit = "tp2"
                    exit_price = pos_tp2
            elif pos_side == "SHORT":
                if high >= pos_sl:
                    hit = "sl"
                    exit_price = pos_sl
                elif low <= pos_tp1 and not pos_tp1_hit:
                    hit = "tp1"
                    exit_price = pos_tp1
                elif pos_tp1_hit and pos_tp2 > 0 and low <= pos_tp2:
                    hit = "tp2"
                    exit_price = pos_tp2

            if hit == "tp1":
                # Close 50%, move SL to breakeven
                close_pct = 0.50
                closed_qty = pos_qty * close_pct
                comm = abs(exit_price) * _COMMISSION_PCT * closed_qty
                if pos_side == "LONG":
                    pnl = (exit_price - pos_entry) * closed_qty - comm
                else:
                    pnl = (pos_entry - exit_price) * closed_qty - comm
                equity += pnl
                pos_remaining_pct -= close_pct
                pos_tp1_hit = True
                pos_sl = pos_entry  # breakeven

            elif hit == "tp2" or hit == "sl":
                # Close all remaining
                remaining_qty = pos_qty * pos_remaining_pct
                comm = abs(exit_price) * _COMMISSION_PCT * remaining_qty
                if pos_side == "LONG":
                    pnl = (exit_price - pos_entry) * remaining_qty - comm
                else:
                    pnl = (pos_entry - exit_price) * remaining_qty - comm
                equity += pnl

                # Also account for TP1 pnl if it was hit
                total_pnl = pnl
                if pos_tp1_hit:
                    tp1_qty = pos_qty * 0.50
                    tp1_comm = abs(pos_tp1) * _COMMISSION_PCT * tp1_qty
                    if pos_side == "LONG":
                        total_pnl += (pos_tp1 - pos_entry) * tp1_qty - tp1_comm
                    else:
                        total_pnl += (pos_entry - pos_tp1) * tp1_qty - tp1_comm

                pnl_pct = total_pnl / (pos_entry * pos_qty) * 100 if pos_entry * pos_qty > 0 else 0
                returns.append(total_pnl / initial_capital)
                is_win = total_pnl > 0

                trade_entry = {
                    "date": ts,
                    "entry_date": candles[pos_entry_bar].get("timestamp", ""),
                    "symbol": candles[i].get("symbol", ""),
                    "side": pos_side,
                    "setup_type": pos_setup_info.get("setup_type", ""),
                    "setup_confidence": pos_setup_info.get("confidence", 0),
                    "setup_score": pos_setup_info.get("score", 0),
                    "entry": round(pos_entry, 8),
                    "exit": round(exit_price, 8),
                    "sl": round(pos_setup_info.get("stop_loss", pos_sl), 8),
                    "tp1": round(pos_tp1, 8),
                    "tp2": round(pos_tp2, 8),
                    "pnl": round(total_pnl, 4),
                    "pnl_pct": round(pnl_pct, 4),
                    "win": is_win,
                    "exit_reason": hit,
                    "duration_bars": i - pos_entry_bar,
                    "confirming_indicators": pos_setup_info.get("confirming_indicators", []),
                }
                trade_log.append(trade_entry)

                # Update setup stats
                st = pos_setup_info.get("setup_type", "unknown")
                if st not in setup_stats:
                    setup_stats[st] = {"trades": 0, "wins": 0, "total_pnl": 0.0}
                setup_stats[st]["trades"] += 1
                if is_win:
                    setup_stats[st]["wins"] += 1
                setup_stats[st]["total_pnl"] += total_pnl

                # Confidence calibration
                conf = pos_setup_info.get("confidence", 0)
                if conf >= 0.75:
                    bucket = "0.75+"
                elif conf >= 0.65:
                    bucket = "0.65-0.75"
                else:
                    bucket = "0.55-0.65"
                confidence_buckets[bucket]["trades"] += 1
                if is_win:
                    confidence_buckets[bucket]["wins"] += 1

                # Reset position
                in_position = False
                pos_side = None
                pos_symbol_exposure = 0.0

        # ── Scan for new setup ──────────────────────────────────
        if not in_position and i % scan_interval == 0 and daily_trades < max_daily_trades:
            window_start = max(0, i - window_size + 1)
            window = candles[window_start:i + 1]

            if len(window) >= 60:
                setups = scan_elliott_smc_setups(
                    window,
                    min_confidence=min_confidence,
                    min_rr=min_risk_reward,
                    enabled_setups=enabled_setups,
                    confluence_mode=confluence_mode,
                    min_confluence=min_confluence,
                )

                if setups:
                    best = max(setups, key=lambda s: s.get("score", 0))

                    # Entry mode filter
                    direction = best.get("direction", "")
                    if entry_mode == "long_only" and direction == "SHORT":
                        setups = []
                    elif entry_mode == "short_only" and direction == "LONG":
                        setups = []

                if setups:
                    best = max(setups, key=lambda s: s.get("score", 0))
                    direction = best.get("direction", "LONG")

                    # Entry at next bar's open with slippage (look-ahead bias prevention)
                    if i + 1 < n:
                        next_open = candles[i + 1]["open"]
                    else:
                        next_open = close
                    fill_price = next_open * (1 + _SLIPPAGE_PCT) if direction == "LONG" else next_open * (1 - _SLIPPAGE_PCT)

                    if fill_price <= 0:
                        equity_curve.append({"i": i, "equity": round(equity, 4)})
                        continue

                    # Position sizing: 2% risk
                    sl_price = best.get("stop_loss", 0)
                    if sl_price <= 0:
                        equity_curve.append({"i": i, "equity": round(equity, 4)})
                        continue

                    sl_distance = abs(fill_price - sl_price)
                    if sl_distance < fill_price * 0.001:
                        equity_curve.append({"i": i, "equity": round(equity, 4)})
                        continue

                    risk_amount = equity * (risk_per_trade_pct / 100.0)
                    pos_size = risk_amount / sl_distance

                    # Cap at 25% exposure
                    max_size = (equity * _MAX_EXPOSURE_PCT / 100.0) / fill_price
                    pos_size = min(pos_size, max_size)

                    if pos_size * fill_price < 10:
                        equity_curve.append({"i": i, "equity": round(equity, 4)})
                        continue

                    # Open position
                    in_position = True
                    pos_side = direction
                    pos_entry = fill_price
                    pos_qty = pos_size
                    pos_sl = sl_price
                    pos_tp1 = best.get("take_profit_1", 0)
                    pos_tp2 = best.get("take_profit_2", 0)
                    pos_tp3 = best.get("take_profit_3", 0)
                    pos_tp1_hit = False
                    pos_remaining_pct = 1.0
                    pos_setup_info = best
                    pos_entry_bar = i + 1 if i + 1 < n else i
                    pos_symbol_exposure = pos_size * fill_price
                    daily_trades += 1

        # Mark-to-market equity
        if in_position:
            remaining_qty = pos_qty * pos_remaining_pct
            if pos_side == "LONG":
                mtm = equity + (close - pos_entry) * remaining_qty
            else:
                mtm = equity + (pos_entry - close) * remaining_qty
        else:
            mtm = equity
        equity_curve.append({"i": i, "equity": round(mtm, 4)})

    # Force close open position at last candle
    if in_position and candles:
        last_close = candles[-1]["close"]
        remaining_qty = pos_qty * pos_remaining_pct
        if pos_side == "LONG":
            fill = last_close * (1 - _SLIPPAGE_PCT)
            pnl = (fill - pos_entry) * remaining_qty
        else:
            fill = last_close * (1 + _SLIPPAGE_PCT)
            pnl = (pos_entry - fill) * remaining_qty
        comm = abs(fill) * _COMMISSION_PCT * remaining_qty
        pnl -= comm
        equity += pnl
        returns.append(pnl / initial_capital)
        trade_log.append({
            "date": candles[-1].get("timestamp", ""),
            "side": pos_side,
            "setup_type": pos_setup_info.get("setup_type", ""),
            "entry": round(pos_entry, 8),
            "exit": round(fill, 8),
            "pnl": round(pnl, 4),
            "pnl_pct": round(pnl / (pos_entry * pos_qty) * 100 if pos_entry * pos_qty > 0 else 0, 4),
            "win": pnl > 0,
            "exit_reason": "forced_close",
            "duration_bars": len(candles) - 1 - pos_entry_bar,
        })

    # ── Compute metrics ─────────────────────────────────────────
    total_trades = len(trade_log)
    wins = sum(1 for t in trade_log if t.get("win"))
    win_rate = (wins / total_trades * 100) if total_trades > 0 else 0.0
    total_return = ((equity - initial_capital) / initial_capital) * 100

    # Sharpe
    if len(returns) > 1:
        mean_r = sum(returns) / len(returns)
        var = sum((r - mean_r) ** 2 for r in returns) / (len(returns) - 1)
        std_r = math.sqrt(var) if var > 0 else 0.001
        sharpe = (mean_r / std_r) * math.sqrt(252)
    else:
        mean_r = returns[0] if returns else 0.0
        sharpe = 0.0

    # Sortino — canonical downside deviation vs target=0
    if returns:
        _ds_sq = sum(min(r, 0.0) ** 2 for r in returns) / len(returns)
        _ds = math.sqrt(_ds_sq) if _ds_sq > 0 else 0.0
        sortino = (mean_r / _ds * math.sqrt(252)) if _ds > 0 else 0.0
    else:
        sortino = 0.0

    # Max drawdown
    max_dd = 0.0
    peak = initial_capital
    for p in equity_curve:
        eq = p["equity"]
        if eq > peak:
            peak = eq
        dd = (peak - eq) / peak if peak > 0 else 0.0
        if dd > max_dd:
            max_dd = dd

    # Profit factor
    gross_profit = sum(t["pnl"] for t in trade_log if t.get("pnl", 0) > 0)
    gross_loss = abs(sum(t["pnl"] for t in trade_log if t.get("pnl", 0) < 0))
    pf = (gross_profit / gross_loss) if gross_loss > 0 else (999.0 if gross_profit > 0 else 0.0)

    # Setup breakdown
    setup_breakdown = {}
    for st, data in setup_stats.items():
        wr = (data["wins"] / data["trades"] * 100) if data["trades"] > 0 else 0.0
        avg_pnl = data["total_pnl"] / data["trades"] if data["trades"] > 0 else 0.0
        st_profit = sum(t["pnl"] for t in trade_log if t.get("setup_type") == st and t["pnl"] > 0)
        st_loss = abs(sum(t["pnl"] for t in trade_log if t.get("setup_type") == st and t["pnl"] < 0))
        st_pf = (st_profit / st_loss) if st_loss > 0 else (999.0 if st_profit > 0 else 0.0)
        setup_breakdown[st] = {
            "trades": data["trades"],
            "win_rate": round(wr, 1),
            "avg_pnl": round(avg_pnl, 2),
            "profit_factor": round(min(st_pf, 999.0), 2),
        }

    # Confidence calibration
    conf_cal = {}
    for bucket, data in confidence_buckets.items():
        if data["trades"] > 0:
            conf_cal[bucket] = {
                "trades": data["trades"],
                "actual_win_rate": round(data["wins"] / data["trades"] * 100, 1),
            }

    max_drawdown_pct = round(max_dd * 100, 3)
    _sharpe = round(sharpe, 3)
    _pf = round(min(pf, 999.0), 3)
    _win_rate = round(win_rate, 2)

    # Monthly returns (chunked equity curve into 12 periods)
    monthly_returns: list[dict] = []
    try:
        if len(equity_curve) > 30:
            step = max(1, len(equity_curve) // 12)
            for m in range(0, len(equity_curve) - step, step):
                s_eq = equity_curve[m]["equity"]
                e_eq = equity_curve[min(m + step, len(equity_curve) - 1)]["equity"]
                if s_eq > 0:
                    monthly_returns.append({
                        "period": m // step + 1,
                        "return_pct": round(((e_eq - s_eq) / s_eq) * 100, 2),
                    })
    except Exception:
        pass

    # Grade + verdict
    _score = 0
    if total_trades >= 5:
        if _sharpe >= 2.0:          _score += 3
        elif _sharpe >= 1.5:        _score += 2
        elif _sharpe >= 1.0:        _score += 1
        if _pf >= 2.0:              _score += 3
        elif _pf >= 1.5:            _score += 2
        elif _pf >= 1.0:            _score += 1
        if max_drawdown_pct <= 10:  _score += 2
        elif max_drawdown_pct <= 20: _score += 1
        if _win_rate >= 60:         _score += 2
        elif _win_rate >= 50:       _score += 1
    if _score >= 8:   grade, verdict = "A", "DEPLOY"
    elif _score >= 6: grade, verdict = "B", "PAPER_TRADE"
    elif _score >= 4: grade, verdict = "C", "OPTIMIZE"
    elif _score >= 2: grade, verdict = "D", "OPTIMIZE"
    else:             grade, verdict = "F", "REJECT"

    return {
        "initial_capital": initial_capital,
        "final_equity": round(equity, 4),
        "total_return": round(total_return, 4),
        "total_trades": total_trades,
        "win_rate": _win_rate,
        "profit_factor": _pf,
        "sharpe_ratio": _sharpe,
        "sortino_ratio": round(sortino, 3),
        "max_drawdown": max_drawdown_pct,
        "setup_breakdown": setup_breakdown,
        "confidence_calibration": conf_cal,
        "monthly_returns": monthly_returns,
        "equity_curve": _downsample_equity(equity_curve, 200),
        "trade_log": trade_log[:500],
        "statistically_low_sample": total_trades < 20,
        "grade": grade,
        "verdict": verdict,
    }


# ── Public API ────────────────────────────────────────────────────


async def run_ew_smc_backtest(
    symbol: str,
    timeframe: str,
    start_date: datetime,
    end_date: datetime,
    *,
    initial_capital: float = 10000.0,
    risk_per_trade_pct: float = 2.0,
    enabled_setups: list[str] | None = None,
    confluence_mode: str = "THRESHOLD",
    min_confluence: int = 2,
    min_confidence: float = 0.80,
    min_risk_reward: float = 2.0,
    max_daily_trades: int = 10,
    entry_mode: str = "long_short",
) -> dict[str, Any]:
    """Run EW+SMC backtest with real Binance data.

    Raises RuntimeError if Binance data cannot be fetched.
    """
    t_start = time.monotonic()

    # Fetch real Binance OHLCV (no synthetic)
    candles = await fetch_binance_ohlcv_strict(symbol, timeframe, start_date, end_date)

    if len(candles) > 5000:
        raise ValueError(f"Too many candles ({len(candles)}). Max 5000. Use a longer timeframe or shorter period.")

    # Scan interval: every bar for >= 1h, every 5 for < 1h
    tf_minutes = {"1m": 1, "3m": 3, "5m": 5, "15m": 15, "30m": 30}
    scan_interval = 5 if timeframe in tf_minutes else 1

    # Run simulation in thread pool to avoid blocking event loop
    async with _MAX_CONCURRENT:
        metrics = await asyncio.to_thread(
            simulate_ew_smc_trades,
            candles,
            enabled_setups=enabled_setups,
            confluence_mode=confluence_mode,
            min_confluence=min_confluence,
            min_confidence=min_confidence,
            min_risk_reward=min_risk_reward,
            entry_mode=entry_mode,
            initial_capital=initial_capital,
            risk_per_trade_pct=risk_per_trade_pct,
            max_daily_trades=max_daily_trades,
            scan_interval=scan_interval,
        )

    exec_ms = int((time.monotonic() - t_start) * 1000)

    # Set symbol in trade log
    for t in metrics.get("trade_log", []):
        t["symbol"] = symbol.upper()

    return {
        "symbol": symbol.upper(),
        "timeframe": timeframe,
        "period": f"{start_date.date()} → {end_date.date()}",
        "data_source": "binance_real",
        "candle_count": len(candles),
        **metrics,
        "execution_time_ms": exec_ms,
    }
