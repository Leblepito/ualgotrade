"""Indicator-based backtest engine with real Binance OHLCV data.

Fetches historical candles from Binance, applies user-selected indicators
(RSI, MACD, Bollinger Bands), generates confluence-based signals, and
simulates trades with slippage + commission.

CRITICAL: This engine ONLY uses real Binance data. Synthetic fallback is DISABLED.
"""

import asyncio
import logging
import math
import time
from datetime import datetime, timezone
from typing import Any

import httpx
import numpy as np

from src.indicators.rsi import compute_rsi
from src.indicators.macd import compute_macd
from src.indicators.bollinger import compute_bollinger

logger = logging.getLogger(__name__)

_SLIPPAGE_PCT = 0.0005
_COMMISSION_PCT = 0.001

# Ordered so geo-unrestricted mirrors come first — Railway/other restricted
# regions get 451 on api.binance.com but not on data-api.binance.vision.
_BINANCE_KLINE_MIRRORS = [
    "https://data-api.binance.vision/api/v3/klines",
    "https://api1.binance.com/api/v3/klines",
    "https://api2.binance.com/api/v3/klines",
    "https://api3.binance.com/api/v3/klines",
    "https://api4.binance.com/api/v3/klines",
    "https://api.binance.com/api/v3/klines",
]


async def fetch_binance_ohlcv_strict(
    symbol: str,
    timeframe: str,
    start_date: datetime,
    end_date: datetime,
) -> list[dict]:
    """Fetch OHLCV from Binance. Raises on failure — NO synthetic fallback.

    Returns list of dicts with: timestamp, open, high, low, close, volume

    Cycles through multiple Binance mirror URLs on 451 (geo-block) or
    connection errors. Raises RuntimeError if every mirror fails.
    """
    valid_tf = {"1m", "3m", "5m", "15m", "30m", "1h", "2h", "4h", "6h", "8h", "12h", "1d", "3d", "1w"}
    if timeframe not in valid_tf:
        raise ValueError(f"Invalid timeframe '{timeframe}'. Valid: {sorted(valid_tf)}")

    start_ms = int(start_date.timestamp() * 1000)
    end_ms = int(end_date.timestamp() * 1000)
    all_candles: list[dict] = []
    current_start = start_ms

    async with httpx.AsyncClient(timeout=15.0) as client:
        while current_start < end_ms:
            params = {
                "symbol": symbol.upper(),
                "interval": timeframe,
                "startTime": current_start,
                "endTime": end_ms,
                "limit": 1000,
            }
            klines = None
            last_error = ""
            for url in _BINANCE_KLINE_MIRRORS:
                try:
                    resp = await client.get(url, params=params)
                except (httpx.ConnectError, httpx.TimeoutException) as exc:
                    last_error = f"connect: {exc}"
                    continue
                if resp.status_code == 451:
                    last_error = f"{url}: 451 geo-blocked"
                    continue
                if resp.status_code != 200:
                    last_error = f"{url}: {resp.status_code} {resp.text[:100]}"
                    continue
                klines = resp.json()
                break

            if klines is None:
                raise RuntimeError(
                    f"All Binance mirrors failed for {symbol}/{timeframe} "
                    f"(last: {last_error}) — includes 451 fallback attempts"
                )

            if not klines:
                break

            for k in klines:
                all_candles.append({
                    "timestamp": datetime.fromtimestamp(k[0] / 1000, tz=timezone.utc).isoformat(),
                    "open": float(k[1]),
                    "high": float(k[2]),
                    "low": float(k[3]),
                    "close": float(k[4]),
                    "volume": float(k[5]),
                })

            current_start = int(klines[-1][0]) + 1
            if len(klines) < 1000:
                break

    if not all_candles:
        raise RuntimeError(f"No candle data returned from Binance for {symbol} {timeframe}")

    logger.info("Fetched %d real candles from Binance for %s %s", len(all_candles), symbol, timeframe)
    return all_candles


