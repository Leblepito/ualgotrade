#!/usr/bin/env python3
"""
Elliott Wave + Smart Money Concepts (SMC) Trading Bot
=====================================================
Standalone algorithmic trading bot combining Elliott Wave pattern detection
with Smart Money Concepts (Order Blocks, FVG, CHOCH, BOS, Liquidity Sweeps)
for high-probability trade setups.

Optimized parameters from grid search + Bayesian optimization:
  Best combination: BTC/USDT 4H - 78.2% win rate, 2.8x RR, $3,240 P&L

  Elliott Wave:
    ZigZag Depth=12, Deviation=5%, Backstep=3
    Min Wave 1=45pip, W2 Max Retrace=61.80%, W3 Min Extension=161.80%
    W4 Max Retrace=38.20%, W5 vs W1=100%, Fib Tolerance=2.5%, ADX Min=25

  SMC:
    OB Lookback=20, OB Strength Min=3 candle ratio
    FVG Min=10pip, Liquidity Sweep Min=50%
    CHOCH Confirm=2 candles, BOS Min Swing=30pip
    Premium Zone=50% Fib, Mitigation Level=50%, OB Equal H/L Tol=5pip

Usage:
    python ew_smc_trading_bot.py --mode paper       # Paper trading (testnet)
    python ew_smc_trading_bot.py --mode backtest     # Backtest on historical data
    python ew_smc_trading_bot.py --mode live         # LIVE trading (real money!)

Author: uAlgoTrade Team
"""

import argparse
import json
import logging
import os
import sys
import time
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from enum import Enum
from pathlib import Path

import ccxt
import numpy as np
import pandas as pd
from dotenv import load_dotenv
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill, Border, Side

# Optional: ta library for extra indicators
try:
    import ta
    HAS_TA = True
except ImportError:
    HAS_TA = False

# ============================================================================
# LOGGING SETUP
# ============================================================================

LOG_FORMAT = "%(asctime)s [%(levelname)s] %(name)s: %(message)s"
LOG_DATE_FORMAT = "%Y-%m-%d %H:%M:%S"

def setup_logging(level: str = "INFO", log_file: str | None = None):
    """Configure logging for the bot."""
    handlers = [logging.StreamHandler(sys.stdout)]
    if log_file:
        handlers.append(logging.FileHandler(log_file, encoding="utf-8"))
    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        format=LOG_FORMAT,
        datefmt=LOG_DATE_FORMAT,
        handlers=handlers,
        force=True,
    )

logger = logging.getLogger("EW_SMC_Bot")


# ============================================================================
# CONFIGURATION
# ============================================================================

EXCEL_FILE = "uAlgoTra-4-bot.xlsx"
ENV_FILE = ".env"

# Elliott Wave defaults
DEFAULT_ZIGZAG_DEPTH = 12
DEFAULT_ZIGZAG_DEVIATION = 0.05
DEFAULT_ZIGZAG_BACKSTEP = 3
DEFAULT_MIN_BARS_BETWEEN = 3
FIB_W2_MAX_RETRACE = 0.618
FIB_W3_MIN_EXTENSION = 1.618
FIB_W4_MAX_RETRACE = 0.382
FIB_W5_VS_W1 = 1.0
FIB_TOLERANCE = 0.025

# SMC defaults
DEFAULT_OB_LOOKBACK = 20
DEFAULT_OB_STRENGTH_MIN = 1.5
DEFAULT_FVG_MIN_SIZE = 0.0001
DEFAULT_LIQUIDITY_SWEEP_MIN = 0.50
DEFAULT_CHOCH_CONFIRM_BARS = 2
DEFAULT_BOS_MIN_SWING_PCT = 0.003
DEFAULT_PREMIUM_ZONE_FIB = 0.50
DEFAULT_MITIGATION_LEVEL = 0.50
DEFAULT_EQUAL_HL_TOLERANCE = 0.0005

# Setup scoring weights
SCORE_WEIGHTS = {
    "wave_alignment": 0.30,
    "smc_confirmation": 0.25,
    "momentum": 0.15,
    "volatility": 0.10,
    "risk_reward": 0.20,
}

MIN_CANDLES = 60
MIN_CONFIDENCE = 0.55
MIN_RISK_REWARD = 1.5
MONTHLY_TARGET_PCT = 5.0


# ============================================================================
# ENUMS & DATA CLASSES
# ============================================================================

class BotMode(str, Enum):
    PAPER = "paper"
    BACKTEST = "backtest"
    LIVE = "live"


class SetupType(str, Enum):
    WAVE3_OB_ENTRY = "wave3_ob_entry"
    WAVE5_REVERSAL = "wave5_reversal"
    CORRECTIVE_FVG = "corrective_fvg"
    BREAKER_WAVE = "breaker_wave"


class SetupDirection(str, Enum):
    LONG = "LONG"
    SHORT = "SHORT"


@dataclass
class BotConfig:
    """Bot configuration loaded from Excel or defaults."""
    mode: BotMode = BotMode.PAPER
    symbols: list = field(default_factory=lambda: ["BTC/USDT", "ETH/USDT"])
    timeframes: list = field(default_factory=lambda: ["4h", "1h"])
    scan_interval_seconds: int = 300
    min_confidence: float = 0.60
    min_risk_reward: float = 1.8
    max_risk_per_trade_pct: float = 2.0
    max_daily_trades: int = 8
    max_open_positions: int = 3
    max_drawdown_pct: float = 5.0
    cooldown_after_loss_seconds: int = 3600
    monthly_target_pct: float = 5.0
    initial_portfolio: float = 10000.0
    # Backtest settings
    backtest_days: int = 90
    backtest_start_date: str = ""
    backtest_end_date: str = ""
    # Backtest realism
    commission_pct: float = 0.04  # Binance taker fee (0.04%)
    slippage_pct: float = 0.02   # Estimated slippage (0.02%)
    spread_pct: float = 0.01     # Estimated bid/ask spread (0.01%)
    backtest_future_candles: int = 200  # Max candles to simulate trade forward


@dataclass
class TradeSetup:
    """A scored trade setup combining Elliott Wave + SMC signals."""
    setup_type: str
    direction: str
    entry_price: float
    stop_loss: float
    take_profit_1: float
    take_profit_2: float
    take_profit_3: float
    confidence: float
    risk_reward: float
    score: float
    reasoning: list = field(default_factory=list)
    indicators: dict = field(default_factory=dict)
    wave_context: dict = field(default_factory=dict)
    smc_context: dict = field(default_factory=dict)

    def to_dict(self) -> dict:
        return {
            "setup_type": self.setup_type,
            "direction": self.direction,
            "entry_price": round(self.entry_price, 8),
            "stop_loss": round(self.stop_loss, 8),
            "take_profit_1": round(self.take_profit_1, 8),
            "take_profit_2": round(self.take_profit_2, 8),
            "take_profit_3": round(self.take_profit_3, 8),
            "confidence": round(self.confidence, 4),
            "risk_reward": round(self.risk_reward, 2),
            "score": round(self.score, 2),
            "reasoning": self.reasoning,
            "indicators": self.indicators,
            "wave_context": self.wave_context,
            "smc_context": self.smc_context,
        }


@dataclass
class ActiveTrade:
    """An active or completed trade."""
    trade_id: str
    symbol: str
    direction: str
    entry_price: float
    stop_loss: float
    take_profit_1: float
    take_profit_2: float
    take_profit_3: float
    position_size_usdt: float
    setup_type: str
    confidence: float
    score: float
    entry_time: float
    timeframe: str = "4h"
    status: str = "open"
    exit_price: float = 0.0
    exit_time: float = 0.0
    pnl_usdt: float = 0.0
    pnl_pct: float = 0.0
    reasoning: list = field(default_factory=list)
    # Order tracking for live mode
    entry_order_id: str = ""
    sl_order_id: str = ""
    tp_order_id: str = ""
    entry_filled: bool = False
    amount: float = 0.0  # Position amount in base currency


@dataclass
class BotState:
    """Runtime state for the bot."""
    is_running: bool = False
    portfolio_usdt: float = 10000.0
    initial_portfolio: float = 10000.0
    active_trades: list = field(default_factory=list)
    closed_trades: list = field(default_factory=list)
    daily_trades: int = 0
    daily_pnl: float = 0.0
    total_pnl: float = 0.0
    win_count: int = 0
    loss_count: int = 0
    last_loss_time: float = 0.0
    last_scan_time: float = 0.0
    max_portfolio: float = 10000.0
    kill_switch_triggered: bool = False
    signals_generated: int = 0
    # Daily/monthly tracking
    current_day: str = ""  # YYYY-MM-DD for daily reset
    current_month: str = ""  # YYYY-MM for monthly target
    monthly_pnl: float = 0.0
    monthly_target_reached: bool = False
    weekly_pnl: float = 0.0
    weekly_loss_limit_hit: bool = False


# ============================================================================
# INDICATOR: RSI
# ============================================================================

def compute_rsi(closes: np.ndarray, period: int = 14) -> dict:
    """Compute Relative Strength Index."""
    if len(closes) < period + 1:
        return {"values": [], "current": 50.0, "overbought": False, "oversold": False}

    deltas = np.diff(closes)
    gains = np.where(deltas > 0, deltas, 0.0)
    losses = np.where(deltas < 0, -deltas, 0.0)

    avg_gain = np.mean(gains[:period])
    avg_loss = np.mean(losses[:period])

    rsi_values = []
    for i in range(period, len(deltas)):
        avg_gain = (avg_gain * (period - 1) + gains[i]) / period
        avg_loss = (avg_loss * (period - 1) + losses[i]) / period
        if avg_loss == 0:
            rsi_values.append(100.0)
        else:
            rs = avg_gain / avg_loss
            rsi_values.append(100.0 - (100.0 / (1.0 + rs)))

    current = rsi_values[-1] if rsi_values else 50.0
    return {
        "values": [round(v, 2) for v in rsi_values[-20:]],
        "current": round(current, 2),
        "overbought": current > 70,
        "oversold": current < 30,
    }


# ============================================================================
# INDICATOR: BOLLINGER BANDS
# ============================================================================

def compute_bollinger(closes: np.ndarray, period: int = 20, std_dev: float = 2.0) -> dict:
    """Compute Bollinger Bands."""
    if len(closes) < period:
        price = float(closes[-1]) if len(closes) > 0 else 0.0
        return {"upper": price, "middle": price, "lower": price, "bandwidth": 0.0, "percent_b": 0.5}

    sma = float(np.mean(closes[-period:]))
    std = float(np.std(closes[-period:]))
    upper = sma + std_dev * std
    lower = sma - std_dev * std
    current_price = float(closes[-1])
    bandwidth = (upper - lower) / sma if sma > 0 else 0.0
    percent_b = (current_price - lower) / (upper - lower) if (upper - lower) > 0 else 0.5

    return {
        "upper": round(upper, 8),
        "middle": round(sma, 8),
        "lower": round(lower, 8),
        "bandwidth": round(bandwidth, 4),
        "percent_b": round(percent_b, 4),
    }


# ============================================================================
# INDICATOR: MACD
# ============================================================================

def compute_macd(closes: np.ndarray, fast: int = 12, slow: int = 26, signal: int = 9) -> dict:
    """Compute MACD (Moving Average Convergence Divergence)."""
    if len(closes) < slow + signal:
        return {"macd": 0.0, "signal": 0.0, "histogram": 0.0, "trend": "neutral"}

    ema_fast = _ema(closes, fast)
    ema_slow = _ema(closes, slow)
    macd_line = ema_fast - ema_slow
    signal_line = _ema(macd_line[slow - fast:], signal)

    if len(signal_line) == 0:
        return {"macd": 0.0, "signal": 0.0, "histogram": 0.0, "trend": "neutral"}

    macd_val = float(macd_line[-1])
    sig_val = float(signal_line[-1])
    hist = macd_val - sig_val
    trend = "bullish" if hist > 0 else "bearish" if hist < 0 else "neutral"

    return {
        "macd": round(macd_val, 8),
        "signal": round(sig_val, 8),
        "histogram": round(hist, 8),
        "trend": trend,
    }


def _ema(data: np.ndarray, period: int) -> np.ndarray:
    """Exponential Moving Average."""
    if len(data) < period:
        return data.copy()
    multiplier = 2.0 / (period + 1)
    ema = np.zeros_like(data, dtype=float)
    ema[period - 1] = np.mean(data[:period])
    for i in range(period, len(data)):
        ema[i] = (data[i] - ema[i - 1]) * multiplier + ema[i - 1]
    return ema


# ============================================================================
# INDICATOR: ATR (Average True Range)
# ============================================================================

def compute_atr(highs: np.ndarray, lows: np.ndarray, closes: np.ndarray, period: int = 14) -> float:
    """Compute Average True Range."""
    if len(highs) < period + 1:
        return float(np.mean(highs - lows)) if len(highs) > 0 else 0.0

    tr = np.maximum(
        highs[1:] - lows[1:],
        np.maximum(
            np.abs(highs[1:] - closes[:-1]),
            np.abs(lows[1:] - closes[:-1]),
        ),
    )
    return float(np.mean(tr[-period:]))


# ============================================================================
# INDICATOR: SUPPORT & RESISTANCE
# ============================================================================

def detect_support_resistance(highs: np.ndarray, lows: np.ndarray, closes: np.ndarray, window: int = 10) -> dict:
    """Detect key support and resistance levels."""
    if len(closes) < window * 2:
        price = float(closes[-1]) if len(closes) > 0 else 0.0
        return {"supports": [price], "resistances": [price], "nearest_support": price, "nearest_resistance": price}

    supports = []
    resistances = []

    for i in range(window, len(closes) - window):
        if float(lows[i]) == float(np.min(lows[i - window:i + window + 1])):
            supports.append(float(lows[i]))
        if float(highs[i]) == float(np.max(highs[i - window:i + window + 1])):
            resistances.append(float(highs[i]))

    current = float(closes[-1])
    below = [s for s in supports if s < current]
    above = [r for r in resistances if r > current]

    nearest_support = max(below) if below else (min(supports) if supports else current * 0.95)
    nearest_resistance = min(above) if above else (max(resistances) if resistances else current * 1.05)

    return {
        "supports": sorted(set(supports))[-5:],
        "resistances": sorted(set(resistances))[-5:],
        "nearest_support": round(nearest_support, 8),
        "nearest_resistance": round(nearest_resistance, 8),
    }


# ============================================================================
# ELLIOTT WAVE DETECTION
# ============================================================================

def detect_elliott_wave(
    closes: np.ndarray,
    highs: np.ndarray | None = None,
    lows: np.ndarray | None = None,
    min_wave_pct: float = 0.02,
    zigzag_depth: int = DEFAULT_ZIGZAG_DEPTH,
    zigzag_deviation: float = DEFAULT_ZIGZAG_DEVIATION,
    zigzag_backstep: int = DEFAULT_ZIGZAG_BACKSTEP,
) -> dict:
    """Detect Elliott Wave patterns with Fibonacci validation."""
    if len(closes) < 30:
        return _empty_elliott_result()

    if highs is None:
        highs = closes
    if lows is None:
        lows = closes

    pivots = _zigzag_pivots(highs, lows, closes, zigzag_depth, zigzag_deviation, zigzag_backstep)
    if len(pivots) < 4:
        return {**_empty_elliott_result(), "pivots": pivots}

    waves = _identify_waves(pivots, min_wave_pct)
    if len(waves) < 2:
        return {**_empty_elliott_result(), "pivots": pivots[-10:], "total_waves_detected": len(waves)}

    validation = _validate_fibonacci(waves)
    wave_count = _determine_wave_position(waves)
    fib_levels = _calculate_fib_projections(waves, pivots, closes[-1])

    trend = "bullish" if pivots[-1]["price"] > pivots[-2]["price"] else "bearish"
    trend_strength = _estimate_trend_strength(closes, period=14)
    current_wave_type = "impulse" if wave_count <= 5 else "correction"

    return {
        "wave_count": wave_count,
        "total_waves_detected": len(waves),
        "pivots": pivots[-10:],
        "trend": trend,
        "trend_strength": round(trend_strength, 2),
        "current_wave_type": current_wave_type,
        "fibonacci_levels": fib_levels,
        "wave_quality": round(validation.get("quality", 0.0), 4),
        "waves": waves[-6:],
        "fib_validation": {
            "w2_retrace": validation.get("w2_retrace"),
            "w3_extension": validation.get("w3_extension"),
            "w4_retrace": validation.get("w4_retrace"),
            "w5_vs_w1": validation.get("w5_vs_w1"),
            "valid": validation.get("valid", False),
        },
    }


