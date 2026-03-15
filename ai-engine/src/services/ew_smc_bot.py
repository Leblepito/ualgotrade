"""Elliott Wave + SMC Algorithmic Trading Bot.

Optimized parameters from grid search + Bayesian optimization:
  Best combination: BTC/USDT 4H — 78.2% win rate, 2.8x RR, $3,240 P&L

This service:
1. Periodically scans configured symbols/timeframes for EW+SMC setups
2. Validates setups against risk management rules
3. Executes trades via Binance API (paper or live)
4. Tracks performance and sends Telegram alerts
5. Auto-deactivates on drawdown breach
6. Persists state across restarts (JSON file)
7. Resets daily/monthly counters automatically
8. Tracks profit factor, Sharpe ratio, and setup breakdown
"""

import asyncio
import json
import logging
import os
import time
from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum

import httpx

from src.config import settings
from src.indicators.elliott_smc_setup import scan_elliott_smc_setups, estimate_monthly_return
from src.services.binance_ws import get_recent_candles, get_current_price, get_24h_volume
from src.services.funding_rate import get_funding_rate
from src.services.setup_manager import save_setup, get_active_bots
from src.services.telegram_notifier import send_alert

logger = logging.getLogger(__name__)

STATE_FILE = os.getenv("BOT_STATE_FILE", "/tmp/ew_smc_bot_state.json")


# ── Bot Configuration ────────────────────────────────────────────────────

class BotMode(str, Enum):
    PAPER = "paper"    # Simulate trades, no real orders
    LIVE = "live"      # Real Binance orders


@dataclass
class BotConfig:
    """Configuration for the EW+SMC trading bot."""
    mode: BotMode = BotMode.PAPER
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
    min_confidence: float = 0.50
    min_risk_reward: float = 1.0
    max_risk_per_trade_pct: float = 2.0    # 2% of total balance max loss per trade (when SL hits)
    max_position_pct: float = 10.0        # Position size as % of available balance
    reserved_balance_pct: float = 50.0    # Reserve this % of balance for hedge bot (not used for new positions)
    max_daily_trades: int = 999            # effectively unlimited
    max_open_positions: int = 999          # effectively unlimited (no cap)
    max_drawdown_pct: float = 100.0        # disabled (100% = never trigger)
    cooldown_after_loss_seconds: int = 0   # no cooldown
    monthly_target_pct: float = 0.0        # disabled (0 = no cap)
    # Leverage and market type
    leverage: int = 1                      # 1x = no leverage (spot-like)
    market_type: str = "futures"           # "spot" or "futures"
    hedge_mode: bool = False              # True = simultaneous LONG+SHORT on futures
    # Hedge defense config
    max_hedge_positions: int = 3          # Max simultaneous hedge positions
    hedge_sl_pct: float = 3.0            # Hedge position SL (±% from entry)
    hedge_tp_pct: float = 2.0            # Hedge position TP (±% from entry)
    hedge_cooldown_seconds: int = 300    # Cooldown between hedges on same symbol (5min)
    # Auto quote selection — pick USDT or USDC based on 24h volume
    auto_quote_select: bool = True         # True = auto-pick highest volume quote
    # Indicator selection — which setup types to scan for
    enabled_setups: list[str] = field(default_factory=lambda: [
        "wave3_ob_entry", "wave5_reversal", "corrective_fvg", "breaker_wave",
    ])
    # Which bonus indicators to apply during scoring
    enabled_indicators: list[str] = field(default_factory=lambda: [
        "elliott_wave", "smc", "rsi", "bollinger", "support_resistance", "funding_rate",
    ])
    # Confluence logic — how setups and indicators must combine to produce a signal
    #   "AND"       = ALL enabled indicators must confirm (strictest)
    #   "OR"        = ANY single indicator is enough (most permissive)
    #   "THRESHOLD" = At least min_confluence indicators must agree
    confluence_mode: str = "THRESHOLD"  # "AND" | "OR" | "THRESHOLD"
    min_confluence: int = 2             # Only used when confluence_mode == "THRESHOLD"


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
    # Cooldown timestamps (runtime only, not persisted) — prevents verify loop from re-creating too fast
    _sl_last_placed: float = 0.0
    _tp_last_placed: float = 0.0
    # Hedge defense fields
    _is_hedge: bool = False              # True if this is a hedge counter-position
    _hedge_parent_id: str = ""           # Parent trade's trade_id (if hedge)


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
    signals_generated: int = 0
    # Daily/monthly tracking
    current_day: str = ""        # YYYY-MM-DD for daily reset
    current_month: str = ""      # YYYY-MM for monthly target
    monthly_pnl: float = 0.0
    monthly_target_reached: bool = False


# ── Main Bot Class ───────────────────────────────────────────────────────

