"""Bot state — dataclasses, configuration, persistence.

Single source of truth for all bot data structures.
No dependencies on other bot modules.
"""

import json
import logging
import os
from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum

logger = logging.getLogger(__name__)

STATE_FILE = os.getenv("BOT_STATE_FILE", "/tmp/ew_smc_bot_state.json")


# ── Bot Configuration ────────────────────────────────────────────────────

class BotMode(str, Enum):
    PAPER = "paper"    # Simulate trades, no real orders
    LIVE = "live"      # Real Binance orders


@dataclass
class BotConfig:
    """Configuration for the EW+SMC trading bot."""
    mode: BotMode = BotMode.LIVE
    symbols: list[str] = field(default_factory=lambda: [
        "BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT", "DOGEUSDT",
        "ADAUSDT", "AVAXUSDT", "DOTUSDT", "MATICUSDT", "LINKUSDT", "UNIUSDT",
        "ATOMUSDT", "LTCUSDT", "FILUSDT", "APTUSDT", "ARBUSDT", "OPUSDT",
        "SUIUSDT", "NEARUSDT", "PEPEUSDT", "WIFUSDT", "FETUSDT", "RENDERUSDT",
        "INJUSDT", "SEIUSDT", "TIAUSDT", "JUPUSDT", "STXUSDT", "IMXUSDT",
        "AAVEUSDT", "MKRUSDT", "GRTUSDT", "SANDUSDT", "MANAUSDT", "AXSUSDT",
        "GALAUSDT", "CRVUSDT", "DYDXUSDT", "1INCHUSDT", "COMPUSDT", "SNXUSDT",
        "SUSHIUSDT", "YFIUSDT", "ALGOUSDT", "ENSUSDT", "FLOKIUSDT", "BONKUSDT",
    ])
    timeframes: list[str] = field(default_factory=lambda: ["4h", "1h", "15m"])
    scan_interval_seconds: int = 60        # 1 minute
    # Raised to filter C-grade setups (see setup grading system)
    min_confidence: float = 0.55
    min_risk_reward: float = 0.8            # Lowered from 1.0 to capture more valid setups
    max_risk_per_trade_pct: float = 2.0    # 2% of total balance max loss per trade (when SL hits)
    max_position_pct: float = 10.0        # Position size as % of available balance
    reserved_balance_pct: float = 50.0    # Reserve 50% for hedge bot + safety margin
    max_daily_trades: int = 10             # 10 trades/day max — prevent tilt trading
    max_open_positions: int = 5            # 5 concurrent positions — tighter risk distribution
    max_drawdown_pct: float = 10.0         # Kill switch at 10% drawdown — conservative production
    cooldown_after_loss_seconds: int = 300  # 5 min cooldown after loss — anti-tilt
    monthly_target_pct: float = 0.0        # disabled (0 = no cap)
    # Leverage and market type
    leverage: int = 1                      # 1x leverage — safe production default
    market_type: str = "futures"           # "spot" or "futures"
    hedge_mode: bool = True               # Hedge system enabled (7 modules)
    # Hedge defense config
    max_hedge_positions: int = 3          # Max simultaneous hedge positions
    hedge_sl_pct: float = 3.0            # Hedge position SL (±% from entry)
    hedge_tp_pct: float = 2.0            # Hedge position TP (±% from entry)
    hedge_cooldown_seconds: int = 300    # Cooldown between hedges on same symbol (5min)
    # Auto quote selection — DISABLED: always use USDT, never USDC
    auto_quote_select: bool = False        # False = always USDT
    # Indicator selection — which setup types to scan for
    enabled_setups: list[str] = field(default_factory=lambda: [
        "wave3_ob_entry", "wave5_reversal", "corrective_fvg", "breaker_wave",
    ])
    # Which bonus indicators to apply during scoring
    enabled_indicators: list[str] = field(default_factory=lambda: [
        "elliott_wave", "smc", "rsi", "bollinger", "support_resistance", "funding_rate",
    ])
    # Confluence logic — how setups and indicators must combine to produce a signal
    confluence_mode: str = "THRESHOLD"  # "AND" | "OR" | "THRESHOLD"
    min_confluence: int = 1             # 1 indicator sufficient (risk_sentinel filters further)