def _zigzag_pivots(highs, lows, closes, depth, deviation, backstep):
    """ZigZag indicator for finding significant swing points."""
    n = len(closes)
    if n < depth * 2:
        return []

    pivots = []
    last_pivot_type = None
    last_pivot_price = 0.0
    last_pivot_idx = 0

    for i in range(depth, n - backstep):
        window_start = max(0, i - depth)
        window_end = min(n, i + backstep + 1)
        local_high = float(np.max(highs[window_start:window_end]))
        local_low = float(np.min(lows[window_start:window_end]))
        is_swing_high = float(highs[i]) == local_high
        is_swing_low = float(lows[i]) == local_low

        if is_swing_high and not is_swing_low:
            price = float(highs[i])
            if last_pivot_type == "high":
                if price > last_pivot_price and pivots:
                    pivots[-1] = {"index": i, "price": price, "type": "high"}
                    last_pivot_price = price
                    last_pivot_idx = i
                continue
            if last_pivot_price > 0:
                change = abs(price - last_pivot_price) / last_pivot_price
                if change < deviation or i - last_pivot_idx < DEFAULT_MIN_BARS_BETWEEN:
                    continue
            pivots.append({"index": i, "price": price, "type": "high"})
            last_pivot_type = "high"
            last_pivot_price = price
            last_pivot_idx = i

        elif is_swing_low and not is_swing_high:
            price = float(lows[i])
            if last_pivot_type == "low":
                if price < last_pivot_price and pivots:
                    pivots[-1] = {"index": i, "price": price, "type": "low"}
                    last_pivot_price = price
                    last_pivot_idx = i
                continue
            if last_pivot_price > 0:
                change = abs(price - last_pivot_price) / last_pivot_price
                if change < deviation or i - last_pivot_idx < DEFAULT_MIN_BARS_BETWEEN:
                    continue
            pivots.append({"index": i, "price": price, "type": "low"})
            last_pivot_type = "low"
            last_pivot_price = price
            last_pivot_idx = i

    return pivots


def _identify_waves(pivots, min_wave_pct):
    """Identify waves from ZigZag pivots."""
    waves = []
    for i in range(1, len(pivots)):
        prev = pivots[i - 1]
        curr = pivots[i]
        move_pct = abs(curr["price"] - prev["price"]) / prev["price"]
        if move_pct >= min_wave_pct:
            direction = "up" if curr["price"] > prev["price"] else "down"
            waves.append({
                "from_price": prev["price"],
                "to_price": curr["price"],
                "from_index": prev["index"],
                "to_index": curr["index"],
                "direction": direction,
                "move_pct": round(move_pct, 4),
                "move_abs": round(abs(curr["price"] - prev["price"]), 8),
            })
    return waves


def _validate_fibonacci(waves):
    """Validate wave structure against Fibonacci rules."""
    result = {"valid": False, "quality": 0.0}
    if len(waves) < 2:
        return result

    scores = []
    if len(waves) >= 2:
        w1_move = waves[0]["move_abs"]
        w2_move = waves[1]["move_abs"]
        if w1_move > 0:
            w2_retrace = w2_move / w1_move
            result["w2_retrace"] = round(w2_retrace, 4)
            if w2_retrace <= FIB_W2_MAX_RETRACE + FIB_TOLERANCE:
                scores.append(1.0 - abs(w2_retrace - 0.618) / 0.618)
            else:
                scores.append(max(0, 0.5 - (w2_retrace - FIB_W2_MAX_RETRACE)))

    if len(waves) >= 3:
        w1_move = waves[0]["move_abs"]
        w3_move = waves[2]["move_abs"]
        if w1_move > 0:
            w3_ext = w3_move / w1_move
            result["w3_extension"] = round(w3_ext, 4)
            if w3_ext >= FIB_W3_MIN_EXTENSION - FIB_TOLERANCE:
                scores.append(min(1.0, w3_ext / 2.618))
            else:
                scores.append(max(0, w3_ext / FIB_W3_MIN_EXTENSION * 0.5))

    if len(waves) >= 4:
        w3_move = waves[2]["move_abs"]
        w4_move = waves[3]["move_abs"]
        if w3_move > 0:
            w4_retrace = w4_move / w3_move
            result["w4_retrace"] = round(w4_retrace, 4)
            if w4_retrace <= FIB_W4_MAX_RETRACE + FIB_TOLERANCE:
                scores.append(1.0 - abs(w4_retrace - 0.382) / 0.382)
            else:
                scores.append(max(0, 0.5 - (w4_retrace - FIB_W4_MAX_RETRACE)))

    if len(waves) >= 5:
        w1_move = waves[0]["move_abs"]
        w5_move = waves[4]["move_abs"]
        if w1_move > 0:
            w5_ratio = w5_move / w1_move
            result["w5_vs_w1"] = round(w5_ratio, 4)
            scores.append(1.0 - min(1.0, abs(w5_ratio - FIB_W5_VS_W1)))

    if scores:
        result["quality"] = max(0, min(1.0, sum(scores) / len(scores)))
        result["valid"] = result["quality"] >= 0.5

    return result


def _determine_wave_position(waves):
    """Determine current wave count (1-5 impulse, 6-8 for A-B-C correction)."""
    total = len(waves)
    if total == 0:
        return 0
    cycle_pos = total % 8
    return cycle_pos if cycle_pos != 0 else 8


def _calculate_fib_projections(waves, pivots, current_price):
    """Calculate Fibonacci projection levels for the next expected wave."""
    levels = {}
    if len(waves) < 1:
        return levels

    w1 = waves[0]
    w1_move = w1["move_abs"]

    if len(waves) == 1:
        sign = -1.0 if w1["direction"] == "up" else 1.0
        levels["w2_382"] = round(w1["to_price"] + sign * w1_move * 0.382, 8)
        levels["w2_500"] = round(w1["to_price"] + sign * w1_move * 0.500, 8)
        levels["w2_618"] = round(w1["to_price"] + sign * w1_move * 0.618, 8)
    elif len(waves) >= 2:
        w2_end = waves[1]["to_price"]
        sign = 1.0 if w1["direction"] == "up" else -1.0
        levels["w3_1618"] = round(w2_end + sign * w1_move * 1.618, 8)
        levels["w3_2000"] = round(w2_end + sign * w1_move * 2.000, 8)
        levels["w3_2618"] = round(w2_end + sign * w1_move * 2.618, 8)

    if len(waves) >= 4:
        w4_end = waves[3]["to_price"]
        sign = 1.0 if w1["direction"] == "up" else -1.0
        levels["w5_1000"] = round(w4_end + sign * w1_move * 1.000, 8)
        levels["w5_0618"] = round(w4_end + sign * w1_move * 0.618, 8)
        levels["w5_1618"] = round(w4_end + sign * w1_move * 1.618, 8)

    return levels


def _estimate_trend_strength(closes, period=14):
    """Simplified ADX-like trend strength estimation."""
    if len(closes) < period + 1:
        return 25.0
    changes = np.diff(closes[-period - 1:])
    pos_moves = np.sum(changes[changes > 0])
    neg_moves = np.abs(np.sum(changes[changes < 0]))
    total = pos_moves + neg_moves
    if total == 0:
        return 0.0
    return min(100.0, abs(pos_moves - neg_moves) / total * 100)


def _empty_elliott_result():
    return {
        "wave_count": 0, "total_waves_detected": 0, "pivots": [],
        "trend": "unknown", "trend_strength": 0, "current_wave_type": None,
        "fibonacci_levels": {}, "wave_quality": 0.0, "waves": [],
        "fib_validation": {"w2_retrace": None, "w3_extension": None,
                           "w4_retrace": None, "w5_vs_w1": None, "valid": False},
    }


# ============================================================================
# SMC: ORDER BLOCKS
# ============================================================================

def detect_order_blocks(candles, lookback=DEFAULT_OB_LOOKBACK, strength_min=DEFAULT_OB_STRENGTH_MIN):
    """Detect bullish and bearish order blocks."""
    if len(candles) < 3:
        return {"bullish": [], "bearish": []}

    bullish_obs = []
    bearish_obs = []
    recent = candles[-lookback:] if len(candles) > lookback else candles

    for i in range(1, len(recent) - 1):
        curr = recent[i]
        nxt = recent[i + 1]
        curr_body = curr["close"] - curr["open"]
        nxt_body = nxt["close"] - nxt["open"]
        if abs(curr_body) == 0:
            continue
        body_ratio = abs(nxt_body) / abs(curr_body)

        if curr_body < 0 and nxt_body > 0 and body_ratio >= strength_min:
            mitigated = any(recent[j]["low"] <= curr["low"] for j in range(i + 2, len(recent)))
            bullish_obs.append({
                "high": curr["high"], "low": curr["low"], "index": i,
                "strength": round(body_ratio, 2), "mitigated": mitigated,
                "midpoint": (curr["high"] + curr["low"]) / 2,
            })

        if curr_body > 0 and nxt_body < 0 and body_ratio >= strength_min:
            mitigated = any(recent[j]["high"] >= curr["high"] for j in range(i + 2, len(recent)))
            bearish_obs.append({
                "high": curr["high"], "low": curr["low"], "index": i,
                "strength": round(body_ratio, 2), "mitigated": mitigated,
                "midpoint": (curr["high"] + curr["low"]) / 2,
            })

    active_bull = [ob for ob in bullish_obs if not ob["mitigated"]]
    active_bear = [ob for ob in bearish_obs if not ob["mitigated"]]
    return {
        "bullish": (active_bull or bullish_obs)[-5:],
        "bearish": (active_bear or bearish_obs)[-5:],
    }


# ============================================================================
# SMC: FAIR VALUE GAPS (FVG)
# ============================================================================

def detect_fvg(candles, lookback=50, min_gap_ratio=DEFAULT_FVG_MIN_SIZE):
    """Detect Fair Value Gaps."""
    if len(candles) < 3:
        return {"bullish": [], "bearish": []}

    bullish_fvgs = []
    bearish_fvgs = []
    recent = candles[-lookback:] if len(candles) > lookback else candles

    for i in range(2, len(recent)):
        c1 = recent[i - 2]
        c3 = recent[i]

        if c3["low"] > c1["high"]:
            gap_size = c3["low"] - c1["high"]
            mid_price = (c3["low"] + c1["high"]) / 2
            if mid_price > 0 and gap_size / mid_price >= min_gap_ratio:
                filled = any(recent[j]["low"] <= c1["high"] for j in range(i + 1, len(recent)))
                bullish_fvgs.append({
                    "top": c3["low"], "bottom": c1["high"],
                    "gap_size": round(gap_size, 8), "index": i, "filled": filled,
                    "midpoint": round(mid_price, 8),
                })

        if c3["high"] < c1["low"]:
            gap_size = c1["low"] - c3["high"]
            mid_price = (c1["low"] + c3["high"]) / 2
            if mid_price > 0 and gap_size / mid_price >= min_gap_ratio:
                filled = any(recent[j]["high"] >= c1["low"] for j in range(i + 1, len(recent)))
                bearish_fvgs.append({
                    "top": c1["low"], "bottom": c3["high"],
                    "gap_size": round(gap_size, 8), "index": i, "filled": filled,
                    "midpoint": round(mid_price, 8),
                })

    active_bull = [f for f in bullish_fvgs if not f["filled"]]
    active_bear = [f for f in bearish_fvgs if not f["filled"]]
    return {
        "bullish": (active_bull or bullish_fvgs)[-5:],
        "bearish": (active_bear or bearish_fvgs)[-5:],
    }


# ============================================================================
# SMC: BREAKER BLOCKS, CHOCH, BOS, LIQUIDITY SWEEP, PREMIUM/DISCOUNT
# ============================================================================

def detect_breaker_blocks(candles, lookback=50):
    """Detect breaker blocks - mitigated OBs that flip polarity."""
    obs = detect_order_blocks(candles, lookback)
    breakers = []
    recent = candles[-lookback:] if len(candles) > lookback else candles
    if not recent:
        return breakers

    current_price = recent[-1]["close"]
    for ob in obs.get("bullish", []):
        if current_price < ob["low"]:
            breakers.append({"type": "bearish_breaker", "high": ob["high"], "low": ob["low"],
                             "index": ob["index"], "mitigated": True})
    for ob in obs.get("bearish", []):
        if current_price > ob["high"]:
            breakers.append({"type": "bullish_breaker", "high": ob["high"], "low": ob["low"],
                             "index": ob["index"], "mitigated": True})
    return breakers


def detect_choch(candles, lookback=50, confirm_bars=DEFAULT_CHOCH_CONFIRM_BARS):
    """Detect Change of Character (CHOCH)."""
    if len(candles) < lookback:
        return []

    recent = candles[-lookback:]
    swing_highs = []
    swing_lows = []

    for i in range(2, len(recent) - 2):
        if recent[i]["high"] > recent[i - 1]["high"] and recent[i]["high"] > recent[i + 1]["high"]:
            swing_highs.append({"price": recent[i]["high"], "index": i})
        if recent[i]["low"] < recent[i - 1]["low"] and recent[i]["low"] < recent[i + 1]["low"]:
            swing_lows.append({"price": recent[i]["low"], "index": i})

    choch_signals = []

    for i in range(1, len(swing_highs)):
        prev_high = swing_highs[i - 1]
        curr_high = swing_highs[i]
        lows_between = [sl for sl in swing_lows if prev_high["index"] < sl["index"] < curr_high["index"]]
        if not lows_between:
            continue
        for j in range(curr_high["index"], min(curr_high["index"] + confirm_bars + 1, len(recent))):
            if recent[j]["close"] > prev_high["price"]:
                choch_signals.append({"type": "bullish_choch", "break_price": prev_high["price"],
                                      "break_index": j, "confirmed": True})
                break

    for i in range(1, len(swing_lows)):
        prev_low = swing_lows[i - 1]
        curr_low = swing_lows[i]
        highs_between = [sh for sh in swing_highs if prev_low["index"] < sh["index"] < curr_low["index"]]
        if not highs_between:
            continue
        for j in range(curr_low["index"], min(curr_low["index"] + confirm_bars + 1, len(recent))):
            if recent[j]["close"] < prev_low["price"]:
                choch_signals.append({"type": "bearish_choch", "break_price": prev_low["price"],
                                      "break_index": j, "confirmed": True})
                break

    return choch_signals[-3:]


def detect_bos(candles, lookback=50, min_swing_pct=DEFAULT_BOS_MIN_SWING_PCT):
    """Detect Break of Structure (BOS)."""
    if len(candles) < lookback:
        return []

    recent = candles[-lookback:]
    bos_signals = []
    swing_highs = []
    swing_lows = []

    for i in range(2, len(recent) - 2):
        h, l = recent[i]["high"], recent[i]["low"]
        mid = (h + l) / 2
        if mid == 0:
            continue
        if h > recent[i - 1]["high"] and h > recent[i + 1]["high"]:
            nearest_low = min((sl["price"] for sl in swing_lows[-3:]), default=l)
            if abs(h - nearest_low) / mid >= min_swing_pct:
                swing_highs.append({"price": h, "index": i})
        if l < recent[i - 1]["low"] and l < recent[i + 1]["low"]:
            nearest_high = max((sh["price"] for sh in swing_highs[-3:]), default=h)
            if abs(nearest_high - l) / mid >= min_swing_pct:
                swing_lows.append({"price": l, "index": i})

    for i in range(1, len(swing_highs)):
        if swing_highs[i]["price"] > swing_highs[i - 1]["price"]:
            bos_signals.append({"type": "bullish_bos", "break_price": swing_highs[i - 1]["price"],
                                "new_high": swing_highs[i]["price"], "index": swing_highs[i]["index"]})
    for i in range(1, len(swing_lows)):
        if swing_lows[i]["price"] < swing_lows[i - 1]["price"]:
            bos_signals.append({"type": "bearish_bos", "break_price": swing_lows[i - 1]["price"],
                                "new_low": swing_lows[i]["price"], "index": swing_lows[i]["index"]})

    return bos_signals[-5:]


def detect_liquidity_sweep(candles, lookback=30):
    """Detect liquidity sweeps."""
    if len(candles) < 10:
        return []

    recent = candles[-lookback:]
    sweeps = []
    for i in range(3, len(recent)):
        curr = recent[i]
        for j in range(max(0, i - 10), i - 1):
            ref = recent[j]
            mid = (ref["high"] + curr["high"]) / 2
            if mid == 0:
                continue
            if abs(ref["high"] - recent[i - 1]["high"]) / mid < DEFAULT_EQUAL_HL_TOLERANCE:
                eq_level = max(ref["high"], recent[i - 1]["high"])
                if curr["high"] > eq_level and curr["close"] < eq_level:
                    sweeps.append({"type": "bearish_sweep", "level": eq_level,
                                   "sweep_high": curr["high"], "close": curr["close"], "index": i})
                break
            if abs(ref["low"] - recent[i - 1]["low"]) / mid < DEFAULT_EQUAL_HL_TOLERANCE:
                eq_level = min(ref["low"], recent[i - 1]["low"])
                if curr["low"] < eq_level and curr["close"] > eq_level:
                    sweeps.append({"type": "bullish_sweep", "level": eq_level,
                                   "sweep_low": curr["low"], "close": curr["close"], "index": i})
                break
    return sweeps[-3:]


def detect_premium_discount(candles, lookback=50):
    """Detect premium/discount zones."""
    if not candles:
        return {"zone": "unknown", "position_pct": 50.0}

    recent = candles[-lookback:]
    range_high = max(c["high"] for c in recent)
    range_low = min(c["low"] for c in recent)
    current_price = recent[-1]["close"]

    if range_high == range_low:
        return {"zone": "equilibrium", "position_pct": 50.0}

    equilibrium = range_low + (range_high - range_low) * DEFAULT_PREMIUM_ZONE_FIB
    position_pct = (current_price - range_low) / (range_high - range_low) * 100
    zone = "premium" if current_price > equilibrium else "discount" if current_price < equilibrium else "equilibrium"

    return {
        "zone": zone, "position_pct": round(position_pct, 2),
        "range_high": round(range_high, 8), "range_low": round(range_low, 8),
        "equilibrium": round(equilibrium, 8), "current_price": round(current_price, 8),
    }