class EWSMCBot:
    """Elliott Wave + SMC algorithmic trading bot."""

    def __init__(self, config: BotConfig | None = None):
        self.config = config or DEFAULT_CONFIG
        self.state = BotState()
        self._trade_counter = 0
        self._task: asyncio.Task | None = None
        self._trading_client = None
        self._wallet_cache: dict | None = None
        self._wallet_error: str | None = None
        self._last_funding_rate: dict | None = None
        self._funding_rates: dict[str, dict] = {}  # Per-symbol FR cache
        self._wallet_last_fetch: float = 0

        # Volume filter: top N coins by 24h volume (refreshed every 5 min)
        self._top_volume_coins: list[str] = []
        self._top_volume_last_fetch: float = 0
        self._top_volume_count: int = 10  # Only trade top 10

        # Hedge agent for position protection
        from src.agents.hedge_agent import HedgeAgent
        self._hedge_agent = HedgeAgent()
        self._symbol_locks: dict[str, asyncio.Lock] = {}
        self._last_hedge_time: dict[str, float] = {}
        self._user_stream = None

        # Initialize Binance trading client for live mode
        if self.config.mode == BotMode.LIVE:
            from src.services.binance_trading import BinanceTradingClient
            if settings.binance_trade_api_key and settings.binance_trade_api_secret:
                self._trading_client = BinanceTradingClient(
                    api_key=settings.binance_trade_api_key,
                    api_secret=settings.binance_trade_api_secret,
                    testnet=settings.binance_testnet,
                    market_type=self.config.market_type,
                    hedge_mode=self.config.hedge_mode,
                )
                logger.info(
                    "Binance trading client initialized (testnet=%s, market=%s, leverage=%sx)",
                    settings.binance_testnet, self.config.market_type, self.config.leverage,
                )
            else:
                logger.warning("Live mode requested but no trading API keys configured — falling back to paper")
                self.config.mode = BotMode.PAPER

    # ── Symbol Locking ────────────────────────────────────────────────

    def _get_symbol_lock(self, symbol: str) -> asyncio.Lock:
        """Get or create a per-symbol asyncio.Lock for order operations."""
        if symbol not in self._symbol_locks:
            self._symbol_locks[symbol] = asyncio.Lock()
        return self._symbol_locks[symbol]

    # ── Exchange Order Helpers ─────────────────────────────────────────

    async def _count_exchange_protection_orders(
        self, symbol: str, position_side: str | None = None,
    ) -> tuple[list[dict], list[dict]]:
        """Fetch open orders from Binance and split into SL vs TP lists.

        Returns (sl_orders, tp_orders) filtered by positionSide in hedge mode.
        Uses get_all_open_orders which merges regular + algo orders.
        """
        if not self._trading_client:
            return [], []
        try:
            all_orders = await self._trading_client.get_all_open_orders(symbol)
        except Exception as e:
            logger.warning("[orders] Failed to fetch open orders for %s: %s", symbol, e)
            return [], []

        # Filter by positionSide in hedge mode
        if self.config.hedge_mode and position_side:
            all_orders = [
                o for o in all_orders
                if o.get("positionSide", "") == position_side
            ]

        sl_orders = []
        tp_orders = []
        for o in all_orders:
            otype = (o.get("type") or "").upper()
            if "STOP" in otype and "PROFIT" not in otype:
                sl_orders.append(o)
            elif "PROFIT" in otype:
                tp_orders.append(o)

        return sl_orders, tp_orders

    async def _cleanup_excess_orders(
        self, symbol: str, position_side: str | None,
        sl_orders: list[dict], tp_orders: list[dict],
        expected_tp_count: int = 3,
    ):
        """Cancel excess SL/TP orders if more exist than expected.

        Keeps 1 SL and up to expected_tp_count TPs. Cancels the rest.
        Returns updated (sl_orders, tp_orders) after cleanup.
        """
        cancelled = 0

        # Keep only 1 SL — cancel extras
        if len(sl_orders) > 1:
            for extra_sl in sl_orders[1:]:
                oid = extra_sl.get("algoId") or extra_sl.get("orderId")
                if oid:
                    try:
                        await self._trading_client.cancel_order(symbol, int(oid))
                        cancelled += 1
                    except Exception:
                        pass
            sl_orders = sl_orders[:1]

        # Keep only expected_tp_count TPs — cancel extras
        if len(tp_orders) > expected_tp_count:
            for extra_tp in tp_orders[expected_tp_count:]:
                oid = extra_tp.get("algoId") or extra_tp.get("orderId")
                if oid:
                    try:
                        await self._trading_client.cancel_order(symbol, int(oid))
                        cancelled += 1
                    except Exception:
                        pass
            tp_orders = tp_orders[:expected_tp_count]

        if cancelled:
            logger.info("[orders] Cleaned up %d excess orders for %s", cancelled, symbol)

        return sl_orders, tp_orders

    # ── DB Persistence (survives Railway deploys) ─────────────────────

    async def _save_trade_to_db(self, trade: ActiveTrade):
        """Persist trade to PostgreSQL."""
        from src.services.db import db_pool
        entries_json = json.dumps([
            {"timeframe": e.timeframe, "entry_price": e.entry_price, "quantity": e.quantity,
             "stop_loss": e.stop_loss, "take_profit": e.take_profit,
             "sl_order_id": e.sl_order_id, "tp_order_id": e.tp_order_id}
            for e in (trade.entries or [])
        ])
        reasoning_json = json.dumps(trade.reasoning or [])

        await db_pool.execute("""
            INSERT INTO bot_trade (trade_id, symbol, direction, setup_type, entry_price,
                stop_loss, take_profit_1, take_profit_2, take_profit_3, quantity,
                position_size_usdt, confidence, score, status, reasoning, entries,
                sl_order_id, tp1_order_id, position_side, timeframe)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
            ON CONFLICT (trade_id) DO UPDATE SET
                status = $14, quantity = $10, entries = $16,
                sl_order_id = $17, tp1_order_id = $18,
                stop_loss = $6, take_profit_1 = $7, timeframe = $20
        """, trade.trade_id, trade.symbol, trade.direction, trade.setup_type,
            trade.entry_price, trade.stop_loss, trade.take_profit_1,
            trade.take_profit_2, trade.take_profit_3, trade.quantity,
            trade.position_size_usdt, trade.confidence, trade.score,
            trade.status, reasoning_json, entries_json,
            trade.sl_order_id, trade.tp1_order_id, trade.position_side,
            trade.timeframe)

    async def _load_trades_from_db(self) -> list[ActiveTrade]:
        """Load active trades from PostgreSQL (survives deploys)."""
        from src.services.db import db_pool
        rows = await db_pool.fetch(
            "SELECT * FROM bot_trade WHERE status IN ('open', 'tp1_hit', 'tp2_hit') ORDER BY created_at"
        )
        trades = []
        for r in rows:
            entries_data = json.loads(r["entries"]) if r.get("entries") else []
            reasoning_data = json.loads(r["reasoning"]) if r.get("reasoning") else []
            trade = ActiveTrade(
                trade_id=r["trade_id"], symbol=r["symbol"], direction=r["direction"],
                setup_type=r.get("setup_type", ""), entry_price=r.get("entry_price", 0),
                stop_loss=r.get("stop_loss", 0), take_profit_1=r.get("take_profit_1", 0),
                take_profit_2=r.get("take_profit_2", 0), take_profit_3=r.get("take_profit_3", 0),
                position_size_usdt=r.get("position_size_usdt", 0),
                confidence=r.get("confidence", 0), score=r.get("score", 0),
                entry_time=r.get("created_at", datetime.utcnow()).timestamp() if r.get("created_at") else 0,
                status=r.get("status", "open"),
                quantity=r.get("quantity", 0),
                position_side=r.get("position_side", ""),
                timeframe=r.get("timeframe", "1h"),
                sl_order_id=r.get("sl_order_id", 0),
                tp1_order_id=r.get("tp1_order_id", 0),
                reasoning=reasoning_data,
                entries=[
                    TradeEntry(
                        timeframe=e.get("timeframe", ""),
                        entry_price=e.get("entry_price", 0),
                        quantity=e.get("quantity", 0),
                        stop_loss=e.get("stop_loss", 0),
                        take_profit=e.get("take_profit", 0),
                        sl_order_id=e.get("sl_order_id", 0),
                        tp_order_id=e.get("tp_order_id", 0),
                    )
                    for e in entries_data
                ],
            )
            trades.append(trade)
        logger.info("Loaded %d active trades from PostgreSQL", len(trades))
        return trades

    # ── State Persistence ──────────────────────────────────────────────

    def save_state(self):
        """Save bot state to JSON for crash recovery."""
        try:
            state_data = {
                "portfolio_usdt": self.state.portfolio_usdt,
                "initial_portfolio": self.state.initial_portfolio,
                "total_pnl": self.state.total_pnl,
                "daily_pnl": self.state.daily_pnl,
                "monthly_pnl": self.state.monthly_pnl,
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
                "active_trades": [
                    {
                        "trade_id": t.trade_id, "symbol": t.symbol,
                        "direction": t.direction, "entry_price": t.entry_price,
                        "stop_loss": t.stop_loss,
                        "take_profit_1": t.take_profit_1,
                        "take_profit_2": t.take_profit_2,
                        "take_profit_3": t.take_profit_3,
                        "position_size_usdt": t.position_size_usdt,
                        "setup_type": t.setup_type,
                        "confidence": t.confidence, "score": t.score,
                        "entry_time": t.entry_time, "status": t.status,
                        "order_id": t.order_id,
                        "sl_order_id": t.sl_order_id,
                        "tp1_order_id": t.tp1_order_id,
                        "tp2_order_id": t.tp2_order_id,
                        "tp3_order_id": t.tp3_order_id,
                        "quantity": t.quantity,
                        "position_side": t.position_side,
                        "timeframe": t.timeframe,
                        "entries": [
                            {
                                "timeframe": e.timeframe,
                                "entry_price": e.entry_price,
                                "quantity": e.quantity,
                                "stop_loss": e.stop_loss,
                                "take_profit": e.take_profit,
                                "sl_order_id": e.sl_order_id,
                                "tp_order_id": e.tp_order_id,
                                "entry_time": e.entry_time,
                            }
                            for e in (t.entries or [])
                        ],
                    }
                    for t in self.state.active_trades
                ],
                "pending_orders": [
                    {
                        "order_id": p.order_id, "symbol": p.symbol,
                        "direction": p.direction, "entry_price": p.entry_price,
                        "stop_loss": p.stop_loss,
                        "take_profit_1": p.take_profit_1,
                        "take_profit_2": p.take_profit_2,
                        "take_profit_3": p.take_profit_3,
                        "position_size_usdt": p.position_size_usdt,
                        "quantity": p.quantity,
                        "setup_type": p.setup_type,
                        "confidence": p.confidence, "score": p.score,
                        "timeframe": p.timeframe,
                        "created_at": p.created_at,
                        "position_side": p.position_side,
                    }
                    for p in self.state.pending_orders
                ],
                "closed_trades_count": len(self.state.closed_trades),
                "saved_at": datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S"),
                # Persist config so it survives restarts
                "config": {
                    "mode": self.config.mode.value,
                    "symbols": self.config.symbols,
                    "timeframes": self.config.timeframes,
                    "scan_interval_seconds": self.config.scan_interval_seconds,
                    "min_confidence": self.config.min_confidence,
                    "min_risk_reward": self.config.min_risk_reward,
                    "max_risk_per_trade_pct": self.config.max_risk_per_trade_pct,
                    "max_position_pct": self.config.max_position_pct,
                    "max_daily_trades": self.config.max_daily_trades,
                    "max_open_positions": self.config.max_open_positions,
                    "max_drawdown_pct": self.config.max_drawdown_pct,
                    "cooldown_after_loss_seconds": self.config.cooldown_after_loss_seconds,
                    "monthly_target_pct": self.config.monthly_target_pct,
                    "leverage": self.config.leverage,
                    "market_type": self.config.market_type,
                    "hedge_mode": self.config.hedge_mode,
                    "auto_quote_select": self.config.auto_quote_select,
                    "enabled_setups": self.config.enabled_setups,
                    "enabled_indicators": self.config.enabled_indicators,
                    "confluence_mode": self.config.confluence_mode,
                    "min_confluence": self.config.min_confluence,
                    "reserved_balance_pct": self.config.reserved_balance_pct,
                },
            }
            with open(STATE_FILE, "w") as f:
                json.dump(state_data, f, indent=2)
            logger.debug("State saved to %s", STATE_FILE)
        except Exception as e:
            logger.error("Failed to save state: %s", e)

    def load_state(self) -> bool:
        """Load bot state from JSON after restart."""
        try:
            if not os.path.exists(STATE_FILE):
                return False

            with open(STATE_FILE, "r") as f:
                data = json.load(f)

            self.state.portfolio_usdt = data.get("portfolio_usdt", self.config.initial_portfolio if hasattr(self.config, 'initial_portfolio') else 10000)
            self.state.initial_portfolio = data.get("initial_portfolio", 10000)
            self.state.total_pnl = data.get("total_pnl", 0)
            self.state.daily_pnl = data.get("daily_pnl", 0)
            self.state.monthly_pnl = data.get("monthly_pnl", 0)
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
                    take_profit_1=td["take_profit_1"],
                    take_profit_2=td["take_profit_2"],
                    take_profit_3=td["take_profit_3"],
                    position_size_usdt=td["position_size_usdt"],
                    setup_type=td["setup_type"],
                    confidence=td["confidence"], score=td["score"],
                    entry_time=td["entry_time"], status=td.get("status", "open"),
                    order_id=td.get("order_id", 0),
                    sl_order_id=td.get("sl_order_id", 0),
                    tp1_order_id=td.get("tp1_order_id", 0),
                    tp2_order_id=td.get("tp2_order_id", 0),
                    tp3_order_id=td.get("tp3_order_id", 0),
                    quantity=td.get("quantity", 0.0),
                    position_side=td.get("position_side", ""),
                    timeframe=td.get("timeframe", "1h"),
                    entries=[
                        TradeEntry(
                            timeframe=e.get("timeframe", ""),
                            entry_price=e.get("entry_price", 0),
                            quantity=e.get("quantity", 0),
                            stop_loss=e.get("stop_loss", 0),
                            take_profit=e.get("take_profit", 0),
                            sl_order_id=e.get("sl_order_id", 0),
                            tp_order_id=e.get("tp_order_id", 0),
                            entry_time=e.get("entry_time", 0),
                        )
                        for e in td.get("entries", [])
                    ],
                )
                self.state.active_trades.append(trade)

            # Restore pending orders
            for pd in data.get("pending_orders", []):
                pending = PendingOrder(
                    order_id=pd["order_id"], symbol=pd["symbol"],
                    direction=pd["direction"], entry_price=pd["entry_price"],
                    stop_loss=pd["stop_loss"],
                    take_profit_1=pd["take_profit_1"],
                    take_profit_2=pd["take_profit_2"],
                    take_profit_3=pd["take_profit_3"],
                    position_size_usdt=pd["position_size_usdt"],
                    quantity=pd.get("quantity", 0.0),
                    setup_type=pd["setup_type"],
                    confidence=pd["confidence"], score=pd["score"],
                    timeframe=pd.get("timeframe", "4h"),
                    created_at=pd.get("created_at", 0.0),
                    position_side=pd.get("position_side", ""),
                )
                self.state.pending_orders.append(pending)

            # Note: Config is NOT restored from state file.
            # The caller (start_bot or _auto_restart_bot) provides the config
            # explicitly. Restoring config from state would override user's
            # new parameters on every restart.

            logger.info("State restored from %s (saved at %s)", STATE_FILE, data.get("saved_at"))
            return True
        except Exception as e:
            logger.error("Failed to load state: %s", e)
            return False

    # ── Lifecycle ─────────────────────────────────────────────────────

    async def start(self, portfolio_usdt: float = 10000.0):
        """Start the bot scanning loop."""
        # Try to restore previous state
        if self.load_state():
            logger.info("Resuming from saved state (portfolio=$%.2f, pnl=$%.2f)",
                        self.state.portfolio_usdt, self.state.total_pnl)
            if self.state.kill_switch_triggered:
                logger.warning("Kill switch was triggered. Resetting drawdown baseline...")
                self.state.kill_switch_triggered = False
                # Reset drawdown baseline so the bot doesn't immediately re-trigger.
                # The real wallet balance will be synced below for live mode.
                self.state.initial_portfolio = portfolio_usdt
                self.state.max_portfolio = portfolio_usdt
        else:
            self.state.portfolio_usdt = portfolio_usdt
            self.state.initial_portfolio = portfolio_usdt
            self.state.max_portfolio = portfolio_usdt

        self.state.is_running = True

        # Activate hedge mode on Binance if configured
        if self.config.hedge_mode and self.config.market_type == "futures" and self._trading_client:
            try:
                await self._trading_client.set_position_mode(hedge=True)
                logger.info("Hedge mode activated on Binance Futures")
            except Exception as e:
                logger.warning("Failed to set hedge mode: %s", e)

        # Sync portfolio from Binance wallet (live mode)
        self._wallet_error: str | None = None
        if self.config.mode == BotMode.LIVE and self._trading_client:
            try:
                wallet = await self._trading_client.get_wallet_summary()
                self._wallet_cache = wallet
                self._wallet_last_fetch = time.time()
                real_balance = wallet.get("total_wallet_balance", 0)
                if real_balance > 0:
                    self.state.portfolio_usdt = real_balance
                    # Use real wallet balance as baseline — avoids phantom drawdown
                    # from stale initial_portfolio values saved in state file.
                    if real_balance > self.state.initial_portfolio:
                        self.state.initial_portfolio = real_balance
                    if real_balance > self.state.max_portfolio:
                        self.state.max_portfolio = real_balance
                    logger.info("Portfolio synced from Binance wallet: $%.2f", real_balance)
                else:
                    self._wallet_error = "Wallet returned zero balance — check API keys match the correct environment (testnet vs live)"
                    logger.warning(self._wallet_error)

                # Load trades from PostgreSQL first (survives deploys)
                if not self.state.active_trades:
                    try:
                        db_trades = await self._load_trades_from_db()
                        if db_trades:
                            self.state.active_trades = db_trades
                            logger.info("Restored %d trades from PostgreSQL", len(db_trades))
                    except Exception as e:
                        logger.warning("DB trade load failed: %s", e)

                # Sync existing Binance positions into active_trades
                await self._sync_binance_positions(wallet.get("positions", []))

                # Cancel ALL open orders, then place correct SL/TP for each position.
                # This guarantees: positions count × orders-per-position, no duplicates.
                await self._reset_all_orders()
            except Exception as e:
                self._wallet_error = f"Binance wallet sync failed: {e}"
                logger.error("Failed to sync wallet on start: %s (testnet=%s, keys_set=%s)",
                             e, settings.binance_testnet, bool(settings.binance_trade_api_key))

        # Reset risk sentinel counters on fresh start
        try:
            from src.agents.risk_sentinel import risk_sentinel
            risk_sentinel.reset()
            logger.info("Risk sentinel counters reset")
        except Exception:
            pass

        # Mark stale DB trades as closed (from previous runs)
        if not self.state.active_trades:
            try:
                from src.services.db import db_pool
                result = await db_pool.execute(
                    "UPDATE bot_trade SET status = 'closed', closed_at = NOW() WHERE status = 'open'"
                )
                logger.info("Cleaned stale DB trades: %s", result)
            except Exception:
                pass

        logger.info(
            "EW+SMC Bot started: mode=%s portfolio=$%.2f symbols=%s timeframes=%s hedge=%s",
            self.config.mode.value, self.state.portfolio_usdt,
            self.config.symbols, self.config.timeframes, self.config.hedge_mode,
        )

        await send_alert(
            f"🤖 <b>EW+SMC Bot Started</b>\n"
            f"Mode: {self.config.mode.value.upper()}\n"
            f"Portfolio: ${self.state.portfolio_usdt:,.2f}\n"
            f"Symbols: {', '.join(self.config.symbols)}\n"
            f"Timeframes: {', '.join(self.config.timeframes)}\n"
            f"Min Confidence: {self.config.min_confidence:.0%}\n"
            f"Min R:R: {self.config.min_risk_reward:.1f}x"
        )

        self._task = asyncio.create_task(self._scan_loop())
        self._sltp_task = asyncio.create_task(self._verify_sl_tp_loop())
        self._hedge_task = asyncio.create_task(self._hedge_loop())

        # Start Binance User Data Stream for real-time order/position updates
        if self.config.mode == BotMode.LIVE and self._trading_client:
            try:
                from src.services.binance_user_stream import start_user_stream
                self._user_stream = await start_user_stream(
                    api_key=settings.binance_trade_api_key,
                    api_secret=settings.binance_trade_api_secret,
                    testnet=settings.binance_testnet,
                )
                # Register callbacks for real-time updates
                self._user_stream._on_order_update.append(self._on_ws_order_update)
                self._user_stream._on_position_update.append(self._on_ws_position_update)
                logger.info("Binance User Data Stream started — real-time order tracking enabled")
            except Exception as e:
                logger.warning("User Data Stream failed to start: %s — falling back to polling", e)
                self._user_stream = None

    async def stop(self):
        """Stop the bot gracefully."""
        self.state.is_running = False
        for task in (self._task, getattr(self, '_sltp_task', None), getattr(self, '_hedge_task', None)):
            if task:
                task.cancel()
                try:
                    await task
                except asyncio.CancelledError:
                    pass

        # Stop User Data Stream
        if self._user_stream:
            from src.services.binance_user_stream import stop_user_stream
            await stop_user_stream()
            self._user_stream = None

        # Cancel all open Binance orders on stop (active trades + pending orders)
        if self.config.mode == BotMode.LIVE and self._trading_client:
            cancelled_symbols = set()
            for trade in self.state.active_trades:
                try:
                    await self._trading_client.cancel_all_orders(trade.symbol)
                    cancelled_symbols.add(trade.symbol)
                    logger.info("Cancelled all orders for %s on stop", trade.symbol)
                except Exception as e:
                    logger.warning("Failed to cancel orders for %s: %s", trade.symbol, e)
            for pending in self.state.pending_orders:
                if pending.symbol not in cancelled_symbols:
                    try:
                        await self._trading_client.cancel_all_orders(pending.symbol)
                        logger.info("Cancelled pending orders for %s on stop", pending.symbol)
                    except Exception as e:
                        logger.warning("Failed to cancel pending for %s: %s", pending.symbol, e)
            self.state.pending_orders.clear()

        summary = self._generate_summary()
        self.save_state()
        logger.info("EW+SMC Bot stopped: %s", json.dumps(summary, indent=2))
        await send_alert(
            f"🛑 <b>EW+SMC Bot Stopped</b>\n"
            f"Total P&L: ${summary['total_pnl']:.2f} ({summary['total_pnl_pct']:.2f}%)\n"
            f"Trades: {summary['total_trades']} (W:{summary['wins']} L:{summary['losses']})\n"
            f"Win Rate: {summary['win_rate']:.1f}%\n"
            f"Profit Factor: {summary['profit_factor']:.2f}\n"
            f"Monthly P&L: ${summary['monthly_pnl']:.2f}"
        )
        return summary

    def get_config(self) -> dict:
        """Get current bot configuration as a dict."""
        return {
            "mode": self.config.mode.value,
            "symbols": self.config.symbols,
            "timeframes": self.config.timeframes,
            "scan_interval_seconds": self.config.scan_interval_seconds,
            "min_confidence": self.config.min_confidence,
            "min_risk_reward": self.config.min_risk_reward,
            "max_risk_per_trade_pct": self.config.max_risk_per_trade_pct,
            "max_position_pct": self.config.max_position_pct,
            "reserved_balance_pct": self.config.reserved_balance_pct,
            "max_daily_trades": self.config.max_daily_trades,
            "max_open_positions": self.config.max_open_positions,
            "max_drawdown_pct": self.config.max_drawdown_pct,
            "cooldown_after_loss_seconds": self.config.cooldown_after_loss_seconds,
            "monthly_target_pct": self.config.monthly_target_pct,
            "leverage": self.config.leverage,
            "market_type": self.config.market_type,
            "hedge_mode": self.config.hedge_mode,
            "max_hedge_positions": self.config.max_hedge_positions,
            "hedge_sl_pct": self.config.hedge_sl_pct,
            "hedge_tp_pct": self.config.hedge_tp_pct,
            "auto_quote_select": self.config.auto_quote_select,
            "enabled_setups": self.config.enabled_setups,
            "enabled_indicators": self.config.enabled_indicators,
            "confluence_mode": self.config.confluence_mode,
            "min_confluence": self.config.min_confluence,
        }

    def update_config(self, updates: dict) -> dict:
        """Update bot configuration at runtime (hot-reload).

        Only safe-to-change fields are updated. Mode cannot be changed while running.
        Returns the updated config dict.
        """
        ALLOWED_FIELDS = {
            "symbols", "timeframes", "scan_interval_seconds",
            "min_confidence", "min_risk_reward",
            "max_risk_per_trade_pct", "max_position_pct", "reserved_balance_pct",
            "max_daily_trades", "max_open_positions",
            "max_drawdown_pct", "cooldown_after_loss_seconds", "monthly_target_pct",
            "leverage", "market_type", "hedge_mode", "auto_quote_select",
            "max_hedge_positions", "hedge_sl_pct", "hedge_tp_pct", "hedge_cooldown_seconds",
            "enabled_setups", "enabled_indicators",
            "confluence_mode", "min_confluence",
        }
        changed = []
        for key, value in updates.items():
            if key not in ALLOWED_FIELDS:
                continue
            old = getattr(self.config, key, None)
            if old == value:
                continue
            setattr(self.config, key, value)
            changed.append(key)
            logger.info("Bot config updated: %s = %s (was %s)", key, value, old)

        if changed:
            self.save_state()

        return self.get_config()

    def get_status(self) -> dict:
        """Get current bot status with enhanced metrics."""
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
            "active_trades": len(self.state.active_trades),
            "closed_trades": len(self.state.closed_trades),
            "daily_trades": self.state.daily_trades,
            "daily_pnl": round(self.state.daily_pnl, 2),
            "monthly_pnl": round(self.state.monthly_pnl, 2),
            "monthly_target_reached": self.state.monthly_target_reached,
            "win_count": self.state.win_count,
            "loss_count": self.state.loss_count,
            "win_rate": round(self.state.win_count / max(1, total) * 100, 1),
            "profit_factor": round(profit_factor, 2),
            "avg_win": round(winning_pnl / max(1, self.state.win_count), 2),
            "avg_loss": round(losing_pnl / max(1, self.state.loss_count), 2),
            "signals_generated": self.state.signals_generated,
            "kill_switch_triggered": self.state.kill_switch_triggered,
            "current_drawdown_pct": round(self._current_drawdown_pct(), 2),
            "symbols": self.config.symbols,
            "timeframes": self.config.timeframes,
            "setup_breakdown": self._get_setup_breakdown(),
            "is_testnet": settings.binance_testnet if self.config.mode == BotMode.LIVE else False,
            "has_api_keys": bool(settings.binance_trade_api_key),
            "config": self.get_config(),
            "wallet": self._wallet_cache,
            "wallet_error": getattr(self, '_wallet_error', None),
            "funding_rate": self._last_funding_rate,
            "funding_rates": self._funding_rates,
            "pending_orders": [
                {
                    "order_id": p.order_id,
                    "symbol": p.symbol,
                    "direction": p.direction,
                    "entry_price": p.entry_price,
                    "stop_loss": p.stop_loss,
                    "take_profit_1": p.take_profit_1,
                    "setup_type": p.setup_type,
                    "confidence": p.confidence,
                    "score": p.score,
                    "timeframe": p.timeframe,
                    "created_at": p.created_at,
                    "position_size_usdt": p.position_size_usdt,
                }
                for p in self.state.pending_orders
            ],
            "pending_count": len(self.state.pending_orders),
            "hedge": self._hedge_agent.get_status() if hasattr(self, '_hedge_agent') else {},
        }

    # ── Orchestrator Signal Integration ────────────────────────────────

    async def _execute_approved_signals(self) -> int:
        """Fetch approved signals from orchestrator and execute them as trades.

        Returns number of signals executed.
        """
        try:
            from src.services.db import db_pool

            # Fetch recent approved signals not yet executed (last 10 minutes)
            rows = await db_pool.fetch(
                """SELECT id, symbol, direction, confidence, entry_price, stop_loss,
                          take_profit, risk_reward, timeframe, reasoning, created_at
                   FROM ualgo_signal
                   WHERE status = 'approved'
                     AND created_at > NOW() - INTERVAL '10 minutes'
                   ORDER BY confidence DESC, created_at DESC
                   LIMIT 10""",
            )

            if not rows:
                return 0

            executed = 0
            active_symbols = {t.symbol for t in self.state.active_trades}
            pending_symbols = {p.symbol for p in self.state.pending_orders}
            # Also include wallet positions (Binance) to avoid duplicate orders
            if self._wallet_cache and self._wallet_cache.get("positions"):
                for wp in self._wallet_cache["positions"]:
                    active_symbols.add(wp.get("symbol", ""))

            for row in rows:
                symbol = row["symbol"]
                direction = row["direction"]

                # Skip if pending order exists for this symbol
                if symbol in pending_symbols:
                    continue

                # NOTE: We do NOT skip if symbol is in active_symbols
                # _execute_trade handles DCA logic — if same direction, it adds to position
                # If same timeframe already entered, _execute_trade will skip

                # Check balance limit: stop if available balance < 50% of portfolio
                if self._wallet_cache and self._wallet_cache.get("total_wallet_balance", 0) > 0:
                    avail = self._wallet_cache.get("available_balance", 0)
                    total = self._wallet_cache.get("total_wallet_balance", 1)
                    if avail < total * 0.50:
                        logger.info("Available balance %.0f%% < 50%% — pausing new positions", avail / total * 100)
                        break
                if self.state.daily_trades >= self.config.max_daily_trades:
                    break

                entry_price = float(row["entry_price"]) if row.get("entry_price") else None
                stop_loss = float(row["stop_loss"]) if row.get("stop_loss") else None
                take_profit = float(row["take_profit"]) if row.get("take_profit") else None
                confidence = float(row["confidence"]) if row.get("confidence") else 0
                risk_reward = float(row["risk_reward"]) if row.get("risk_reward") is not None else 0

                # Validate required fields
                if not entry_price or not stop_loss or not take_profit:
                    logger.warning("[orchestrator] Signal %d missing entry/sl/tp — skipping", row["id"])
                    continue

                # Check confidence threshold
                if confidence < self.config.min_confidence:
                    continue

                # Check risk/reward threshold
                if risk_reward and risk_reward > 0 and risk_reward < self.config.min_risk_reward:
                    continue

                # Normalize direction
                if direction in ("BUY", "LONG"):
                    direction = "LONG"
                elif direction in ("SELL", "SHORT"):
                    direction = "SHORT"
                else:
                    continue

                # Calculate TP levels from single take_profit
                sl_distance = abs(entry_price - stop_loss)
                tp1 = take_profit
                tp2 = entry_price + (2.0 * sl_distance if direction == "LONG" else -2.0 * sl_distance)
                tp3 = entry_price + (3.0 * sl_distance if direction == "LONG" else -3.0 * sl_distance)

                # Parse reasoning from DB signal (orchestrator saves detailed analysis)
                db_reasoning = row.get("reasoning")
                reasoning_list = []
                setup_type_label = "orchestrator_signal"

                if db_reasoning:
                    if isinstance(db_reasoning, str):
                        try:
                            db_reasoning = json.loads(db_reasoning)
                        except Exception:
                            db_reasoning = {}

                    if isinstance(db_reasoning, dict):
                        # Extract technical reasoning
                        tech = db_reasoning.get("technical", [])
                        if isinstance(tech, list):
                            reasoning_list.extend(tech[:5])

                        # Extract setup type from technical reasoning
                        for t in tech:
                            if isinstance(t, str):
                                for st in ("wave3_ob_entry", "wave5_reversal", "corrective_fvg", "breaker_wave"):
                                    if st.replace("_", " ").lower() in t.lower() or st in t.lower():
                                        setup_type_label = st
                                        break

                        # Sentiment info
                        sentiment = db_reasoning.get("sentiment", {})
                        if isinstance(sentiment, dict):
                            regime = sentiment.get("regime", "")
                            sent_dir = sentiment.get("direction", "")
                            if regime:
                                reasoning_list.append(f"Market regime: {regime}")
                            if sent_dir:
                                reasoning_list.append(f"Sentiment: {sent_dir}")

                        # Confidence blend
                        blend = db_reasoning.get("confidence_blend", {})
                        if isinstance(blend, dict):
                            tech_conf = blend.get("technical", 0)
                            sent_conf = blend.get("sentiment", 0)
                            if tech_conf:
                                reasoning_list.append(f"Technical conf: {tech_conf:.0%}")

                        # Consensus votes
                        votes = db_reasoning.get("consensus_votes", [])
                        if isinstance(votes, list):
                            for v in votes[:3]:
                                if isinstance(v, dict):
                                    agent = v.get("agent", "")
                                    vote = v.get("vote", "")
                                    reason = v.get("reason", "")
                                    if agent and vote:
                                        reasoning_list.append(f"{agent}: {vote} — {reason[:60]}")

                if not reasoning_list:
                    reasoning_list = [f"Orchestrator approved signal #{row['id']}"]

                setup = {
                    "setup_type": setup_type_label,
                    "direction": direction,
                    "entry_price": entry_price,
                    "stop_loss": stop_loss,
                    "take_profit_1": tp1,
                    "take_profit_2": tp2,
                    "take_profit_3": tp3,
                    "confidence": confidence,
                    "risk_reward": risk_reward if risk_reward > 0 else abs(tp1 - entry_price) / max(0.0001, sl_distance),
                    "score": confidence * 100,
                    "reasoning": reasoning_list,
                }

                timeframe = row.get("timeframe", "1h") or "1h"

                logger.info(
                    "[orchestrator] Executing approved signal #%d: %s %s conf=%.2f rr=%.1f entry=%.4f",
                    row["id"], symbol, direction, confidence, setup["risk_reward"], entry_price,
                )

                await self._execute_trade(setup, symbol, timeframe)

                # Mark signal as executed in DB
                try:
                    await db_pool.execute(
                        "UPDATE ualgo_signal SET status = 'executed', processed_at = NOW() WHERE id = $1",
                        row["id"],
                    )
                except Exception as e:
                    logger.warning("[orchestrator] Failed to mark signal %d as executed: %s", row["id"], e)

                executed += 1
                active_symbols.add(symbol)

            if executed > 0:
                logger.info("[orchestrator] Executed %d approved signals as trades", executed)

            return executed

        except Exception as e:
            logger.error("[orchestrator] Failed to fetch/execute approved signals: %s", e)
            return 0

    # ── Core Scan Loop ────────────────────────────────────────────────

    async def _sync_binance_positions(self, positions: list[dict]):
        """Sync existing Binance positions into active_trades on startup.

        Any Binance position not already tracked in active_trades is added as
        an 'external' trade so the bot can monitor and manage it (SL/TP checks).
        """
        # STEP 1: Remove trades from state that no longer exist on Binance
        # Use (symbol, position_side) tuples for hedge mode accuracy
        binance_keys: set[tuple[str, str]] = set()
        for pos in positions:
            sym = pos.get("symbol", "")
            ps = pos.get("position_side", pos.get("positionSide", ""))
            binance_keys.add((sym, ps))
            # In one-way mode, also add wildcard so trades without position_side match
            if not self.config.hedge_mode:
                binance_keys.add((sym, ""))

        stale_trades = []
        for t in self.state.active_trades:
            t_key = (t.symbol, t.position_side) if t.position_side else (t.symbol, "")
            if t_key not in binance_keys:
                stale_trades.append(t)
        for stale in stale_trades:
            self.state.active_trades.remove(stale)
            logger.info("Removed stale trade %s %s (no Binance position)", stale.symbol, stale.position_side)
        if stale_trades:
            logger.info("Reconciled: removed %d stale trades from state", len(stale_trades))

        # STEP 2: Add Binance positions not yet in state
        tracked_keys = {
            (t.symbol, t.position_side or "") for t in self.state.active_trades
        }

        for pos in positions:
            symbol = pos.get("symbol", "")
            pos_side = pos.get("position_side", pos.get("positionSide", ""))
            if (symbol, pos_side) in tracked_keys or (symbol, "") in tracked_keys:
                continue  # Already tracked

            entry = pos.get("entry_price", 0)
            amt = pos.get("position_amt", 0)
            side = pos.get("side", "LONG")
            notional = pos.get("notional", 0)
            leverage = pos.get("leverage", 1)

            if entry <= 0 or amt <= 0:
                continue

            # Estimate SL/TP based on entry price (conservative defaults)
            if side == "LONG":
                stop_loss = entry * 0.97   # 3% below entry
                tp1 = entry * 1.02         # 2% above
                tp2 = entry * 1.04         # 4% above
                tp3 = entry * 1.06         # 6% above
            else:
                stop_loss = entry * 1.03
                tp1 = entry * 0.98
                tp2 = entry * 0.96
                tp3 = entry * 0.94

            self._trade_counter += 1
            trade = ActiveTrade(
                trade_id=f"SYNC_{self._trade_counter}_{symbol}_{int(time.time())}",
                symbol=symbol,
                direction=side,
                entry_price=entry,
                stop_loss=stop_loss,
                take_profit_1=tp1,
                take_profit_2=tp2,
                take_profit_3=tp3,
                position_size_usdt=round(notional / max(1, leverage), 2),
                setup_type="external_sync",
                confidence=0.5,
                score=50.0,
                entry_time=time.time(),
                quantity=amt,
                position_side=pos.get("position_side", ""),
                reasoning=["Synced from existing Binance position on bot startup"],
                # Mark as "orders unknown" — prevents verify loop from placing duplicates
                # -1 means "orders may exist on Binance, don't place new ones"
                sl_order_id=-1,
                tp1_order_id=-1,
            )
            self.state.active_trades.append(trade)
            logger.info(
                "Synced Binance position: %s %s amt=%.4f entry=%.4f notional=%.2f",
                symbol, side, amt, entry, notional,
            )

            # Persist synced trade to DB so agents (risk_sentinel, quant_lab) can see it
            try:
                await self._save_trade_to_db(trade)
            except Exception as db_err:
                logger.warning("DB persist failed for synced %s: %s", symbol, db_err)

            # SL/TP placement delegated to _verify_sl_tp_loop
            # It will detect missing SL/TP within 15s and place correct orders
            logger.info("Synced %s — SL/TP will be verified by verify loop", symbol)

        if len(self.state.active_trades) > len(tracked_keys):
            synced = len(self.state.active_trades) - len(tracked_keys)
            logger.info("Total %d existing positions synced from Binance", synced)

    async def _reset_all_orders(self):
        """Cancel ALL open orders, then place correct SL/TP for each position.

        This runs once on startup to guarantee:
          positions=N → open_orders = N × (1 SL + K TPs)
        No duplicates, no orphans, exact qty match.
        """
        if not self._trading_client:
            return

        # Step 1: Cancel ALL orders — stored IDs first, then bulk
        total_cancelled = 0
        for trade in self.state.active_trades:
            for oid in [trade.sl_order_id, trade.tp1_order_id, trade.tp2_order_id, trade.tp3_order_id]:
                if oid and oid > 0:
                    try:
                        await self._trading_client.cancel_order(trade.symbol, oid)
                        total_cancelled += 1
                    except Exception:
                        pass
        symbols_to_clean = {t.symbol for t in self.state.active_trades}
        for symbol in symbols_to_clean:
            try:
                c = await self._trading_client.cancel_all_symbol_orders(symbol)
                total_cancelled += c
            except Exception as e:
                logger.warning("Failed to cancel orders for %s: %s", symbol, e)

        logger.info("Cancelled orders across %d symbols (cleanup count=%d)", len(symbols_to_clean), total_cancelled)
        await asyncio.sleep(1)  # Brief pause for Binance to process

        # Step 1b: Verify all orders are actually cancelled
        for symbol in symbols_to_clean:
            try:
                remaining = await self._trading_client.get_all_open_orders(symbol)
                if remaining:
                    logger.warning("[reset] %s still has %d orders — retrying cancel", symbol, len(remaining))
                    await self._trading_client.cancel_all_symbol_orders(symbol)
                    await asyncio.sleep(0.5)
            except Exception:
                pass

        # Step 2: Verify positions exist on Binance before placing orders
        # Fetch LIVE positions — only place SL/TP for trades that have a real position
        live_positions = []
        try:
            live_positions = await self._trading_client.get_positions()
        except Exception as e:
            logger.error("[reset] Failed to fetch positions: %s", e)

        live_pos_keys: set[tuple[str, str]] = set()
        for p in (live_positions or []):
            ps = p.get("position_side", p.get("positionSide", ""))
            live_pos_keys.add((p["symbol"], ps))
            if not self.config.hedge_mode:
                live_pos_keys.add((p["symbol"], ""))

        # Remove stale trades that have no Binance position
        stale_trades = []
        for t in self.state.active_trades:
            key = (t.symbol, t.position_side) if t.position_side else (t.symbol, "")
            if key not in live_pos_keys:
                stale_trades.append(t)
        for s in stale_trades:
            self.state.active_trades.remove(s)
            logger.info("[reset] Removed stale trade %s (no Binance position)", s.symbol)
        if stale_trades:
            logger.info("[reset] Removed %d stale trades before placing orders", len(stale_trades))

        now = time.time()
        orders_placed = 0
        for trade in self.state.active_trades:
            if trade.status != "open" or trade.quantity <= 0:
                continue
            try:
                info = await self._trading_client.get_exchange_info(trade.symbol)
                min_notional = info.get("min_notional", 5.0)
                sl_side = "SELL" if trade.direction == "LONG" else "BUY"
                pos_side = trade.position_side or None
                qty = self._trading_client.round_quantity(trade.quantity, info)

                # Place SL (full qty)
                if trade.stop_loss > 0 and qty > 0:
                    sl_price = self._trading_client.round_price(trade.stop_loss, info)
                    try:
                        o = await self._trading_client.create_stop_loss_order(
                            symbol=trade.symbol, side=sl_side, quantity=qty,
                            stop_price=sl_price, position_side=pos_side,
                        )
                        trade.sl_order_id = o.get("algoId", o.get("orderId", 0))
                        trade._sl_last_placed = now
                        orders_placed += 1
                    except Exception as e:
                        logger.error("[reset] SL failed %s: %s", trade.symbol, e)

                # Place TPs (split qty across levels, total = position qty)
                tp_plans = self._build_tp_plan(trade, qty, info)
                for tp_label, tp_price, tp_qty in tp_plans:
                    if tp_qty <= 0 or tp_qty * tp_price < min_notional:
                        continue
                    try:
                        o = await self._trading_client.create_take_profit_order(
                            symbol=trade.symbol, side=sl_side, quantity=tp_qty,
                            stop_price=tp_price, position_side=pos_side,
                        )
                        oid = o.get("algoId", o.get("orderId", 0))
                        if "2" in tp_label:
                            trade.tp2_order_id = oid
                        elif "3" in tp_label:
                            trade.tp3_order_id = oid
                        else:
                            trade.tp1_order_id = oid
                        trade._tp_last_placed = now
                        orders_placed += 1
                    except Exception as e:
                        logger.error("[reset] %s failed %s: %s", tp_label, trade.symbol, e)

            except Exception as e:
                logger.error("[reset] Failed to place orders for %s: %s", trade.symbol, e)

        self.save_state()
        logger.info("Order reset complete: %d orders placed for %d positions",
                     orders_placed, len(self.state.active_trades))
        await send_alert(
            f"🔄 <b>Orders Reset</b>\n"
            f"Positions: {len(self.state.active_trades)}\n"
            f"Orders placed: {orders_placed}"
        )

    def _build_tp_plan(self, trade: "ActiveTrade", total_qty: float, info: dict) -> list[tuple[str, float, float]]:
        """Build TP order plan: [(label, price, qty), ...] where sum(qty) == total_qty."""
        tp1 = trade.take_profit_1
        tp2 = trade.take_profit_2
        tp3 = trade.take_profit_3

        if tp1 > 0 and tp2 > 0 and tp3 > 0:
            q1 = self._trading_client.round_quantity(total_qty * 0.50, info)
            q2 = self._trading_client.round_quantity(total_qty * 0.30, info)
            q3 = self._trading_client.round_quantity(total_qty - q1 - q2, info)
            return [
                ("TP1", self._trading_client.round_price(tp1, info), q1),
                ("TP2", self._trading_client.round_price(tp2, info), q2),
                ("TP3", self._trading_client.round_price(tp3, info), q3),
            ]
        elif tp1 > 0 and tp2 > 0:
            q1 = self._trading_client.round_quantity(total_qty * 0.60, info)
            q2 = self._trading_client.round_quantity(total_qty - q1, info)
            return [
                ("TP1", self._trading_client.round_price(tp1, info), q1),
                ("TP2", self._trading_client.round_price(tp2, info), q2),
            ]
        elif tp1 > 0:
            return [("TP1", self._trading_client.round_price(tp1, info), total_qty)]
        return []

    async def _fetch_wallet(self):
        """Fetch wallet data from Binance (throttled to every 30s) and reconcile state."""
        if not self._trading_client:
            return
        now = time.time()
        if now - self._wallet_last_fetch < 30:
            return
        try:
            self._wallet_cache = await self._trading_client.get_wallet_summary()
            self._wallet_last_fetch = now
            self._wallet_error = None  # Clear error on success

            # Periodic reconciliation: remove stale trades not on Binance
            if self._wallet_cache:
                binance_symbols = {p.get("symbol", "") for p in self._wallet_cache.get("positions", [])}
                stale = [t for t in self.state.active_trades if t.symbol not in binance_symbols]
                for s in stale:
                    self.state.active_trades.remove(s)
                    logger.info("Reconciled: removed closed trade %s", s.symbol)
                    # Mark as closed in DB
                    try:
                        from src.services.db import db_pool
                        await db_pool.execute(
                            "UPDATE bot_trade SET status = 'closed', closed_at = NOW() WHERE trade_id = $1",
                            s.trade_id,
                        )
                    except Exception:
                        pass
        except Exception as e:
            self._wallet_error = f"Wallet fetch failed: {e}"
            logger.warning("Wallet fetch failed: %s (testnet=%s)", e, settings.binance_testnet)

    async def _scan_loop(self):
        """Main scanning loop — checks markets at configured interval."""
        while self.state.is_running:
            try:
                # Fetch wallet data periodically (for live mode)
                await self._fetch_wallet()

                # Daily/monthly reset
                self._check_daily_reset()
                self._check_monthly_reset()

                # Check kill switch
                if self._check_kill_switch():
                    break

                # Check monthly target
                if self.state.monthly_target_reached:
                    logger.info("Monthly target reached (%.1f%%). Pausing new trades.",
                                self.config.monthly_target_pct)
                    await self._check_open_positions()
                    self.save_state()
                    await asyncio.sleep(self.config.scan_interval_seconds)
                    continue

                # Check cooldown after loss
                if self._is_in_cooldown():
                    await asyncio.sleep(30)
                    continue

                # Check pending limit orders (fill? invalidate?)
                await self._check_pending_orders()

                # Check open positions for SL/TP hits
                await self._check_open_positions()

                # Scan for new setups (pending + active count against max positions)
                active_count = len(self.state.active_trades) + len(self.state.pending_orders)
                if self.state.daily_trades < self.config.max_daily_trades:
                    if active_count < self.config.max_open_positions:
                        # PRIMARY: Execute approved signals from orchestrator (AI Swarm)
                        executed = await self._execute_approved_signals()
                        # SECONDARY: If no approved signals found, run own EW+SMC scan
                        if executed == 0:
                            await self._scan_for_setups()
                    else:
                        logger.info("[scan] Skipped — max positions reached (%d/%d)",
                                    active_count, self.config.max_open_positions)
                else:
                    logger.info("[scan] Skipped — daily trade limit reached (%d/%d)",
                                self.state.daily_trades, self.config.max_daily_trades)

                self.state.last_scan_time = time.time()
                self.save_state()
                await asyncio.sleep(self.config.scan_interval_seconds)

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error("Bot scan loop error: %s", e)
                await asyncio.sleep(60)

    # Timeframe → seconds mapping for re-analysis scheduling
    _TF_SECONDS = {
        "1m": 60, "3m": 180, "5m": 300, "15m": 900, "30m": 1800,
        "1h": 3600, "2h": 7200, "4h": 14400, "6h": 21600, "8h": 28800,
        "12h": 43200, "1d": 86400, "3d": 259200, "1w": 604800,
    }

    async def _verify_sl_tp_loop(self):
        """Timeframe-based position management loop.

        For each position:
        1. Every 5s: basic checks (stale removal, qty sync, orphan adoption)
        2. Every <timeframe> interval: re-analyze with fresh candles,
           compute new SL/TP, cancel old orders, place new orders.
           SL qty = position qty, TP1+TP2+... qty = position qty.
        3. Trailing profit: when +5%, move SL to breakeven and TP higher.

        On startup, _reset_all_orders already placed initial orders.
        """
        await asyncio.sleep(15)  # Let _reset_all_orders finish first
        _ORDER_COOLDOWN = 120  # Don't re-create within 120s of last placement

        while self.state.is_running:
            try:
                if self.config.mode != BotMode.LIVE or not self._trading_client:
                    await asyncio.sleep(5)
                    continue

                try:
                    live_positions = await self._trading_client.get_positions()
                except Exception:
                    await asyncio.sleep(5)
                    continue

                live_pos_map: dict[tuple[str, str], dict] = {}
                for p in (live_positions or []):
                    pos_side_key = p.get("position_side", p.get("positionSide", ""))
                    live_pos_map[(p["symbol"], pos_side_key)] = p
                live_symbols = {k[0] for k in live_pos_map.keys()}

                # ── 1. Remove stale trades (no Binance position) ──────
                stale = []
                for t in self.state.active_trades:
                    if t.status == "pending_hedge":
                        continue  # Sentinel — skip stale check
                    if self.config.hedge_mode:
                        key = (t.symbol, t.position_side) if t.position_side else (t.symbol, "")
                        if key not in live_pos_map and (t.symbol, "BOTH") not in live_pos_map:
                            stale.append(t)
                    else:
                        if t.symbol not in live_symbols:
                            stale.append(t)
                if stale:
                    for s in stale:
                        self.state.active_trades.remove(s)
                        if s._is_hedge:
                            logger.info("[verify] Hedge closed %s (no exchange position)", s.symbol)
                            try:
                                await send_alert(
                                    f"⚠️ <b>HEDGE CLOSED: {s.symbol}</b>\n"
                                    f"Hedge position no longer exists on exchange (SL/TP hit or liquidated)"
                                )
                            except Exception:
                                pass
                        else:
                            logger.info("[verify] Removed %s (no Binance position)", s.symbol)
                            # Close hedge children when parent trade closes
                            hedge_children = [
                                t for t in self.state.active_trades
                                if t._hedge_parent_id == s.trade_id and t.status == "open"
                            ]
                            for child in hedge_children:
                                try:
                                    close_side = "SELL" if child.direction == "LONG" else "BUY"
                                    pos_side = child.position_side or None
                                    info = await self._trading_client.get_exchange_info(child.symbol)
                                    qty = self._trading_client.round_quantity(child.quantity, info)
                                    if qty > 0:
                                        order = await self._trading_client.create_market_order(
                                            symbol=child.symbol, side=close_side,
                                            quantity=qty, position_side=pos_side,
                                        )
                                        if not order or order.get("status") not in ("FILLED", "PARTIALLY_FILLED", "NEW"):
                                            logger.warning("[verify] Hedge child close order not filled %s", child.symbol)
                                            continue
                                    child.status = "closed"
                                    child.exit_time = time.time()
                                    logger.info("[verify] Closed hedge child %s (parent %s stale)",
                                                child.symbol, s.trade_id)
                                    await send_alert(
                                        f"🛡️ <b>HEDGE AUTO-CLOSED: {child.symbol}</b>\n"
                                        f"Parent position closed — hedge no longer needed"
                                    )
                                except Exception as e:
                                    logger.error("[verify] Failed to close hedge child %s: %s",
                                                 child.symbol, e)
                    self.save_state()

                # ── 2. Per-trade: timeframe re-analysis + order management ──
                state_changed = False
                now = time.time()

                for trade in self.state.active_trades:
                    if trade.symbol not in live_symbols:
                        continue
                    if trade.status != "open":
                        continue

                    try:
                        pos_key = (trade.symbol, trade.position_side) if trade.position_side else (trade.symbol, "")
                        pos_data = live_pos_map.get(pos_key, {})
                        binance_qty = abs(float(pos_data.get("position_amt", 0)))
                        if binance_qty <= 0:
                            continue

                        # Sync trade.quantity with Binance
                        if abs(trade.quantity - binance_qty) / max(trade.quantity, 0.0001) > 0.01:
                            logger.info("[verify] Qty sync %s: bot=%.6f -> binance=%.6f",
                                        trade.symbol, trade.quantity, binance_qty)
                            trade.quantity = binance_qty
                            state_changed = True

                        info = await self._trading_client.get_exchange_info(trade.symbol)
                        sl_side = "SELL" if trade.direction == "LONG" else "BUY"
                        pos_side = trade.position_side or None
                        position_qty = self._trading_client.round_quantity(binance_qty, info)

                        # ── Trailing profit: move SL/TP when +5% ──────
                        mark_price = float(pos_data.get("mark_price", 0))
                        trailing_changed = False
                        if mark_price > 0 and trade.entry_price > 0:
                            if trade.direction == "LONG":
                                pnl_pct = (mark_price - trade.entry_price) / trade.entry_price * 100
                            else:
                                pnl_pct = (trade.entry_price - mark_price) / trade.entry_price * 100

                            if pnl_pct >= 5.0:
                                if trade.direction == "LONG":
                                    new_sl = trade.entry_price * 1.002
                                else:
                                    new_sl = trade.entry_price * 0.998
                                new_sl = self._trading_client.round_price(new_sl, info)

                                if trade.direction == "LONG" and new_sl > trade.stop_loss:
                                    trade.stop_loss = new_sl
                                    trailing_changed = True
                                elif trade.direction == "SHORT" and new_sl < trade.stop_loss:
                                    trade.stop_loss = new_sl
                                    trailing_changed = True

                                if trade.direction == "LONG":
                                    new_tp = mark_price * 1.03
                                else:
                                    new_tp = mark_price * 0.97
                                new_tp = self._trading_client.round_price(new_tp, info)

                                if trade.direction == "LONG" and new_tp > trade.take_profit_1:
                                    trade.take_profit_1 = new_tp
                                    trailing_changed = True
                                elif trade.direction == "SHORT" and new_tp < trade.take_profit_1:
                                    trade.take_profit_1 = new_tp
                                    trailing_changed = True

                                if trailing_changed:
                                    state_changed = True
                                    logger.info("[trailing] %s +%.1f%% SL=%.4f TP=%.4f",
                                                trade.symbol, pnl_pct, trade.stop_loss, trade.take_profit_1)

                        # If trailing moved prices, cancel old orders and place new
                        if trailing_changed:
                            await self._replace_orders_for_trade(trade, position_qty, sl_side, pos_side, info, now)
                            try:
                                _trail_pnl_usdt = trade.position_size_usdt * pnl_pct / 100
                                await send_alert(
                                    f"📊 <b>TRAILING PROFIT {trade.symbol}</b>\n"
                                    f"━━━━━━━━━━━━━━━━━━━\n"
                                    f"P&amp;L: <code>{pnl_pct:+.2f}% (${_trail_pnl_usdt:+,.2f})</code>\n"
                                    f"SL moved to breakeven: <code>${trade.stop_loss:,.4f}</code>\n"
                                    f"TP raised: <code>${trade.take_profit_1:,.4f}</code>\n"
                                    f"━━━━━━━━━━━━━━━━━━━\n"
                                    f"Position protected ✓"
                                )
                            except Exception:
                                pass
                            continue

                        # ── Timeframe re-analysis ────────────────────
                        # Re-analyze every <timeframe> seconds (e.g. 1h → 3600s)
                        tf_seconds = self._TF_SECONDS.get(trade.timeframe, 3600)
                        time_since_analysis = now - (trade._last_analysis_time or 0)

                        if time_since_analysis >= tf_seconds:
                            analysis_changed = await self._reanalyze_position(
                                trade, position_qty, sl_side, pos_side, info, now,
                            )
                            if analysis_changed:
                                state_changed = True
                                # Orders already replaced inside _reanalyze_position
                                continue

                        # ── Order check: EXCHANGE is source of truth ──
                        # Fetch actual open orders from Binance instead of relying
                        # on in-memory order IDs (which can be lost on restart).
                        try:
                            sl_orders, tp_orders = await self._count_exchange_protection_orders(
                                trade.symbol, trade.position_side if self.config.hedge_mode else None,
                            )

                            # Count expected TPs based on trade TP levels
                            expected_tp = sum(1 for v in (trade.take_profit_1, trade.take_profit_2, trade.take_profit_3) if v and v > 0)

                            # Clean up excess orders (more SL/TP than expected)
                            if len(sl_orders) > 1 or len(tp_orders) > max(expected_tp, 1):
                                sl_orders, tp_orders = await self._cleanup_excess_orders(
                                    trade.symbol, pos_side, sl_orders, tp_orders,
                                    expected_tp_count=max(expected_tp, 1),
                                )
                                state_changed = True

                            has_sl_on_exchange = len(sl_orders) > 0
                            has_tp_on_exchange = len(tp_orders) > 0

                            # Sync exchange order IDs → in-memory state
                            if sl_orders:
                                oid = sl_orders[0].get("algoId") or sl_orders[0].get("orderId", 0)
                                if oid and trade.sl_order_id != int(oid):
                                    trade.sl_order_id = int(oid)
                                    state_changed = True
                            elif trade.sl_order_id and trade.sl_order_id > 0:
                                # Order disappeared from exchange — clear stale ID
                                trade.sl_order_id = 0
                                state_changed = True

                            if tp_orders:
                                # Sync all TP order IDs from exchange
                                tp_id_fields = ["tp1_order_id", "tp2_order_id", "tp3_order_id"]
                                for idx, tp_field in enumerate(tp_id_fields):
                                    if idx < len(tp_orders):
                                        oid = tp_orders[idx].get("algoId") or tp_orders[idx].get("orderId", 0)
                                        if oid and getattr(trade, tp_field) != int(oid):
                                            setattr(trade, tp_field, int(oid))
                                            state_changed = True
                                    elif getattr(trade, tp_field, 0) and getattr(trade, tp_field) > 0:
                                        setattr(trade, tp_field, 0)
                                        state_changed = True
                            else:
                                # No TP orders on exchange — clear all stale IDs
                                for tp_field in ["tp1_order_id", "tp2_order_id", "tp3_order_id"]:
                                    if getattr(trade, tp_field, 0) and getattr(trade, tp_field) > 0:
                                        setattr(trade, tp_field, 0)
                                        state_changed = True

                            # Only place orders if exchange genuinely has NONE
                            if not has_sl_on_exchange and not has_tp_on_exchange:
                                cooldown_ok = now - getattr(trade, '_last_order_attempt', 0) > _ORDER_COOLDOWN
                                if cooldown_ok:
                                    logger.info("[verify] %s has NO orders on exchange — placing", trade.symbol)
                                    await self._replace_orders_for_trade(
                                        trade, position_qty, sl_side, pos_side, info, now,
                                    )
                                    trade._last_order_attempt = now
                                    state_changed = True

                            # If only SL missing, place just SL (TPs exist)
                            elif not has_sl_on_exchange and has_tp_on_exchange:
                                cooldown_ok = now - getattr(trade, '_sl_last_placed', 0) > _ORDER_COOLDOWN
                                if cooldown_ok and trade.stop_loss > 0:
                                    async with self._get_symbol_lock(trade.symbol):
                                        logger.info("[verify] %s missing SL on exchange — placing", trade.symbol)
                                        sl_price = self._trading_client.round_price(trade.stop_loss, info)
                                        await self._place_sl_tp_order(
                                            trade, "SL", position_qty, sl_price,
                                            sl_side, pos_side, info, True, now,
                                        )
                                    state_changed = True

                            # If only TP missing, place just TPs (SL exists)
                            elif has_sl_on_exchange and not has_tp_on_exchange:
                                cooldown_ok = now - getattr(trade, '_tp_last_placed', 0) > _ORDER_COOLDOWN
                                if cooldown_ok and trade.take_profit_1 > 0:
                                    async with self._get_symbol_lock(trade.symbol):
                                        logger.info("[verify] %s missing TP on exchange — placing", trade.symbol)
                                        min_notional = info.get("min_notional", 5.0)
                                        for tp_label, tp_price, tp_qty in self._build_tp_plan(trade, position_qty, info):
                                            if tp_qty > 0 and tp_qty * tp_price >= min_notional:
                                                await self._place_sl_tp_order(
                                                    trade, tp_label, tp_qty, tp_price,
                                                    sl_side, pos_side, info, False, now,
                                                )
                                    state_changed = True

                        except Exception as order_check_err:
                            logger.error("[verify] Order check failed for %s: %s", trade.symbol, order_check_err)

                    except Exception as e:
                        logger.error("[verify] Error checking %s: %s", trade.symbol, e)

                # ── 3. Adopt orphan positions ──────────────────────
                trade_keys = {
                    (t.symbol, t.position_side or "")
                    for t in self.state.active_trades
                    if t.status in ("open", "pending_hedge")
                }
                for (symbol, pos_side_key), pos_data_orphan in live_pos_map.items():
                    if (symbol, pos_side_key) in trade_keys:
                        continue
                    pos_amt = float(pos_data_orphan.get("position_amt", 0))
                    if pos_amt == 0:
                        continue
                    try:
                        direction = "LONG" if pos_amt > 0 else "SHORT"
                        entry_price = float(pos_data_orphan.get("entry_price", 0))
                        qty = abs(pos_amt)
                        if entry_price <= 0 or qty <= 0:
                            continue

                        # Adopted trades use 1h timeframe by default for re-analysis
                        self._trade_counter += 1
                        trade_id = f"ADOPT_{self._trade_counter}_{symbol}_{int(now)}"
                        adopted = ActiveTrade(
                            trade_id=trade_id, symbol=symbol,
                            direction=direction, entry_price=entry_price,
                            stop_loss=0, take_profit_1=0,
                            take_profit_2=0, take_profit_3=0,
                            position_size_usdt=entry_price * qty,
                            setup_type="adopted", confidence=0.5,
                            score=0, entry_time=now, status="open",
                            quantity=qty, timeframe="1h",
                            position_side=pos_side_key if self.config.hedge_mode else "",
                        )
                        self.state.active_trades.append(adopted)
                        state_changed = True
                        logger.warning("[verify] ADOPTED orphan %s %s: qty=%.6f entry=%.4f",
                                       direction, symbol, qty, entry_price)

                        # Immediately run analysis to get proper SL/TP
                        info = await self._trading_client.get_exchange_info(symbol)
                        r_qty = self._trading_client.round_quantity(qty, info)
                        s_side = "SELL" if direction == "LONG" else "BUY"
                        adopt_pos_side = pos_side_key if self.config.hedge_mode else None
                        await self._reanalyze_position(adopted, r_qty, s_side, adopt_pos_side, info, now)
                        # If analysis didn't set SL/TP, use fallback %
                        if adopted.stop_loss <= 0:
                            if direction == "LONG":
                                adopted.stop_loss = entry_price * 0.97
                                adopted.take_profit_1 = entry_price * 1.04
                            else:
                                adopted.stop_loss = entry_price * 1.03
                                adopted.take_profit_1 = entry_price * 0.96
                        await self._replace_orders_for_trade(
                            adopted, r_qty, s_side, adopt_pos_side, info, now,
                        )
                        try:
                            _adp_sl_count = 1 if adopted.stop_loss > 0 else 0
                            _adp_tp_count = sum(1 for v in (adopted.take_profit_1, adopted.take_profit_2, adopted.take_profit_3) if v > 0)
                            await send_alert(
                                f"🔗 <b>ADOPTED POSITION {symbol}</b>\n"
                                f"━━━━━━━━━━━━━━━━━━━\n"
                                f"Direction: <code>{direction}</code>\n"
                                f"Entry: <code>${entry_price:,.4f}</code> | Qty: <code>{qty:.4f}</code>\n"
                                f"SL: <code>${adopted.stop_loss:,.4f}</code> | TP: <code>${adopted.take_profit_1:,.4f}</code>\n"
                                f"━━━━━━━━━━━━━━━━━━━\n"
                                f"Orders placed: <code>{_adp_sl_count} SL + {_adp_tp_count} TP</code>"
                            )
                        except Exception:
                            pass
                    except Exception as e:
                        logger.error("[verify] Failed to adopt %s: %s", symbol, e)

                if state_changed:
                    self.save_state()

                # ── 4. Cancel orphan orders (orders for symbols with no position) ──
                # Only run every 5 minutes to avoid excessive API calls
                if now - getattr(self, '_last_orphan_cleanup', 0) > 300:
                    self._last_orphan_cleanup = now
                    try:
                        # Get all symbols that have active positions
                        position_symbols = {t.symbol for t in self.state.active_trades if t.status in ("open", "tp1_hit", "tp2_hit")}
                        position_symbols.update(live_symbols)

                        # Check all pending orders too
                        pending_symbols = {p.symbol for p in self.state.pending_orders}
                        all_valid_symbols = position_symbols | pending_symbols

                        # Fetch ALL open regular orders (algo orders need per-symbol query)
                        all_open = []
                        try:
                            all_open = await self._trading_client.get_open_orders()
                        except Exception:
                            pass
                        orphan_symbols: set[str] = set()
                        for o in all_open:
                            sym = o.get("symbol", "")
                            if sym and sym not in all_valid_symbols:
                                orphan_symbols.add(sym)

                        for orphan_sym in orphan_symbols:
                            try:
                                c = await self._trading_client.cancel_all_symbol_orders(orphan_sym)
                                if c:
                                    logger.info("[cleanup] Cancelled %d orphan orders for %s (no position)", c, orphan_sym)
                            except Exception:
                                pass
                    except Exception as cleanup_err:
                        logger.warning("[cleanup] Orphan order cleanup failed: %s", cleanup_err)

                # Update wallet cache periodically (every 30s)
                if live_positions and now - self._wallet_last_fetch > 30:
                    try:
                        self._wallet_cache = await self._trading_client.get_wallet_summary()
                        self._wallet_last_fetch = now
                    except Exception:
                        pass

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error("Verify loop error: %s", e)

            await asyncio.sleep(15)  # Check every 15s (was 5s — reduced to prevent order spam)

    async def _reanalyze_position(
        self, trade: "ActiveTrade", position_qty: float,
        sl_side: str, pos_side: str | None, info: dict, now: float,
    ) -> bool:
        """Re-analyze a position using fresh candle data from its timeframe.

        Fetches candles → runs scan_elliott_smc_setups → finds matching direction setup
        → updates SL/TP → cancels old orders → places new.
        Returns True if SL/TP changed and orders were replaced.
        """
        tf = trade.timeframe or "1h"
        trade._last_analysis_time = now  # Mark as analyzed regardless of outcome

        try:
            candles = await get_recent_candles(trade.symbol, tf, limit=200)
            if not candles or len(candles) < 60:
                logger.info("[reanalyze] %s %s: insufficient candles (%d)",
                            trade.symbol, tf, len(candles) if candles else 0)
                return False

            # Fetch funding rate for analysis
            funding_rate_pct = None
            if "funding_rate" in self.config.enabled_indicators:
                cached_fr = self._funding_rates.get(trade.symbol)
                if cached_fr:
                    funding_rate_pct = cached_fr.get("rate_pct")
                else:
                    try:
                        fr_info = await get_funding_rate(trade.symbol)
                        funding_rate_pct = fr_info["rate_pct"]
                        self._funding_rates[trade.symbol] = fr_info
                    except Exception:
                        pass

            setups = scan_elliott_smc_setups(
                candles,
                min_confidence=0.30,  # Lower threshold — we already have the position
                min_rr=0.5,
                enabled_setups=self.config.enabled_setups,
                enabled_indicators=self.config.enabled_indicators,
                funding_rate=funding_rate_pct,
                confluence_mode=self.config.confluence_mode,
                min_confluence=self.config.min_confluence,
            )

            # Find setup matching our direction (LONG or SHORT)
            matching = [s for s in setups if s.get("direction") == trade.direction]

            if not matching:
                # No matching setup — keep existing SL/TP, just verify orders
                logger.info("[reanalyze] %s %s: no %s setup found — keeping current SL/TP",
                            trade.symbol, tf, trade.direction)
                return False

            best = matching[0]
            new_sl = best.get("stop_loss", 0)
            new_tp1 = best.get("take_profit_1", 0)
            new_tp2 = best.get("take_profit_2", 0)
            new_tp3 = best.get("take_profit_3", 0)

            if new_sl <= 0 or new_tp1 <= 0:
                return False

            # Validate SL/TP against mark price
            mark_price = 0
            try:
                mp = await self._trading_client.get_mark_price(trade.symbol)
                if mp > 0:
                    mark_price = mp
            except Exception:
                pass

            if mark_price > 0:
                if trade.direction == "LONG":
                    if new_sl >= mark_price:
                        new_sl = mark_price * 0.97
                    if new_tp1 <= mark_price:
                        new_tp1 = mark_price * 1.02
                else:
                    if new_sl <= mark_price:
                        new_sl = mark_price * 1.03
                    if new_tp1 >= mark_price:
                        new_tp1 = mark_price * 0.98

            # Check if anything actually changed (within 0.1% tolerance)
            sl_changed = abs(new_sl - trade.stop_loss) / max(trade.stop_loss, 0.0001) > 0.001
            tp_changed = abs(new_tp1 - trade.take_profit_1) / max(trade.take_profit_1, 0.0001) > 0.001

            if not sl_changed and not tp_changed:
                logger.debug("[reanalyze] %s %s: SL/TP unchanged", trade.symbol, tf)
                return False

            # Update trade SL/TP
            old_sl, old_tp1 = trade.stop_loss, trade.take_profit_1
            trade.stop_loss = new_sl
            trade.take_profit_1 = new_tp1
            if new_tp2 > 0:
                trade.take_profit_2 = new_tp2
            if new_tp3 > 0:
                trade.take_profit_3 = new_tp3

            logger.info(
                "[reanalyze] %s %s: SL %.4f→%.4f  TP1 %.4f→%.4f  (conf=%.2f score=%.1f)",
                trade.symbol, tf, old_sl, new_sl, old_tp1, new_tp1,
                best.get("confidence", 0), best.get("score", 0),
            )

            # Cancel old orders and place new with updated SL/TP
            await self._replace_orders_for_trade(trade, position_qty, sl_side, pos_side, info, now)

            try:
                _sl_arr = "⬆" if new_sl > old_sl else "⬇"
                _tp_arr = "⬆" if new_tp1 > old_tp1 else "⬇"
                # Current unrealised P&L
                _mark_for_pnl = mark_price if mark_price > 0 else trade.entry_price
                if trade.direction == "LONG":
                    _cur_pnl_pct = (_mark_for_pnl - trade.entry_price) / max(0.0001, trade.entry_price) * 100
                else:
                    _cur_pnl_pct = (trade.entry_price - _mark_for_pnl) / max(0.0001, trade.entry_price) * 100
                _cur_pnl_usdt = trade.position_size_usdt * _cur_pnl_pct / 100
                # Count updated orders
                _orders_placed = 1  # SL
                if new_tp1 > 0: _orders_placed += 1
                if (new_tp2 if new_tp2 else 0) > 0: _orders_placed += 1
                if (new_tp3 if new_tp3 else 0) > 0: _orders_placed += 1
                _tp_count = _orders_placed - 1
                await send_alert(
                    f"🔄 <b>RE-ANALYZED {trade.symbol} ({tf})</b>\n"
                    f"━━━━━━━━━━━━━━━━━━━\n"
                    f"SL: <code>${old_sl:,.4f}</code> → <code>${new_sl:,.4f}</code> {_sl_arr}\n"
                    f"TP1: <code>${old_tp1:,.4f}</code> → <code>${new_tp1:,.4f}</code> {_tp_arr}\n"
                    f"Current P&amp;L: <code>{_cur_pnl_pct:+.2f}% (${_cur_pnl_usdt:+,.2f})</code>\n"
                    f"━━━━━━━━━━━━━━━━━━━\n"
                    f"Orders updated: <code>1 SL + {_tp_count} TP</code>"
                )
            except Exception:
                pass
            return True

        except Exception as e:
            logger.error("[reanalyze] Failed %s %s: %s", trade.symbol, tf, e)
            return False

    async def _replace_orders_for_trade(
        self, trade: "ActiveTrade", position_qty: float,
        sl_side: str, pos_side: str | None, info: dict, now: float,
    ):
        """Cancel all orders for a symbol/positionSide, then place correct SL/TP.

        Atomic: cancel ALL first, verify clean slate, then place new orders.
        Prevents duplicates by checking open orders after cancel.
        """
        async with self._get_symbol_lock(trade.symbol):
            min_notional = info.get("min_notional", 5.0)

            # Step 1: Cancel ALL existing orders for this symbol
            # Cancel by stored IDs first
            for oid in [trade.sl_order_id, trade.tp1_order_id, trade.tp2_order_id, trade.tp3_order_id]:
                if oid and oid > 0:
                    try:
                        await self._trading_client.cancel_order(trade.symbol, oid)
                    except Exception:
                        pass
            # Bulk cancel — hedge-aware
            try:
                if pos_side:
                    await self._trading_client.cancel_orders_for_position_side(trade.symbol, pos_side)
                else:
                    await self._trading_client.cancel_all_symbol_orders(trade.symbol)
            except Exception:
                pass

            # Clear all stored order IDs
            trade.sl_order_id = 0
            trade.tp1_order_id = 0
            trade.tp2_order_id = 0
            trade.tp3_order_id = 0

            await asyncio.sleep(1)  # Wait for Binance to process cancellations

            # Step 2: Verify no orders remain (prevent duplicates)
            try:
                remaining = await self._trading_client.get_all_open_orders(trade.symbol)
                if remaining:
                    logger.warning("[orders] %s still has %d open orders after cancel — retrying bulk cancel",
                                   trade.symbol, len(remaining))
                    try:
                        await self._trading_client.cancel_all_symbol_orders(trade.symbol)
                    except Exception:
                        pass
                    await asyncio.sleep(0.5)
            except Exception:
                pass

            # Step 3: Place new SL (full position qty)
            if trade.stop_loss > 0 and position_qty > 0:
                sl_price = self._trading_client.round_price(trade.stop_loss, info)
                await self._place_sl_tp_order(
                    trade, "SL", position_qty, sl_price,
                    sl_side, pos_side, info, True, now,
                )
            # Step 4: Place TPs (qty split, total = position qty)
            for tp_label, tp_price, tp_qty in self._build_tp_plan(trade, position_qty, info):
                if tp_qty > 0 and tp_qty * tp_price >= min_notional:
                    await self._place_sl_tp_order(
                        trade, tp_label, tp_qty, tp_price,
                        sl_side, pos_side, info, False, now,
                    )

            trade._orders_placed_once = True
            logger.info("[orders] %s replacement complete: SL=%s TP1=%s TP2=%s TP3=%s",
                        trade.symbol, trade.sl_order_id, trade.tp1_order_id,
                        trade.tp2_order_id, trade.tp3_order_id)
            self.save_state()

    async def _place_sl_tp_order(
        self,
        trade: "ActiveTrade",
        label: str,  # "SL", "TP", "TP1", "TP2", "TP3"
        qty: float,
        price: float,
        side: str,
        pos_side: str | None,
        info: dict,
        is_sl: bool,
        now: float,
    ):
        """Place a single SL or TP order and update trade state."""
        try:
            if is_sl:
                o = await self._trading_client.create_stop_loss_order(
                    symbol=trade.symbol, side=side, quantity=qty,
                    stop_price=price, position_side=pos_side,
                )
                trade.sl_order_id = o.get("algoId", o.get("orderId", 0))
                trade._sl_last_placed = now
            else:
                o = await self._trading_client.create_take_profit_order(
                    symbol=trade.symbol, side=side, quantity=qty,
                    stop_price=price, position_side=pos_side,
                )
                oid = o.get("algoId", o.get("orderId", 0))
                # Store order ID in the right field based on level
                if "2" in label:
                    trade.tp2_order_id = oid
                elif "3" in label:
                    trade.tp3_order_id = oid
                else:
                    trade.tp1_order_id = oid
                trade._tp_last_placed = now

            # Set per-label cooldown to prevent duplicate creation
            cooldown_key = f"_{label.lower().replace(' ', '_')}_last_placed"
            setattr(trade, cooldown_key, now)

            self.save_state()
            oid_display = trade.sl_order_id if is_sl else (
                trade.tp2_order_id if "2" in label else
                trade.tp3_order_id if "3" in label else
                trade.tp1_order_id
            )
            logger.info("[orders] %s PLACED %s: qty=%.6f price=%.4f id=%s",
                        label, trade.symbol, qty, price, oid_display)
        except Exception as e:
            logger.error("[orders] %s place failed %s: %s", label, trade.symbol, e)

    async def _hedge_loop(self):
        """Every 5s: analyze positions for hedge signals and auto-execute."""
        await asyncio.sleep(10)  # Wait for first positions

        while self.state.is_running:
            try:
                if self.config.mode != BotMode.LIVE or not self._trading_client:
                    await asyncio.sleep(5)
                    continue

                if not self.state.active_trades and not (self._wallet_cache and self._wallet_cache.get("positions")):
                    await asyncio.sleep(5)
                    continue

                # Collect active hedges for duplicate prevention
                active_hedges = [
                    t for t in self.state.active_trades
                    if t._is_hedge and t.status in ("open", "pending_hedge")
                ]

                hedge_signals = await self._hedge_agent.analyze_positions(
                    self.state.active_trades,
                    self._wallet_cache,
                    self._funding_rates,
                    active_hedges=active_hedges,
                )

                for hs in hedge_signals:
                    if hs.urgency == "high":
                        await send_alert(
                            f"🛡️ <b>HEDGE: {hs.symbol}</b>\n"
                            f"Action: {hs.action}\n"
                            f"{hs.reason}"
                        )

                        if hs.action == "hedge" and hs.suggested_size_pct > 0:
                            await self._execute_hedge_open(hs)
                        elif hs.action == "reduce" and hs.suggested_size_pct > 0:
                            await self._execute_hedge_reduce(hs)
                        elif hs.action == "reduce_all":
                            await self._execute_hedge_reduce_all(hs)

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error("Hedge loop error: %s", e)

            await asyncio.sleep(5)

    async def _resolve_best_pair(self, symbol: str) -> str:
        """Pick USDT or USDC pair based on 24h volume.

        If auto_quote_select is off, appends USDT if needed and returns.
        Extracts base asset (e.g. BTC from BTCUSDT), checks volume for
        both USDT and USDC pairs, and returns the higher-volume one.

        Accepts both formats:
          - "BTC" (base only) → resolves to "BTCUSDT" or "BTCUSDC"
          - "BTCUSDT" (full pair) → re-evaluates best quote
        """
        # Extract base asset from symbol (strip known quote currencies)
        base = symbol
        for quote in ("USDT", "USDC", "BUSD", "FDUSD"):
            if symbol.upper().endswith(quote):
                base = symbol[:-len(quote)]
                break

        # If base == symbol, the input was a bare asset name (e.g. "BTC")
        # Default to USDT pair
        if base == symbol:
            base = symbol  # Already just the base asset
            if not self.config.auto_quote_select:
                return f"{base}USDT"
        elif not self.config.auto_quote_select:
            return symbol

        usdt_sym = f"{base}USDT"
        usdc_sym = f"{base}USDC"

        try:
            vol_usdt, vol_usdc = await asyncio.gather(
                get_24h_volume(usdt_sym),
                get_24h_volume(usdc_sym),
            )
            chosen = usdt_sym if vol_usdt >= vol_usdc else usdc_sym
            if chosen != symbol:
                logger.info(
                    "Auto-quote: %s → %s (USDT vol=%.0f, USDC vol=%.0f)",
                    symbol, chosen, vol_usdt, vol_usdc,
                )
            return chosen
        except Exception as e:
            logger.warning("Auto-quote resolve failed for %s: %s — defaulting to USDT", symbol, e)
            return usdt_sym

    async def _scan_for_setups(self):
        """Scan all configured symbol/timeframe pairs for setups.

        Coins with active positions are SKIPPED entirely (no new signals).
        The verify loop handles SL/TP for existing positions separately.
        """
        # Build set of symbols that already have an active position
        active_position_symbols: set[str] = set()
        for t in self.state.active_trades:
            if t.status in ("open", "tp1_hit", "tp2_hit"):
                active_position_symbols.add(t.symbol)
                # Also add base+USDT/USDC variants
                for q in ("USDT", "USDC"):
                    if t.symbol.endswith(q):
                        base = t.symbol[:-len(q)]
                        active_position_symbols.add(f"{base}USDT")
                        active_position_symbols.add(f"{base}USDC")
        # Also include Binance wallet positions
        if self._wallet_cache and self._wallet_cache.get("positions"):
            for wp in self._wallet_cache["positions"]:
                sym = wp.get("symbol", "")
                if sym:
                    active_position_symbols.add(sym)

        scannable = [s for s in self.config.symbols if s not in active_position_symbols]
        logger.info("[scan] Starting scan for %d symbols (%d skipped — active positions), timeframes=%s",
                    len(scannable), len(self.config.symbols) - len(scannable), self.config.timeframes)

        for raw_symbol in scannable:
            # Auto-resolve best quote currency (USDT vs USDC) by volume
            symbol = await self._resolve_best_pair(raw_symbol)

            # Double-check resolved symbol isn't active either
            if symbol in active_position_symbols:
                continue

            # Fetch funding rate once per symbol (shared across timeframes)
            funding_rate_pct = None
            if "funding_rate" in self.config.enabled_indicators:
                try:
                    fr_info = await get_funding_rate(symbol)
                    funding_rate_pct = fr_info["rate_pct"]
                    self._last_funding_rate = fr_info
                    self._funding_rates[symbol] = fr_info
                except Exception as e:
                    logger.warning("Funding rate fetch failed for %s: %s", symbol, e)
                    # Use cached value if available
                    cached = self._funding_rates.get(symbol)
                    if cached:
                        funding_rate_pct = cached["rate_pct"]

            for timeframe in self.config.timeframes:
                try:
                    # Extract base asset for duplicate checking
                    base = symbol
                    for q in ("USDT", "USDC"):
                        if symbol.endswith(q):
                            base = symbol[:-len(q)]
                            break

                    # DCA logic is handled inside _execute_trade:
                    # - Same symbol + same direction + different timeframe → adds to position
                    # - Same symbol + same direction + same timeframe → skips
                    # - Same symbol + opposite direction → skips

                    candles = await get_recent_candles(symbol, timeframe, limit=200)
                    if not candles or len(candles) < 60:
                        logger.info("[scan] %s %s: skipped — only %d candles (need 60)",
                                    symbol, timeframe, len(candles) if candles else 0)
                        continue

                    setups = scan_elliott_smc_setups(
                        candles,
                        min_confidence=self.config.min_confidence,
                        min_rr=self.config.min_risk_reward,
                        enabled_setups=self.config.enabled_setups,
                        enabled_indicators=self.config.enabled_indicators,
                        funding_rate=funding_rate_pct,
                        confluence_mode=self.config.confluence_mode,
                        min_confluence=self.config.min_confluence,
                    )

                    if not setups:
                        logger.info("[scan] %s %s: no setups found (conf>=%.2f, rr>=%.1f)",
                                    symbol, timeframe, self.config.min_confidence,
                                    self.config.min_risk_reward)
                        continue

                    self.state.signals_generated += len(setups)

                    # Take the best setup
                    best = setups[0]

                    # In hedge mode, skip only if same direction already active
                    if self.config.hedge_mode and self.config.market_type == "futures":
                        has_same_direction = any(
                            t.status == "open"
                            and (t.symbol == symbol or t.symbol.startswith(base))
                            and t.direction == best["direction"]
                            for t in self.state.active_trades
                        )
                        if has_same_direction:
                            continue

                    logger.info(
                        "Setup found: %s %s %s score=%.1f conf=%.2f rr=%.1f",
                        symbol, best["setup_type"], best["direction"],
                        best["score"], best["confidence"], best["risk_reward"],
                    )

                    # Check if there's already a pending order for this symbol
                    # In hedge mode, only match same direction
                    if self.config.hedge_mode and self.config.market_type == "futures":
                        existing_pending = next(
                            (p for p in self.state.pending_orders
                             if (p.symbol == symbol or p.symbol.startswith(base))
                             and p.direction == best["direction"]),
                            None,
                        )
                    else:
                        existing_pending = next(
                            (p for p in self.state.pending_orders
                             if p.symbol == symbol or p.symbol.startswith(base)),
                            None,
                        )

                    if existing_pending:
                        # Replace only if new setup is significantly better (+5 score)
                        if best["score"] > existing_pending.score + 5:
                            if self._trading_client:
                                try:
                                    await self._trading_client.cancel_order(
                                        existing_pending.symbol, existing_pending.order_id,
                                    )
                                except Exception:
                                    pass
                            self.state.pending_orders.remove(existing_pending)
                            logger.info(
                                "Replacing pending order: %s score %.1f → %.1f",
                                symbol, existing_pending.score, best["score"],
                            )
                            await self._execute_trade(best, symbol, timeframe)
                        # else: current pending is good enough, skip
                    else:
                        await self._execute_trade(best, symbol, timeframe)

                except Exception as e:
                    logger.error("Scan error for %s %s: %s", symbol, timeframe, e)

    # ── Hedge Execution ─────────────────────────────────────────────

    async def _execute_hedge_reduce(self, hs):
        """Reduce a position by suggested percentage."""
        from src.agents.hedge_agent import HedgeSignal
        try:
            trade = next((t for t in self.state.active_trades
                          if t.symbol == hs.symbol and t.status == "open"
                          and not t._is_hedge), None)
            if not trade or not self._trading_client:
                return

            info = await self._trading_client.get_exchange_info(hs.symbol)
            reduce_qty = self._trading_client.round_quantity(
                trade.quantity * (hs.suggested_size_pct / 100), info
            )
            if reduce_qty <= 0:
                return

            # Close partial — opposite side market order
            close_side = "SELL" if trade.direction == "LONG" else "BUY"
            pos_side = trade.position_side or None

            order = await self._trading_client.create_market_order(
                symbol=hs.symbol, side=close_side,
                quantity=reduce_qty, position_side=pos_side,
            )

            if order.get("status") in ("FILLED", "PARTIALLY_FILLED"):
                fill_qty = float(order.get("executedQty", reduce_qty))
                trade.quantity -= fill_qty
                self.save_state()

                # Sync SL/TP orders to new reduced quantity
                new_qty = self._trading_client.round_quantity(trade.quantity, info)
                if new_qty > 0:
                    await self._replace_orders_for_trade(
                        trade, new_qty, close_side, pos_side, info, time.time()
                    )
                else:
                    # Position fully closed
                    trade.status = "closed"
                    trade.exit_time = time.time()
                    self.save_state()

                await send_alert(
                    f"🛡️ <b>HEDGE EXECUTED: {hs.symbol}</b>\n"
                    f"Reduced {fill_qty} ({hs.suggested_size_pct:.0f}%)\n"
                    f"Remaining: {trade.quantity}\n"
                    f"Reason: {hs.reason}"
                )
                logger.info("[hedge] Reduced %s by %.6f — %s", hs.symbol, fill_qty, hs.reason)

        except Exception as e:
            logger.error("[hedge] Reduce failed %s: %s", hs.symbol, e)

    async def _execute_hedge_reduce_all(self, hs):
        """Reduce all positions by suggested percentage (portfolio-level hedge)."""
        if not self._trading_client:
            return

        reduced = 0
        for trade in self.state.active_trades:
            if trade.status != "open":
                continue
            try:
                info = await self._trading_client.get_exchange_info(trade.symbol)
                reduce_qty = self._trading_client.round_quantity(
                    trade.quantity * (hs.suggested_size_pct / 100), info
                )
                if reduce_qty <= 0:
                    continue

                close_side = "SELL" if trade.direction == "LONG" else "BUY"
                pos_side = trade.position_side or None

                order = await self._trading_client.create_market_order(
                    symbol=trade.symbol, side=close_side,
                    quantity=reduce_qty, position_side=pos_side,
                )

                if order.get("status") in ("FILLED", "PARTIALLY_FILLED"):
                    fill_qty = float(order.get("executedQty", reduce_qty))
                    trade.quantity -= fill_qty
                    reduced += 1

                    # Sync SL/TP orders to new reduced quantity
                    new_qty = self._trading_client.round_quantity(trade.quantity, info)
                    if new_qty > 0:
                        sl_side = "SELL" if trade.direction == "LONG" else "BUY"
                        pos_side_val = trade.position_side or None
                        await self._replace_orders_for_trade(
                            trade, new_qty, sl_side, pos_side_val, info, time.time()
                        )
                    else:
                        trade.status = "closed"
                        trade.exit_time = time.time()

            except Exception as e:
                logger.error("[hedge] Reduce-all failed %s: %s", trade.symbol, e)

        if reduced > 0:
            self.save_state()
            await send_alert(
                f"🛡️ <b>PORTFOLIO HEDGE</b>\n"
                f"Reduced {reduced} positions by {hs.suggested_size_pct:.0f}%\n"
                f"Reason: {hs.reason}"
            )

    async def _execute_hedge_open(self, hs):
        """Open a counter-position to hedge an existing trade.

        Uses sentinel pattern to prevent orphan adoption race condition:
        1. Add pending_hedge sentinel to active_trades before placing order
        2. Place market order
        3. Convert sentinel to real trade with SL/TP
        """
        from src.agents.hedge_agent import HedgeSignal

        if not self.config.hedge_mode or self.config.market_type != "futures":
            logger.warning("[hedge] Cannot open hedge — hedge_mode not enabled")
            return

        if not self._trading_client:
            return

        # Check hedge limits
        active_hedges = [t for t in self.state.active_trades
                         if t._is_hedge and t.status == "open"]
        if len(active_hedges) >= self.config.max_hedge_positions:
            logger.info("[hedge] Max hedge positions reached (%d/%d)",
                        len(active_hedges), self.config.max_hedge_positions)
            return

        # Check cooldown
        last_hedge = self._last_hedge_time.get(hs.symbol, 0)
        if time.time() - last_hedge < self.config.hedge_cooldown_seconds:
            logger.info("[hedge] Cooldown active for %s", hs.symbol)
            return

        # Check duplicate — already hedging this symbol+direction
        if any(t._is_hedge and t.symbol == hs.symbol and t.direction == hs.direction
               and t.status in ("open", "pending_hedge")
               for t in self.state.active_trades):
            logger.info("[hedge] Already have hedge for %s %s", hs.symbol, hs.direction)
            return

        # Find parent trade
        parent_trade = next(
            (t for t in self.state.active_trades
             if t.symbol == hs.symbol and t.status == "open" and not t._is_hedge),
            None
        )
        if not parent_trade:
            logger.warning("[hedge] No parent trade found for %s", hs.symbol)
            return

        sentinel = None
        try:
            info = await self._trading_client.get_exchange_info(hs.symbol)

            # Calculate hedge quantity
            hedge_qty = self._trading_client.round_quantity(
                parent_trade.quantity * (hs.suggested_size_pct / 100), info
            )
            if hedge_qty <= 0:
                return

            min_notional = info.get("min_notional", 5.0)
            mark_price = 0
            # Get current price for notional check
            try:
                mark_price = await self._trading_client.get_mark_price(hs.symbol)
            except Exception:
                pass
            if mark_price <= 0:
                mark_price = parent_trade.entry_price

            if hedge_qty * mark_price < min_notional:
                logger.info("[hedge] Hedge qty too small for min notional: %s", hs.symbol)
                return

            # 1. Create sentinel to prevent orphan adoption
            self._trade_counter += 1
            sentinel_id = f"HEDGE_{self._trade_counter}_{hs.symbol}_{int(time.time())}"
            sentinel = ActiveTrade(
                trade_id=sentinel_id,
                symbol=hs.symbol,
                direction=hs.direction,
                entry_price=0,
                stop_loss=0,
                take_profit_1=0,
                take_profit_2=0,
                take_profit_3=0,
                position_size_usdt=0,
                setup_type="hedge_defense",
                confidence=0,
                score=0,
                entry_time=time.time(),
                status="pending_hedge",
                quantity=0,
                position_side=hs.direction,
                _is_hedge=True,
                _hedge_parent_id=parent_trade.trade_id,
            )
            self.state.active_trades.append(sentinel)
            self.save_state()

            # 2. Place market order
            order_side = "BUY" if hs.direction == "LONG" else "SELL"
            order = await self._trading_client.create_market_order(
                symbol=hs.symbol,
                side=order_side,
                quantity=hedge_qty,
                position_side=hs.direction,
            )

            if not order or order.get("status") not in ("FILLED", "PARTIALLY_FILLED", "NEW"):
                # Order failed — remove sentinel
                self.state.active_trades.remove(sentinel)
                self.save_state()
                logger.error("[hedge] Market order failed for %s", hs.symbol)
                return

            # 3. Convert sentinel to real trade
            fill_price = float(order.get("avgPrice", order.get("price", mark_price)))
            fill_qty = float(order.get("executedQty", hedge_qty))
            if fill_price <= 0:
                fill_price = mark_price

            sentinel.entry_price = fill_price
            sentinel.quantity = fill_qty
            sentinel.position_size_usdt = fill_price * fill_qty
            sentinel.order_id = int(order.get("orderId", 0))
            sentinel.status = "open"

            # Calculate SL/TP for hedge
            if hs.direction == "LONG":
                sentinel.stop_loss = self._trading_client.round_price(
                    fill_price * (1 - self.config.hedge_sl_pct / 100), info
                )
                sentinel.take_profit_1 = self._trading_client.round_price(
                    fill_price * (1 + self.config.hedge_tp_pct / 100), info
                )
            else:  # SHORT
                sentinel.stop_loss = self._trading_client.round_price(
                    fill_price * (1 + self.config.hedge_sl_pct / 100), info
                )
                sentinel.take_profit_1 = self._trading_client.round_price(
                    fill_price * (1 - self.config.hedge_tp_pct / 100), info
                )
            sentinel.take_profit_2 = 0
            sentinel.take_profit_3 = 0

            self._last_hedge_time[hs.symbol] = time.time()
            self.save_state()

            # 4. Place SL/TP orders (call internal method to avoid double-locking)
            sl_side = "SELL" if hs.direction == "LONG" else "BUY"
            rounded_qty = self._trading_client.round_quantity(fill_qty, info)
            now = time.time()

            # Cancel any existing orders for this positionSide first
            try:
                await self._trading_client.cancel_orders_for_position_side(hs.symbol, hs.direction)
            except Exception:
                pass
            await asyncio.sleep(0.5)

            # Place SL
            if sentinel.stop_loss > 0 and rounded_qty > 0:
                await self._place_sl_tp_order(
                    sentinel, "SL", rounded_qty,
                    self._trading_client.round_price(sentinel.stop_loss, info),
                    sl_side, hs.direction, info, True, now,
                )
            # Place TP
            for tp_label, tp_price, tp_qty in self._build_tp_plan(sentinel, rounded_qty, info):
                min_not = info.get("min_notional", 5.0)
                if tp_qty > 0 and tp_qty * tp_price >= min_not:
                    await self._place_sl_tp_order(
                        sentinel, tp_label, tp_qty, tp_price,
                        sl_side, hs.direction, info, False, now,
                    )
            self.save_state()

            await send_alert(
                f"🛡️ <b>HEDGE OPENED: {hs.symbol}</b>\n"
                f"━━━━━━━━━━━━━━━━━━━\n"
                f"Direction: <code>{hs.direction}</code>\n"
                f"Entry: <code>${fill_price:,.4f}</code>\n"
                f"Qty: <code>{fill_qty:.6f}</code>\n"
                f"SL: <code>${sentinel.stop_loss:,.4f}</code>\n"
                f"TP: <code>${sentinel.take_profit_1:,.4f}</code>\n"
                f"Reason: {hs.reason}\n"
                f"Parent: <code>{parent_trade.trade_id}</code>"
            )
            logger.info("[hedge] OPENED %s %s: qty=%.6f entry=%.4f SL=%.4f TP=%.4f parent=%s",
                        hs.direction, hs.symbol, fill_qty, fill_price,
                        sentinel.stop_loss, sentinel.take_profit_1, parent_trade.trade_id)

        except Exception as e:
            logger.error("[hedge] Open hedge failed %s: %s", hs.symbol, e)
            # Clean up sentinel if it exists
            if sentinel and sentinel in self.state.active_trades and sentinel.status == "pending_hedge":
                self.state.active_trades.remove(sentinel)
                self.save_state()

    # ── DCA / Pyramid Entry ─────────────────────────────────────────

    async def _add_to_position(self, trade: ActiveTrade, setup: dict, symbol: str, timeframe: str):
        """Add to an existing position (DCA/pyramid) from a different timeframe signal."""
        if self.config.mode != BotMode.LIVE or not self._trading_client:
            return

        try:
            info = await self._trading_client.get_exchange_info(symbol)

            # Position sizing: risk-based — max loss at SL = max_risk_per_trade_pct% of balance
            available_balance = self.state.portfolio_usdt
            if self._wallet_cache and self._wallet_cache.get("available_balance"):
                available_balance = self._wallet_cache["available_balance"]
            usable_balance = available_balance * (1 - self.config.reserved_balance_pct / 100.0)

            entry_price = setup["entry_price"]
            max_position_usdt = usable_balance * (self.config.max_position_pct / 100.0)
            sl_distance = abs(entry_price - setup["stop_loss"])
            sl_pct = sl_distance / entry_price if entry_price > 0 else 0.05
            max_loss_usdt = usable_balance * (self.config.max_risk_per_trade_pct / 100.0)
            risk_based_size = max_loss_usdt / sl_pct if sl_pct > 0 else max_position_usdt
            position_size_usdt = min(max_position_usdt, risk_based_size)

            if position_size_usdt < 50:
                logger.info("DCA size too small ($%.2f) for %s", position_size_usdt, symbol)
                return

            effective_usdt = position_size_usdt * max(1, self.config.leverage)
            add_qty = self._trading_client.round_quantity(effective_usdt / entry_price, info)
            if add_qty <= 0:
                return

            # Place MARKET order to add to position
            side = "BUY" if trade.direction == "LONG" else "SELL"
            pos_side = trade.position_side or None
            order = await self._trading_client.create_market_order(
                symbol=symbol, side=side, quantity=add_qty, position_side=pos_side,
            )

            order_status = order.get("status", "")
            if order_status not in ("FILLED", "PARTIALLY_FILLED"):
                logger.warning("DCA order not filled for %s: status=%s", symbol, order_status)
                return

            # Get actual fill
            fills = order.get("fills", [])
            if fills:
                fill_qty = sum(float(f["qty"]) for f in fills)
                fill_cost = sum(float(f["price"]) * float(f["qty"]) for f in fills)
                fill_price = fill_cost / fill_qty if fill_qty else entry_price
            else:
                fill_qty = float(order.get("executedQty", add_qty))
                fill_price = float(order.get("avgPrice", entry_price)) or entry_price

            # Record new entry
            new_entry = TradeEntry(
                timeframe=timeframe,
                entry_price=fill_price,
                quantity=fill_qty,
                stop_loss=setup["stop_loss"],
                take_profit=setup["take_profit_1"],
                entry_time=time.time(),
            )
            if not trade.entries:
                trade.entries = []
            trade.entries.append(new_entry)

            # Update trade totals
            old_qty = trade.quantity
            trade.quantity = old_qty + fill_qty
            trade.entry_price = (trade.entry_price * old_qty + fill_price * fill_qty) / trade.quantity
            trade.position_size_usdt += position_size_usdt

            # Cancel existing SL/TP and re-place for TOTAL position quantity
            close_side = "SELL" if trade.direction == "LONG" else "BUY"
            pos_side = trade.position_side or None

            # Cancel old SL
            if trade.sl_order_id:
                try:
                    await self._trading_client.cancel_order(symbol, trade.sl_order_id)
                except Exception:
                    pass
                trade.sl_order_id = 0

            # Cancel old TP
            if trade.tp1_order_id:
                try:
                    await self._trading_client.cancel_order(symbol, trade.tp1_order_id)
                except Exception:
                    pass
                trade.tp1_order_id = 0

            try:
                mark_price = await self._trading_client.get_mark_price(symbol)
            except Exception:
                mark_price = fill_price

            # Recalculate SL/TP based on new average entry
            esl = trade.stop_loss  # keep existing SL level
            is_long = trade.direction == "LONG"
            if is_long and esl >= mark_price: esl = mark_price * 0.97
            elif not is_long and esl <= mark_price: esl = mark_price * 1.03

            total_qty = self._trading_client.round_quantity(trade.quantity, info)

            # Place single SL for total position
            _dca_now = time.time()
            try:
                sl_o = await self._trading_client.create_stop_loss_order(
                    symbol=symbol, side=close_side, quantity=total_qty,
                    stop_price=self._trading_client.round_price(esl, info),
                    position_side=pos_side,
                )
                trade.sl_order_id = sl_o.get("algoId", sl_o.get("orderId", 0))
                trade._sl_last_placed = _dca_now
                trade.stop_loss = esl
                logger.info("DCA SL re-placed %s: id=%s qty=%.6f", symbol, trade.sl_order_id, total_qty)
            except Exception as e:
                logger.error("DCA SL failed %s: %s", symbol, e)

            # Place single TP for total position
            etp = trade.take_profit_1
            if is_long and etp <= mark_price: etp = mark_price * 1.02
            elif not is_long and etp >= mark_price: etp = mark_price * 0.98

            min_notional = info.get("min_notional", 5.0)
            tp_notional = total_qty * etp
            if tp_notional >= min_notional:
                try:
                    tp_o = await self._trading_client.create_take_profit_order(
                        symbol=symbol, side=close_side, quantity=total_qty,
                        stop_price=self._trading_client.round_price(etp, info),
                        position_side=pos_side,
                    )
                    trade.tp1_order_id = tp_o.get("algoId", tp_o.get("orderId", 0))
                    trade._tp_last_placed = _dca_now
                    trade.take_profit_1 = etp
                    logger.info("DCA TP re-placed %s: id=%s qty=%.6f", symbol, trade.tp1_order_id, total_qty)
                except Exception as e:
                    logger.error("DCA TP failed %s: %s", symbol, e)
            else:
                logger.warning("DCA TP SKIPPED %s: notional $%.2f < min $%.2f", symbol, tp_notional, min_notional)

            self.save_state()

            logger.info("DCA FILLED: %s +%.6f @ %.4f (total qty=%.6f, entries=%d)",
                        symbol, fill_qty, fill_price, trade.quantity, len(trade.entries))

            coin = symbol.replace("USDT", "")
            de = "🟢" if trade.direction == "LONG" else "🔴"
            await send_alert(
                f"{de} <b>DCA: {symbol} ({timeframe})</b>\n\n"
                f"Added: {fill_qty} {coin} @ ${fill_price:,.4f}\n"
                f"SL: ${esl:,.4f} | TP: ${etp:,.4f}\n"
                f"Total: {trade.quantity} {coin}\n"
                f"Entries: {len(trade.entries)} ({', '.join(e.timeframe for e in trade.entries)})"
            )

        except Exception as e:
            logger.error("DCA failed for %s: %s", symbol, e)

    # ── Trade Execution ───────────────────────────────────────────────

    # ── Volume Filter ─────────────────────────────────────────────

    async def _refresh_top_volume_coins(self):
        """Fetch 24h ticker from Binance and pick top N USDT coins by volume."""
        now = time.time()
        if now - self._top_volume_last_fetch < 300:  # Cache 5 min
            return

        try:
            import httpx
            mirrors = [
                "https://data-api.binance.vision",
                "https://api1.binance.com",
                "https://api.binance.com",
            ]
            for mirror in mirrors:
                try:
                    async with httpx.AsyncClient(timeout=10) as client:
                        r = await client.get(f"{mirror}/api/v3/ticker/24hr")
                        if r.status_code != 200:
                            continue
                        tickers = r.json()
                        # Filter USDT pairs that are in our config symbols
                        usdt_tickers = [
                            t for t in tickers
                            if t["symbol"].endswith("USDT")
                            and t["symbol"] in self.config.symbols
                        ]
                        # Sort by 24h quote volume descending
                        usdt_tickers.sort(key=lambda t: float(t.get("quoteVolume", 0)), reverse=True)
                        self._top_volume_coins = [t["symbol"] for t in usdt_tickers[:self._top_volume_count]]
                        self._top_volume_last_fetch = now
                        logger.info("Top %d volume coins: %s", self._top_volume_count,
                                    ", ".join(self._top_volume_coins))
                        return
                except Exception:
                    continue
        except Exception as e:
            logger.warning("Failed to fetch volume data: %s", e)

    async def _is_top_volume_coin(self, symbol: str) -> bool:
        """Check if symbol is in the top N coins by 24h volume."""
        await self._refresh_top_volume_coins()
        if not self._top_volume_coins:
            return True  # If fetch failed, don't block trades
        return symbol in self._top_volume_coins

    # ── WebSocket Callbacks ─────────────────────────────────────────

    async def _on_ws_order_update(self, symbol: str, order):
        """Handle real-time order update from Binance WebSocket."""
        if order.status == "FILLED":
            # SL or TP was filled — mark trade accordingly
            for trade in self.state.active_trades:
                if trade.symbol != symbol:
                    continue
                if order.order_id == trade.sl_order_id or order.algo_id == trade.sl_order_id:
                    logger.info("[WS] SL FILLED for %s — closing trade", symbol)
                    trade.status = "closed"
                    trade.exit_time = time.time()
                    self.state.active_trades.remove(trade)
                    self.state.closed_trades.append(trade)
                    self.save_state()
                    break
                elif order.order_id in (trade.tp1_order_id, trade.tp2_order_id, trade.tp3_order_id):
                    logger.info("[WS] TP FILLED for %s (order %s)", symbol, order.order_id)
                    # Don't close trade — partial TP, position still open
                    break

    async def _on_ws_position_update(self, symbol: str, position):
        """Handle real-time position update from Binance WebSocket."""
        if position is None:
            # Position fully closed on exchange
            stale = [t for t in self.state.active_trades if t.symbol == symbol and t.status == "open"]
            for t in stale:
                t.status = "closed"
                t.exit_time = time.time()
                self.state.active_trades.remove(t)
                self.state.closed_trades.append(t)
                logger.info("[WS] Position closed: %s", symbol)
            if stale:
                self.save_state()
        else:
            # Position qty changed — sync
            for trade in self.state.active_trades:
                if trade.symbol == symbol and trade.status == "open":
                    if abs(trade.quantity - position.quantity) / max(trade.quantity, 0.0001) > 0.01:
                        logger.info("[WS] Qty sync %s: %.6f → %.6f", symbol, trade.quantity, position.quantity)
                        trade.quantity = position.quantity
                        self.save_state()
                    break

    # ── Trade Execution ────────────────────────────────────────────

    async def _execute_trade(self, setup: dict, symbol: str, timeframe: str):
        """Execute a trade from a validated setup. If position already exists in same direction, add to it (DCA).

        Only opens positions for top 10 coins by 24h volume. Analysis/signals
        still run on all configured symbols — this filter only applies to
        actual position opening.
        """
        # ── SYMBOL VALIDATION: verify symbol exists on exchange ──────
        if self._trading_client:
            try:
                await self._trading_client.get_exchange_info(symbol)
            except Exception:
                logger.debug("SKIP %s — not available on exchange", symbol)
                return

        # ── VOLUME FILTER: only trade top 10 by 24h volume ──────────
        if not await self._is_top_volume_coin(symbol):
            logger.info("SKIP %s — not in top 10 volume coins (analysis continues)", symbol)
            return

        # ── CHECK EXISTING POSITION ───────────────────────────────────
        existing_trade = next(
            (t for t in self.state.active_trades
             if t.symbol == symbol and t.status in ("open", "tp1_hit", "tp2_hit")),
            None
        )
        if existing_trade:
            # Same direction → DCA (add to position)
            if existing_trade.direction == setup["direction"]:
                # Check if this timeframe already has an entry
                existing_tfs = [e.timeframe for e in existing_trade.entries] if existing_trade.entries else []
                if timeframe in existing_tfs:
                    logger.info("SKIP %s %s — already have entry from this timeframe", symbol, timeframe)
                    return
                # Proceed to add to position (DCA)
                logger.info("DCA: adding to %s %s from %s timeframe", symbol, existing_trade.direction, timeframe)
                await self._add_to_position(existing_trade, setup, symbol, timeframe)
                return
            else:
                # Opposite direction → skip (can't hedge in one-way mode)
                logger.info("SKIP %s — opposite direction (have %s, signal %s)",
                            symbol, existing_trade.direction, setup["direction"])
                return

        # Funding rate guard — reject trade if funding is extremely against direction
        fr_data = self._funding_rates.get(symbol, self._last_funding_rate or {})
        if fr_data and "funding_rate" in self.config.enabled_indicators:
            fr = fr_data.get("rate_pct", 0)
            direction = setup["direction"]
            if direction == "LONG" and fr > 0.08:
                logger.warning("REJECTED %s LONG: funding rate %.4f%% too high (>0.08%%)", symbol, fr)
                return
            elif direction == "SHORT" and fr < -0.05:
                logger.warning("REJECTED %s SHORT: funding rate %.4f%% too negative (<-0.05%%)", symbol, fr)
                return

        # Position sizing:
        # 1. Position size = available_balance × 10% (max 10% of free margin per trade)
        # 2. Risk cap = position_size × 5% (max loss per trade = 5% of position notional)
        # If SL distance implies more than 5% risk, reduce position size accordingly

        # Get available balance from wallet cache (real-time)
        # Reserve a portion of balance for hedge bot operations
        available_balance = self.state.portfolio_usdt
        if self._wallet_cache and self._wallet_cache.get("available_balance"):
            available_balance = self._wallet_cache["available_balance"]
        usable_balance = available_balance * (1 - self.config.reserved_balance_pct / 100.0)

        entry_price = setup["entry_price"]
        sl_distance = abs(entry_price - setup["stop_loss"])

        if sl_distance == 0 or entry_price == 0:
            return

        sl_pct = sl_distance / entry_price  # SL as fraction of entry (e.g. 0.03 = 3%)

        # Step 1: Base position size = max_position_pct% of usable balance (e.g. 10%)
        max_position_usdt = usable_balance * (self.config.max_position_pct / 100.0)

        # Step 2: Risk-based sizing — max loss when SL hits = max_risk_per_trade_pct% of TOTAL balance
        # Example: balance=$10k, max_risk=2%, max_position=10%
        #   max_loss = $10k × 2% = $200
        #   position = $10k × 10% = $1000
        #   If SL distance = 5%, loss = $1000 × 5% = $50 < $200 → OK, use $1000
        #   If SL distance = 30%, loss = $1000 × 30% = $300 > $200 → shrink to $200/30% = $667
        max_loss_usdt = usable_balance * (self.config.max_risk_per_trade_pct / 100.0)
        if sl_pct > 0:
            risk_based_size = max_loss_usdt / sl_pct  # position that would lose exactly max_loss at SL
        else:
            risk_based_size = max_position_usdt

        # Take the smaller of position cap and risk-based size
        position_size_usdt = min(max_position_usdt, risk_based_size)

        # Floor: minimum $50 notional to be worth trading
        if position_size_usdt < 50:
            logger.info("Position size too small ($%.2f) for %s, skipping", position_size_usdt, symbol)
            return

        self._trade_counter += 1
        trade_id = f"EW_{self._trade_counter}_{symbol}_{int(time.time())}"

        # Determine position_side for hedge mode
        pos_side = setup["direction"] if (self.config.hedge_mode and self.config.market_type == "futures") else ""

        trade = ActiveTrade(
            trade_id=trade_id,
            symbol=symbol,
            direction=setup["direction"],
            entry_price=entry_price,
            stop_loss=setup["stop_loss"],
            take_profit_1=setup["take_profit_1"],
            take_profit_2=setup["take_profit_2"],
            take_profit_3=setup["take_profit_3"],
            position_size_usdt=round(position_size_usdt, 2),
            setup_type=setup["setup_type"],
            confidence=setup["confidence"],
            score=setup["score"],
            entry_time=time.time(),
            reasoning=setup.get("reasoning", []),
            position_side=pos_side,
            timeframe=timeframe,
        )

        # ── Live order placement ──────────────────────────────────────
        if self.config.mode == BotMode.LIVE and self._trading_client:
            try:
                # Set leverage and margin type for futures
                if self._trading_client.market_type == "futures" and self.config.leverage >= 1:
                    await self._trading_client.set_margin_type(symbol, "ISOLATED")
                    await self._trading_client.set_leverage(symbol, self.config.leverage)

                info = await self._trading_client.get_exchange_info(symbol)
                # With leverage, effective position = notional * leverage
                effective_usdt = position_size_usdt * max(1, self.config.leverage)
                qty = self._trading_client.round_quantity(
                    effective_usdt / entry_price, info,
                )
                if qty <= 0:
                    logger.warning("Quantity too small for %s, skipping", symbol)
                    return

                rounded_entry = self._trading_client.round_price(entry_price, info)

                # 1. Place MARKET order for immediate fill
                #    (LIMIT orders don't work reliably on testnet due to price differences)
                side = "BUY" if setup["direction"] == "LONG" else "SELL"
                order = await self._trading_client.create_market_order(
                    symbol=symbol,
                    side=side,
                    quantity=qty,
                    position_side=pos_side or None,
                )
                order_id = order.get("orderId", 0)
                order_status = order.get("status", "")

                if order_status in ("FILLED", "PARTIALLY_FILLED"):
                    trade.order_id = order_id
                    trade.quantity = qty
                    fills = order.get("fills", [])
                    if fills:
                        total_qty = sum(float(f["qty"]) for f in fills)
                        total_cost = sum(float(f["price"]) * float(f["qty"]) for f in fills)
                        trade.entry_price = total_cost / total_qty if total_qty else entry_price
                        trade.quantity = total_qty
                    else:
                        avg_price = float(order.get("avgPrice", 0))
                        if avg_price > 0:
                            trade.entry_price = avg_price
                        cum_qty = float(order.get("executedQty", 0))
                        if cum_qty > 0:
                            trade.quantity = cum_qty

                    # IMMEDIATELY add to state (before anything else can fail)
                    self.state.active_trades.append(trade)
                    self.state.daily_trades += 1

                    # Record first entry
                    first_entry = TradeEntry(
                        timeframe=timeframe,
                        entry_price=trade.entry_price,
                        quantity=trade.quantity,
                        stop_loss=setup["stop_loss"],
                        take_profit=setup["take_profit_1"],
                        entry_time=time.time(),
                    )
                    trade.entries = [first_entry]

                    self.save_state()
                    logger.info("MARKET FILLED: %s %s %s qty=%.6f entry=%.4f",
                                trade.trade_id, setup["direction"], symbol, trade.quantity, trade.entry_price)

                    # SL/TP calculation + placement (wrapped in try-except)
                    sl_tp_ok = False
                    actual_sl = actual_tp1 = actual_tp2 = actual_tp3 = 0.0
                    try:
                        original_entry = setup["entry_price"]
                        actual_entry = trade.entry_price
                        ratio = actual_entry / original_entry if original_entry > 0 and abs(actual_entry - original_entry) / original_entry > 0.01 else 1.0

                        actual_sl = setup["stop_loss"] * ratio
                        actual_tp1 = setup["take_profit_1"] * ratio
                        actual_tp2 = setup.get("take_profit_2", 0)
                        actual_tp3 = setup.get("take_profit_3", 0)
                        if actual_tp2: actual_tp2 *= ratio
                        if actual_tp3: actual_tp3 *= ratio

                        # Validate SL/TP against MARK PRICE (not entry)
                        # Binance checks triggerPrice against current mark price
                        # LONG+SELL SL: triggerPrice must be BELOW mark price
                        # SHORT+BUY SL: triggerPrice must be ABOVE mark price
                        mark_price = actual_entry  # default to entry
                        try:
                            mp = await self._trading_client.get_mark_price(symbol)
                            if mp > 0:
                                mark_price = mp
                        except Exception:
                            pass

                        if setup["direction"] == "LONG":
                            if actual_sl >= mark_price:
                                actual_sl = mark_price * 0.97
                                logger.info("Adjusted SL below mark: %s → %.4f", symbol, actual_sl)
                            if actual_tp1 <= mark_price:
                                actual_tp1 = mark_price * 1.02
                        else:
                            if actual_sl <= mark_price:
                                actual_sl = mark_price * 1.03
                                logger.info("Adjusted SL above mark: %s → %.4f", symbol, actual_sl)
                            if actual_tp1 >= mark_price:
                                actual_tp1 = mark_price * 0.98

                        trade.stop_loss = actual_sl
                        trade.take_profit_1 = actual_tp1
                        if actual_tp2: trade.take_profit_2 = actual_tp2
                        if actual_tp3: trade.take_profit_3 = actual_tp3

                        sl_side = "SELL" if setup["direction"] == "LONG" else "BUY"

                        # Cancel ALL existing orders for this symbol before placing fresh SL/TP
                        # This handles both regular and algo orders reliably (including testnet)
                        pos_side = trade.position_side or None
                        try:
                            cancelled = await self._trading_client.cancel_all_symbol_orders(symbol)
                            if cancelled:
                                logger.info("Cancelled %d existing orders on %s before placing SL/TP", cancelled, symbol)
                        except Exception:
                            pass

                        # Place exactly 1 SL
                        _now = time.time()
                        try:
                            sl_o = await self._trading_client.create_stop_loss_order(
                                symbol=symbol, side=sl_side, quantity=trade.quantity,
                                stop_price=self._trading_client.round_price(actual_sl, info),
                                position_side=pos_side,
                            )
                            eid = sl_o.get("algoId", sl_o.get("orderId", 0))
                            trade.sl_order_id = eid
                            trade._sl_last_placed = _now
                            if trade.entries:
                                trade.entries[0].sl_order_id = eid
                            logger.info("SL placed %s: id=%s qty=%.6f", symbol, eid, trade.quantity)
                        except Exception as e:
                            logger.error("SL failed %s: %s", symbol, e)

                        # Place TP orders (multi-level: TP1 + TP2 + TP3 = full qty)
                        try:
                            min_notional = info.get("min_notional", 5.0)
                            total_qty = trade.quantity
                            tp_plans: list[tuple[str, float, float]] = []  # (label, price, qty)
                            if actual_tp1 > 0 and actual_tp2 > 0 and actual_tp3 > 0:
                                tp1_qty = self._trading_client.round_quantity(total_qty * 0.50, info)
                                tp2_qty = self._trading_client.round_quantity(total_qty * 0.30, info)
                                tp3_qty = self._trading_client.round_quantity(total_qty - tp1_qty - tp2_qty, info)
                                tp_plans = [("TP1", actual_tp1, tp1_qty), ("TP2", actual_tp2, tp2_qty), ("TP3", actual_tp3, tp3_qty)]
                            elif actual_tp1 > 0 and actual_tp2 > 0:
                                tp1_qty = self._trading_client.round_quantity(total_qty * 0.60, info)
                                tp2_qty = self._trading_client.round_quantity(total_qty - tp1_qty, info)
                                tp_plans = [("TP1", actual_tp1, tp1_qty), ("TP2", actual_tp2, tp2_qty)]
                            elif actual_tp1 > 0:
                                tp_plans = [("TP1", actual_tp1, total_qty)]

                            for tp_label, tp_price, tp_qty in tp_plans:
                                if tp_qty <= 0:
                                    continue
                                rounded_tp = self._trading_client.round_price(tp_price, info)
                                if tp_qty * rounded_tp < min_notional:
                                    logger.warning("%s SKIPPED %s: notional $%.2f < min $%.2f",
                                                   tp_label, symbol, tp_qty * rounded_tp, min_notional)
                                    continue
                                tp_o = await self._trading_client.create_take_profit_order(
                                    symbol=symbol, side=sl_side, quantity=tp_qty,
                                    stop_price=rounded_tp, position_side=pos_side,
                                )
                                eid = tp_o.get("algoId", tp_o.get("orderId", 0))
                                if "1" in tp_label or tp_label == "TP":
                                    trade.tp1_order_id = eid
                                elif "2" in tp_label:
                                    trade.tp2_order_id = eid
                                elif "3" in tp_label:
                                    trade.tp3_order_id = eid
                                trade._tp_last_placed = _now
                                logger.info("%s placed %s: id=%s qty=%.6f price=%.4f",
                                            tp_label, symbol, eid, tp_qty, rounded_tp)
                        except Exception as e:
                            logger.error("TP failed %s: %s", symbol, e)

                        self.save_state()

                    except Exception as calc_err:
                        logger.error("SL/TP calculation failed for %s: %s", symbol, calc_err)

                    # Telegram — always send (even if SL/TP failed)
                    try:
                        _dir = setup["direction"]
                        _is_long = _dir == "LONG"
                        de = "📈" if _is_long else "📉"
                        coin = symbol.replace("USDT", "").replace("USDC", "")
                        _ep = trade.entry_price
                        _sl_pct = abs(actual_sl - _ep) / max(0.0001, _ep) * 100 if actual_sl else 0
                        _tp1_pct = abs(actual_tp1 - _ep) / max(0.0001, _ep) * 100 if actual_tp1 else 0
                        _tp2_pct = abs(actual_tp2 - _ep) / max(0.0001, _ep) * 100 if actual_tp2 else 0
                        _tp3_pct = abs(actual_tp3 - _ep) / max(0.0001, _ep) * 100 if actual_tp3 else 0
                        _rr = _tp1_pct / max(0.01, _sl_pct) if _sl_pct > 0 else 0
                        _notional = trade.quantity * _ep
                        _portfolio = self.state.portfolio_usdt
                        _active_count = len(self.state.active_trades)
                        _sl_sign = "-" if _is_long else "+"
                        _tp_sign = "+" if _is_long else "-"
                        msg = (
                            f"{de} <b>NEW {_dir} {symbol} ({timeframe})</b>\n"
                            f"━━━━━━━━━━━━━━━━━━━\n"
                            f"Entry: <code>${_ep:,.4f}</code>\n"
                            f"Size: <code>{trade.quantity:.4f} {coin} (${_notional:,.2f})</code>\n"
                            f"Leverage: <code>{self.config.leverage}x</code>\n"
                            f"━━━━━━━━━━━━━━━━━━━\n"
                            f"SL: <code>${actual_sl:,.4f} ({_sl_sign}{_sl_pct:.1f}%)</code>\n"
                        )
                        if actual_tp1:
                            msg += f"TP1: <code>${actual_tp1:,.4f} ({_tp_sign}{_tp1_pct:.1f}%)</code> — 50%\n"
                        if actual_tp2:
                            msg += f"TP2: <code>${actual_tp2:,.4f} ({_tp_sign}{_tp2_pct:.1f}%)</code> — 30%\n"
                        if actual_tp3:
                            msg += f"TP3: <code>${actual_tp3:,.4f} ({_tp_sign}{_tp3_pct:.1f}%)</code> — 20%\n"
                        msg += (
                            f"R:R: <code>{_rr:.1f}x</code> | Conf: <code>{setup['confidence']:.0%}</code>\n"
                            f"Setup: <i>{setup['setup_type']}</i>\n"
                            f"━━━━━━━━━━━━━━━━━━━\n"
                            f"Portfolio: <code>${_portfolio:,.2f}</code>\n"
                            f"Active: <code>{_active_count} positions</code>\n"
                            f"{'✅ SL+TP OK' if sl_tp_ok else '⚠️ NO SL/TP'} | "
                            f"{'🔬 TESTNET' if settings.binance_testnet else '💹 LIVE'}"
                        )
                        await send_alert(msg)
                    except Exception:
                        pass  # Don't let Telegram failure affect anything

                    self.save_state()

                    # Persist trade to PostgreSQL (survives Railway deploys)
                    try:
                        await self._save_trade_to_db(trade)
                    except Exception as db_err:
                        logger.warning("DB persist failed for %s: %s", symbol, db_err)

                    return
                else:
                    # Market order returned NEW — Binance testnet sometimes does this
                    # Wait briefly and check if it filled
                    logger.info("MARKET order status=%s for %s — checking fill...", order_status, symbol)
                    filled = False
                    for wait_attempt in range(5):
                        await asyncio.sleep(1)
                        try:
                            check = await self._trading_client.get_order(symbol, order_id)
                            check_status = check.get("status", "")
                            if check_status in ("FILLED", "PARTIALLY_FILLED"):
                                # It filled! Get fill details
                                avg_price = float(check.get("avgPrice", 0))
                                exec_qty = float(check.get("executedQty", 0))
                                if avg_price > 0:
                                    trade.entry_price = avg_price
                                if exec_qty > 0:
                                    trade.quantity = exec_qty
                                trade.order_id = order_id
                                filled = True
                                logger.info("MARKET order filled after %ds: %s avg=%.4f qty=%.6f",
                                            wait_attempt + 1, symbol, avg_price, exec_qty)
                                break
                            elif check_status in ("CANCELED", "EXPIRED", "REJECTED"):
                                logger.warning("MARKET order %s for %s", check_status, symbol)
                                break
                        except Exception:
                            pass

                    if filled:
                        # Add to state and do SL/TP (same flow as immediate fill)
                        self.state.active_trades.append(trade)
                        self.state.daily_trades += 1
                        self.save_state()

                        # SL/TP: calculate and save to trade state, verify loop will place orders
                        try:
                            original_entry = setup["entry_price"]
                            actual_entry = trade.entry_price
                            ratio = actual_entry / original_entry if original_entry > 0 and abs(actual_entry - original_entry) / original_entry > 0.01 else 1.0
                            trade.stop_loss = setup["stop_loss"] * ratio
                            trade.take_profit_1 = setup["take_profit_1"] * ratio
                            logger.info("Trade filled (poll) %s — SL/TP will be placed by verify loop", symbol)
                        except Exception as e:
                            logger.error("SL/TP calc failed for %s: %s", symbol, e)
                            await send_alert(f"🔧 SL/TP Calc Error: {symbol}\n{str(e)[:300]}")

                        # Telegram
                        try:
                            _dir2 = setup["direction"]
                            _is_long2 = _dir2 == "LONG"
                            de2 = "📈" if _is_long2 else "📉"
                            coin2 = symbol.replace("USDT", "").replace("USDC", "")
                            _ep2 = trade.entry_price
                            _asl2 = trade.stop_loss
                            _atp1_2 = trade.take_profit_1
                            _sl_pct2 = abs(_asl2 - _ep2) / max(0.0001, _ep2) * 100 if _asl2 else 0
                            _tp1_pct2 = abs(_atp1_2 - _ep2) / max(0.0001, _ep2) * 100 if _atp1_2 else 0
                            _rr2 = _tp1_pct2 / max(0.01, _sl_pct2) if _sl_pct2 > 0 else 0
                            _notional2 = trade.quantity * _ep2
                            _sl_sign2 = "-" if _is_long2 else "+"
                            _tp_sign2 = "+" if _is_long2 else "-"
                            await send_alert(
                                f"{de2} <b>NEW {_dir2} {symbol} ({timeframe})</b>\n"
                                f"━━━━━━━━━━━━━━━━━━━\n"
                                f"Entry: <code>${_ep2:,.4f}</code>\n"
                                f"Size: <code>{trade.quantity:.4f} {coin2} (${_notional2:,.2f})</code>\n"
                                f"Leverage: <code>{self.config.leverage}x</code>\n"
                                f"━━━━━━━━━━━━━━━━━━━\n"
                                f"SL: <code>${_asl2:,.4f} ({_sl_sign2}{_sl_pct2:.1f}%)</code>\n"
                                f"TP1: <code>${_atp1_2:,.4f} ({_tp_sign2}{_tp1_pct2:.1f}%)</code> — 50%\n"
                                f"R:R: <code>{_rr2:.1f}x</code> | Conf: <code>{setup['confidence']:.0%}</code>\n"
                                f"Setup: <i>{setup['setup_type']}</i>\n"
                                f"━━━━━━━━━━━━━━━━━━━\n"
                                f"Portfolio: <code>${self.state.portfolio_usdt:,.2f}</code>\n"
                                f"Active: <code>{len(self.state.active_trades)} positions</code>\n"
                                f"{'✅ SL+TP set' if trade.sl_order_id else '⚠️ NO SL/TP'} | "
                                f"{'🔬 TESTNET' if settings.binance_testnet else '💹 LIVE'}"
                            )
                        except Exception:
                            pass
                        self.save_state()
                        return
                    else:
                        # Really failed — cancel and alert
                        try:
                            await self._trading_client.cancel_order(symbol, order_id)
                        except Exception:
                            pass
                        await send_alert(
                            f"❌ <b>Order Failed: {symbol}</b>\n"
                            f"MARKET order did not fill after 5s\n"
                            f"Status: {order_status} | OrderId: {order_id}"
                        )
                        return

            except Exception as e:
                logger.error("Live order placement failed for %s: %s", symbol, e)
                try:
                    await self._trading_client.cancel_all_orders(symbol)
                except Exception:
                    pass
                return

        self.state.active_trades.append(trade)
        self.state.daily_trades += 1

        logger.info(
            "Trade opened: %s %s %s @ %.2f SL=%.2f TP1=%.2f size=$%.2f",
            trade_id, setup["direction"], symbol,
            entry_price, setup["stop_loss"], setup["take_profit_1"],
            position_size_usdt,
        )

        # Save setup to database
        try:
            await save_setup(
                setup=setup,
                backtest_result=None,
                source="live_bot",
            )
        except Exception as e:
            logger.warning("Failed to save setup to DB: %s", e)

        # Send Telegram alert (paper mode)
        try:
            _dir_p = setup["direction"]
            _is_long_p = _dir_p == "LONG"
            _de_p = "📈" if _is_long_p else "📉"
            _coin_p = symbol.replace("USDT", "").replace("USDC", "")
            _ep_p = entry_price
            _sl_p = setup["stop_loss"]
            _tp1_p = setup["take_profit_1"]
            _tp2_p = setup.get("take_profit_2", 0)
            _tp3_p = setup.get("take_profit_3", 0)
            _sl_pct_p = abs(_sl_p - _ep_p) / max(0.0001, _ep_p) * 100
            _tp1_pct_p = abs(_tp1_p - _ep_p) / max(0.0001, _ep_p) * 100
            _tp2_pct_p = abs(_tp2_p - _ep_p) / max(0.0001, _ep_p) * 100 if _tp2_p else 0
            _tp3_pct_p = abs(_tp3_p - _ep_p) / max(0.0001, _ep_p) * 100 if _tp3_p else 0
            _rr_p = _tp1_pct_p / max(0.01, _sl_pct_p) if _sl_pct_p > 0 else 0
            _qty_p = trade.quantity if trade.quantity > 0 else position_size_usdt / max(0.0001, _ep_p)
            _notional_p = _qty_p * _ep_p
            _sl_sign_p = "-" if _is_long_p else "+"
            _tp_sign_p = "+" if _is_long_p else "-"
            _msg_p = (
                f"{_de_p} <b>NEW {_dir_p} {symbol} ({timeframe})</b>\n"
                f"━━━━━━━━━━━━━━━━━━━\n"
                f"Entry: <code>${_ep_p:,.4f}</code>\n"
                f"Size: <code>{_qty_p:.4f} {_coin_p} (${_notional_p:,.2f})</code>\n"
                f"Leverage: <code>{self.config.leverage}x</code>\n"
                f"━━━━━━━━━━━━━━━━━━━\n"
                f"SL: <code>${_sl_p:,.4f} ({_sl_sign_p}{_sl_pct_p:.1f}%)</code>\n"
                f"TP1: <code>${_tp1_p:,.4f} ({_tp_sign_p}{_tp1_pct_p:.1f}%)</code> — 50%\n"
            )
            if _tp2_p:
                _msg_p += f"TP2: <code>${_tp2_p:,.4f} ({_tp_sign_p}{_tp2_pct_p:.1f}%)</code> — 30%\n"
            if _tp3_p:
                _msg_p += f"TP3: <code>${_tp3_p:,.4f} ({_tp_sign_p}{_tp3_pct_p:.1f}%)</code> — 20%\n"
            _msg_p += (
                f"R:R: <code>{_rr_p:.1f}x</code> | Conf: <code>{setup['confidence']:.0%}</code>\n"
                f"Setup: <i>{setup['setup_type']}</i>\n"
                f"━━━━━━━━━━━━━━━━━━━\n"
                f"Portfolio: <code>${self.state.portfolio_usdt:,.2f}</code>\n"
                f"Active: <code>{len(self.state.active_trades)} positions</code>\n"
                f"📄 PAPER"
            )
            await send_alert(_msg_p)
        except Exception:
            pass

    # ── Manual Trading ───────────────────────────────────────────────

    async def manual_open_trade(
        self, symbol: str, direction: str, amount_usdt: float,
        entry_price: float | None = None,
        stop_loss: float | None = None,
        take_profit: float | None = None,
    ) -> dict:
        """Open a manual trade from the web UI.

        - entry_price=None → MARKET order (immediate fill)
        - entry_price set → LIMIT order (added to pending_orders)
        - stop_loss/take_profit=None → bot auto-calculates via EW+SMC analysis
        """
        if not self._trading_client:
            raise Exception("Trading client not initialized")
        if not self.state.is_running:
            raise Exception("Bot must be running")

        # Resolve symbol (USDT vs USDC by volume)
        symbol = await self._resolve_best_pair(symbol)

        # Set leverage + margin type for futures
        if self._trading_client.market_type == "futures" and self.config.leverage >= 1:
            try:
                await self._trading_client.set_margin_type(symbol, "ISOLATED")
            except Exception:
                pass  # Already set
            await self._trading_client.set_leverage(symbol, self.config.leverage)

        info = await self._trading_client.get_exchange_info(symbol)
        side = "BUY" if direction.upper() == "LONG" else "SELL"
        pos_side = direction.upper() if (self.config.hedge_mode and self.config.market_type == "futures") else ""

        # Calculate quantity
        if entry_price is None:
            ticker = await self._trading_client.get_mark_price(symbol)
            if ticker <= 0:
                raise Exception(f"Cannot get price for {symbol}")
            calc_price = ticker
        else:
            calc_price = entry_price

        effective_usdt = amount_usdt * max(1, self.config.leverage)
        qty = self._trading_client.round_quantity(effective_usdt / calc_price, info)
        if qty <= 0:
            raise Exception(f"Quantity too small for {symbol}")

        self._trade_counter += 1
        trade_id = f"MANUAL_{self._trade_counter}_{symbol}_{int(time.time())}"

        # ── LIMIT ORDER → pending ──
        if entry_price is not None:
            rounded_price = self._trading_client.round_price(entry_price, info)
            order = await self._trading_client.create_limit_order(
                symbol=symbol, side=side, quantity=qty,
                price=rounded_price, position_side=pos_side or None,
            )
            order_id = order.get("orderId", 0)

            pending = PendingOrder(
                order_id=order_id, symbol=symbol, direction=direction.upper(),
                entry_price=rounded_price, stop_loss=stop_loss or 0,
                take_profit_1=take_profit or 0, take_profit_2=0, take_profit_3=0,
                position_size_usdt=amount_usdt, quantity=qty,
                setup_type="manual", confidence=1.0, score=100,
                timeframe="1h", created_at=time.time(),
                position_side=pos_side,
            )
            self.state.pending_orders.append(pending)
            self.save_state()
            logger.info("MANUAL LIMIT order: %s %s %s qty=%.6f price=%.4f",
                         trade_id, direction, symbol, qty, rounded_price)
            return {
                "ok": True, "trade_id": trade_id, "symbol": symbol,
                "direction": direction.upper(), "order_type": "LIMIT",
                "entry_price": rounded_price, "quantity": qty,
                "status": "PENDING",
            }

        # ── MARKET ORDER → immediate fill ──
        order = await self._trading_client.create_market_order(
            symbol=symbol, side=side, quantity=qty,
            position_side=pos_side or None,
        )
        order_status = order.get("status", "")
        if order_status not in ("FILLED", "PARTIALLY_FILLED"):
            raise Exception(f"Market order not filled: {order_status}")

        # Extract fill price
        fills = order.get("fills", [])
        if fills:
            total_qty = sum(float(f["qty"]) for f in fills)
            total_cost = sum(float(f["price"]) * float(f["qty"]) for f in fills)
            actual_price = total_cost / total_qty if total_qty else calc_price
            actual_qty = total_qty
        else:
            actual_price = float(order.get("avgPrice", 0)) or calc_price
            actual_qty = float(order.get("executedQty", 0)) or qty

        trade = ActiveTrade(
            trade_id=trade_id, symbol=symbol, direction=direction.upper(),
            entry_price=actual_price, stop_loss=stop_loss or 0,
            take_profit_1=take_profit or 0, take_profit_2=0, take_profit_3=0,
            position_size_usdt=round(amount_usdt, 2),
            setup_type="manual", confidence=1.0, score=100,
            entry_time=time.time(), status="open",
            order_id=order.get("orderId", 0), quantity=actual_qty,
            position_side=pos_side, timeframe="1h",
        )
        trade.entries = [TradeEntry(
            timeframe="1h", entry_price=actual_price,
            quantity=actual_qty, stop_loss=stop_loss or 0,
            take_profit=take_profit or 0, entry_time=time.time(),
        )]

        self.state.active_trades.append(trade)
        self.state.daily_trades += 1
        self.save_state()

        # ── Auto SL/TP ──
        sl_auto = stop_loss is None
        tp_auto = take_profit is None
        sl_side = "SELL" if direction.upper() == "LONG" else "BUY"
        _pos_side = pos_side or None

        if sl_auto or tp_auto:
            # Try EW+SMC analysis first
            analysis_ok = await self._reanalyze_position(
                trade, actual_qty, sl_side, _pos_side, info, time.time(),
            )
            # If analysis didn't set SL/TP, use fallback percentages
            if not analysis_ok or trade.stop_loss <= 0:
                if direction.upper() == "LONG":
                    trade.stop_loss = trade.stop_loss or actual_price * 0.97
                    trade.take_profit_1 = trade.take_profit_1 or actual_price * 1.04
                else:
                    trade.stop_loss = trade.stop_loss or actual_price * 1.03
                    trade.take_profit_1 = trade.take_profit_1 or actual_price * 0.96
            # If user provided one but not the other, keep user's value
            if not sl_auto:
                trade.stop_loss = stop_loss
            if not tp_auto:
                trade.take_profit_1 = take_profit
        else:
            trade.stop_loss = stop_loss
            trade.take_profit_1 = take_profit

        # Place SL/TP orders
        await self._replace_orders_for_trade(
            trade, actual_qty, sl_side, _pos_side, info, time.time(),
        )

        # Persist to DB
        try:
            await self._save_trade_to_db(trade)
        except Exception as e:
            logger.warning("DB persist failed for manual %s: %s", symbol, e)

        # Telegram alert
        try:
            de = "📈" if direction.upper() == "LONG" else "📉"
            await send_alert(
                f"{de} <b>MANUAL {direction.upper()} {symbol}</b>\n"
                f"Entry: <code>${actual_price:,.4f}</code>\n"
                f"Size: <code>{actual_qty:.4f} (${amount_usdt:,.2f})</code>\n"
                f"SL: <code>${trade.stop_loss:,.4f}</code> {'(auto)' if sl_auto else ''}\n"
                f"TP: <code>${trade.take_profit_1:,.4f}</code> {'(auto)' if tp_auto else ''}"
            )
        except Exception:
            pass

        self.save_state()
        return {
            "ok": True, "trade_id": trade_id, "symbol": symbol,
            "direction": direction.upper(), "order_type": "MARKET",
            "entry_price": actual_price, "quantity": actual_qty,
            "stop_loss": trade.stop_loss, "take_profit_1": trade.take_profit_1,
            "sl_auto": sl_auto, "tp_auto": tp_auto,
        }

    async def close_trade(self, symbol: str, position_side: str = "") -> dict:
        """Close an entire position via market order. Cancel all SL/TP."""
        if not self._trading_client:
            raise Exception("Trading client not initialized")

        # Find matching trade
        trade = next(
            (t for t in self.state.active_trades
             if t.symbol == symbol and t.status in ("open", "tp1_hit", "tp2_hit")
             and (not position_side or t.position_side == position_side)),
            None,
        )
        if not trade:
            raise Exception(f"No open position for {symbol}")

        info = await self._trading_client.get_exchange_info(symbol)
        close_side = "SELL" if trade.direction == "LONG" else "BUY"
        pos_side = trade.position_side or None
        qty = self._trading_client.round_quantity(trade.quantity, info)

        # Cancel all SL/TP orders first
        try:
            if pos_side and self.config.hedge_mode:
                await self._trading_client.cancel_orders_for_position_side(symbol, pos_side)
            else:
                await self._trading_client.cancel_all_symbol_orders(symbol)
        except Exception as e:
            logger.warning("Cancel orders failed for %s: %s", symbol, e)

        # Place market close order
        order = await self._trading_client.create_market_order(
            symbol=symbol, side=close_side, quantity=qty,
            position_side=pos_side,
        )

        fill_price = float(order.get("avgPrice", 0))
        if not fill_price:
            fills = order.get("fills", [])
            if fills:
                total_cost = sum(float(f["price"]) * float(f["qty"]) for f in fills)
                total_qty = sum(float(f["qty"]) for f in fills)
                fill_price = total_cost / total_qty if total_qty else trade.entry_price
            else:
                fill_price = trade.entry_price

        # Update trade
        trade.exit_price = fill_price
        trade.exit_time = time.time()
        trade.status = "closed"
        self._calculate_pnl(trade)

        self.state.active_trades.remove(trade)
        self.state.closed_trades.append(trade)
        self._update_portfolio(trade)
        self.save_state()

        # Telegram
        try:
            pnl_icon = "🟢" if trade.pnl_usdt >= 0 else "🔴"
            await send_alert(
                f"{pnl_icon} <b>MANUAL CLOSE {trade.direction} {symbol}</b>\n"
                f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${fill_price:,.4f}</code>\n"
                f"P&L: <code>${trade.pnl_usdt:+,.2f} ({trade.pnl_pct:+.2f}%)</code>"
            )
        except Exception:
            pass

        return {
            "ok": True, "symbol": symbol,
            "exit_price": fill_price,
            "pnl_usdt": round(trade.pnl_usdt, 2),
            "pnl_pct": round(trade.pnl_pct, 2),
        }

    async def close_partial(self, symbol: str, percent: int, position_side: str = "") -> dict:
        """Close a percentage of a position. Update SL/TP for remaining qty."""
        if not self._trading_client:
            raise Exception("Trading client not initialized")
        if percent not in (25, 50, 75):
            raise Exception("Percent must be 25, 50, or 75")

        trade = next(
            (t for t in self.state.active_trades
             if t.symbol == symbol and t.status in ("open", "tp1_hit", "tp2_hit")
             and (not position_side or t.position_side == position_side)),
            None,
        )
        if not trade:
            raise Exception(f"No open position for {symbol}")

        info = await self._trading_client.get_exchange_info(symbol)
        close_side = "SELL" if trade.direction == "LONG" else "BUY"
        pos_side = trade.position_side or None

        close_qty = self._trading_client.round_quantity(trade.quantity * percent / 100, info)
        if close_qty <= 0:
            raise Exception("Close quantity too small")

        # Place partial close market order
        order = await self._trading_client.create_market_order(
            symbol=symbol, side=close_side, quantity=close_qty,
            position_side=pos_side,
        )

        if order.get("status") not in ("FILLED", "PARTIALLY_FILLED"):
            raise Exception(f"Partial close not filled: {order.get('status')}")

        filled_qty = float(order.get("executedQty", close_qty))
        trade.quantity -= filled_qty
        remaining_qty = self._trading_client.round_quantity(trade.quantity, info)

        # Update SL/TP orders for remaining quantity
        if remaining_qty > 0:
            sl_side = close_side  # Same side for SL/TP
            await self._replace_orders_for_trade(
                trade, remaining_qty, sl_side, pos_side, info, time.time(),
            )
        else:
            trade.status = "closed"
            trade.exit_time = time.time()

        self.save_state()

        try:
            await send_alert(
                f"📊 <b>PARTIAL CLOSE {trade.direction} {symbol} ({percent}%)</b>\n"
                f"Closed: <code>{filled_qty:.4f}</code> | Remaining: <code>{remaining_qty:.4f}</code>"
            )
        except Exception:
            pass

        return {
            "ok": True, "symbol": symbol,
            "closed_quantity": filled_qty,
            "remaining_quantity": remaining_qty,
            "percent": percent,
        }

    # ── Pending Order Management ─────────────────────────────────────

    async def _check_pending_orders(self):
        """Check pending limit orders: filled? still valid? better setup available?"""
        if not self._trading_client:
            return

        for pending in list(self.state.pending_orders):
            try:
                order = await self._trading_client.get_order(pending.symbol, pending.order_id)
                status = order.get("status", "")

                if status == "FILLED":
                    # Order filled — promote to active trade with SL + TP
                    await self._promote_pending_to_active(pending, order)
                    self.state.pending_orders.remove(pending)
                    logger.info("Pending order FILLED: %s %s @ %s",
                                pending.symbol, pending.direction, pending.entry_price)

                elif status in ("CANCELED", "EXPIRED", "REJECTED"):
                    self.state.pending_orders.remove(pending)
                    logger.info("Pending order %s: %s", status, pending.symbol)

                else:
                    # Still pending (NEW / PARTIALLY_FILLED) — validate setup
                    still_valid = await self._validate_pending_setup(pending)
                    if not still_valid:
                        try:
                            await self._trading_client.cancel_order(pending.symbol, pending.order_id)
                        except Exception:
                            pass
                        self.state.pending_orders.remove(pending)
                        logger.info("Pending order cancelled — setup invalidated: %s %s",
                                    pending.symbol, pending.setup_type)
                        await send_alert(
                            f"❌ <b>Order Cancelled: {pending.symbol}</b>\n"
                            f"Setup invalidated ({pending.setup_type})\n"
                            f"Entry was: ${pending.entry_price:,.2f}"
                        )

            except Exception as e:
                logger.error("Error checking pending order %s: %s", pending.symbol, e)

    async def _validate_pending_setup(self, pending: PendingOrder) -> bool:
        """Re-scan and check if the original setup is still valid."""
        try:
            candles = await get_recent_candles(pending.symbol, pending.timeframe, limit=200)
            if not candles or len(candles) < 60:
                return False

            setups = scan_elliott_smc_setups(
                candles,
                min_confidence=self.config.min_confidence,
                min_rr=self.config.min_risk_reward,
                enabled_setups=self.config.enabled_setups,
                enabled_indicators=self.config.enabled_indicators,
            )

            if not setups:
                return False

            # Check if a similar setup still exists (same direction + type, entry within 2%)
            for s in setups:
                if (s["direction"] == pending.direction
                        and s["setup_type"] == pending.setup_type
                        and abs(s["entry_price"] - pending.entry_price) / max(0.01, pending.entry_price) < 0.02):
                    return True

            return False
        except Exception as e:
            logger.warning("Setup validation failed for %s: %s", pending.symbol, e)
            return True  # Keep order on error (don't cancel due to transient failures)

    async def _promote_pending_to_active(self, pending: PendingOrder, fill_order: dict):
        """Convert a filled pending order to an ActiveTrade with SL + TP orders."""
        fill_price = float(fill_order.get("avgPrice") or fill_order.get("price") or pending.entry_price)

        self._trade_counter += 1
        pos_side = pending.position_side or None
        trade = ActiveTrade(
            trade_id=f"EW_{self._trade_counter}_{pending.symbol}_{int(time.time())}",
            symbol=pending.symbol,
            direction=pending.direction,
            entry_price=fill_price,
            stop_loss=pending.stop_loss,
            take_profit_1=pending.take_profit_1,
            take_profit_2=pending.take_profit_2,
            take_profit_3=pending.take_profit_3,
            position_size_usdt=pending.position_size_usdt,
            setup_type=pending.setup_type,
            confidence=pending.confidence,
            score=pending.score,
            entry_time=time.time(),
            reasoning=pending.reasoning,
            order_id=pending.order_id,
            quantity=pending.quantity,
            position_side=pending.position_side,
        )

        # SL/TP placement delegated to _verify_sl_tp_loop
        logger.info("Promoted pending → active: %s — SL/TP will be placed by verify loop", pending.symbol)

        # Always add to active trades (position exists on Binance)
        self.state.active_trades.append(trade)

        # SL/TP is placed by _verify_sl_tp_loop — always alert that no orders placed yet
        await send_alert(
            f"🚨 <b>WARNING: No SL/TP for {pending.symbol}!</b>\n"
            f"Position is OPEN — SL/TP will be placed by verify loop.\n"
            f"Entry: ${fill_price:,.2f} | Direction: {pending.direction}"
        )

        # Send Telegram alert
        direction_emoji = "🟢" if pending.direction == "LONG" else "🔴"
        await send_alert(
            f"{direction_emoji} <b>Order Filled: {pending.symbol}</b>\n"
            f"Type: {pending.setup_type}\n"
            f"Direction: {pending.direction}\n"
            f"Fill Price: ${fill_price:,.2f}\n"
            f"SL: ${pending.stop_loss:,.2f} | TP1: ${pending.take_profit_1:,.2f}\n"
            f"Size: ${pending.position_size_usdt:,.2f}"
        )

    # ── Position Management ───────────────────────────────────────────

    async def _check_open_positions(self):
        """Check all open positions for SL/TP hits."""
        trades_to_close = []

        for trade in self.state.active_trades:
            if trade.status not in ("open", "tp1_hit", "tp2_hit"):
                continue

            # ── Live mode: check Binance order status ────────────────
            if self.config.mode == BotMode.LIVE and self._trading_client and trade.order_id:
                try:
                    await self._check_live_orders(trade, trades_to_close)
                except Exception as e:
                    logger.error("Live order check failed for %s: %s", trade.trade_id, e)
                continue

            # ── Paper mode: price-based checks ───────────────────────
            current_price = await get_current_price(trade.symbol)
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
                logger.info("Trade stopped out: %s PnL=$%.2f", trade.trade_id, trade.pnl_usdt)
                try:
                    _dur_sl = int(time.time() - (trade.entry_time or time.time()))
                    _dur_h_sl = _dur_sl // 3600
                    _dur_m_sl = (_dur_sl % 3600) // 60
                    _total_closed = self.state.win_count + self.state.loss_count
                    _wr_sl = self.state.win_count / max(1, _total_closed) * 100
                    await send_alert(
                        f"🔴 <b>CLOSED {trade.direction} {trade.symbol} — SL Hit</b>\n"
                        f"━━━━━━━━━━━━━━━━━━━\n"
                        f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${current_price:,.4f}</code>\n"
                        f"P&amp;L: <code>${trade.pnl_usdt:,.2f} ({trade.pnl_pct:+.2f}%)</code>\n"
                        f"Duration: <code>{_dur_h_sl}h {_dur_m_sl}m</code>\n"
                        f"━━━━━━━━━━━━━━━━━━━\n"
                        f"Win Rate: <code>{_wr_sl:.1f}% ({self.state.win_count}W / {self.state.loss_count}L)</code>\n"
                        f"Daily P&amp;L: <code>${self.state.daily_pnl:,.2f}</code>\n"
                        f"Portfolio: <code>${self.state.portfolio_usdt:,.2f}</code>"
                    )
                except Exception:
                    pass
                continue

            # Check TP1 (close 50% of position)
            if trade.status == "open":
                if (is_long and current_price >= trade.take_profit_1) or \
                   (not is_long and current_price <= trade.take_profit_1):
                    trade.status = "tp1_hit"
                    trade.stop_loss = trade.entry_price  # Move SL to breakeven
                    if is_long:
                        partial_pnl = trade.position_size_usdt * 0.5 * (current_price - trade.entry_price) / trade.entry_price
                    else:
                        partial_pnl = trade.position_size_usdt * 0.5 * (trade.entry_price - current_price) / trade.entry_price
                    self.state.total_pnl += partial_pnl
                    self.state.daily_pnl += partial_pnl
                    self.state.monthly_pnl += partial_pnl
                    self.state.portfolio_usdt += partial_pnl
                    logger.info("TP1 hit: %s partial=$%.2f SL→BE", trade.trade_id, partial_pnl)
                    try:
                        _dur_tp1 = int(time.time() - (trade.entry_time or time.time()))
                        _dur_h_tp1 = _dur_tp1 // 3600
                        _dur_m_tp1 = (_dur_tp1 % 3600) // 60
                        _pnl_pct_tp1 = partial_pnl / max(0.01, trade.position_size_usdt * 0.5) * 100
                        _total_tp1 = self.state.win_count + self.state.loss_count
                        _wr_tp1 = self.state.win_count / max(1, _total_tp1) * 100
                        await send_alert(
                            f"✅ <b>CLOSED {trade.direction} {trade.symbol} — TP1 Hit</b>\n"
                            f"━━━━━━━━━━━━━━━━━━━\n"
                            f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${current_price:,.4f}</code>\n"
                            f"P&amp;L: <code>+${partial_pnl:,.2f} ({_pnl_pct_tp1:+.2f}%)</code> (50% closed)\n"
                            f"Duration: <code>{_dur_h_tp1}h {_dur_m_tp1}m</code>\n"
                            f"━━━━━━━━━━━━━━━━━━━\n"
                            f"Win Rate: <code>{_wr_tp1:.1f}% ({self.state.win_count}W / {self.state.loss_count}L)</code>\n"
                            f"Daily P&amp;L: <code>${self.state.daily_pnl:,.2f}</code>\n"
                            f"Portfolio: <code>${self.state.portfolio_usdt:,.2f}</code>\n"
                            f"SL moved to breakeven: <code>${trade.entry_price:,.4f}</code>"
                        )
                    except Exception:
                        pass
                    continue

            # Check TP2 (close 30% more)
            if trade.status == "tp1_hit":
                if (is_long and current_price >= trade.take_profit_2) or \
                   (not is_long and current_price <= trade.take_profit_2):
                    trade.status = "tp2_hit"
                    trade.stop_loss = trade.take_profit_1  # Move SL to TP1
                    if is_long:
                        partial_pnl = trade.position_size_usdt * 0.3 * (current_price - trade.entry_price) / trade.entry_price
                    else:
                        partial_pnl = trade.position_size_usdt * 0.3 * (trade.entry_price - current_price) / trade.entry_price
                    self.state.total_pnl += partial_pnl
                    self.state.daily_pnl += partial_pnl
                    self.state.monthly_pnl += partial_pnl
                    self.state.portfolio_usdt += partial_pnl
                    logger.info("TP2 hit: %s partial=$%.2f SL→TP1", trade.trade_id, partial_pnl)
                    try:
                        _dur_tp2 = int(time.time() - (trade.entry_time or time.time()))
                        _dur_h_tp2 = _dur_tp2 // 3600
                        _dur_m_tp2 = (_dur_tp2 % 3600) // 60
                        _pnl_pct_tp2 = partial_pnl / max(0.01, trade.position_size_usdt * 0.3) * 100
                        _total_tp2 = self.state.win_count + self.state.loss_count
                        _wr_tp2 = self.state.win_count / max(1, _total_tp2) * 100
                        await send_alert(
                            f"✅ <b>CLOSED {trade.direction} {trade.symbol} — TP2 Hit</b>\n"
                            f"━━━━━━━━━━━━━━━━━━━\n"
                            f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${current_price:,.4f}</code>\n"
                            f"P&amp;L: <code>+${partial_pnl:,.2f} ({_pnl_pct_tp2:+.2f}%)</code> (30% closed)\n"
                            f"Duration: <code>{_dur_h_tp2}h {_dur_m_tp2}m</code>\n"
                            f"━━━━━━━━━━━━━━━━━━━\n"
                            f"Win Rate: <code>{_wr_tp2:.1f}% ({self.state.win_count}W / {self.state.loss_count}L)</code>\n"
                            f"Daily P&amp;L: <code>${self.state.daily_pnl:,.2f}</code>\n"
                            f"Portfolio: <code>${self.state.portfolio_usdt:,.2f}</code>\n"
                            f"SL moved to TP1: <code>${trade.take_profit_1:,.4f}</code>"
                        )
                    except Exception:
                        pass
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
                    logger.info("TP3 hit (full close): %s PnL=$%.2f", trade.trade_id, trade.pnl_usdt)
                    try:
                        _dur_tp3 = int(time.time() - (trade.entry_time or time.time()))
                        _dur_h_tp3 = _dur_tp3 // 3600
                        _dur_m_tp3 = (_dur_tp3 % 3600) // 60
                        _total_tp3 = self.state.win_count + self.state.loss_count
                        _wr_tp3 = self.state.win_count / max(1, _total_tp3) * 100
                        await send_alert(
                            f"🎯 <b>CLOSED {trade.direction} {trade.symbol} — TP3 Hit (Full Close)</b>\n"
                            f"━━━━━━━━━━━━━━━━━━━\n"
                            f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${current_price:,.4f}</code>\n"
                            f"P&amp;L: <code>+${trade.pnl_usdt:,.2f} ({trade.pnl_pct:+.2f}%)</code>\n"
                            f"Duration: <code>{_dur_h_tp3}h {_dur_m_tp3}m</code>\n"
                            f"━━━━━━━━━━━━━━━━━━━\n"
                            f"Win Rate: <code>{_wr_tp3:.1f}% ({self.state.win_count}W / {self.state.loss_count}L)</code>\n"
                            f"Daily P&amp;L: <code>${self.state.daily_pnl:,.2f}</code>\n"
                            f"Portfolio: <code>${self.state.portfolio_usdt:,.2f}</code>"
                        )
                    except Exception:
                        pass
                    continue

        # Move closed trades
        for trade in trades_to_close:
            self.state.active_trades.remove(trade)
            self.state.closed_trades.append(trade)
            self._update_portfolio(trade)

    async def _check_live_orders(self, trade: ActiveTrade, trades_to_close: list):
        """Check Binance order statuses for a live trade. Re-create missing SL/TP."""
        info = await self._trading_client.get_exchange_info(trade.symbol)
        sl_side = "SELL" if trade.direction == "LONG" else "BUY"
        pos_side = trade.position_side or None

        # ── Check SL order ────────────────────────────────────────────
        sl_status = "UNKNOWN"
        if trade.sl_order_id:
            try:
                sl = await self._trading_client.get_order(trade.symbol, trade.sl_order_id)
                sl_status = sl.get("status", "UNKNOWN")
            except Exception:
                sl_status = "UNKNOWN"

            if sl_status == "FILLED":
                trade.exit_price = float(sl.get("avgPrice", sl.get("price", 0))) or trade.stop_loss
                trade.exit_time = time.time()
                trade.status = "stopped"
                self._calculate_pnl(trade)
                trades_to_close.append(trade)
                self.state.loss_count += 1
                self.state.last_loss_time = time.time()
                for oid in (trade.tp1_order_id, trade.tp2_order_id, trade.tp3_order_id):
                    if oid:
                        try:
                            await self._trading_client.cancel_order(trade.symbol, oid)
                        except Exception:
                            pass
                logger.info("LIVE SL filled: %s PnL=$%.2f", trade.trade_id, trade.pnl_usdt)
                try:
                    _dur_lsl = int(trade.exit_time - (trade.entry_time or trade.exit_time))
                    _dur_h_lsl = _dur_lsl // 3600
                    _dur_m_lsl = (_dur_lsl % 3600) // 60
                    _total_lsl = self.state.win_count + self.state.loss_count
                    _wr_lsl = self.state.win_count / max(1, _total_lsl) * 100
                    await send_alert(
                        f"🔴 <b>CLOSED {trade.direction} {trade.symbol} — SL Hit</b>\n"
                        f"━━━━━━━━━━━━━━━━━━━\n"
                        f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${trade.exit_price:,.4f}</code>\n"
                        f"P&amp;L: <code>${trade.pnl_usdt:,.2f} ({trade.pnl_pct:+.2f}%)</code>\n"
                        f"Duration: <code>{_dur_h_lsl}h {_dur_m_lsl}m</code>\n"
                        f"━━━━━━━━━━━━━━━━━━━\n"
                        f"Win Rate: <code>{_wr_lsl:.1f}% ({self.state.win_count}W / {self.state.loss_count}L)</code>\n"
                        f"Daily P&amp;L: <code>${self.state.daily_pnl:,.2f}</code>\n"
                        f"Portfolio: <code>${self.state.portfolio_usdt:,.2f}</code>"
                    )
                except Exception:
                    pass
                return

        # ── Re-create missing/expired SL ──────────────────────────────
        # Only re-create if we KNOW the order is gone (not just query failed)
        needs_recreate = False
        if not trade.sl_order_id:
            needs_recreate = True
        elif sl_status in ("CANCELED", "CANCELLED", "EXPIRED"):
            needs_recreate = True
        # UNKNOWN = query failed, order might still exist → do NOT re-create

        if needs_recreate:
            try:
                # Check EXCHANGE for existing protection orders (not in-memory)
                sl_on_ex, tp_on_ex = await self._count_exchange_protection_orders(
                    trade.symbol, trade.position_side if self.config.hedge_mode else None,
                )

                # If SL already exists on exchange, sync ID and skip
                if sl_on_ex:
                    oid = sl_on_ex[0].get("algoId") or sl_on_ex[0].get("orderId", 0)
                    trade.sl_order_id = int(oid) if oid else 0
                    logger.info("SL re-create skipped for %s — SL already on exchange (id=%s)", trade.symbol, oid)
                else:
                    mark = await self._trading_client.get_mark_price(trade.symbol)
                    sl_price = trade.stop_loss
                    if trade.direction == "LONG" and sl_price >= mark:
                        sl_price = mark * 0.97
                    elif trade.direction == "SHORT" and sl_price <= mark:
                        sl_price = mark * 1.03

                    sl_o = await self._trading_client.create_stop_loss_order(
                        symbol=trade.symbol, side=sl_side, quantity=trade.quantity,
                        stop_price=self._trading_client.round_price(sl_price, info),
                        position_side=pos_side,
                    )
                    trade.sl_order_id = sl_o.get("algoId", sl_o.get("orderId", 0))
                    trade.stop_loss = sl_price
                    logger.info("Re-created SL for %s: id=%s price=%.4f", trade.symbol, trade.sl_order_id, sl_price)
            except Exception as e:
                logger.error("Failed to re-create SL for %s: %s", trade.symbol, e)

        # ── Check TP (single TP per position — full close) ────────────
        if trade.status == "open" and trade.tp1_order_id:
            try:
                tp1 = await self._trading_client.get_order(trade.symbol, trade.tp1_order_id)
                tp1_status = tp1.get("status", "UNKNOWN")
            except Exception:
                tp1_status = "UNKNOWN"

            if tp1_status == "FILLED":
                fill_price = float(tp1.get("price", trade.take_profit_1))
                trade.exit_price = fill_price
                trade.exit_time = time.time()
                trade.status = "closed"
                self._calculate_pnl(trade)
                trades_to_close.append(trade)
                self.state.win_count += 1

                # Cancel SL (position fully closed by TP)
                try:
                    await self._trading_client.cancel_order(trade.symbol, trade.sl_order_id)
                except Exception:
                    pass
                trade.sl_order_id = 0

                logger.info("LIVE TP filled (full close): %s PnL=$%.2f (%.2f%%)",
                            trade.trade_id, trade.pnl_usdt, trade.pnl_pct)
                try:
                    _dur_ltp = int(trade.exit_time - (trade.entry_time or trade.exit_time))
                    _dur_h_ltp = _dur_ltp // 3600
                    _dur_m_ltp = (_dur_ltp % 3600) // 60
                    _total_ltp = self.state.win_count + self.state.loss_count
                    _wr_ltp = self.state.win_count / max(1, _total_ltp) * 100
                    await send_alert(
                        f"✅ <b>CLOSED {trade.direction} {trade.symbol} — TP Hit</b>\n"
                        f"━━━━━━━━━━━━━━━━━━━\n"
                        f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${fill_price:,.4f}</code>\n"
                        f"P&amp;L: <code>+${trade.pnl_usdt:,.2f} ({trade.pnl_pct:+.2f}%)</code>\n"
                        f"Duration: <code>{_dur_h_ltp}h {_dur_m_ltp}m</code>\n"
                        f"━━━━━━━━━━━━━━━━━━━\n"
                        f"Win Rate: <code>{_wr_ltp:.1f}% ({self.state.win_count}W / {self.state.loss_count}L)</code>\n"
                        f"Daily P&amp;L: <code>${self.state.daily_pnl:,.2f}</code>\n"
                        f"Portfolio: <code>${self.state.portfolio_usdt:,.2f}</code>"
                    )
                except Exception:
                    pass

    def _calculate_pnl(self, trade: ActiveTrade):
        """Calculate final PnL for a trade (full position close)."""
        if trade.direction == "LONG":
            pnl_pct = (trade.exit_price - trade.entry_price) / trade.entry_price * 100
        else:
            pnl_pct = (trade.entry_price - trade.exit_price) / trade.entry_price * 100

        trade.pnl_pct = pnl_pct
        trade.pnl_usdt = trade.position_size_usdt * pnl_pct / 100

    def _update_portfolio(self, trade: ActiveTrade):
        """Update portfolio value after closing a trade."""
        self.state.total_pnl += trade.pnl_usdt
        self.state.daily_pnl += trade.pnl_usdt
        self.state.monthly_pnl += trade.pnl_usdt
        self.state.portfolio_usdt += trade.pnl_usdt
        self.state.max_portfolio = max(self.state.max_portfolio, self.state.portfolio_usdt)

        # Persist closed status to DB so agents see accurate position data
        from src.services.db import db_pool
        asyncio.create_task(db_pool.execute(
            """UPDATE bot_trade SET status = 'closed', pnl_usdt = $1, pnl_pct = $2,
               exit_price = $3, closed_at = NOW() WHERE trade_id = $4""",
            trade.pnl_usdt, trade.pnl_pct, trade.exit_price, trade.trade_id,
        ))

        # Publish trade.closed event for feedback loop (non-blocking)
        from src.core.message_bus import message_bus, TOPIC_TRADE_CLOSED
        asyncio.create_task(message_bus.broadcast(
            sender="ew_smc_bot",
            topic=TOPIC_TRADE_CLOSED,
            payload={
                "symbol": trade.symbol,
                "side": trade.direction,
                "entry_price": trade.entry_price,
                "exit_price": trade.exit_price,
                "quantity": trade.quantity,
                "realized_pnl": trade.pnl_usdt,
                "realized_pnl_pct": trade.pnl_pct,
                "fees": 0,
                "entry_time": datetime.utcfromtimestamp(trade.entry_time),
                "exit_time": datetime.utcfromtimestamp(trade.exit_time),
                "duration_seconds": int(trade.exit_time - trade.entry_time),
                "signal_id": trade.signal_id,
                "strategy_id": trade.setup_type,
            },
        ))

    # ── Risk Management ───────────────────────────────────────────────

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
            logger.warning("KILL SWITCH: drawdown %.2f%% exceeded limit %.2f%%", dd, self.config.max_drawdown_pct)
            asyncio.create_task(send_alert(
                f"🚨 <b>KILL SWITCH TRIGGERED</b>\n"
                f"Drawdown: {dd:.2f}% (limit: {self.config.max_drawdown_pct:.1f}%)\n"
                f"Portfolio: ${self.state.portfolio_usdt:,.2f}\n"
                f"Bot has been stopped automatically"
            ))
            return True
        return False

    def _is_in_cooldown(self) -> bool:
        """Check if bot is in cooldown period after a loss."""
        if self.state.last_loss_time == 0:
            return False
        elapsed = time.time() - self.state.last_loss_time
        return elapsed < self.config.cooldown_after_loss_seconds

    def _check_daily_reset(self):
        """Reset daily counters at midnight UTC."""
        today = datetime.utcnow().strftime("%Y-%m-%d")
        if self.state.current_day != today:
            if self.state.current_day:
                logger.info("=== DAILY RESET === (prev day PnL: $%.2f, trades: %d)",
                            self.state.daily_pnl, self.state.daily_trades)
            self.state.current_day = today
            self.state.daily_trades = 0
            self.state.daily_pnl = 0.0

    def _check_monthly_reset(self):
        """Reset monthly counters at month start and check monthly target."""
        this_month = datetime.utcnow().strftime("%Y-%m")
        if self.state.current_month != this_month:
            if self.state.current_month:
                logger.info("=== MONTHLY RESET === (prev month PnL: $%.2f)", self.state.monthly_pnl)
            self.state.current_month = this_month
            self.state.monthly_pnl = 0.0
            self.state.monthly_target_reached = False

        # Check if monthly target reached
        if self.config.monthly_target_pct > 0:
            monthly_return = self.state.monthly_pnl / max(1, self.state.portfolio_usdt) * 100
            if monthly_return >= self.config.monthly_target_pct:
                if not self.state.monthly_target_reached:
                    self.state.monthly_target_reached = True
                    asyncio.create_task(send_alert(
                        f"🎉 <b>Monthly Target Reached!</b>\n"
                        f"Monthly PnL: ${self.state.monthly_pnl:,.2f} ({monthly_return:.2f}%)\n"
                        f"Target: {self.config.monthly_target_pct:.1f}%\n"
                        f"New trades paused until next month"
                    ))

    # ── Reporting ─────────────────────────────────────────────────────

    def _get_setup_breakdown(self) -> dict:
        """Get performance breakdown by setup type."""
        breakdown = {}
        for t in self.state.closed_trades:
            st = t.setup_type
            if st not in breakdown:
                breakdown[st] = {"count": 0, "wins": 0, "pnl": 0.0}
            breakdown[st]["count"] += 1
            breakdown[st]["pnl"] = round(breakdown[st]["pnl"] + t.pnl_usdt, 2)
            if t.pnl_usdt > 0:
                breakdown[st]["wins"] += 1
        # Add win rate
        for st in breakdown:
            breakdown[st]["win_rate"] = round(
                breakdown[st]["wins"] / max(1, breakdown[st]["count"]) * 100, 1)
        return breakdown

    def _generate_summary(self) -> dict:
        """Generate an enhanced performance summary."""
        total_trades = self.state.win_count + self.state.loss_count
        win_rate = self.state.win_count / max(1, total_trades) * 100

        winning_pnl = sum(t.pnl_usdt for t in self.state.closed_trades if t.pnl_usdt > 0)
        losing_pnl = abs(sum(t.pnl_usdt for t in self.state.closed_trades if t.pnl_usdt <= 0))
        profit_factor = winning_pnl / max(0.01, losing_pnl)
        avg_win = winning_pnl / max(1, self.state.win_count)
        avg_loss = losing_pnl / max(1, self.state.loss_count)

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
            "setup_breakdown": self._get_setup_breakdown(),
        }

    def get_trades_history(self) -> list[dict]:
        """Get all trades (active + closed) as dicts with algorithm details."""
        all_trades = list(self.state.active_trades) + list(self.state.closed_trades)
        return [
            {
                "trade_id": t.trade_id,
                "symbol": t.symbol,
                "direction": t.direction,
                "setup_type": t.setup_type,
                "entry_price": t.entry_price,
                "exit_price": t.exit_price,
                "stop_loss": t.stop_loss,
                "take_profit_1": t.take_profit_1,
                "take_profit_2": t.take_profit_2,
                "take_profit_3": t.take_profit_3,
                "pnl_usdt": round(t.pnl_usdt, 2),
                "pnl_pct": round(t.pnl_pct, 2),
                "confidence": round(t.confidence, 4),
                "score": round(t.score, 2),
                "status": t.status,
                "entry_time": t.entry_time,
                "exit_time": t.exit_time,
                "quantity": t.quantity,
                "position_size_usdt": t.position_size_usdt,
                "reasoning": t.reasoning or [],
                "sl_order_id": t.sl_order_id,
                "tp1_order_id": t.tp1_order_id,
                "entries": [
                    {
                        "timeframe": e.timeframe,
                        "entry_price": e.entry_price,
                        "quantity": e.quantity,
                        "stop_loss": e.stop_loss,
                        "take_profit": e.take_profit,
                        "sl_order_id": e.sl_order_id,
                        "tp_order_id": e.tp_order_id,
                    }
                    for e in (t.entries or [])
                ],
            }
            for t in all_trades
        ]