def _downsample_with_extremes(curve: list[dict], target: int = 200) -> list[dict]:
    """Downsample equity curve preserving peak and trough for drawdown accuracy."""
    if len(curve) <= target:
        return curve
    step = max(1, len(curve) // target)
    sampled = curve[::step]
    # Ensure min/max equity points are included
    if curve:
        min_pt = min(curve, key=lambda p: p["equity"])
        max_pt = max(curve, key=lambda p: p["equity"])
        sampled_indices = {p["i"] for p in sampled}
        for pt in (min_pt, max_pt):
            if pt["i"] not in sampled_indices:
                sampled.append(pt)
        sampled.sort(key=lambda p: p["i"])
    return sampled


def _compute_atr(candles: list[dict], period: int = 14) -> list[float]:
    """Compute ATR from OHLC candles."""
    if len(candles) < period + 1:
        return [0.0] * len(candles)

    trs: list[float] = [candles[0]["high"] - candles[0]["low"]]
    for i in range(1, len(candles)):
        h = candles[i]["high"]
        l = candles[i]["low"]
        pc = candles[i - 1]["close"]
        tr = max(h - l, abs(h - pc), abs(l - pc))
        trs.append(tr)

    # Wilder smoothing (standard: initial = SMA of first `period` TRs,
    # then ATR[i] = (ATR[i-1] * (period-1) + TR[i]) / period)
    atr_values = [0.0] * len(candles)
    if period > 0:
        atr_values[period - 1] = sum(trs[:period]) / period
        for i in range(period, len(candles)):
            atr_values[i] = (atr_values[i - 1] * (period - 1) + trs[i]) / period

    return atr_values


def generate_indicator_signals(
    candles: list[dict],
    indicators: dict,
    confluence_mode: str = "AND",
    min_confluence: int = 2,
    entry_mode: str = "long_short",
) -> list[dict]:
    """Apply indicators to candles and generate trading signals.

    Args:
        candles: OHLCV dicts
        indicators: config dict with rsi, macd, bollinger settings
        confluence_mode: "AND" (all agree) or "OR" (any triggers)
        min_confluence: minimum number of indicators agreeing
        entry_mode: "long_short", "long_only", "short_only"

    Returns:
        list of signal dicts with: close, signal (1/-1/0), signal_strength,
        indicator_detail (per-bar indicator values)
    """
    # Validate indicator parameters
    rsi_cfg = indicators.get("rsi", {})
    macd_cfg = indicators.get("macd", {})
    bb_cfg = indicators.get("bollinger", {})

    if rsi_cfg.get("enabled"):
        p = rsi_cfg.get("period", 14)
        if not isinstance(p, (int, float)) or p < 2:
            raise ValueError(f"RSI period must be >= 2, got {p}")
        ob = rsi_cfg.get("overbought", 70)
        os_ = rsi_cfg.get("oversold", 30)
        if os_ >= ob:
            raise ValueError(f"RSI oversold ({os_}) must be < overbought ({ob})")

    if macd_cfg.get("enabled"):
        fast = macd_cfg.get("fast", 12)
        slow = macd_cfg.get("slow", 26)
        if fast >= slow:
            raise ValueError(f"MACD fast ({fast}) must be < slow ({slow})")
        sig = macd_cfg.get("signal", 9)
        if sig < 1:
            raise ValueError(f"MACD signal period must be >= 1, got {sig}")

    if bb_cfg.get("enabled"):
        std = bb_cfg.get("std_dev", 2.0)
        if std <= 0:
            raise ValueError(f"Bollinger std_dev must be > 0, got {std}")
        bp = bb_cfg.get("period", 20)
        if bp < 2:
            raise ValueError(f"Bollinger period must be >= 2, got {bp}")

    closes = np.array([c["close"] for c in candles], dtype=float)
    n = len(candles)

    # ── Vectorized RSI series (O(n) instead of O(n²)) ──────────────
    rsi_series: list[float | None] = [None] * n
    if rsi_cfg.get("enabled", False):
        period = rsi_cfg.get("period", 14)
        if n > period:
            deltas = np.diff(closes, prepend=closes[0])
            gains = np.where(deltas > 0, deltas, 0.0)
            losses = np.where(deltas < 0, -deltas, 0.0)
            avg_gain = np.zeros(n)
            avg_loss = np.zeros(n)
            if period > 0:
                avg_gain[period] = gains[1:period + 1].mean()
                avg_loss[period] = losses[1:period + 1].mean()
                for i in range(period + 1, n):
                    avg_gain[i] = (avg_gain[i - 1] * (period - 1) + gains[i]) / period
                    avg_loss[i] = (avg_loss[i - 1] * (period - 1) + losses[i]) / period
            _safe_loss = np.maximum(avg_loss, 1e-10)
            _rsi_arr = 100.0 - 100.0 / (1.0 + avg_gain / _safe_loss)
            for i in range(period + 1, n):
                rsi_series[i] = float(_rsi_arr[i])

    # ── Vectorized MACD series (O(n)) ──────────────────────────────
    macd_histograms: list[float | None] = [None] * n
    macd_crossovers: list[str] = ["none"] * n
    if macd_cfg.get("enabled", False):
        fast = macd_cfg.get("fast", 12)
        slow = macd_cfg.get("slow", 26)
        sig = macd_cfg.get("signal", 9)
        min_bars = slow + sig

        def _ema(arr: np.ndarray, span: int) -> np.ndarray:
            alpha = 2.0 / (span + 1)
            out = np.zeros_like(arr)
            out[0] = arr[0]
            for j in range(1, len(arr)):
                out[j] = alpha * arr[j] + (1 - alpha) * out[j - 1]
            return out

        ema_fast = _ema(closes, fast)
        ema_slow = _ema(closes, slow)
        macd_line = ema_fast - ema_slow
        signal_line = _ema(macd_line, sig)
        histogram = macd_line - signal_line

        for i in range(min_bars, n):
            macd_histograms[i] = float(histogram[i])
            # Crossover detection
            if i > 0:
                prev_h = histogram[i - 1]
                curr_h = histogram[i]
                if prev_h <= 0 < curr_h:
                    macd_crossovers[i] = "bullish_cross"
                elif prev_h >= 0 > curr_h:
                    macd_crossovers[i] = "bearish_cross"

    # ── Vectorized Bollinger %B series (O(n)) ─────────────────────
    bb_pct_b: list[float | None] = [None] * n
    if bb_cfg.get("enabled", False):
        bb_period = bb_cfg.get("period", 20)
        bb_std = bb_cfg.get("std_dev", 2.0)
        for i in range(bb_period - 1, n):
            window = closes[i - bb_period + 1:i + 1]
            sma = window.mean()
            std_val = window.std(ddof=0)
            if std_val > 0:
                upper = sma + bb_std * std_val
                lower = sma - bb_std * std_val
                bb_pct_b[i] = float((closes[i] - lower) / (upper - lower))
            else:
                bb_pct_b[i] = 0.5

    # Generate signals per bar
    overbought = rsi_cfg.get("overbought", 70)
    oversold = rsi_cfg.get("oversold", 30)

    signals: list[dict] = []

    for i in range(n):
        bull_votes = 0
        bear_votes = 0
        active_count = 0
        detail: dict[str, Any] = {}

        # RSI signal
        if rsi_cfg.get("enabled") and rsi_series[i] is not None:
            active_count += 1
            rsi_val = rsi_series[i]
            detail["rsi"] = round(rsi_val, 2)
            if rsi_val < oversold:
                bull_votes += 1
                detail["rsi_signal"] = "oversold"
            elif rsi_val > overbought:
                bear_votes += 1
                detail["rsi_signal"] = "overbought"
            else:
                detail["rsi_signal"] = "neutral"

        # MACD signal
        if macd_cfg.get("enabled") and macd_histograms[i] is not None:
            active_count += 1
            hist = macd_histograms[i]
            cross = macd_crossovers[i]
            detail["macd_histogram"] = round(hist, 6)
            detail["macd_crossover"] = cross
            if cross == "bullish_cross" or hist > 0:
                bull_votes += 1
                detail["macd_signal"] = "bullish"
            elif cross == "bearish_cross" or hist < 0:
                bear_votes += 1
                detail["macd_signal"] = "bearish"
            else:
                detail["macd_signal"] = "neutral"

        # Bollinger signal
        if bb_cfg.get("enabled") and bb_pct_b[i] is not None:
            active_count += 1
            pct_b = bb_pct_b[i]
            detail["bb_pct_b"] = round(pct_b, 4)
            if pct_b < 0.0:
                bull_votes += 1
                detail["bb_signal"] = "lower_band_touch"
            elif pct_b > 1.0:
                bear_votes += 1
                detail["bb_signal"] = "upper_band_touch"
            else:
                detail["bb_signal"] = "neutral"

        # Determine signal based on confluence
        signal = 0
        strength = 0.0

        if active_count > 0:
            if confluence_mode == "AND":
                if bull_votes == active_count and bull_votes >= min_confluence:
                    signal = 1
                    strength = bull_votes / active_count
                elif bear_votes == active_count and bear_votes >= min_confluence:
                    signal = -1
                    strength = bear_votes / active_count
            else:  # OR mode
                if bull_votes >= min_confluence:
                    signal = 1
                    strength = bull_votes / active_count
                elif bear_votes >= min_confluence:
                    signal = -1
                    strength = bear_votes / active_count

        # Apply entry mode filter
        if entry_mode == "long_only" and signal == -1:
            signal = 0
        elif entry_mode == "short_only" and signal == 1:
            signal = 0

        signals.append({
            "close": candles[i]["close"],
            "signal": signal,
            "signal_strength": round(strength, 4),
            "indicator_detail": detail,
            "timestamp": candles[i].get("timestamp", ""),
        })

    return signals


def calculate_indicator_metrics(
    candles: list[dict],
    signals: list[dict],
    initial_capital: float = 10000.0,
    slippage_pct: float = _SLIPPAGE_PCT,
    commission_pct: float = _COMMISSION_PCT,
    sl_atr_mult: float = 1.5,
    tp_atr_mult: float = 2.5,
) -> dict[str, Any]:
    """Calculate backtest metrics with ATR-based SL/TP and full trade log.

    Unlike _calculate_metrics in backtest_engine.py, this version:
    - Uses configurable initial_capital
    - Computes ATR-based SL/TP per trade
    - Enriches trade log with timestamp, duration, indicator details
    - Calculates avg_win_loss_ratio
    - Computes per-indicator signal stats
    """
    equity = initial_capital
    position_size = 0.0
    entry_price = 0.0
    in_position = False
    position_side: str | None = None
    entry_bar = 0
    entry_sl = 0.0
    entry_tp = 0.0

    # ATR for SL/TP
    atr_values = _compute_atr(candles)

    equity_curve: list[dict] = [{"i": 0, "equity": equity}]
    trade_log: list[dict] = []
    returns: list[float] = []

    # Per-indicator stats
    indicator_signals: dict[str, dict] = {}  # indicator -> {"total": 0, "wins": 0}

    for i, (candle, sig) in enumerate(zip(candles, signals)):
        close = float(candle["close"])
        signal = int(sig.get("signal", 0))
        detail = sig.get("indicator_detail", {})
        atr = atr_values[i] if i < len(atr_values) else close * 0.02

        # Check SL/TP if in position
        if in_position:
            hit_sl = False
            hit_tp = False
            if position_side == "LONG":
                if close <= entry_sl:
                    hit_sl = True
                elif close >= entry_tp:
                    hit_tp = True
            elif position_side == "SHORT":
                if close >= entry_sl:
                    hit_sl = True
                elif close <= entry_tp:
                    hit_tp = True

            if hit_sl or hit_tp:
                exit_price = entry_sl if hit_sl else entry_tp
                comm = abs(exit_price) * commission_pct * position_size
                if position_side == "LONG":
                    gross_pnl = (exit_price - entry_price) * position_size
                else:
                    gross_pnl = (entry_price - exit_price) * position_size
                net_pnl = gross_pnl - comm

                exit_equity = equity + net_pnl
                pnl_pct = net_pnl / equity if equity > 0 else 0.0
                returns.append(pnl_pct)

                entry_ts = candles[entry_bar].get("timestamp", "")
                exit_ts = candle.get("timestamp", "")

                trade_entry = {
                    "date": exit_ts,
                    "entry_date": entry_ts,
                    "symbol": "",  # Set by caller
                    "side": position_side,
                    "entry": round(entry_price, 8),
                    "exit": round(exit_price, 8),
                    "sl": round(entry_sl, 8),
                    "tp": round(entry_tp, 8),
                    "pnl": round(net_pnl, 4),
                    "pnl_pct": round(pnl_pct * 100, 4),
                    "win": net_pnl > 0,
                    "exit_reason": "sl" if hit_sl else "tp",
                    "duration_bars": i - entry_bar,
                    "indicators": {k: v for k, v in sig.get("indicator_detail", {}).items() if "signal" not in k},
                }
                trade_log.append(trade_entry)

                # Track per-indicator stats
                for ind_name in ["rsi", "macd", "bb"]:
                    sig_key = f"{ind_name}_signal"
                    if sig_key in detail or ind_name in detail:
                        if ind_name not in indicator_signals:
                            indicator_signals[ind_name] = {"signals": 0, "wins": 0}
                        indicator_signals[ind_name]["signals"] += 1
                        if net_pnl > 0:
                            indicator_signals[ind_name]["wins"] += 1

                equity = exit_equity
                position_size = 0.0
                entry_price = 0.0
                in_position = False
                position_side = None

        # Enter position on signal
        if not in_position and signal != 0 and close > 0 and atr > 0:
            sl_distance = atr * sl_atr_mult
            # Guard: skip if ATR too small (< 0.1% of price) to avoid degenerate sizing
            if sl_distance < close * 0.001:
                logger.debug("ATR_SKIP bar=%d close=%.2f atr=%.6f sl_dist=%.6f — too small", i, close, atr, sl_distance)
            else:
                fill_price = close * (1 + slippage_pct) if signal == 1 else close * (1 - slippage_pct)
                if fill_price > 0:
                    # Position sizing: risk-based (2% of equity per trade)
                    risk_amount = equity * 0.02
                    position_size = risk_amount / sl_distance

                    # Cap at 25% of equity
                    max_size = (equity * 0.25) / fill_price
                    position_size = min(position_size, max_size)

                    entry_price = fill_price
                    in_position = True
                    entry_bar = i

                    if signal == 1:
                        position_side = "LONG"
                        entry_sl = fill_price - sl_distance
                        entry_tp = fill_price + atr * tp_atr_mult
                    else:
                        position_side = "SHORT"
                        entry_sl = fill_price + sl_distance
                        entry_tp = fill_price - atr * tp_atr_mult

        # Mark-to-market
        if in_position and position_side == "LONG":
            mtm = equity + (close - entry_price) * position_size
        elif in_position and position_side == "SHORT":
            mtm = equity + (entry_price - close) * position_size
        else:
            mtm = equity

        equity_curve.append({"i": i + 1, "equity": round(mtm, 4)})

    # Force close open position
    if in_position and candles:
        last_close = float(candles[-1]["close"])
        if position_side == "LONG":
            fill = last_close * (1 - slippage_pct)
            gross = (fill - entry_price) * position_size
        else:
            fill = last_close * (1 + slippage_pct)
            gross = (entry_price - fill) * position_size
        comm = abs(fill) * commission_pct * position_size
        net = gross - comm
        pnl_pct = net / equity if equity > 0 else 0.0
        returns.append(pnl_pct)
        equity += net
        trade_log.append({
            "date": candles[-1].get("timestamp", ""),
            "side": position_side,
            "entry": round(entry_price, 8),
            "exit": round(fill, 8),
            "pnl": round(net, 4),
            "pnl_pct": round(pnl_pct * 100, 4),
            "win": net > 0,
            "exit_reason": "forced_close",
            "duration_bars": len(candles) - 1 - entry_bar,
        })

    # Compute metrics
    total_trades = len(trade_log)
    wins = sum(1 for t in trade_log if t.get("win"))
    win_rate = (wins / total_trades * 100) if total_trades > 0 else 0.0
    total_return = ((equity - initial_capital) / initial_capital) * 100

    # Sharpe
    if len(returns) > 1:
        import statistics
        mean_r = statistics.mean(returns)
        std_r = statistics.stdev(returns)
        sharpe = (mean_r / std_r * math.sqrt(252)) if std_r > 0 else 0.0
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

    # Avg win/loss ratio
    avg_win = (gross_profit / wins) if wins > 0 else 0.0
    losses_count = total_trades - wins
    avg_loss = (gross_loss / losses_count) if losses_count > 0 else 0.0
    avg_wl_ratio = (avg_win / avg_loss) if avg_loss > 0 else (999.0 if avg_win > 0 else 0.0)

    # Indicator stats
    ind_stats = {}
    for ind, data in indicator_signals.items():
        ind_stats[ind] = {
            "signals": data["signals"],
            "win_rate": round(data["wins"] / data["signals"] * 100, 1) if data["signals"] > 0 else 0.0,
        }

    max_drawdown_pct = round(max_dd * 100, 3)

    # Monthly returns (chunked equity curve into 12 equal periods)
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
    _sharpe = round(sharpe, 3)
    _pf = round(min(pf, 999.0), 3)
    _score = 0
    if total_trades >= 5:
        if _sharpe >= 2.0:       _score += 3
        elif _sharpe >= 1.5:     _score += 2
        elif _sharpe >= 1.0:     _score += 1
        if _pf >= 2.0:           _score += 3
        elif _pf >= 1.5:         _score += 2
        elif _pf >= 1.0:         _score += 1
        if max_drawdown_pct <= 10:  _score += 2
        elif max_drawdown_pct <= 20: _score += 1
        if win_rate >= 60:       _score += 2
        elif win_rate >= 50:     _score += 1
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
        "win_rate": round(win_rate, 2),
        "profit_factor": _pf,
        "sharpe_ratio": _sharpe,
        "sortino_ratio": round(sortino, 3),
        "max_drawdown": max_drawdown_pct,
        "avg_win_loss_ratio": round(min(avg_wl_ratio, 999.0), 2),
        "monthly_returns": monthly_returns,
        "equity_curve": _downsample_with_extremes(equity_curve, 200),
        "trade_log": trade_log[:500],
        "indicator_stats": ind_stats,
        "grade": grade,
        "verdict": verdict,
    }