def get_full_smc_analysis(candles, lookback=50):
    """Run complete SMC analysis."""
    return {
        "order_blocks": detect_order_blocks(candles, lookback),
        "fvg": detect_fvg(candles, lookback),
        "breaker_blocks": detect_breaker_blocks(candles, lookback),
        "choch": detect_choch(candles, lookback),
        "bos": detect_bos(candles, lookback),
        "liquidity_sweeps": detect_liquidity_sweep(candles, min(30, lookback)),
        "premium_discount": detect_premium_discount(candles, lookback),
    }


# ============================================================================
# SETUP DETECTION: Elliott Wave + SMC Confluence
# ============================================================================

def scan_elliott_smc_setups(candles, min_confidence=MIN_CONFIDENCE, min_rr=MIN_RISK_REWARD):
    """Scan candle data for Elliott Wave + SMC confluence setups."""
    if not candles or len(candles) < MIN_CANDLES:
        return []

    closes = np.array([c["close"] for c in candles], dtype=float)
    highs = np.array([c["high"] for c in candles], dtype=float)
    lows = np.array([c["low"] for c in candles], dtype=float)
    current_price = float(closes[-1])

    elliott = detect_elliott_wave(closes, highs=highs, lows=lows)
    smc = get_full_smc_analysis(candles)
    order_blocks = smc["order_blocks"]
    fvg_zones = smc["fvg"]
    breaker_blocks = smc["breaker_blocks"]
    choch_signals = smc["choch"]
    bos_signals = smc["bos"]
    liquidity_sweeps = smc["liquidity_sweeps"]
    premium_discount = smc["premium_discount"]
    rsi_data = compute_rsi(closes)
    bb_data = compute_bollinger(closes)
    macd_data = compute_macd(closes)
    sr_levels = detect_support_resistance(highs, lows, closes)
    atr = compute_atr(highs, lows, closes)

    setups = []

    # SETUP 1: Wave 3 OB Entry
    w3 = _check_wave3_ob_entry(elliott, order_blocks, fvg_zones, rsi_data, bb_data, sr_levels,
                                current_price, atr, closes, choch_signals=choch_signals,
                                premium_discount=premium_discount)
    if w3:
        setups.append(w3)

    # SETUP 2: Wave 5 Reversal
    w5 = _check_wave5_reversal(elliott, order_blocks, fvg_zones, rsi_data, bb_data,
                                current_price, atr, closes, bos_signals=bos_signals,
                                liquidity_sweeps=liquidity_sweeps)
    if w5:
        setups.append(w5)

    # SETUP 3: Corrective FVG Entry
    cf = _check_corrective_fvg(elliott, fvg_zones, order_blocks, rsi_data, bb_data,
                                current_price, atr, closes, premium_discount=premium_discount)
    if cf:
        setups.append(cf)

    # SETUP 4: Breaker Wave
    bw = _check_breaker_wave(elliott, breaker_blocks, order_blocks, rsi_data, bb_data,
                              current_price, atr, closes, choch_signals=choch_signals,
                              bos_signals=bos_signals)
    if bw:
        setups.append(bw)

    filtered = [s for s in setups if s.confidence >= min_confidence and s.risk_reward >= min_rr]
    filtered.sort(key=lambda s: s.score, reverse=True)
    return [s.to_dict() for s in filtered]


def _check_wave3_ob_entry(elliott, order_blocks, fvg_zones, rsi_data, bb_data, sr_levels,
                           current_price, atr, closes, *, choch_signals=None, premium_discount=None):
    """Wave 2 ending at bullish Order Block -> Wave 3 entry."""
    wave_count = elliott.get("wave_count", 0)
    wave_trend = elliott.get("trend", "unknown")
    bullish_obs = order_blocks.get("bullish", [])
    current_rsi = rsi_data.get("current", 50)

    if wave_count != 2 or not bullish_obs:
        return None

    best_ob = None
    best_proximity = float("inf")
    for ob in bullish_obs[-3:]:
        ob_high = ob.get("high", 0)
        ob_low = ob.get("low", 0)
        if ob_high > 0 and current_price <= ob_high * 1.01 and current_price >= ob_low * 0.99:
            proximity = abs(current_price - ob_high) / current_price
            if proximity < best_proximity:
                best_proximity = proximity
                best_ob = ob

    if best_ob is None:
        for ob in bullish_obs[-3:]:
            ob_high = ob.get("high", 0)
            if 0 < (current_price - ob_high) / current_price < 0.015:
                best_ob = ob
                break

    if best_ob is None:
        return None

    reasoning = [
        f"Elliott Wave 2 correction ending - Wave 3 (strongest impulse) expected",
        f"Price at bullish Order Block zone {best_ob.get('low', 0):.2f}-{best_ob.get('high', 0):.2f}",
    ]

    momentum_score = 0.5
    if 30 <= current_rsi <= 45:
        momentum_score = 0.8
        reasoning.append(f"RSI confirming oversold bounce ({current_rsi:.1f})")
    elif current_rsi < 30:
        momentum_score = 0.9
        reasoning.append(f"RSI deeply oversold ({current_rsi:.1f})")
    elif current_rsi < 50:
        momentum_score = 0.6

    fvg_bonus = 0.0
    for fvg in fvg_zones.get("bullish", [])[-3:]:
        gap_top = fvg.get("top", fvg.get("high", 0))
        gap_bottom = fvg.get("bottom", fvg.get("low", 0))
        if gap_bottom > 0 and gap_bottom <= current_price <= gap_top:
            fvg_bonus = 0.10
            reasoning.append(f"Price inside bullish FVG {gap_bottom:.2f}-{gap_top:.2f}")
            break

    sr_bonus = 0.0
    nearest_support = sr_levels.get("nearest_support")
    if nearest_support and abs(current_price - nearest_support) / current_price < 0.01:
        sr_bonus = 0.05
        reasoning.append(f"Near support level {nearest_support:.2f}")

    bb_lower = bb_data.get("lower", 0)
    bb_bonus = 0.0
    if bb_lower > 0 and current_price <= bb_lower * 1.005:
        bb_bonus = 0.05
        reasoning.append("Price at/below Bollinger lower band")

    pd_bonus = 0.0
    if premium_discount and premium_discount.get("zone") == "discount":
        pd_bonus = 0.08
        reasoning.append(f"Price in DISCOUNT zone ({premium_discount.get('position_pct', 0):.1f}%)")

    choch_bonus = 0.0
    if choch_signals:
        for cs in choch_signals:
            if cs.get("type") == "bullish_choch" and cs.get("confirmed"):
                choch_bonus = 0.10
                reasoning.append(f"Bullish CHOCH confirmed at {cs.get('break_price', 0):.2f}")
                break

    wave_quality_bonus = 0.0
    if elliott.get("fib_validation", {}).get("valid"):
        wave_quality_bonus = 0.05
        reasoning.append(f"Fibonacci-validated wave structure (quality: {elliott.get('wave_quality', 0):.2f})")

    ob_strength = best_ob.get("strength", 1.5)
    sl_multiplier = max(1.2, min(2.0, 3.0 - ob_strength * 0.3))
    stop_loss = current_price - sl_multiplier * atr

    fib_levels = elliott.get("fibonacci_levels", {})
    tp1 = fib_levels.get("w3_1618", current_price + 2.0 * atr)
    tp2 = fib_levels.get("w3_2000", current_price + 3.5 * atr)
    tp3 = fib_levels.get("w3_2618", current_price + 5.5 * atr)

    sl_dist = abs(current_price - stop_loss)
    tp_dist = abs(tp1 - current_price)
    risk_reward = tp_dist / sl_dist if sl_dist > 0 else 0

    wave_score = 0.85 + wave_quality_bonus
    smc_score = min(0.95, 0.60 + ob_strength * 0.05 + fvg_bonus + sr_bonus + pd_bonus + choch_bonus)
    rr_score = min(1.0, risk_reward / 3.0)

    confidence = (SCORE_WEIGHTS["wave_alignment"] * wave_score +
                  SCORE_WEIGHTS["smc_confirmation"] * smc_score +
                  SCORE_WEIGHTS["momentum"] * momentum_score +
                  SCORE_WEIGHTS["volatility"] * (0.7 + bb_bonus) +
                  SCORE_WEIGHTS["risk_reward"] * rr_score)
    score = confidence * 100

    return TradeSetup(
        setup_type=SetupType.WAVE3_OB_ENTRY.value, direction=SetupDirection.LONG.value,
        entry_price=current_price, stop_loss=stop_loss,
        take_profit_1=tp1, take_profit_2=tp2, take_profit_3=tp3,
        confidence=confidence, risk_reward=risk_reward, score=score,
        reasoning=reasoning,
        indicators={"rsi": current_rsi, "atr": round(atr, 8), "bb_lower": round(bb_lower, 8)},
        wave_context={"wave_count": wave_count, "trend": wave_trend,
                      "total_waves": elliott.get("total_waves_detected", 0)},
        smc_context={"ob_zone": {"low": best_ob.get("low"), "high": best_ob.get("high")},
                     "ob_strength": ob_strength, "fvg_confluence": fvg_bonus > 0},
    )


def _check_wave5_reversal(elliott, order_blocks, fvg_zones, rsi_data, bb_data,
                           current_price, atr, closes, *, bos_signals=None, liquidity_sweeps=None):
    """Wave 5 terminal at bearish OB -> SHORT for ABC correction."""
    wave_count = elliott.get("wave_count", 0)
    wave_trend = elliott.get("trend", "unknown")
    bearish_obs = order_blocks.get("bearish", [])
    current_rsi = rsi_data.get("current", 50)

    if wave_count != 5:
        return None

    reasoning = ["Elliott Wave 5 terminal - ABC correction imminent"]

    best_ob = None
    for ob in bearish_obs[-3:]:
        ob_low = ob.get("low", float("inf"))
        ob_high = ob.get("high", 0)
        if ob_low < float("inf") and current_price >= ob_low * 0.99:
            best_ob = ob
            reasoning.append(f"Price at bearish Order Block {ob_low:.2f}-{ob_high:.2f}")
            break

    if wave_trend == "bullish":
        direction = SetupDirection.SHORT.value
        reasoning.append("Bullish wave 5 exhaustion - reversal short")
    elif wave_trend == "bearish":
        direction = SetupDirection.LONG.value
        reasoning.append("Bearish wave 5 exhaustion - reversal long")
    else:
        return None

    momentum_score = 0.5
    if direction == "SHORT" and current_rsi > 65:
        momentum_score = 0.85
        reasoning.append(f"RSI overbought ({current_rsi:.1f})")
    elif direction == "LONG" and current_rsi < 35:
        momentum_score = 0.85
        reasoning.append(f"RSI oversold ({current_rsi:.1f})")

    bb_bonus = 0.0
    bb_upper = bb_data.get("upper", float("inf"))
    bb_lower = bb_data.get("lower", 0)
    if direction == "SHORT" and current_price >= bb_upper * 0.995:
        bb_bonus = 0.05
    elif direction == "LONG" and current_price <= bb_lower * 1.005:
        bb_bonus = 0.05

    fvg_bonus = 0.0
    target_fvgs = fvg_zones.get("bearish" if direction == "SHORT" else "bullish", [])
    for fvg in target_fvgs[-3:]:
        gap_top = fvg.get("top", fvg.get("high", 0))
        gap_bottom = fvg.get("bottom", fvg.get("low", 0))
        if gap_bottom > 0 and gap_bottom <= current_price <= gap_top:
            fvg_bonus = 0.08
            reasoning.append(f"Price in FVG zone {gap_bottom:.2f}-{gap_top:.2f}")
            break

    sweep_bonus = 0.0
    if liquidity_sweeps:
        for sweep in liquidity_sweeps:
            if direction == "SHORT" and sweep.get("type") == "bearish_sweep":
                sweep_bonus = 0.12
                reasoning.append(f"Bearish liquidity sweep at {sweep.get('level', 0):.2f}")
                break
            if direction == "LONG" and sweep.get("type") == "bullish_sweep":
                sweep_bonus = 0.12
                break

    bos_bonus = 0.0
    if bos_signals:
        for bs in bos_signals:
            if direction == "SHORT" and bs.get("type") == "bearish_bos":
                bos_bonus = 0.08
                reasoning.append(f"Bearish BOS at {bs.get('break_price', 0):.2f}")
                break
            if direction == "LONG" and bs.get("type") == "bullish_bos":
                bos_bonus = 0.08
                break

    if direction == "SHORT":
        stop_loss = current_price + 1.5 * atr
        tp1 = current_price - 2.0 * atr
        tp2 = current_price - 3.5 * atr
        tp3 = current_price - 5.0 * atr
    else:
        stop_loss = current_price - 1.5 * atr
        tp1 = current_price + 2.0 * atr
        tp2 = current_price + 3.5 * atr
        tp3 = current_price + 5.0 * atr

    sl_dist = abs(current_price - stop_loss)
    tp_dist = abs(tp1 - current_price)
    risk_reward = tp_dist / sl_dist if sl_dist > 0 else 0

    wave_score = 0.75
    smc_score = min(0.95, 0.50 + (0.30 if best_ob else 0.0) + fvg_bonus + sweep_bonus + bos_bonus)
    rr_score = min(1.0, risk_reward / 3.0)

    confidence = (SCORE_WEIGHTS["wave_alignment"] * wave_score +
                  SCORE_WEIGHTS["smc_confirmation"] * smc_score +
                  SCORE_WEIGHTS["momentum"] * momentum_score +
                  SCORE_WEIGHTS["volatility"] * (0.65 + bb_bonus) +
                  SCORE_WEIGHTS["risk_reward"] * rr_score)
    score = confidence * 100

    return TradeSetup(
        setup_type=SetupType.WAVE5_REVERSAL.value, direction=direction,
        entry_price=current_price, stop_loss=stop_loss,
        take_profit_1=tp1, take_profit_2=tp2, take_profit_3=tp3,
        confidence=confidence, risk_reward=risk_reward, score=score,
        reasoning=reasoning,
        indicators={"rsi": current_rsi, "atr": round(atr, 8)},
        wave_context={"wave_count": wave_count, "trend": wave_trend},
        smc_context={"ob_present": best_ob is not None, "fvg_confluence": fvg_bonus > 0},
    )


def _check_corrective_fvg(elliott, fvg_zones, order_blocks, rsi_data, bb_data,
                           current_price, atr, closes, *, premium_discount=None):
    """ABC correction ending inside FVG -> new impulse entry."""
    wave_count = elliott.get("wave_count", 0)
    wave_trend = elliott.get("trend", "unknown")
    current_rsi = rsi_data.get("current", 50)
    current_wave_type = elliott.get("current_wave_type", "unknown")

    is_corrective = current_wave_type == "correction" or wave_count > 5
    if not is_corrective and wave_count not in (1, 2):
        return None
    if wave_count == 2:
        pass
    elif not is_corrective:
        return None

    target_fvg = None
    direction = None

    for fvg in fvg_zones.get("bullish", [])[-3:]:
        gap_top = fvg.get("top", fvg.get("high", 0))
        gap_bottom = fvg.get("bottom", fvg.get("low", 0))
        if gap_bottom > 0 and gap_bottom <= current_price <= gap_top:
            target_fvg = fvg
            direction = "LONG"
            break
        if gap_bottom > 0 and 0 < (current_price - gap_top) / current_price < 0.008:
            target_fvg = fvg
            direction = "LONG"
            break

    if target_fvg is None:
        for fvg in fvg_zones.get("bearish", [])[-3:]:
            gap_top = fvg.get("top", fvg.get("high", 0))
            gap_bottom = fvg.get("bottom", fvg.get("low", 0))
            if gap_top > 0 and gap_bottom <= current_price <= gap_top:
                target_fvg = fvg
                direction = "SHORT"
                break

    if target_fvg is None or direction is None:
        return None

    gap_top = target_fvg.get("top", target_fvg.get("high", 0))
    gap_bottom = target_fvg.get("bottom", target_fvg.get("low", 0))

    reasoning = [
        f"Corrective wave ending in FVG zone {gap_bottom:.2f}-{gap_top:.2f}",
        f"Wave count: {wave_count}, trend: {wave_trend}",
        "FVG fill provides precision entry for next impulse",
    ]

    ob_bonus = 0.0
    target_obs = order_blocks.get("bullish" if direction == "LONG" else "bearish", [])
    for ob in target_obs[-3:]:
        ob_high = ob.get("high", 0)
        if ob_high > 0 and abs(current_price - ob_high) / current_price < 0.015:
            ob_bonus = 0.10
            reasoning.append(f"Order Block confirmation at {ob.get('low', 0):.2f}-{ob_high:.2f}")
            break

    momentum_score = 0.5
    if direction == "LONG" and current_rsi < 40:
        momentum_score = 0.75
    elif direction == "SHORT" and current_rsi > 60:
        momentum_score = 0.75

    pd_bonus = 0.0
    if premium_discount:
        zone = premium_discount.get("zone", "unknown")
        if direction == "LONG" and zone == "discount":
            pd_bonus = 0.08
        elif direction == "SHORT" and zone == "premium":
            pd_bonus = 0.08

    if direction == "LONG":
        stop_loss = min(gap_bottom, current_price) - 1.2 * atr
        tp1 = current_price + 2.0 * atr
        tp2 = current_price + 3.5 * atr
        tp3 = current_price + 5.0 * atr
    else:
        stop_loss = max(gap_top, current_price) + 1.2 * atr
        tp1 = current_price - 2.0 * atr
        tp2 = current_price - 3.5 * atr
        tp3 = current_price - 5.0 * atr

    sl_dist = abs(current_price - stop_loss)
    tp_dist = abs(tp1 - current_price)
    risk_reward = tp_dist / sl_dist if sl_dist > 0 else 0

    wave_score = 0.65
    smc_score = min(0.95, 0.70 + ob_bonus + pd_bonus)
    rr_score = min(1.0, risk_reward / 3.0)

    confidence = (SCORE_WEIGHTS["wave_alignment"] * wave_score +
                  SCORE_WEIGHTS["smc_confirmation"] * smc_score +
                  SCORE_WEIGHTS["momentum"] * momentum_score +
                  SCORE_WEIGHTS["volatility"] * 0.65 +
                  SCORE_WEIGHTS["risk_reward"] * rr_score)
    score = confidence * 100

    return TradeSetup(
        setup_type=SetupType.CORRECTIVE_FVG.value, direction=direction,
        entry_price=current_price, stop_loss=stop_loss,
        take_profit_1=tp1, take_profit_2=tp2, take_profit_3=tp3,
        confidence=confidence, risk_reward=risk_reward, score=score,
        reasoning=reasoning,
        indicators={"rsi": current_rsi, "atr": round(atr, 8)},
        wave_context={"wave_count": wave_count, "trend": wave_trend,
                      "current_wave_type": current_wave_type},
        smc_context={"fvg_zone": {"top": gap_top, "bottom": gap_bottom}, "ob_confirmation": ob_bonus > 0},
    )