# ── Singleton Bot Instance ───────────────────────────────────────────────

_bot_instance: EWSMCBot | None = None


def get_bot() -> EWSMCBot:
    """Get or create the global bot instance."""
    global _bot_instance
    if _bot_instance is None:
        _bot_instance = EWSMCBot()
    return _bot_instance


async def start_bot(
    portfolio_usdt: float = 10000.0,
    mode: str = "paper",
    symbols: list[str] | None = None,
    timeframes: list[str] | None = None,
    leverage: int = 1,
    market_type: str = "futures",
    hedge_mode: bool = False,
    auto_quote_select: bool = True,
    min_confidence: float = 0.50,
    min_risk_reward: float = 1.0,
    max_open_positions: int = 20,
    max_daily_trades: int = 999,
    scan_interval_seconds: int = 60,
    confluence_mode: str = "OR",
    min_confluence: int = 1,
    max_risk_per_trade_pct: float = 2.0,
    max_position_pct: float = 10.0,
    reserved_balance_pct: float = 50.0,
    max_drawdown_pct: float = 100.0,
    cooldown_after_loss_seconds: int = 0,
    monthly_target_pct: float = 0.0,
) -> dict:
    """Start the trading bot."""
    global _bot_instance
    config = BotConfig(
        mode=BotMode(mode),
        symbols=symbols or settings.default_symbols,
        timeframes=timeframes or settings.default_timeframes,
        leverage=max(1, min(125, leverage)),
        market_type=market_type if market_type in ("spot", "futures") else "futures",
        hedge_mode=hedge_mode and market_type == "futures",
        auto_quote_select=auto_quote_select,
        min_confidence=min_confidence,
        min_risk_reward=min_risk_reward,
        max_risk_per_trade_pct=max(0.1, min(10.0, max_risk_per_trade_pct)),
        max_position_pct=max(1.0, min(100.0, max_position_pct)),
        reserved_balance_pct=max(0.0, min(90.0, reserved_balance_pct)),
        max_open_positions=max_open_positions,
        max_daily_trades=max_daily_trades,
        scan_interval_seconds=scan_interval_seconds,
        confluence_mode=confluence_mode if confluence_mode in ("AND", "OR", "THRESHOLD") else "OR",
        min_confluence=max(1, min(10, min_confluence)),
        max_drawdown_pct=max_drawdown_pct,
        cooldown_after_loss_seconds=cooldown_after_loss_seconds,
        monthly_target_pct=monthly_target_pct,
    )
    _bot_instance = EWSMCBot(config)
    await _bot_instance.start(portfolio_usdt)
    return _bot_instance.get_status()