DEFAULT_CONFIG = BotConfig()


# ── Trade Tracking ───────────────────────────────────────────────────────

@dataclass
class TradeEntry:
    """A single entry (sub-position) within a trade. Supports DCA/pyramid."""
    timeframe: str
    entry_price: float
    quantity: float
    stop_loss: float
    take_profit: float
    sl_order_id: int = 0
    tp_order_id: int = 0
    entry_time: float = 0.0


@dataclass
class ActiveTrade:
    """An active or completed trade."""
    trade_id: str
    symbol: str
    direction: str     # LONG or SHORT
    entry_price: float
    stop_loss: float
    take_profit_1: float
    take_profit_2: float
    take_profit_3: float
    position_size_usdt: float
    setup_type: str
    confidence: float
    score: float
    entry_time: float  # Unix timestamp
    status: str = "open"   # open, tp1_hit, tp2_hit, closed, stopped
    exit_price: float = 0.0
    exit_time: float = 0.0
    pnl_usdt: float = 0.0
    pnl_pct: float = 0.0
    reasoning: list[str] = field(default_factory=list)
    # Live order tracking (Binance order IDs)
    order_id: int = 0
    sl_order_id: int = 0
    tp1_order_id: int = 0
    tp2_order_id: int = 0
    tp3_order_id: int = 0
    quantity: float = 0.0  # Total asset quantity across all entries
    position_side: str = ""  # "LONG", "SHORT" (hedge mode) or "" (one-way)
    # DCA/Pyramid entries — each timeframe adds its own entry with own SL/TP
    entries: list = field(default_factory=list)  # list[TradeEntry]
    # Link back to the originating signal (for feedback loop)
    signal_id: int | None = None
    # Timeframe this position was opened on (for periodic re-analysis)
    timeframe: str = "1h"
    # Last time we re-analyzed this position's SL/TP (Unix timestamp)
    _last_analysis_time: float = 0.0
    # Cooldown timestamps (runtime only, not persisted)
    _sl_last_placed: float = 0.0
    _tp_last_placed: float = 0.0
    # Hedge defense fields
    _is_hedge: bool = False
    _hedge_parent_id: str = ""


@dataclass
class PendingOrder:
    """A pending limit order waiting for fill at entry_price."""
    order_id: int                # Binance order ID
    symbol: str
    direction: str               # "LONG" / "SHORT"
    entry_price: float           # Limit order price
    stop_loss: float
    take_profit_1: float
    take_profit_2: float
    take_profit_3: float
    position_size_usdt: float
    quantity: float
    setup_type: str
    confidence: float
    score: float
    timeframe: str
    reasoning: list[str] = field(default_factory=list)
    created_at: float = 0.0      # Unix timestamp
    position_side: str = ""      # "LONG", "SHORT" (hedge mode) or "" (one-way)


@dataclass
class BotState:
    """Runtime state for the bot."""
    is_running: bool = False
    portfolio_usdt: float = 10000.0
    initial_portfolio: float = 10000.0
    active_trades: list[ActiveTrade] = field(default_factory=list)
    closed_trades: list[ActiveTrade] = field(default_factory=list)
    pending_orders: list[PendingOrder] = field(default_factory=list)
    daily_trades: int = 0
    daily_pnl: float = 0.0
    total_pnl: float = 0.0
    win_count: int = 0
    loss_count: int = 0
    last_loss_time: float = 0.0
    last_scan_time: float = 0.0
    max_portfolio: float = 10000.0
    kill_switch_triggered: bool = False
    kill_switch_reason: str | None = None
    kill_switch_activated_at: str | None = None
    signals_generated: int = 0
    # Daily/monthly tracking
    current_day: str = ""        # YYYY-MM-DD for daily reset
    current_month: str = ""      # YYYY-MM for monthly target
    monthly_pnl: float = 0.0
    monthly_target_reached: bool = False