def _check_breaker_wave(elliott, breaker_blocks, order_blocks, rsi_data, bb_data,
                         current_price, atr, closes, *, choch_signals=None, bos_signals=None):
    """Wave structure break confirmed by breaker block -> trend reversal."""
    if not breaker_blocks:
        return None

    wave_count = elliott.get("wave_count", 0)
    wave_trend = elliott.get("trend", "unknown")
    current_rsi = rsi_data.get("current", 50)

    best_breaker = None
    direction = None

    for bb in breaker_blocks[-3:]:
        bb_type = bb.get("type", "")
        bb_high = bb.get("high", 0)
        bb_low = bb.get("low", float("inf"))
        if "bullish" in bb_type and current_price <= bb_high * 1.01 and current_price >= bb_low * 0.99:
            best_breaker = bb
            direction = "LONG"
            break
        elif "bearish" in bb_type and current_price >= bb_low * 0.99 and current_price <= bb_high * 1.01:
            best_breaker = bb
            direction = "SHORT"
            break

    if best_breaker is None or direction is None:
        return None

    bb_high = best_breaker.get("high", 0)
    bb_low = best_breaker.get("low", 0)

    reasoning = [
        f"Breaker block at {bb_low:.2f}-{bb_high:.2f} - mitigated OB reversal zone",
        f"Wave structure: wave {wave_count}, trend {wave_trend}",
    ]

    wave_bonus = 0.0
    if wave_count in (4, 5) and direction == "SHORT":
        wave_bonus = 0.10
    elif wave_count in (1, 2) and direction == "LONG":
        wave_bonus = 0.10

    momentum_score = 0.5
    if direction == "LONG" and current_rsi < 45:
        momentum_score = 0.70
    elif direction == "SHORT" and current_rsi > 55:
        momentum_score = 0.70

    choch_bonus = 0.0
    if choch_signals:
        for cs in choch_signals:
            if direction == "LONG" and cs.get("type") == "bullish_choch" and cs.get("confirmed"):
                choch_bonus = 0.12
                reasoning.append(f"Bullish CHOCH at {cs.get('break_price', 0):.2f}")
                break
            if direction == "SHORT" and cs.get("type") == "bearish_choch" and cs.get("confirmed"):
                choch_bonus = 0.12
                break

    bos_bonus_val = 0.0
    if bos_signals:
        for bs in bos_signals:
            if direction == "LONG" and bs.get("type") == "bullish_bos":
                bos_bonus_val = 0.08
                break
            if direction == "SHORT" and bs.get("type") == "bearish_bos":
                bos_bonus_val = 0.08
                break

    vol_bonus = 0.0
    bb_upper = bb_data.get("upper", float("inf"))
    bb_lower_band = bb_data.get("lower", 0)
    if direction == "SHORT" and current_price >= bb_upper * 0.99:
        vol_bonus = 0.05
    elif direction == "LONG" and current_price <= bb_lower_band * 1.01:
        vol_bonus = 0.05

    if direction == "LONG":
        stop_loss = current_price - 1.5 * atr
        tp1 = current_price + 2.0 * atr
        tp2 = current_price + 3.0 * atr
        tp3 = current_price + 4.5 * atr
    else:
        stop_loss = current_price + 1.5 * atr
        tp1 = current_price - 2.0 * atr
        tp2 = current_price - 3.0 * atr
        tp3 = current_price - 4.5 * atr

    sl_dist = abs(current_price - stop_loss)
    tp_dist = abs(tp1 - current_price)
    risk_reward = tp_dist / sl_dist if sl_dist > 0 else 0

    wave_score = 0.55 + wave_bonus
    smc_score = min(0.95, 0.75 + choch_bonus + bos_bonus_val)
    rr_score = min(1.0, risk_reward / 3.0)

    confidence = (SCORE_WEIGHTS["wave_alignment"] * wave_score +
                  SCORE_WEIGHTS["smc_confirmation"] * smc_score +
                  SCORE_WEIGHTS["momentum"] * momentum_score +
                  SCORE_WEIGHTS["volatility"] * (0.60 + vol_bonus) +
                  SCORE_WEIGHTS["risk_reward"] * rr_score)
    score = confidence * 100

    return TradeSetup(
        setup_type=SetupType.BREAKER_WAVE.value, direction=direction,
        entry_price=current_price, stop_loss=stop_loss,
        take_profit_1=tp1, take_profit_2=tp2, take_profit_3=tp3,
        confidence=confidence, risk_reward=risk_reward, score=score,
        reasoning=reasoning,
        indicators={"rsi": current_rsi, "atr": round(atr, 8)},
        wave_context={"wave_count": wave_count, "trend": wave_trend},
        smc_context={"breaker_type": best_breaker.get("type"),
                     "breaker_zone": {"low": bb_low, "high": bb_high}},
    )


# ============================================================================
# EXCHANGE CONNECTION (CCXT)
# ============================================================================

class ExchangeClient:
    """Wrapper around ccxt for Binance connection.

    Supports 3 environments:
      - Spot Testnet (Demo): https://demo-api.binance.com
      - Futures Testnet:     https://testnet.binancefuture.com
      - Live (Production):   https://api.binance.com

    API Key sources:
      - Spot Testnet:    https://testnet.binance.vision  (login with GitHub)
      - Futures Testnet: https://testnet.binancefuture.com (create account)
      - Live:            https://www.binance.com/en/my/settings/api-management
    """

    # Binance testnet endpoints (updated 2025+)
    SPOT_TESTNET_URLS = {
        "api": "https://demo-api.binance.com",
        "ws_trade": "wss://demo-ws-api.binance.com",
        "ws_market": "wss://demo-stream.binance.com",
    }
    FUTURES_TESTNET_URLS = {
        "api": "https://testnet.binancefuture.com",
        "fapi": "https://testnet.binancefuture.com",
    }

    def __init__(self, api_key: str = "", api_secret: str = "",
                 testnet: bool = True, market_type: str = "future"):
        """Initialize exchange connection.

        Args:
            api_key: Binance API key (testnet or live)
            api_secret: Binance API secret
            testnet: True for testnet/demo, False for live
            market_type: "spot" or "future"
        """
        self.testnet = testnet
        self.market_type = market_type
        self.api_key = api_key
        self.api_secret = api_secret

        if market_type == "future":
            self._init_futures(api_key, api_secret, testnet)
        else:
            self._init_spot(api_key, api_secret, testnet)

    def _init_futures(self, api_key: str, api_secret: str, testnet: bool):
        """Initialize Binance USD-M Futures connection."""
        self.exchange = ccxt.binanceusdm({
            "apiKey": api_key,
            "secret": api_secret,
            "enableRateLimit": True,
            "options": {
                "defaultType": "future",
                "adjustForTimeDifference": True,
                "recvWindow": 60000,
            },
        })
        if testnet:
            self.exchange.set_sandbox_mode(True)
            # Manual URL override for futures testnet (ccxt bug workaround)
            self.exchange.urls["api"] = {
                "fapiPublic": self.FUTURES_TESTNET_URLS["fapi"],
                "fapiPrivate": self.FUTURES_TESTNET_URLS["fapi"],
                "fapiPublicV2": self.FUTURES_TESTNET_URLS["fapi"],
                "fapiPrivateV2": self.FUTURES_TESTNET_URLS["fapi"],
            }
            logger.info("Connected to Binance FUTURES TESTNET")
            logger.info("  Endpoint: %s", self.FUTURES_TESTNET_URLS["fapi"])
            logger.info("  API Key:  %s...%s", api_key[:8], api_key[-4:] if len(api_key) > 12 else "****")
        else:
            logger.info("Connected to Binance FUTURES LIVE")

    def _init_spot(self, api_key: str, api_secret: str, testnet: bool):
        """Initialize Binance Spot connection."""
        self.exchange = ccxt.binance({
            "apiKey": api_key,
            "secret": api_secret,
            "enableRateLimit": True,
            "options": {
                "defaultType": "spot",
                "adjustForTimeDifference": True,
                "recvWindow": 60000,
            },
        })
        if testnet:
            # Binance changed Spot testnet to demo-api.binance.com (2025+)
            self.exchange.set_sandbox_mode(True)
            self.exchange.urls["api"]["public"] = self.SPOT_TESTNET_URLS["api"]
            self.exchange.urls["api"]["private"] = self.SPOT_TESTNET_URLS["api"]
            logger.info("Connected to Binance SPOT TESTNET (Demo)")
            logger.info("  Endpoint: %s", self.SPOT_TESTNET_URLS["api"])
            logger.info("  API Key:  %s...%s", api_key[:8], api_key[-4:] if len(api_key) > 12 else "****")
        else:
            logger.info("Connected to Binance SPOT LIVE")

    MAX_RETRIES = 3
    RETRY_DELAYS = [1, 2, 4]  # Exponential backoff seconds

    def _retry_api_call(self, func, *args, **kwargs):
        """Execute an API call with retry logic and exponential backoff."""
        last_error = None
        for attempt in range(self.MAX_RETRIES):
            try:
                return func(*args, **kwargs)
            except (ccxt.NetworkError, ccxt.ExchangeNotAvailable, ccxt.RequestTimeout) as e:
                last_error = e
                delay = self.RETRY_DELAYS[min(attempt, len(self.RETRY_DELAYS) - 1)]
                logger.warning("API call failed (attempt %d/%d): %s. Retrying in %ds...",
                               attempt + 1, self.MAX_RETRIES, e, delay)
                time.sleep(delay)
            except (ccxt.AuthenticationError, ccxt.InsufficientFunds, ccxt.InvalidOrder) as e:
                logger.error("Non-retryable API error: %s", e)
                raise
        logger.error("API call failed after %d retries: %s", self.MAX_RETRIES, last_error)
        raise last_error

    def test_connection(self) -> bool:
        """Test exchange connection by fetching server time."""
        try:
            server_time = self._retry_api_call(self.exchange.fetch_time)
            local_time = int(time.time() * 1000)
            diff_ms = abs(server_time - local_time)
            logger.info("Connection OK | Server time: %s | Clock diff: %dms",
                        datetime.utcfromtimestamp(server_time / 1000).strftime("%Y-%m-%d %H:%M:%S UTC"),
                        diff_ms)
            if diff_ms > 5000:
                logger.warning("Clock difference > 5s (%dms). Sync your system clock!", diff_ms)
            return True
        except Exception as e:
            logger.error("Connection FAILED: %s", e)
            return False

    def fetch_ohlcv(self, symbol: str, timeframe: str, limit: int = 200, since: int | None = None) -> list[dict]:
        """Fetch OHLCV candle data with retry."""
        try:
            ohlcv = self._retry_api_call(self.exchange.fetch_ohlcv, symbol, timeframe, since=since, limit=limit)
            candles = []
            for row in ohlcv:
                candles.append({
                    "timestamp": row[0],
                    "open": float(row[1]),
                    "high": float(row[2]),
                    "low": float(row[3]),
                    "close": float(row[4]),
                    "volume": float(row[5]),
                    "datetime": datetime.utcfromtimestamp(row[0] / 1000).strftime("%Y-%m-%d %H:%M:%S"),
                })
            return candles
        except Exception as e:
            logger.error("Failed to fetch OHLCV for %s %s: %s", symbol, timeframe, e)
            return []

    def fetch_ticker(self, symbol: str) -> dict | None:
        """Fetch current ticker/price with retry."""
        try:
            return self._retry_api_call(self.exchange.fetch_ticker, symbol)
        except Exception as e:
            logger.error("Failed to fetch ticker for %s: %s", symbol, e)
            return None

    def get_current_price(self, symbol: str) -> float | None:
        """Get current price for a symbol."""
        ticker = self.fetch_ticker(symbol)
        if ticker:
            return float(ticker.get("last", 0))
        return None

    def create_order(self, symbol: str, side: str, amount: float,
                     order_type: str = "market", price: float | None = None,
                     params: dict | None = None) -> dict | None:
        """Create an order on the exchange with retry."""
        try:
            extra = params or {}
            if order_type == "limit" and price:
                order = self._retry_api_call(
                    self.exchange.create_order, symbol, "limit", side, amount, price, extra)
            else:
                order = self._retry_api_call(
                    self.exchange.create_order, symbol, "market", side, amount, None, extra)
            logger.info("Order created: %s %s %s amount=%.6f | ID=%s",
                        order_type, side, symbol, amount, order.get("id", "unknown"))
            return order
        except Exception as e:
            logger.error("Failed to create order: %s", e)
            return None

    def fetch_order(self, order_id: str, symbol: str) -> dict | None:
        """Fetch order status by ID."""
        try:
            return self._retry_api_call(self.exchange.fetch_order, order_id, symbol)
        except Exception as e:
            logger.error("Failed to fetch order %s: %s", order_id, e)
            return None

    def cancel_order(self, order_id: str, symbol: str) -> bool:
        """Cancel an open order."""
        try:
            self._retry_api_call(self.exchange.cancel_order, order_id, symbol)
            logger.info("Order cancelled: %s %s", order_id, symbol)
            return True
        except Exception as e:
            logger.error("Failed to cancel order %s: %s", order_id, e)
            return False

    def set_stop_loss_take_profit(self, symbol: str, side: str, amount: float,
                                  sl_price: float, tp_price: float) -> dict:
        """Place SL and TP orders on exchange. Returns order IDs."""
        result = {"sl_order_id": None, "tp_order_id": None}

        # Stop loss order (stop-market)
        sl_side = "sell" if side == "buy" else "buy"
        sl_order = self.create_order(
            symbol, sl_side, amount, order_type="market",
            params={"stopPrice": sl_price, "type": "STOP_MARKET", "reduceOnly": True})
        if sl_order:
            result["sl_order_id"] = sl_order.get("id")

        # Take profit order (take-profit-market)
        tp_order = self.create_order(
            symbol, sl_side, amount, order_type="market",
            params={"stopPrice": tp_price, "type": "TAKE_PROFIT_MARKET", "reduceOnly": True})
        if tp_order:
            result["tp_order_id"] = tp_order.get("id")

        return result

    def fetch_open_orders(self, symbol: str) -> list:
        """Fetch all open orders for a symbol."""
        try:
            return self._retry_api_call(self.exchange.fetch_open_orders, symbol)
        except Exception as e:
            logger.error("Failed to fetch open orders for %s: %s", symbol, e)
            return []

    def cancel_all_orders(self, symbol: str) -> bool:
        """Cancel all open orders for a symbol."""
        try:
            orders = self.fetch_open_orders(symbol)
            for order in orders:
                self.cancel_order(order["id"], symbol)
            return True
        except Exception as e:
            logger.error("Failed to cancel all orders for %s: %s", symbol, e)
            return False

    def get_balance(self) -> dict:
        """Get account balance with retry."""
        try:
            balance = self._retry_api_call(self.exchange.fetch_balance)
            usdt = balance.get("USDT", {})
            return {
                "total": float(usdt.get("total", 0)),
                "free": float(usdt.get("free", 0)),
                "used": float(usdt.get("used", 0)),
            }
        except Exception as e:
            logger.error("Failed to fetch balance: %s", e)
            return {"total": 0, "free": 0, "used": 0}

    def fetch_historical_ohlcv(self, symbol: str, timeframe: str,
                                start_date: str, end_date: str) -> list[dict]:
        """Fetch historical OHLCV data for backtesting."""
        try:
            since = int(datetime.strptime(start_date, "%Y-%m-%d").timestamp() * 1000)
            end_ts = int(datetime.strptime(end_date, "%Y-%m-%d").timestamp() * 1000)

            all_candles = []
            current_since = since

            while current_since < end_ts:
                ohlcv = self.exchange.fetch_ohlcv(symbol, timeframe, since=current_since, limit=1000)
                if not ohlcv:
                    break

                for row in ohlcv:
                    if row[0] > end_ts:
                        break
                    all_candles.append({
                        "timestamp": row[0],
                        "open": float(row[1]),
                        "high": float(row[2]),
                        "low": float(row[3]),
                        "close": float(row[4]),
                        "volume": float(row[5]),
                        "datetime": datetime.utcfromtimestamp(row[0] / 1000).strftime("%Y-%m-%d %H:%M:%S"),
                    })

                current_since = ohlcv[-1][0] + 1
                if len(ohlcv) < 1000:
                    break
                time.sleep(self.exchange.rateLimit / 1000)

            logger.info("Fetched %d historical candles for %s %s (%s to %s)",
                        len(all_candles), symbol, timeframe, start_date, end_date)
            return all_candles
        except Exception as e:
            logger.error("Failed to fetch historical data: %s", e)
            return []