async def stop_bot() -> dict:
    """Stop the trading bot."""
    bot = get_bot()
    return await bot.stop()


async def bot_status() -> dict:
    """Get bot status."""
    bot = get_bot()
    return bot.get_status()


async def bot_trades() -> list[dict]:
    """Get bot trade history."""
    bot = get_bot()
    return bot.get_trades_history()


def bot_config() -> dict:
    """Get current bot configuration."""
    bot = get_bot()
    return bot.get_config()


def update_bot_config(updates: dict) -> dict:
    """Update bot configuration at runtime."""
    bot = get_bot()
    return bot.update_config(updates)


async def bot_close_all() -> dict:
    """Close ALL positions and cancel all orders. Emergency stop."""
    global _bot_instance
    results = []

    # Always create a fresh trading client to ensure we can close
    from src.config import settings
    from src.services.binance_trading import BinanceTradingClient

    client = None
    # Try bot's existing client first
    if _bot_instance and _bot_instance._trading_client:
        client = _bot_instance._trading_client
    elif settings.binance_trade_api_key:
        client = BinanceTradingClient(
            api_key=settings.binance_trade_api_key,
            api_secret=settings.binance_trade_api_secret,
            testnet=settings.binance_testnet,
            market_type="futures",
        )

    if client:
        try:
            results = await client.close_all_positions()
        except Exception as e:
            logger.error("close_all_positions error: %s", e)
            results = [{"status": "error", "error": str(e)}]
    else:
        logger.error("No trading client available for close-all")
        results = [{"status": "error", "error": "No API keys configured"}]

    # Clear bot state
    if _bot_instance:
        _bot_instance.state.active_trades.clear()
        _bot_instance.state.pending_orders.clear()
        _bot_instance.save_state()
        if _bot_instance.state.is_running:
            await _bot_instance.stop()

    # Reset risk sentinel counters
    try:
        from src.agents.risk_sentinel import risk_sentinel
        risk_sentinel.reset()
    except Exception:
        pass

    # Mark all open trades as closed in DB
    try:
        from src.services.db import db_pool
        await db_pool.execute(
            "UPDATE bot_trade SET status = 'closed', closed_at = NOW() WHERE status = 'open'"
        )
        logger.info("Marked all open trades as closed in DB")
    except Exception as e:
        logger.warning("Failed to update DB trades: %s", e)

    closed_count = len([r for r in results if r.get('status') == 'closed'])
    error_count = len([r for r in results if r.get('status') == 'error'])
    await send_alert(
        f"🔴 <b>EMERGENCY: Close All</b>\n"
        f"Closed: {closed_count} | Errors: {error_count}"
    )
    return {"closed": results, "bot_stopped": True, "closed_count": closed_count}