async def run_indicator_backtest(
    symbol: str,
    timeframe: str,
    start_date: datetime,
    end_date: datetime,
    indicators: dict,
    initial_capital: float = 10000.0,
    risk_per_trade_pct: float = 2.0,
    confluence_mode: str = "AND",
    min_confluence: int = 2,
    entry_mode: str = "long_short",
    sl_atr_multiplier: float = 1.5,
    tp_atr_multiplier: float = 2.5,
) -> dict[str, Any]:
    """Run indicator-based backtest with real Binance data.

    Raises RuntimeError if Binance data cannot be fetched.
    """
    t_start = time.monotonic()

    # 1. Fetch REAL Binance OHLCV (no synthetic)
    candles = await fetch_binance_ohlcv_strict(symbol, timeframe, start_date, end_date)

    # 2. Generate indicator signals
    signals = generate_indicator_signals(
        candles, indicators, confluence_mode, min_confluence, entry_mode,
    )

    # 3. Run simulation
    metrics = calculate_indicator_metrics(
        candles, signals,
        initial_capital=initial_capital,
        sl_atr_mult=sl_atr_multiplier,
        tp_atr_mult=tp_atr_multiplier,
    )

    exec_ms = int((time.monotonic() - t_start) * 1000)

    # Set symbol in trade log
    for t in metrics.get("trade_log", []):
        t["symbol"] = symbol.upper()

    return {
        "symbol": symbol.upper(),
        "timeframe": timeframe,
        "period": f"{start_date.date()} \u2192 {end_date.date()}",
        "candle_count": len(candles),
        "data_source": "binance_real",
        **metrics,
        "execution_time_ms": exec_ms,
    }