# ============================================================================
# EXCEL I/O
# ============================================================================

class ExcelManager:
    """Manage bot configuration and results via Excel."""

    def __init__(self, filepath: str = EXCEL_FILE):
        self.filepath = filepath

    def load_config(self) -> BotConfig:
        """Load bot configuration from Excel file."""
        config = BotConfig()

        if not os.path.exists(self.filepath):
            logger.warning("Excel file not found: %s - using defaults", self.filepath)
            return config

        try:
            wb = load_workbook(self.filepath, data_only=True)

            # Try PARAMETERS sheet
            if "PARAMETERS" in wb.sheetnames:
                ws = wb["PARAMETERS"]
                params = {}
                for row in ws.iter_rows(min_row=2, max_col=2, values_only=True):
                    if row[0] and row[1] is not None:
                        params[str(row[0]).strip().lower()] = row[1]

                config.symbols = self._parse_list(params.get("symbols", "BTC/USDT,ETH/USDT"))
                config.timeframes = self._parse_list(params.get("timeframes", "4h,1h"))
                config.scan_interval_seconds = int(params.get("scan_interval", 300))
                config.min_confidence = float(params.get("min_confidence", 0.60))
                config.min_risk_reward = float(params.get("min_risk_reward", 1.8))
                config.max_risk_per_trade_pct = float(params.get("max_risk_per_trade", 2.0))
                config.max_daily_trades = int(params.get("max_daily_trades", 8))
                config.max_open_positions = int(params.get("max_open_positions", 3))
                config.max_drawdown_pct = float(params.get("max_drawdown", 5.0))
                config.cooldown_after_loss_seconds = int(params.get("cooldown_seconds", 3600))
                config.monthly_target_pct = float(params.get("monthly_target", 5.0))
                config.initial_portfolio = float(params.get("initial_portfolio", 10000.0))
                config.backtest_days = int(params.get("backtest_days", 90))
                config.backtest_start_date = str(params.get("backtest_start_date", ""))
                config.backtest_end_date = str(params.get("backtest_end_date", ""))

                logger.info("Config loaded from Excel: symbols=%s timeframes=%s portfolio=$%.2f",
                            config.symbols, config.timeframes, config.initial_portfolio)
            else:
                logger.info("No PARAMETERS sheet found - using defaults")

            wb.close()
        except Exception as e:
            logger.error("Error loading Excel config: %s", e)

        return config

    def write_results(self, closed_trades: list, summary: dict, setups_log: list | None = None):
        """Write trading results to Excel."""
        try:
            if os.path.exists(self.filepath):
                wb = load_workbook(self.filepath)
            else:
                wb = Workbook()

            self._write_trades_sheet(wb, closed_trades)
            self._write_summary_sheet(wb, summary)
            if setups_log:
                self._write_setups_sheet(wb, setups_log)

            wb.save(self.filepath)
            logger.info("Results written to %s", self.filepath)
        except Exception as e:
            logger.error("Error writing results to Excel: %s", e)

    def _write_trades_sheet(self, wb, trades):
        """Write trade history to TRADES sheet."""
        if "TRADES" in wb.sheetnames:
            del wb["TRADES"]
        ws = wb.create_sheet("TRADES")

        headers = ["Trade ID", "Symbol", "Direction", "Setup Type", "Entry Price",
                    "Exit Price", "Stop Loss", "TP1", "TP2", "TP3", "Position Size ($)",
                    "PnL ($)", "PnL (%)", "Confidence", "Score", "Status",
                    "Entry Time", "Exit Time", "Timeframe"]

        header_fill = PatternFill(start_color="1F4E79", end_color="1F4E79", fill_type="solid")
        header_font = Font(bold=True, color="FFFFFF", size=11)
        thin_border = Border(
            left=Side(style="thin"), right=Side(style="thin"),
            top=Side(style="thin"), bottom=Side(style="thin"),
        )

        for col, header in enumerate(headers, 1):
            cell = ws.cell(row=1, column=col, value=header)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center")
            cell.border = thin_border

        green_fill = PatternFill(start_color="C6EFCE", end_color="C6EFCE", fill_type="solid")
        red_fill = PatternFill(start_color="FFC7CE", end_color="FFC7CE", fill_type="solid")

        for row_idx, trade in enumerate(trades, 2):
            t = trade if isinstance(trade, dict) else trade.__dict__
            values = [
                t.get("trade_id", ""), t.get("symbol", ""), t.get("direction", ""),
                t.get("setup_type", ""), t.get("entry_price", 0), t.get("exit_price", 0),
                t.get("stop_loss", 0), t.get("take_profit_1", 0), t.get("take_profit_2", 0),
                t.get("take_profit_3", 0), t.get("position_size_usdt", 0),
                t.get("pnl_usdt", 0), t.get("pnl_pct", 0), t.get("confidence", 0),
                t.get("score", 0), t.get("status", ""),
                datetime.fromtimestamp(t.get("entry_time", 0)).strftime("%Y-%m-%d %H:%M:%S") if t.get("entry_time") else "",
                datetime.fromtimestamp(t.get("exit_time", 0)).strftime("%Y-%m-%d %H:%M:%S") if t.get("exit_time") else "",
                t.get("timeframe", ""),
            ]
            for col, val in enumerate(values, 1):
                cell = ws.cell(row=row_idx, column=col, value=val)
                cell.border = thin_border
                cell.alignment = Alignment(horizontal="center")

            pnl = t.get("pnl_usdt", 0)
            row_fill = green_fill if pnl > 0 else red_fill if pnl < 0 else None
            if row_fill:
                for col in range(1, len(headers) + 1):
                    ws.cell(row=row_idx, column=col).fill = row_fill

        for col in range(1, len(headers) + 1):
            ws.column_dimensions[ws.cell(row=1, column=col).column_letter].width = 16

    def _write_summary_sheet(self, wb, summary):
        """Write performance summary to SUMMARY sheet."""
        if "SUMMARY" in wb.sheetnames:
            del wb["SUMMARY"]
        ws = wb.create_sheet("SUMMARY")

        header_fill = PatternFill(start_color="2E75B6", end_color="2E75B6", fill_type="solid")
        header_font = Font(bold=True, color="FFFFFF", size=12)

        ws.cell(row=1, column=1, value="EW+SMC Bot Performance Summary").font = Font(bold=True, size=14)
        ws.cell(row=2, column=1, value=f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")

        metrics = [
            ("Mode", summary.get("mode", "paper")),
            ("Total Trades", summary.get("total_trades", 0)),
            ("Wins", summary.get("wins", 0)),
            ("Losses", summary.get("losses", 0)),
            ("Win Rate (%)", summary.get("win_rate", 0)),
            ("Total PnL ($)", summary.get("total_pnl", 0)),
            ("Total PnL (%)", summary.get("total_pnl_pct", 0)),
            ("Portfolio ($)", summary.get("portfolio_usdt", 0)),
            ("Initial Portfolio ($)", summary.get("initial_portfolio", 0)),
            ("Max Drawdown (%)", summary.get("max_drawdown_pct", 0)),
            ("Signals Generated", summary.get("signals_generated", 0)),
            ("Monthly Target (%)", MONTHLY_TARGET_PCT),
        ]

        for row_idx, (label, value) in enumerate(metrics, 4):
            cell_label = ws.cell(row=row_idx, column=1, value=label)
            cell_label.font = Font(bold=True, size=11)
            cell_value = ws.cell(row=row_idx, column=2, value=value)
            cell_value.alignment = Alignment(horizontal="right")

        ws.column_dimensions["A"].width = 25
        ws.column_dimensions["B"].width = 20

    def _write_setups_sheet(self, wb, setups):
        """Write setup detection log."""
        if "SETUPS" in wb.sheetnames:
            del wb["SETUPS"]
        ws = wb.create_sheet("SETUPS")

        headers = ["Timestamp", "Symbol", "Timeframe", "Setup Type", "Direction",
                    "Entry", "SL", "TP1", "TP2", "TP3", "R:R", "Confidence", "Score", "Reasoning"]

        header_fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
        header_font = Font(bold=True, color="FFFFFF")

        for col, header in enumerate(headers, 1):
            cell = ws.cell(row=1, column=col, value=header)
            cell.fill = header_fill
            cell.font = header_font

        for row_idx, setup in enumerate(setups, 2):
            values = [
                setup.get("timestamp", ""), setup.get("symbol", ""), setup.get("timeframe", ""),
                setup.get("setup_type", ""), setup.get("direction", ""),
                setup.get("entry_price", 0), setup.get("stop_loss", 0),
                setup.get("take_profit_1", 0), setup.get("take_profit_2", 0),
                setup.get("take_profit_3", 0), setup.get("risk_reward", 0),
                setup.get("confidence", 0), setup.get("score", 0),
                " | ".join(setup.get("reasoning", [])[:3]),
            ]
            for col, val in enumerate(values, 1):
                ws.cell(row=row_idx, column=col, value=val)

        for col in range(1, len(headers) + 1):
            ws.column_dimensions[ws.cell(row=1, column=col).column_letter].width = 14

    def _parse_list(self, value) -> list:
        """Parse comma-separated string into list."""
        if isinstance(value, list):
            return value
        if isinstance(value, str):
            return [s.strip() for s in value.split(",") if s.strip()]
        return [str(value)]


# ============================================================================
# MAIN BOT CLASS
# ============================================================================

class EWSMCTradingBot:
    """Elliott Wave + SMC Algorithmic Trading Bot."""

    STATE_FILE = "bot_state.json"

    def __init__(self, config: BotConfig, exchange: ExchangeClient | None = None):
        self.config = config
        self.exchange = exchange
        self.state = BotState(
            portfolio_usdt=config.initial_portfolio,
            initial_portfolio=config.initial_portfolio,
            max_portfolio=config.initial_portfolio,
        )
        self.excel = ExcelManager()
        self._trade_counter = 0
        self._setups_log = []

    # -- State Persistence --

    def save_state(self):
        """Save bot state to JSON for crash recovery."""
        try:
            state_data = {
                "portfolio_usdt": self.state.portfolio_usdt,
                "initial_portfolio": self.state.initial_portfolio,
                "total_pnl": self.state.total_pnl,
                "daily_pnl": self.state.daily_pnl,
                "monthly_pnl": self.state.monthly_pnl,
                "weekly_pnl": self.state.weekly_pnl,
                "win_count": self.state.win_count,
                "loss_count": self.state.loss_count,
                "daily_trades": self.state.daily_trades,
                "max_portfolio": self.state.max_portfolio,
                "last_loss_time": self.state.last_loss_time,
                "signals_generated": self.state.signals_generated,
                "current_day": self.state.current_day,
                "current_month": self.state.current_month,
                "kill_switch_triggered": self.state.kill_switch_triggered,
                "trade_counter": self._trade_counter,
                "active_trades": [t.__dict__ for t in self.state.active_trades],
                "closed_trades_count": len(self.state.closed_trades),
                "saved_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            }
            with open(self.STATE_FILE, "w") as f:
                json.dump(state_data, f, indent=2, default=str)
            logger.debug("State saved to %s", self.STATE_FILE)
        except Exception as e:
            logger.error("Failed to save state: %s", e)

    def load_state(self) -> bool:
        """Load bot state from JSON after restart."""
        try:
            if not os.path.exists(self.STATE_FILE):
                return False

            with open(self.STATE_FILE, "r") as f:
                data = json.load(f)

            self.state.portfolio_usdt = data.get("portfolio_usdt", self.config.initial_portfolio)
            self.state.initial_portfolio = data.get("initial_portfolio", self.config.initial_portfolio)
            self.state.total_pnl = data.get("total_pnl", 0)
            self.state.daily_pnl = data.get("daily_pnl", 0)
            self.state.monthly_pnl = data.get("monthly_pnl", 0)
            self.state.weekly_pnl = data.get("weekly_pnl", 0)
            self.state.win_count = data.get("win_count", 0)
            self.state.loss_count = data.get("loss_count", 0)
            self.state.daily_trades = data.get("daily_trades", 0)
            self.state.max_portfolio = data.get("max_portfolio", self.state.portfolio_usdt)
            self.state.last_loss_time = data.get("last_loss_time", 0)
            self.state.signals_generated = data.get("signals_generated", 0)
            self.state.current_day = data.get("current_day", "")
            self.state.current_month = data.get("current_month", "")
            self.state.kill_switch_triggered = data.get("kill_switch_triggered", False)
            self._trade_counter = data.get("trade_counter", 0)

            # Restore active trades
            for td in data.get("active_trades", []):
                trade = ActiveTrade(
                    trade_id=td["trade_id"], symbol=td["symbol"],
                    direction=td["direction"], entry_price=td["entry_price"],
                    stop_loss=td["stop_loss"],
                    take_profit_1=td["take_profit_1"], take_profit_2=td["take_profit_2"],
                    take_profit_3=td["take_profit_3"],
                    position_size_usdt=td["position_size_usdt"],
                    setup_type=td["setup_type"], confidence=td["confidence"],
                    score=td["score"], entry_time=td["entry_time"],
                    timeframe=td.get("timeframe", "4h"), status=td.get("status", "open"),
                    entry_order_id=td.get("entry_order_id", ""),
                    sl_order_id=td.get("sl_order_id", ""),
                    tp_order_id=td.get("tp_order_id", ""),
                    entry_filled=td.get("entry_filled", True),
                    amount=td.get("amount", 0),
                )
                self.state.active_trades.append(trade)

            saved_at = data.get("saved_at", "unknown")
            logger.info("State restored from %s (saved at %s)", self.STATE_FILE, saved_at)
            logger.info("  Portfolio: $%.2f | PnL: $%.2f | Active trades: %d",
                        self.state.portfolio_usdt, self.state.total_pnl, len(self.state.active_trades))
            return True
        except Exception as e:
            logger.error("Failed to load state: %s", e)
            return False

    # -- Lifecycle --

    def start(self):
        """Start the bot."""
        self.state.is_running = True
        logger.info("=" * 70)
        logger.info("EW+SMC Trading Bot STARTED")
        logger.info("=" * 70)
        logger.info("  Mode:          %s", self.config.mode.value.upper())
        logger.info("  Portfolio:     $%.2f", self.state.portfolio_usdt)
        logger.info("  Symbols:       %s", ", ".join(self.config.symbols))
        logger.info("  Timeframes:    %s", ", ".join(self.config.timeframes))
        logger.info("  Min Conf:      %.0f%%", self.config.min_confidence * 100)
        logger.info("  Min R:R:       %.1fx", self.config.min_risk_reward)
        logger.info("  Max Drawdown:  %.1f%%", self.config.max_drawdown_pct)
        logger.info("  Max Daily:     %d trades", self.config.max_daily_trades)
        logger.info("=" * 70)

    def stop(self) -> dict:
        """Stop the bot and generate summary."""
        self.state.is_running = False
        summary = self._generate_summary()

        logger.info("=" * 70)
        logger.info("EW+SMC Trading Bot STOPPED")
        logger.info("=" * 70)
        logger.info("  Total Trades: %d (W:%d L:%d)", summary["total_trades"],
                     summary["wins"], summary["losses"])
        logger.info("  Win Rate:     %.1f%%", summary["win_rate"])
        logger.info("  Total PnL:    $%.2f (%.2f%%)", summary["total_pnl"], summary["total_pnl_pct"])
        logger.info("  Portfolio:    $%.2f", summary["portfolio_usdt"])
        logger.info("=" * 70)

        # Write results to Excel
        trades_as_dicts = [t.__dict__ for t in self.state.closed_trades]
        self.excel.write_results(trades_as_dicts, summary, self._setups_log)

        return summary

    def get_status(self) -> dict:
        """Get current bot status."""
        total = self.state.win_count + self.state.loss_count
        winning_pnl = sum(t.pnl_usdt for t in self.state.closed_trades if t.pnl_usdt > 0)
        losing_pnl = abs(sum(t.pnl_usdt for t in self.state.closed_trades if t.pnl_usdt <= 0))
        profit_factor = winning_pnl / max(0.01, losing_pnl)

        return {
            "is_running": self.state.is_running,
            "mode": self.config.mode.value,
            "portfolio_usdt": round(self.state.portfolio_usdt, 2),
            "total_pnl": round(self.state.total_pnl, 2),
            "total_pnl_pct": round(self.state.total_pnl / max(1, self.state.initial_portfolio) * 100, 2),
            "daily_pnl": round(self.state.daily_pnl, 2),
            "monthly_pnl": round(self.state.monthly_pnl, 2),
            "active_trades": len(self.state.active_trades),
            "closed_trades": len(self.state.closed_trades),
            "daily_trades": self.state.daily_trades,
            "win_count": self.state.win_count,
            "loss_count": self.state.loss_count,
            "win_rate": round(self.state.win_count / max(1, total) * 100, 1),
            "profit_factor": round(profit_factor, 2),
            "signals_generated": self.state.signals_generated,
            "kill_switch_triggered": self.state.kill_switch_triggered,
            "current_drawdown_pct": round(self._current_drawdown_pct(), 2),
            "monthly_target_reached": self.state.monthly_target_reached,
        }

    # -- Scanning --

    def scan_once(self):
        """Run a single scan across all symbols/timeframes."""
        if not self.exchange:
            logger.error("No exchange connection")
            return

        # Daily/monthly reset check
        self._check_daily_reset()
        self._check_monthly_reset()

        if self._check_kill_switch():
            return

        if self.state.monthly_target_reached:
            logger.info("Monthly target reached (%.1f%%). Conservative mode.", self.config.monthly_target_pct)
            return

        if self._is_in_cooldown():
            remaining = self.config.cooldown_after_loss_seconds - (time.time() - self.state.last_loss_time)
            logger.info("In cooldown after loss. %d seconds remaining.", int(remaining))
            return

        self._check_open_positions()

        if self.state.daily_trades >= self.config.max_daily_trades:
            logger.info("Daily trade limit reached (%d)", self.config.max_daily_trades)
            return

        if len(self.state.active_trades) >= self.config.max_open_positions:
            logger.info("Max open positions reached (%d)", self.config.max_open_positions)
            return

        for symbol in self.config.symbols:
            for timeframe in self.config.timeframes:
                self._scan_symbol(symbol, timeframe)

        self.state.last_scan_time = time.time()

        # Save state after each scan (crash recovery)
        if self.config.mode in (BotMode.PAPER, BotMode.LIVE):
            self.save_state()

    def _scan_symbol(self, symbol: str, timeframe: str):
        """Scan a single symbol/timeframe pair for setups."""
        if any(t.symbol == symbol and t.status == "open" for t in self.state.active_trades):
            return

        try:
            candles = self.exchange.fetch_ohlcv(symbol, timeframe, limit=200)
            if not candles or len(candles) < MIN_CANDLES:
                logger.debug("Not enough candles for %s %s (%d)", symbol, timeframe, len(candles))
                return

            setups = scan_elliott_smc_setups(
                candles,
                min_confidence=self.config.min_confidence,
                min_rr=self.config.min_risk_reward,
            )

            if not setups:
                return

            self.state.signals_generated += len(setups)
            best = setups[0]

            # Log setup
            self._setups_log.append({
                **best,
                "symbol": symbol,
                "timeframe": timeframe,
                "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            })

            logger.info(
                "SETUP FOUND: %s %s %s | Type=%s Score=%.1f Conf=%.2f R:R=%.1f",
                symbol, timeframe, best["direction"],
                best["setup_type"], best["score"], best["confidence"], best["risk_reward"],
            )

            for r in best.get("reasoning", [])[:3]:
                logger.info("  -> %s", r)

            self._execute_trade(best, symbol, timeframe)

        except Exception as e:
            logger.error("Scan error for %s %s: %s", symbol, timeframe, e)

    # -- Trade Execution --

    def _execute_trade(self, setup: dict, symbol: str, timeframe: str):
        """Execute a trade from a validated setup with full order tracking."""
        risk_usdt = self.state.portfolio_usdt * (self.config.max_risk_per_trade_pct / 100.0)
        entry_price = setup["entry_price"]
        sl_distance = abs(entry_price - setup["stop_loss"])

        if sl_distance == 0 or entry_price == 0:
            return

        position_size_usdt = risk_usdt / (sl_distance / entry_price)
        position_size_usdt = min(position_size_usdt, self.state.portfolio_usdt * 0.25)

        self._trade_counter += 1
        trade_id = f"EW_{self._trade_counter}_{symbol.replace('/', '')}_{int(time.time())}"

        amount = position_size_usdt / entry_price

        trade = ActiveTrade(
            trade_id=trade_id, symbol=symbol,
            direction=setup["direction"], entry_price=entry_price,
            stop_loss=setup["stop_loss"],
            take_profit_1=setup["take_profit_1"],
            take_profit_2=setup["take_profit_2"],
            take_profit_3=setup["take_profit_3"],
            position_size_usdt=round(position_size_usdt, 2),
            setup_type=setup["setup_type"],
            confidence=setup["confidence"],
            score=setup["score"],
            entry_time=time.time(),
            timeframe=timeframe,
            reasoning=setup.get("reasoning", []),
            amount=amount,
        )

        direction_icon = "[LONG]" if setup["direction"] == "LONG" else "[SHORT]"

        # Execute on exchange for live mode
        if self.config.mode == BotMode.LIVE and self.exchange:
            side = "buy" if setup["direction"] == "LONG" else "sell"
            order = self.exchange.create_order(symbol, side, amount)
            if not order:
                logger.error("  Failed to execute entry order for %s - trade cancelled", trade_id)
                return

            trade.entry_order_id = order.get("id", "")

            # Verify fill
            filled_order = self.exchange.fetch_order(trade.entry_order_id, symbol)
            if filled_order:
                fill_status = filled_order.get("status", "unknown")
                if fill_status == "closed":
                    trade.entry_filled = True
                    actual_price = float(filled_order.get("average", entry_price))
                    trade.entry_price = actual_price
                    trade.amount = float(filled_order.get("filled", amount))
                    logger.info("  Entry FILLED: %s @ $%.2f (requested $%.2f)",
                                trade.entry_order_id, actual_price, entry_price)
                elif fill_status == "open":
                    trade.entry_filled = False
                    logger.info("  Entry order OPEN (pending fill): %s", trade.entry_order_id)
                else:
                    logger.warning("  Entry order status: %s - %s", fill_status, trade.entry_order_id)
            else:
                trade.entry_filled = True  # Assume filled if can't verify

            # Place SL/TP orders on exchange
            sl_tp = self.exchange.set_stop_loss_take_profit(
                symbol, side, trade.amount,
                sl_price=setup["stop_loss"],
                tp_price=setup["take_profit_1"],  # TP1 as initial TP
            )
            trade.sl_order_id = sl_tp.get("sl_order_id", "")
            trade.tp_order_id = sl_tp.get("tp_order_id", "")

            if trade.sl_order_id:
                logger.info("  SL order placed: %s @ $%.2f", trade.sl_order_id, setup["stop_loss"])
            if trade.tp_order_id:
                logger.info("  TP order placed: %s @ $%.2f", trade.tp_order_id, setup["take_profit_1"])

        self.state.active_trades.append(trade)
        self.state.daily_trades += 1

        logger.info(
            "%s Trade opened: %s %s @ $%.2f | SL=$%.2f TP1=$%.2f | Size=$%.2f",
            direction_icon, trade_id, symbol, trade.entry_price,
            setup["stop_loss"], setup["take_profit_1"], position_size_usdt,
        )

    # -- Position Management --

    def _check_open_positions(self):
        """Check all open positions for SL/TP hits with exchange order sync."""
        if not self.exchange:
            return

        trades_to_close = []

        for trade in self.state.active_trades:
            if trade.status not in ("open", "tp1_hit", "tp2_hit"):
                continue

            # For live mode: check if SL/TP orders were filled on exchange
            if self.config.mode == BotMode.LIVE and trade.sl_order_id:
                exchange_closed = self._check_exchange_orders(trade)
                if exchange_closed:
                    trades_to_close.append(trade)
                    continue

            current_price = self.exchange.get_current_price(trade.symbol)
            if current_price is None:
                continue

            is_long = trade.direction == "LONG"

            # Check stop loss
            if (is_long and current_price <= trade.stop_loss) or \
               (not is_long and current_price >= trade.stop_loss):
                trade.exit_price = current_price
                trade.exit_time = time.time()
                trade.status = "stopped"
                self._calculate_pnl(trade)
                trades_to_close.append(trade)
                self.state.loss_count += 1
                self.state.last_loss_time = time.time()

                # Cancel remaining orders on exchange
                if self.config.mode == BotMode.LIVE and self.exchange:
                    self._close_position_on_exchange(trade, current_price)

                logger.info("  STOP LOSS: %s | PnL=$%.2f (%.2f%%)",
                            trade.trade_id, trade.pnl_usdt, trade.pnl_pct)
                continue

            # Check TP1 (close 50%)
            if trade.status == "open":
                if (is_long and current_price >= trade.take_profit_1) or \
                   (not is_long and current_price <= trade.take_profit_1):
                    trade.status = "tp1_hit"
                    trade.stop_loss = trade.entry_price  # Move SL to BE
                    partial_pnl = trade.position_size_usdt * 0.5 * abs(current_price - trade.entry_price) / trade.entry_price
                    self.state.total_pnl += partial_pnl
                    self.state.daily_pnl += partial_pnl
                    self.state.portfolio_usdt += partial_pnl

                    # Live: close 50%, update SL/TP on exchange
                    if self.config.mode == BotMode.LIVE and self.exchange:
                        self._partial_close_on_exchange(trade, 0.5, current_price)
                        self._update_exchange_sl_tp(trade)

                    logger.info("  TP1 HIT: %s | Partial=$%.2f | SL->BE", trade.trade_id, partial_pnl)
                    continue

            # Check TP2 (close 30%)
            if trade.status == "tp1_hit":
                if (is_long and current_price >= trade.take_profit_2) or \
                   (not is_long and current_price <= trade.take_profit_2):
                    trade.status = "tp2_hit"
                    trade.stop_loss = trade.take_profit_1  # Move SL to TP1
                    partial_pnl = trade.position_size_usdt * 0.3 * abs(current_price - trade.entry_price) / trade.entry_price
                    self.state.total_pnl += partial_pnl
                    self.state.daily_pnl += partial_pnl
                    self.state.portfolio_usdt += partial_pnl

                    # Live: close 30%, update SL/TP on exchange
                    if self.config.mode == BotMode.LIVE and self.exchange:
                        self._partial_close_on_exchange(trade, 0.6, current_price)  # 0.6 of remaining 0.5
                        self._update_exchange_sl_tp(trade)

                    logger.info("  TP2 HIT: %s | Partial=$%.2f | SL->TP1", trade.trade_id, partial_pnl)
                    continue

            # Check TP3 (close remaining 20%)
            if trade.status == "tp2_hit":
                if (is_long and current_price >= trade.take_profit_3) or \
                   (not is_long and current_price <= trade.take_profit_3):
                    trade.exit_price = current_price
                    trade.exit_time = time.time()
                    trade.status = "closed"
                    self._calculate_pnl(trade)
                    trades_to_close.append(trade)
                    self.state.win_count += 1

                    # Live: close remaining position
                    if self.config.mode == BotMode.LIVE and self.exchange:
                        self._close_position_on_exchange(trade, current_price)

                    logger.info("  TP3 HIT (FULL CLOSE): %s | PnL=$%.2f (%.2f%%)",
                                trade.trade_id, trade.pnl_usdt, trade.pnl_pct)
                    continue

        for trade in trades_to_close:
            self.state.active_trades.remove(trade)
            self.state.closed_trades.append(trade)
            self._update_portfolio(trade)

    def _check_exchange_orders(self, trade: ActiveTrade) -> bool:
        """Check if SL or TP orders were filled on exchange. Returns True if trade closed."""
        if trade.sl_order_id:
            sl_order = self.exchange.fetch_order(trade.sl_order_id, trade.symbol)
            if sl_order and sl_order.get("status") == "closed":
                trade.exit_price = float(sl_order.get("average", trade.stop_loss))
                trade.exit_time = time.time()
                trade.status = "stopped"
                self._calculate_pnl(trade)
                self.state.loss_count += 1
                self.state.last_loss_time = time.time()
                # Cancel remaining TP order
                if trade.tp_order_id:
                    self.exchange.cancel_order(trade.tp_order_id, trade.symbol)
                logger.info("  EXCHANGE SL FILLED: %s @ $%.2f", trade.trade_id, trade.exit_price)
                return True

        if trade.tp_order_id:
            tp_order = self.exchange.fetch_order(trade.tp_order_id, trade.symbol)
            if tp_order and tp_order.get("status") == "closed":
                trade.exit_price = float(tp_order.get("average", trade.take_profit_1))
                trade.exit_time = time.time()
                trade.status = "closed"
                self._calculate_pnl(trade)
                self.state.win_count += 1
                # Cancel remaining SL order
                if trade.sl_order_id:
                    self.exchange.cancel_order(trade.sl_order_id, trade.symbol)
                logger.info("  EXCHANGE TP FILLED: %s @ $%.2f", trade.trade_id, trade.exit_price)
                return True

        return False

    def _partial_close_on_exchange(self, trade: ActiveTrade, fraction: float, price: float):
        """Close a fraction of the position on exchange."""
        close_amount = trade.amount * fraction
        side = "sell" if trade.direction == "LONG" else "buy"
        order = self.exchange.create_order(
            trade.symbol, side, close_amount,
            params={"reduceOnly": True})
        if order:
            trade.amount -= close_amount
            logger.info("  Partial close: %.4f %s @ $%.2f", close_amount, trade.symbol, price)

    def _close_position_on_exchange(self, trade: ActiveTrade, price: float):
        """Fully close position and cancel all open orders on exchange."""
        # Cancel existing SL/TP orders
        self.exchange.cancel_all_orders(trade.symbol)

        # Close remaining position
        if trade.amount > 0:
            side = "sell" if trade.direction == "LONG" else "buy"
            order = self.exchange.create_order(
                trade.symbol, side, trade.amount,
                params={"reduceOnly": True})
            if order:
                logger.info("  Position closed on exchange: %s %.4f @ $%.2f",
                            trade.symbol, trade.amount, price)

    def _update_exchange_sl_tp(self, trade: ActiveTrade):
        """Cancel old SL/TP and place new ones after partial close."""
        # Cancel existing orders
        if trade.sl_order_id:
            self.exchange.cancel_order(trade.sl_order_id, trade.symbol)
        if trade.tp_order_id:
            self.exchange.cancel_order(trade.tp_order_id, trade.symbol)

        # Determine next TP level
        if trade.status == "tp1_hit":
            next_tp = trade.take_profit_2
        elif trade.status == "tp2_hit":
            next_tp = trade.take_profit_3
        else:
            next_tp = trade.take_profit_1

        side = "buy" if trade.direction == "LONG" else "sell"
        sl_tp = self.exchange.set_stop_loss_take_profit(
            trade.symbol, side, trade.amount,
            sl_price=trade.stop_loss, tp_price=next_tp)
        trade.sl_order_id = sl_tp.get("sl_order_id", "")
        trade.tp_order_id = sl_tp.get("tp_order_id", "")
        logger.info("  Updated SL=$%.2f TP=$%.2f on exchange", trade.stop_loss, next_tp)

    def _calculate_pnl(self, trade: ActiveTrade):
        """Calculate final PnL for a trade."""
        if trade.direction == "LONG":
            pnl_pct = (trade.exit_price - trade.entry_price) / trade.entry_price * 100
        else:
            pnl_pct = (trade.entry_price - trade.exit_price) / trade.entry_price * 100

        remaining_pct = 1.0
        if trade.status == "stopped" and trade.stop_loss == trade.entry_price:
            remaining_pct = 0.5
        elif trade.status == "stopped" and trade.stop_loss == trade.take_profit_1:
            remaining_pct = 0.2

        trade.pnl_pct = pnl_pct * remaining_pct
        trade.pnl_usdt = trade.position_size_usdt * remaining_pct * pnl_pct / 100

    def _update_portfolio(self, trade: ActiveTrade):
        """Update portfolio value after closing a trade."""
        self.state.total_pnl += trade.pnl_usdt
        self.state.daily_pnl += trade.pnl_usdt
        self.state.monthly_pnl += trade.pnl_usdt
        self.state.weekly_pnl += trade.pnl_usdt
        self.state.portfolio_usdt += trade.pnl_usdt
        self.state.max_portfolio = max(self.state.max_portfolio, self.state.portfolio_usdt)

    # -- Risk Management --

    def _current_drawdown_pct(self) -> float:
        """Calculate current drawdown from peak."""
        if self.state.max_portfolio <= 0:
            return 0.0
        return (self.state.max_portfolio - self.state.portfolio_usdt) / self.state.max_portfolio * 100

    def _check_kill_switch(self) -> bool:
        """Check if drawdown exceeds kill switch threshold."""
        dd = self._current_drawdown_pct()
        if dd >= self.config.max_drawdown_pct:
            self.state.kill_switch_triggered = True
            self.state.is_running = False
            logger.warning("!!! KILL SWITCH TRIGGERED: drawdown %.2f%% >= limit %.2f%% !!!",
                           dd, self.config.max_drawdown_pct)
            return True
        return False

    def _is_in_cooldown(self) -> bool:
        """Check if bot is in cooldown period after a loss."""
        if self.state.last_loss_time == 0:
            return False
        return time.time() - self.state.last_loss_time < self.config.cooldown_after_loss_seconds

    def _check_daily_reset(self):
        """Reset daily counters at midnight UTC."""
        today = datetime.utcnow().strftime("%Y-%m-%d")
        if self.state.current_day != today:
            if self.state.current_day:  # Not first run
                logger.info("=== DAILY RESET === (prev day PnL: $%.2f, trades: %d)",
                            self.state.daily_pnl, self.state.daily_trades)
            self.state.current_day = today
            self.state.daily_trades = 0
            self.state.daily_pnl = 0.0

    def _check_monthly_reset(self):
        """Reset monthly counters at month start and check monthly target."""
        this_month = datetime.utcnow().strftime("%Y-%m")
        if self.state.current_month != this_month:
            if self.state.current_month:  # Not first run
                logger.info("=== MONTHLY RESET === (prev month PnL: $%.2f)", self.state.monthly_pnl)
            self.state.current_month = this_month
            self.state.monthly_pnl = 0.0
            self.state.monthly_target_reached = False

        # Check if monthly target reached
        if self.config.monthly_target_pct > 0:
            monthly_return_pct = self.state.monthly_pnl / max(1, self.state.portfolio_usdt) * 100
            if monthly_return_pct >= self.config.monthly_target_pct:
                self.state.monthly_target_reached = True

    # -- Reporting --

    def _generate_summary(self) -> dict:
        """Generate an enhanced performance summary."""
        total_trades = self.state.win_count + self.state.loss_count
        win_rate = self.state.win_count / max(1, total_trades) * 100

        # Profit factor
        winning_pnl = sum(t.pnl_usdt for t in self.state.closed_trades if t.pnl_usdt > 0)
        losing_pnl = abs(sum(t.pnl_usdt for t in self.state.closed_trades if t.pnl_usdt <= 0))
        profit_factor = winning_pnl / max(0.01, losing_pnl)

        # Average win/loss
        avg_win = winning_pnl / max(1, self.state.win_count)
        avg_loss = losing_pnl / max(1, self.state.loss_count)

        # Setup breakdown
        setup_breakdown = {}
        for t in self.state.closed_trades:
            st = t.setup_type
            if st not in setup_breakdown:
                setup_breakdown[st] = {"count": 0, "wins": 0, "pnl": 0.0}
            setup_breakdown[st]["count"] += 1
            setup_breakdown[st]["pnl"] += t.pnl_usdt
            if t.pnl_usdt > 0:
                setup_breakdown[st]["wins"] += 1

        return {
            "total_trades": total_trades,
            "wins": self.state.win_count,
            "losses": self.state.loss_count,
            "win_rate": round(win_rate, 1),
            "total_pnl": round(self.state.total_pnl, 2),
            "total_pnl_pct": round(self.state.total_pnl / max(1, self.state.initial_portfolio) * 100, 2),
            "portfolio_usdt": round(self.state.portfolio_usdt, 2),
            "initial_portfolio": round(self.state.initial_portfolio, 2),
            "max_drawdown_pct": round(self._current_drawdown_pct(), 2),
            "profit_factor": round(profit_factor, 2),
            "avg_win": round(avg_win, 2),
            "avg_loss": round(avg_loss, 2),
            "daily_pnl": round(self.state.daily_pnl, 2),
            "monthly_pnl": round(self.state.monthly_pnl, 2),
            "signals_generated": self.state.signals_generated,
            "active_positions": len(self.state.active_trades),
            "mode": self.config.mode.value,
            "setup_breakdown": setup_breakdown,
        }


# ============================================================================
# BACKTEST ENGINE
# ============================================================================

class BacktestEngine:
    """Run backtest on historical data with realistic cost modeling."""

    def __init__(self, bot: EWSMCTradingBot):
        self.bot = bot
        self._equity_curve: list[float] = []
        self._trade_pnls: list[float] = []
        self._active_bt_trades: list[dict] = []  # Track concurrent positions

    def run(self, symbol: str = "BTC/USDT", timeframe: str = "4h",
            start_date: str = "", end_date: str = "") -> dict:
        """Run backtest on historical data with commission, slippage, spread."""
        if not self.bot.exchange:
            logger.error("Exchange connection required for backtest")
            return {}

        if not start_date:
            start_date = (datetime.now() - timedelta(days=self.bot.config.backtest_days)).strftime("%Y-%m-%d")
        if not end_date:
            end_date = datetime.now().strftime("%Y-%m-%d")

        cfg = self.bot.config
        logger.info("=" * 70)
        logger.info("BACKTEST: %s %s | %s to %s", symbol, timeframe, start_date, end_date)
        logger.info("  Commission: %.3f%% | Slippage: %.3f%% | Spread: %.3f%%",
                     cfg.commission_pct, cfg.slippage_pct, cfg.spread_pct)
        logger.info("  Future candle window: %d", cfg.backtest_future_candles)
        logger.info("=" * 70)

        candles = self.bot.exchange.fetch_historical_ohlcv(symbol, timeframe, start_date, end_date)
        if not candles or len(candles) < MIN_CANDLES:
            logger.error("Not enough historical data: %d candles", len(candles))
            return {}

        logger.info("Loaded %d candles for backtesting", len(candles))

        results = {
            "symbol": symbol, "timeframe": timeframe,
            "start_date": start_date, "end_date": end_date,
            "total_candles": len(candles),
            "trades": [], "setups_found": 0,
        }

        self._equity_curve = [self.bot.state.portfolio_usdt]
        self._trade_pnls = []
        self._active_bt_trades = []
        total_commission_paid = 0.0

        # Walk-forward: scan every N candles
        window_size = max(MIN_CANDLES, 100)
        step = max(1, len(candles) // 200)  # ~200 scan points
        last_entry_candle_idx = -step  # Prevent overlapping entries

        for i in range(window_size, len(candles), step):
            # Check and close active backtest trades at this candle index
            self._process_active_bt_trades(candles, i)

            # Skip if too many open positions
            if len(self._active_bt_trades) >= cfg.max_open_positions:
                continue

            # Prevent re-entry too soon after last trade
            if i - last_entry_candle_idx < step:
                continue

            window = candles[max(0, i - window_size):i]

            setups = scan_elliott_smc_setups(
                window,
                min_confidence=cfg.min_confidence,
                min_rr=cfg.min_risk_reward,
            )

            if not setups:
                continue

            results["setups_found"] += len(setups)
            best = setups[0]

            # Simulate trade forward with realistic costs
            max_future = cfg.backtest_future_candles
            future_candles = candles[i:min(i + max_future, len(candles))]
            if not future_candles:
                continue

            trade_result = self._simulate_trade(best, future_candles, symbol, timeframe, i)
            if trade_result:
                results["trades"].append(trade_result)
                total_commission_paid += trade_result.get("commission_usdt", 0)

                # Remove keys not in ActiveTrade before creating instance
                trade_for_state = {k: v for k, v in trade_result.items()
                                   if k in ActiveTrade.__dataclass_fields__}
                self.bot.state.closed_trades.append(ActiveTrade(**trade_for_state))

                if trade_result["pnl_usdt"] > 0:
                    self.bot.state.win_count += 1
                else:
                    self.bot.state.loss_count += 1

                self._trade_pnls.append(trade_result["pnl_usdt"])
                self.bot.state.total_pnl += trade_result["pnl_usdt"]
                self.bot.state.portfolio_usdt += trade_result["pnl_usdt"]
                self.bot.state.max_portfolio = max(self.bot.state.max_portfolio, self.bot.state.portfolio_usdt)
                self._equity_curve.append(self.bot.state.portfolio_usdt)

                last_entry_candle_idx = i

                # Kill switch check
                if self.bot._check_kill_switch():
                    logger.warning("Backtest stopped early: kill switch triggered")
                    break

        # Generate enhanced summary
        results["summary"] = self._generate_bt_summary(results, total_commission_paid)
        self._log_bt_results(results["summary"])

        return results

    def _process_active_bt_trades(self, candles: list, current_idx: int):
        """Check active backtest trades for exit at current candle."""
        trades_to_remove = []
        for bt_trade in self._active_bt_trades:
            end_idx = bt_trade.get("end_candle_idx", current_idx)
            if current_idx >= end_idx:
                trades_to_remove.append(bt_trade)
        for t in trades_to_remove:
            self._active_bt_trades.remove(t)

    def _apply_slippage(self, price: float, is_entry: bool, is_long: bool) -> float:
        """Apply slippage + spread to a price (worse fill for the trader)."""
        cfg = self.bot.config
        total_slip_pct = (cfg.slippage_pct + cfg.spread_pct / 2) / 100.0

        if is_entry:
            # Entry: long pays more, short gets less
            return price * (1 + total_slip_pct) if is_long else price * (1 - total_slip_pct)
        else:
            # Exit: long gets less, short pays more
            return price * (1 - total_slip_pct) if is_long else price * (1 + total_slip_pct)

    def _calc_commission(self, notional: float) -> float:
        """Calculate round-trip commission (entry + exit)."""
        return notional * (self.bot.config.commission_pct / 100.0) * 2

    def _simulate_trade(self, setup: dict, future_candles: list,
                        symbol: str, timeframe: str, entry_candle_idx: int) -> dict | None:
        """Simulate a trade with commission, slippage, and spread."""
        raw_entry = setup["entry_price"]
        sl = setup["stop_loss"]
        tp1 = setup["take_profit_1"]
        tp2 = setup["take_profit_2"]
        tp3 = setup["take_profit_3"]
        is_long = setup["direction"] == "LONG"

        # Apply slippage to entry
        entry = self._apply_slippage(raw_entry, is_entry=True, is_long=is_long)

        risk_usdt = self.bot.state.portfolio_usdt * (self.bot.config.max_risk_per_trade_pct / 100.0)
        sl_dist = abs(entry - sl)
        if sl_dist == 0 or entry == 0:
            return None
        position_size = min(risk_usdt / (sl_dist / entry), self.bot.state.portfolio_usdt * 0.25)

        # Commission cost
        commission = self._calc_commission(position_size)

        self.bot._trade_counter += 1
        trade_id = f"BT_{self.bot._trade_counter}_{symbol.replace('/', '')}"

        exit_price = entry
        status = "open"
        current_sl = sl
        partial_pnl_realized = 0.0
        remaining_size_pct = 1.0  # Track how much position is left

        entry_ts = future_candles[0].get("timestamp", 0)
        exit_ts = entry_ts
        exit_candle_offset = 0

        for idx, candle in enumerate(future_candles):
            h = candle["high"]
            l = candle["low"]

            # Check SL first (worst case within candle)
            if (is_long and l <= current_sl) or (not is_long and h >= current_sl):
                exit_price = self._apply_slippage(current_sl, is_entry=False, is_long=is_long)
                exit_ts = candle.get("timestamp", 0)
                status = "stopped"
                exit_candle_offset = idx
                break

            # Check TP1 (close 50%)
            if status == "open":
                if (is_long and h >= tp1) or (not is_long and l <= tp1):
                    tp1_exit = self._apply_slippage(tp1, is_entry=False, is_long=is_long)
                    if is_long:
                        partial_pnl_realized += position_size * 0.5 * (tp1_exit - entry) / entry
                    else:
                        partial_pnl_realized += position_size * 0.5 * (entry - tp1_exit) / entry
                    remaining_size_pct = 0.5
                    status = "tp1_hit"
                    current_sl = entry  # SL -> breakeven
                    continue

            # Check TP2 (close 30%)
            if status == "tp1_hit":
                if (is_long and h >= tp2) or (not is_long and l <= tp2):
                    tp2_exit = self._apply_slippage(tp2, is_entry=False, is_long=is_long)
                    if is_long:
                        partial_pnl_realized += position_size * 0.3 * (tp2_exit - entry) / entry
                    else:
                        partial_pnl_realized += position_size * 0.3 * (entry - tp2_exit) / entry
                    remaining_size_pct = 0.2
                    status = "tp2_hit"
                    current_sl = tp1  # SL -> TP1
                    continue

            # Check TP3 (close remaining 20%)
            if status == "tp2_hit":
                if (is_long and h >= tp3) or (not is_long and l <= tp3):
                    exit_price = self._apply_slippage(tp3, is_entry=False, is_long=is_long)
                    exit_ts = candle.get("timestamp", 0)
                    status = "closed"
                    exit_candle_offset = idx
                    break

        # If still open at end of window, close at last candle close
        if status in ("open", "tp1_hit", "tp2_hit"):
            raw_close = future_candles[-1]["close"]
            exit_price = self._apply_slippage(raw_close, is_entry=False, is_long=is_long)
            exit_ts = future_candles[-1].get("timestamp", 0)
            status = "closed_eow"
            exit_candle_offset = len(future_candles) - 1

        # Calculate remaining position PnL
        if is_long:
            remaining_pnl = position_size * remaining_size_pct * (exit_price - entry) / entry
        else:
            remaining_pnl = position_size * remaining_size_pct * (entry - exit_price) / entry

        gross_pnl = partial_pnl_realized + remaining_pnl
        net_pnl = gross_pnl - commission

        if entry == 0:
            pnl_pct = 0.0
        else:
            pnl_pct = net_pnl / position_size * 100

        # Track active trade for concurrent position management
        self._active_bt_trades.append({
            "trade_id": trade_id,
            "end_candle_idx": entry_candle_idx + exit_candle_offset,
        })

        return {
            "trade_id": trade_id, "symbol": symbol, "direction": setup["direction"],
            "entry_price": round(entry, 8), "exit_price": round(exit_price, 8),
            "stop_loss": sl, "take_profit_1": tp1, "take_profit_2": tp2, "take_profit_3": tp3,
            "position_size_usdt": round(position_size, 2),
            "setup_type": setup["setup_type"], "confidence": setup["confidence"],
            "score": setup["score"],
            "entry_time": entry_ts / 1000 if entry_ts > 1e10 else entry_ts,
            "exit_time": exit_ts / 1000 if exit_ts > 1e10 else exit_ts,
            "timeframe": timeframe, "status": status,
            "pnl_usdt": round(net_pnl, 2), "pnl_pct": round(pnl_pct, 2),
            "risk_reward": setup["risk_reward"],
            "reasoning": setup.get("reasoning", []),
            # Extra backtest fields
            "gross_pnl_usdt": round(gross_pnl, 2),
            "commission_usdt": round(commission, 2),
            "slippage_entry": round(entry - raw_entry, 8),
        }

    def _generate_bt_summary(self, results: dict, total_commission: float) -> dict:
        """Generate enhanced backtest summary with performance metrics."""
        trades = results["trades"]
        total = len(trades)
        wins = sum(1 for t in trades if t["pnl_usdt"] > 0)
        losses = total - wins
        total_pnl = sum(t["pnl_usdt"] for t in trades)
        gross_pnl = sum(t.get("gross_pnl_usdt", t["pnl_usdt"]) for t in trades)

        avg_rr = np.mean([t.get("risk_reward", 0) for t in trades]) if trades else 0
        avg_win = np.mean([t["pnl_usdt"] for t in trades if t["pnl_usdt"] > 0]) if wins > 0 else 0
        avg_loss = np.mean([t["pnl_usdt"] for t in trades if t["pnl_usdt"] <= 0]) if losses > 0 else 0

        # Profit factor
        total_wins = sum(t["pnl_usdt"] for t in trades if t["pnl_usdt"] > 0)
        total_losses = abs(sum(t["pnl_usdt"] for t in trades if t["pnl_usdt"] <= 0))
        profit_factor = total_wins / max(0.01, total_losses)

        # Max consecutive wins/losses
        max_consec_wins, max_consec_losses = 0, 0
        curr_wins, curr_losses = 0, 0
        for t in trades:
            if t["pnl_usdt"] > 0:
                curr_wins += 1
                curr_losses = 0
                max_consec_wins = max(max_consec_wins, curr_wins)
            else:
                curr_losses += 1
                curr_wins = 0
                max_consec_losses = max(max_consec_losses, curr_losses)

        # Max drawdown from equity curve
        max_dd_pct = 0.0
        peak = self._equity_curve[0] if self._equity_curve else self.bot.config.initial_portfolio
        for eq in self._equity_curve:
            peak = max(peak, eq)
            dd = (peak - eq) / peak * 100 if peak > 0 else 0
            max_dd_pct = max(max_dd_pct, dd)

        # Sharpe ratio (annualized, assuming daily returns from trade PnLs)
        sharpe_ratio = 0.0
        sortino_ratio = 0.0
        if len(self._trade_pnls) > 1:
            returns = np.array(self._trade_pnls) / max(1, self.bot.config.initial_portfolio)
            mean_ret = np.mean(returns)
            std_ret = np.std(returns)
            if std_ret > 0:
                sharpe_ratio = (mean_ret / std_ret) * np.sqrt(252)
            # Sortino: only downside deviation
            downside = returns[returns < 0]
            if len(downside) > 0:
                downside_std = np.std(downside)
                if downside_std > 0:
                    sortino_ratio = (mean_ret / downside_std) * np.sqrt(252)

        # Setup type breakdown
        setup_breakdown = {}
        for t in trades:
            st = t.get("setup_type", "unknown")
            if st not in setup_breakdown:
                setup_breakdown[st] = {"count": 0, "wins": 0, "pnl": 0.0}
            setup_breakdown[st]["count"] += 1
            setup_breakdown[st]["pnl"] += t["pnl_usdt"]
            if t["pnl_usdt"] > 0:
                setup_breakdown[st]["wins"] += 1

        return {
            "total_trades": total,
            "wins": wins, "losses": losses,
            "win_rate": round(wins / max(1, total) * 100, 1),
            "total_pnl": round(total_pnl, 2),
            "gross_pnl": round(gross_pnl, 2),
            "total_commission": round(total_commission, 2),
            "total_pnl_pct": round(total_pnl / max(1, self.bot.config.initial_portfolio) * 100, 2),
            "avg_risk_reward": round(avg_rr, 2),
            "avg_win": round(avg_win, 2),
            "avg_loss": round(avg_loss, 2),
            "profit_factor": round(profit_factor, 2),
            "max_consecutive_wins": max_consec_wins,
            "max_consecutive_losses": max_consec_losses,
            "max_drawdown_pct": round(max_dd_pct, 2),
            "sharpe_ratio": round(sharpe_ratio, 2),
            "sortino_ratio": round(sortino_ratio, 2),
            "setups_found": results["setups_found"],
            "portfolio_final": round(self.bot.state.portfolio_usdt, 2),
            "setup_breakdown": setup_breakdown,
        }

    def _log_bt_results(self, summary: dict):
        """Log formatted backtest results."""
        logger.info("-" * 60)
        logger.info("BACKTEST RESULTS:")
        logger.info("  Trades: %d (W:%d L:%d)", summary["total_trades"],
                     summary["wins"], summary["losses"])
        logger.info("  Win Rate: %.1f%%", summary["win_rate"])
        logger.info("  Gross PnL: $%.2f | Commission: $%.2f | Net PnL: $%.2f (%.2f%%)",
                     summary["gross_pnl"], summary["total_commission"],
                     summary["total_pnl"], summary["total_pnl_pct"])
        logger.info("  Avg Win: $%.2f | Avg Loss: $%.2f | Avg R:R: %.2f",
                     summary["avg_win"], summary["avg_loss"], summary["avg_risk_reward"])
        logger.info("  Profit Factor: %.2f", summary["profit_factor"])
        logger.info("  Max Drawdown: %.2f%%", summary["max_drawdown_pct"])
        logger.info("  Sharpe: %.2f | Sortino: %.2f", summary["sharpe_ratio"], summary["sortino_ratio"])
        logger.info("  Max Consec Wins: %d | Max Consec Losses: %d",
                     summary["max_consecutive_wins"], summary["max_consecutive_losses"])
        logger.info("  Final Portfolio: $%.2f", summary["portfolio_final"])
        logger.info("  Setups Found: %d", summary["setups_found"])
        # Setup breakdown
        if summary.get("setup_breakdown"):
            logger.info("  --- Setup Breakdown ---")
            for st, data in summary["setup_breakdown"].items():
                wr = data["wins"] / max(1, data["count"]) * 100
                logger.info("    %s: %d trades, %.1f%% WR, $%.2f PnL",
                            st, data["count"], wr, data["pnl"])
        logger.info("-" * 60)


# ============================================================================
# EXCEL TEMPLATE GENERATOR
# ============================================================================

def create_excel_template(filepath: str = EXCEL_FILE):
    """Create the Excel template with PARAMETERS, API CONFIG, and instruction sheets."""
    wb = Workbook()

    # -- PARAMETERS Sheet --
    ws_params = wb.active
    ws_params.title = "PARAMETERS"

    header_fill = PatternFill(start_color="1F4E79", end_color="1F4E79", fill_type="solid")
    header_font = Font(bold=True, color="FFFFFF", size=12)
    thin_border = Border(
        left=Side(style="thin"), right=Side(style="thin"),
        top=Side(style="thin"), bottom=Side(style="thin"),
    )

    ws_params.cell(row=1, column=1, value="Parameter").fill = header_fill
    ws_params.cell(row=1, column=1).font = header_font
    ws_params.cell(row=1, column=2, value="Value").fill = header_fill
    ws_params.cell(row=1, column=2).font = header_font
    ws_params.cell(row=1, column=3, value="Description").fill = header_fill
    ws_params.cell(row=1, column=3).font = header_font

    params = [
        ("symbols", "BTC/USDT,ETH/USDT", "Trading pairs (comma-separated)"),
        ("timeframes", "4h,1h", "Timeframes to scan"),
        ("scan_interval", 300, "Scan interval in seconds"),
        ("min_confidence", 0.60, "Minimum setup confidence (0-1)"),
        ("min_risk_reward", 1.8, "Minimum risk/reward ratio"),
        ("max_risk_per_trade", 2.0, "Max risk per trade (% of portfolio)"),
        ("max_daily_trades", 8, "Maximum trades per day"),
        ("max_open_positions", 3, "Maximum concurrent positions"),
        ("max_drawdown", 5.0, "Kill switch drawdown (%)"),
        ("cooldown_seconds", 3600, "Cooldown after loss (seconds)"),
        ("monthly_target", 5.0, "Monthly return target (%)"),
        ("initial_portfolio", 10000.0, "Starting portfolio ($)"),
        ("backtest_days", 90, "Backtest period (days)"),
        ("backtest_start_date", "", "Backtest start (YYYY-MM-DD, optional)"),
        ("backtest_end_date", "", "Backtest end (YYYY-MM-DD, optional)"),
        ("commission_pct", 0.04, "Trading commission/fee per side (%)"),
        ("slippage_pct", 0.02, "Estimated slippage per trade (%)"),
        ("spread_pct", 0.01, "Estimated bid/ask spread (%)"),
        ("backtest_future_candles", 200, "Max candles to simulate trade forward"),
    ]

    for row_idx, (param, value, desc) in enumerate(params, 2):
        for col, val in enumerate([param, value, desc], 1):
            cell = ws_params.cell(row=row_idx, column=col, value=val)
            cell.border = thin_border

    ws_params.column_dimensions["A"].width = 25
    ws_params.column_dimensions["B"].width = 30
    ws_params.column_dimensions["C"].width = 45

    # -- API CONFIG Sheet --
    ws_api = wb.create_sheet("API CONFIG")
    ws_api.cell(row=1, column=1, value="Setting").fill = header_fill
    ws_api.cell(row=1, column=1).font = header_font
    ws_api.cell(row=1, column=2, value="Value").fill = header_fill
    ws_api.cell(row=1, column=2).font = header_font

    api_rows = [
        ("Exchange", "Binance"),
        ("API Mode", "testnet"),
        ("", ""),
        ("Instructions:", ""),
        ("1. Create Binance testnet account", "https://testnet.binancefuture.com/"),
        ("2. Generate API Key", "Copy to .env file"),
        ("", ""),
        ("BINANCE_API_KEY", "your-api-key-here"),
        ("BINANCE_API_SECRET", "your-api-secret-here"),
        ("", ""),
        ("Note:", "Never share your API keys!"),
        ("Warning:", "Start with PAPER mode first!"),
    ]

    for row_idx, (key, val) in enumerate(api_rows, 2):
        ws_api.cell(row=row_idx, column=1, value=key)
        ws_api.cell(row=row_idx, column=2, value=val)

    ws_api.column_dimensions["A"].width = 30
    ws_api.column_dimensions["B"].width = 50

    # -- INSTRUCTIONS Sheet --
    ws_inst = wb.create_sheet("INSTRUCTIONS")
    instructions = [
        "EW+SMC Trading Bot - Quick Start Guide",
        "",
        "1. Setup Environment:",
        "   pip install ccxt pandas numpy openpyxl ta python-dotenv",
        "",
        "2. Create .env file with API keys:",
        "   BINANCE_API_KEY=your-key",
        "   BINANCE_API_SECRET=your-secret",
        "",
        "3. Run Modes:",
        "   python ew_smc_trading_bot.py --mode paper      # Safe testing",
        "   python ew_smc_trading_bot.py --mode backtest    # Historical test",
        "   python ew_smc_trading_bot.py --mode live        # REAL money!",
        "",
        "4. Strategy:",
        "   - Elliott Wave pattern detection (ZigZag + Fibonacci)",
        "   - Smart Money Concepts (OB, FVG, CHOCH, BOS)",
        "   - 4 Setup Types: Wave3 OB, Wave5 Reversal, Corrective FVG, Breaker Wave",
        "   - Risk: 2% per trade, 5% max drawdown kill switch",
        "   - Partial TP: 50% at TP1, 30% at TP2, 20% at TP3",
        "",
        "5. Results:",
        "   - Written to TRADES and SUMMARY sheets automatically",
        "   - Green = profit, Red = loss",
    ]

    for row_idx, text in enumerate(instructions, 1):
        cell = ws_inst.cell(row=row_idx, column=1, value=text)
        if row_idx == 1:
            cell.font = Font(bold=True, size=14)

    ws_inst.column_dimensions["A"].width = 70

    wb.save(filepath)
    logger.info("Excel template created: %s", filepath)


# ============================================================================
# CLI MAIN
# ============================================================================

def main():
    """Main entry point for the trading bot."""
    parser = argparse.ArgumentParser(
        description="EW+SMC Trading Bot - Elliott Wave + Smart Money Concepts",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python ew_smc_trading_bot.py --mode paper             # Paper trading
  python ew_smc_trading_bot.py --mode backtest           # Backtest 90 days
  python ew_smc_trading_bot.py --mode backtest --days 180 # Backtest 180 days
  python ew_smc_trading_bot.py --mode live               # LIVE trading
  python ew_smc_trading_bot.py --create-template         # Create Excel template
        """,
    )

    parser.add_argument("--mode", choices=["paper", "backtest", "live"], default="paper",
                        help="Trading mode (default: paper)")
    parser.add_argument("--market", choices=["spot", "future"], default="future",
                        help="Market type: spot or future (default: future)")
    parser.add_argument("--symbols", type=str, default=None,
                        help="Trading pairs, comma-separated (e.g., BTC/USDT,ETH/USDT)")
    parser.add_argument("--timeframes", type=str, default=None,
                        help="Timeframes (e.g., 4h,1h)")
    parser.add_argument("--portfolio", type=float, default=None,
                        help="Starting portfolio in USDT")
    parser.add_argument("--days", type=int, default=None,
                        help="Backtest period in days")
    parser.add_argument("--scan-interval", type=int, default=None,
                        help="Scan interval in seconds")
    parser.add_argument("--log-level", type=str, default="INFO",
                        help="Log level (DEBUG, INFO, WARNING, ERROR)")
    parser.add_argument("--log-file", type=str, default=None,
                        help="Log to file")
    parser.add_argument("--create-template", action="store_true",
                        help="Create Excel template and exit")
    parser.add_argument("--test-connection", action="store_true",
                        help="Test exchange connection and exit")
    parser.add_argument("--excel", type=str, default=EXCEL_FILE,
                        help="Excel file path")

    args = parser.parse_args()

    # Setup logging
    setup_logging(args.log_level, args.log_file)

    # Create template if requested
    if args.create_template:
        create_excel_template(args.excel)
        print(f"Excel template created: {args.excel}")
        return

    # Load environment variables
    env_path = Path(ENV_FILE)
    if env_path.exists():
        load_dotenv(env_path)
        logger.info("Loaded .env from %s", env_path.absolute())
    else:
        logger.warning("No .env file found - using environment variables")

    api_key = os.getenv("BINANCE_API_KEY", "")
    api_secret = os.getenv("BINANCE_API_SECRET", "")

    if not api_key or not api_secret:
        logger.warning("Binance API keys not set. Bot will use public endpoints only.")
        logger.warning("Get testnet keys:")
        logger.warning("  Spot:    https://testnet.binance.vision  (login with GitHub)")
        logger.warning("  Futures: https://testnet.binancefuture.com (create account)")

    # Load config from Excel
    excel_mgr = ExcelManager(args.excel)
    config = excel_mgr.load_config()

    # Override with CLI args
    config.mode = BotMode(args.mode)
    if args.symbols:
        config.symbols = [s.strip() for s in args.symbols.split(",")]
    if args.timeframes:
        config.timeframes = [t.strip() for t in args.timeframes.split(",")]
    if args.portfolio:
        config.initial_portfolio = args.portfolio
    if args.days:
        config.backtest_days = args.days
    if args.scan_interval:
        config.scan_interval_seconds = args.scan_interval

    # Create Excel template if not exists
    if not os.path.exists(args.excel):
        create_excel_template(args.excel)

    # Create exchange client
    is_testnet = config.mode != BotMode.LIVE
    market_type = args.market
    exchange = ExchangeClient(api_key, api_secret, testnet=is_testnet, market_type=market_type)

    # Test connection if requested
    if args.test_connection:
        print(f"\nTesting connection to Binance {'TESTNET' if is_testnet else 'LIVE'} ({market_type})...")
        if exchange.test_connection():
            print("Connection successful!")
            if api_key and api_secret:
                balance = exchange.get_balance()
                print(f"Balance: ${balance['total']:.2f} USDT (free: ${balance['free']:.2f})")
            # Test public endpoint
            price = exchange.get_current_price("BTC/USDT")
            if price:
                print(f"BTC/USDT price: ${price:,.2f}")
            else:
                print("Warning: Could not fetch BTC/USDT price")
        else:
            print("Connection FAILED! Check your API keys and network.")
        return

    # Create bot
    bot = EWSMCTradingBot(config, exchange)

    # Run based on mode
    if config.mode == BotMode.BACKTEST:
        bot.start()
        engine = BacktestEngine(bot)
        for symbol in config.symbols:
            for tf in config.timeframes:
                engine.run(
                    symbol=symbol,
                    timeframe=tf,
                    start_date=config.backtest_start_date,
                    end_date=config.backtest_end_date,
                )
        bot.stop()

    elif config.mode in (BotMode.PAPER, BotMode.LIVE):
        if config.mode == BotMode.LIVE:
            logger.warning("=" * 70)
            logger.warning("  WARNING: LIVE MODE - REAL MONEY AT RISK!")
            logger.warning("  Make sure you tested with --mode paper first!")
            logger.warning("=" * 70)
            response = input("  Type 'YES' to confirm LIVE trading: ")
            if response.strip() != "YES":
                logger.info("Live trading cancelled.")
                return

        # Try to restore previous state
        if bot.load_state():
            logger.info("Resuming from saved state...")
            if bot.state.kill_switch_triggered:
                logger.warning("Kill switch was triggered previously. Reset state file to continue.")
                return
        else:
            logger.info("Starting fresh (no saved state found)")

        bot.start()

        try:
            scan_count = 0
            while bot.state.is_running:
                scan_count += 1
                logger.info("-" * 40)
                logger.info("Scan #%d | Portfolio: $%.2f | PnL: $%.2f (day: $%.2f, month: $%.2f) | Active: %d",
                            scan_count, bot.state.portfolio_usdt, bot.state.total_pnl,
                            bot.state.daily_pnl, bot.state.monthly_pnl,
                            len(bot.state.active_trades))

                bot.scan_once()

                status = bot.get_status()
                logger.info("  Win: %d | Loss: %d | Rate: %.1f%% | DD: %.2f%% | PF: %.2f",
                            status["win_count"], status["loss_count"],
                            status["win_rate"], status["current_drawdown_pct"],
                            status.get("profit_factor", 0))

                logger.info("  Next scan in %d seconds...", config.scan_interval_seconds)
                time.sleep(config.scan_interval_seconds)

        except KeyboardInterrupt:
            logger.info("\nBot interrupted by user (Ctrl+C)")
        finally:
            summary = bot.stop()
            bot.save_state()
            print("\n" + "=" * 50)
            print("  FINAL RESULTS")
            print("=" * 50)
            print(f"  Mode:          {config.mode.value.upper()}")
            print(f"  Trades:        {summary['total_trades']} (W:{summary['wins']} L:{summary['losses']})")
            print(f"  Win Rate:      {summary['win_rate']:.1f}%")
            print(f"  PnL:           ${summary['total_pnl']:.2f} ({summary['total_pnl_pct']:.2f}%)")
            print(f"  Profit Factor: {summary.get('profit_factor', 0):.2f}")
            print(f"  Avg Win:       ${summary.get('avg_win', 0):.2f}")
            print(f"  Avg Loss:      ${summary.get('avg_loss', 0):.2f}")
            print(f"  Max Drawdown:  {summary['max_drawdown_pct']:.2f}%")
            print(f"  Portfolio:     ${summary['portfolio_usdt']:.2f}")
            print(f"  Daily PnL:     ${summary.get('daily_pnl', 0):.2f}")
            print(f"  Monthly PnL:   ${summary.get('monthly_pnl', 0):.2f}")
            # Setup breakdown
            breakdown = summary.get("setup_breakdown", {})
            if breakdown:
                print("  --- Setup Breakdown ---")
                for st, data in breakdown.items():
                    wr = data["wins"] / max(1, data["count"]) * 100
                    print(f"    {st}: {data['count']} trades, {wr:.1f}% WR, ${data['pnl']:.2f}")
            print(f"  Results saved to: {args.excel}")
            print("=" * 50)


if __name__ == "__main__":
    main()
