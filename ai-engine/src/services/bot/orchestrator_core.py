"""BotOrchestrator — core class composing all mixin modules.

Inherits from:
- LifecycleMixin  (lifecycle.py)
- PositionMgmtMixin (position_mgmt.py)
- HedgeCoordMixin (hedge_coord.py)
- UtilsMixin (utils.py)

This file contains:
- BotOrchestrator.__init__
- State persistence (save_state / load_state)
- DB helpers (_save_trade_to_db / _load_trades_from_db)
- Exchange order helpers (_count_exchange_protection_orders / _cleanup_excess_orders)
- Config / status methods (get_config / update_config / get_status)
- Core orchestration (_execute_approved_signals / _sync_binance_positions / _reset_all_orders)
- Trade execution (_execute_trade / _add_to_position / _scan_for_setups)
- Order placement (_replace_orders_for_trade / _place_sl_tp_order / _reanalyze_position)
- WebSocket callbacks (_on_ws_order_update / _on_ws_position_update)
- Manual trade API (manual_open_trade / close_trade / close_partial)
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import time
from datetime import datetime

import httpx

from src.config import settings
from src.indicators.elliott_smc_setup import scan_elliott_smc_setups, estimate_monthly_return
from src.services.binance_ws import get_recent_candles, get_current_price, get_24h_volume
from src.services.funding_rate import get_funding_rate
from src.services.setup_manager import save_setup, get_active_bots
from src.services.telegram_notifier import send_alert

from src.services.bot.state import (
    BotMode, BotConfig, DEFAULT_CONFIG,
    TradeEntry, ActiveTrade, PendingOrder, BotState,
    STATE_FILE,
)
from src.services.bot.notifier import (
    notify_new_trade, notify_manual_trade, notify_close,
    notify_partial_close, notify_adopted, notify_sl_tp_placed,
    notify_trailing, notify_orders_reset,
)
from src.services.bot.order_placer import OrderPlacer, classify_orders
from src.services.bot.executor import TradeExecutor
from src.services.bot.scanner import SetupScanner
from src.services.order_seal import OrderSealGuard, OrderSealService
from src.services.order_gateway import OrderGateway
from src.services.reconciliation import ReconciliationService

from src.core.message_bus import (
    message_bus, TOPIC_POSITION_OPENED, TOPIC_POSITION_CLOSED,
    TOPIC_EW_WAVE_CONTEXT,
)
from src.services.shared_wallet import shared_wallet
from src.core.portfolio_risk import PortfolioRiskManager

from src.services.bot.lifecycle import LifecycleMixin
from src.services.bot.position_mgmt import PositionMgmtMixin
from src.services.bot.hedge_coord import HedgeCoordMixin
from src.services.bot.utils import UtilsMixin

logger = logging.getLogger(__name__)


class BotOrchestrator(LifecycleMixin, PositionMgmtMixin, HedgeCoordMixin, UtilsMixin):
    """Elliott Wave + SMC algorithmic trading bot (formerly EWSMCBot)."""

    def __init__(self, config: BotConfig | None = None):
        self.config = config or DEFAULT_CONFIG
        self.state = BotState()
        self._trade_counter = 0
        self._task: asyncio.Task | None = None
        self._trading_client = None
        self._wallet_cache: dict | None = None
        self._wallet_error: str | None = None
        self._shared_wallet = shared_wallet
        self._risk_manager = PortfolioRiskManager(total_balance=0)
        self._last_funding_rate: dict | None = None
        self._funding_rates: dict[str, dict] = {}
        self._wallet_last_fetch: float = 0

        self._top_volume_coins: list[str] = []
        self._top_volume_last_fetch: float = 0
        self._top_volume_count: int = 10

        from src.agents.hedge_agent import HedgeAgent
        self._hedge_agent = HedgeAgent()
        self._symbol_locks: dict[str, asyncio.Lock] = {}
        self._last_hedge_time: dict[str, float] = {}
        self._wave_contexts: dict = {}  # symbol -> wave context for hedge analysis
        self._user_stream = None
        self._last_order_replace: dict[str, float] = {}  # cooldown tracker per symbol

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
                logger.warning(
                    "Live mode requested but no trading API keys configured — "
                    "falling back to paper"
                )
                self.config.mode = BotMode.PAPER

        # OrderGateway — the SINGLE entry point for ALL order placement
        self._order_gateway = OrderGateway(self._trading_client) if self._trading_client else None

        self._order_placer = OrderPlacer(self._trading_client, gateway=self._order_gateway) if self._trading_client else None

        # UNIFIED symbol locks — shared between orchestrator, order_placer, reconciliation
        # This prevents race conditions where multiple loops cancel/place orders simultaneously
        if self._order_placer is not None:
            self._order_placer._symbol_locks = self._symbol_locks  # share same dict

        # Order Seal system
        from src.services.db import db_pool
        self._seal_guard = OrderSealGuard(db_pool)
        self._seal_service = OrderSealService(db_pool, message_bus)
        if self._order_placer is not None:
            self._order_placer._seal_guard = self._seal_guard

        # Reconciliation Service
        self._reconciliation_service = ReconciliationService(
            db=db_pool,
            client=self._trading_client,
            order_placer=self._order_placer,
            seal_service=self._seal_service,
            message_bus=message_bus,
            gateway=self._order_gateway,
        )
        if self._order_placer is not None:
            self._order_placer._reconciliation = self._reconciliation_service

    # ── Gateway-Aware Order Helpers ─────────────────────────────────────

    async def _gateway_entry_order(
        self, symbol: str, side: str, quantity: float,
        position_side: str | None = None, *, caller: str = "orchestrator",
    ) -> dict:
        """Place entry order via OrderGateway (or direct client as fallback)."""
        if self._order_gateway:
            result = await self._order_gateway.place_entry_order(
                symbol=symbol, side=side, quantity=quantity,
                position_side=position_side, caller=caller,
            )
            if result.get("rejected"):
                logger.warning("GATEWAY: Entry rejected %s %s — %s", symbol, side, result["reason"])
            return result
        return await self._trading_client.create_market_order(
            symbol=symbol, side=side, quantity=quantity, position_side=position_side,
        )

    async def _gateway_close_position(
        self, symbol: str, side: str, quantity: float,
        position_side: str | None = None, *, caller: str = "orchestrator",
    ) -> dict:
        """Close position via OrderGateway (or direct client as fallback)."""
        if self._order_gateway:
            return await self._order_gateway.close_position(
                symbol=symbol, side=side, quantity=quantity,
                position_side=position_side, caller=caller,
            )
        return await self._trading_client.create_market_order(
            symbol=symbol, side=side, quantity=quantity, position_side=position_side,
        )

    # ── Exchange Order Helpers ──────────────────────────────────────────

    async def _count_exchange_protection_orders(
        self, symbol: str, position_side: str | None = None,
    ) -> tuple[list[dict], list[dict]]:
        """Delegate to OrderPlacer. Kept for backward compat."""
        if self._order_placer:
            return await self._order_placer.count_exchange_protection_orders(
                symbol, position_side, self.config.hedge_mode,
            )
        return [], []

    async def _cleanup_excess_orders(
        self, symbol: str, position_side: str | None,
        sl_orders: list[dict], tp_orders: list[dict],
        expected_tp_count: int = 2,
    ):
        """Delegate to OrderPlacer. Kept for backward compat."""
        if self._order_placer:
            return await self._order_placer.cleanup_excess_orders(
                symbol, position_side, sl_orders, tp_orders, expected_tp_count,
            )
        return sl_orders, tp_orders

    # ── DB Persistence ──────────────────────────────────────────────────

    async def _save_trade_to_db(self, trade: ActiveTrade):
        """Persist trade to PostgreSQL."""
        from src.services.db import db_pool
        entries_json = json.dumps([
            {
                "timeframe": e.timeframe, "entry_price": e.entry_price,
                "quantity": e.quantity, "stop_loss": e.stop_loss,
                "take_profit": e.take_profit,
                "sl_order_id": e.sl_order_id, "tp_order_id": e.tp_order_id,
            }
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
            "SELECT * FROM bot_trade WHERE status IN ('open', 'tp1_hit', 'tp2_hit') "
            "ORDER BY created_at"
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
                entry_time=(
                    r.get("created_at", datetime.utcnow()).timestamp()
                    if r.get("created_at") else 0
                ),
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

    # ── State Persistence ───────────────────────────────────────────────

    async def _write_state_file(self, state_data: dict):
        """Write state dict to disk using aiofiles (non-blocking), sync fallback if unavailable."""
        try:
            content = json.dumps(state_data, indent=2)
            try:
                import aiofiles
                async with aiofiles.open(STATE_FILE, "w") as f:
                    await f.write(content)
            except ImportError:
                # aiofiles not installed — fallback to sync write
                with open(STATE_FILE, "w") as f:
                    f.write(content)
            logger.debug("State saved to %s", STATE_FILE)
        except (OSError, IOError) as e:
            logger.error("Failed to save state (IO error): %s", e)
        except (TypeError, ValueError) as e:
            logger.error("Failed to save state (serialization error): %s", e)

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
                "last_hedge_time": dict(self._last_hedge_time),
                "saved_at": datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S"),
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
                },
            }
            try:
                loop = asyncio.get_running_loop()
                self._state_save_task = loop.create_task(self._write_state_file(state_data))
            except RuntimeError:
                # No running event loop (e.g. called from sync test context) — use sync fallback
                with open(STATE_FILE, "w") as f:
                    json.dump(state_data, f, indent=2)
                logger.debug("State saved to %s (sync fallback)", STATE_FILE)
        except (TypeError, ValueError) as e:
            logger.error("Failed to save state (serialization error): %s", e)

    def _read_state_file_sync(self) -> dict | None:
        """Read state file synchronously (used as executor target)."""
        if not os.path.exists(STATE_FILE):
            return None
        with open(STATE_FILE, "r") as f:
            return json.load(f)

    def load_state(self) -> bool:
        """Load bot state from JSON after restart."""
        try:
            data = self._read_state_file_sync()
            if data is None:
                return False

            self.state.portfolio_usdt = data.get(
                "portfolio_usdt",
                self.config.initial_portfolio if hasattr(self.config, "initial_portfolio") else 10000,
            )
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
            self._last_hedge_time = data.get("last_hedge_time", {})

            for td in data.get("active_trades", []):
                try:
                    trade = ActiveTrade(
                        trade_id=td["trade_id"], symbol=td["symbol"],
                        direction=td["direction"], entry_price=td["entry_price"],
                        stop_loss=td["stop_loss"],
                        take_profit_1=td["take_profit_1"],
                        take_profit_2=td.get("take_profit_2", 0),
                        take_profit_3=td.get("take_profit_3", 0),
                        position_size_usdt=td.get("position_size_usdt", 0),
                        setup_type=td.get("setup_type", ""),
                        confidence=td.get("confidence", 0.5),
                        score=td.get("score", 0),
                        entry_time=td.get("entry_time", time.time()),
                        status=td.get("status", "open"),
                        order_id=td.get("order_id", 0),
                        sl_order_id=td.get("sl_order_id", 0),
                        tp1_order_id=td.get("tp1_order_id", 0),
                        tp2_order_id=td.get("tp2_order_id", 0),
                        tp3_order_id=td.get("tp3_order_id", 0),
                        quantity=td.get("quantity", 0),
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
                except (KeyError, TypeError, ValueError) as e:
                    logger.warning("Skipping malformed trade in state file: %s", e)

            for pd in data.get("pending_orders", []):
                try:
                    pending = PendingOrder(
                        order_id=pd["order_id"], symbol=pd["symbol"],
                        direction=pd["direction"], entry_price=pd["entry_price"],
                        stop_loss=pd.get("stop_loss", 0),
                        take_profit_1=pd.get("take_profit_1", 0),
                        take_profit_2=pd.get("take_profit_2", 0),
                        take_profit_3=pd.get("take_profit_3", 0),
                        position_size_usdt=pd.get("position_size_usdt", 0),
                        quantity=pd.get("quantity", 0),
                        setup_type=pd.get("setup_type", ""),
                        confidence=pd.get("confidence", 0.5),
                        score=pd.get("score", 0),
                        timeframe=pd.get("timeframe", "1h"),
                        created_at=pd.get("created_at", time.time()),
                        position_side=pd.get("position_side", ""),
                    )
                    self.state.pending_orders.append(pending)
                except (KeyError, TypeError, ValueError) as e:
                    logger.warning("Skipping malformed pending order: %s", e)

            logger.info(
                "State loaded: portfolio=$%.2f, active=%d, pending=%d",
                self.state.portfolio_usdt,
                len(self.state.active_trades),
                len(self.state.pending_orders),
            )
            return True

        except (OSError, IOError) as e:
            logger.error("Failed to load state (IO error): %s", e)
            return False
        except (json.JSONDecodeError, KeyError, TypeError, ValueError) as e:
            logger.error("Failed to parse state file: %s", e)
            return False

    # ── Config & Status ─────────────────────────────────────────────────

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
        """Update bot configuration at runtime (hot-reload)."""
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

        # Hard caps: enforce trading safety invariants regardless of input
        HARD_CAPS: dict[str, tuple[float, float]] = {
            "max_risk_per_trade_pct": (0.1, 2.0),
            "max_position_pct": (1.0, 25.0),
            "max_daily_trades": (1, 10),
            "leverage": (1, 125),
            "reserved_balance_pct": (0.0, 90.0),
            "max_drawdown_pct": (5.0, 100.0),
            "max_hedge_positions": (1, 10),
            "hedge_sl_pct": (0.1, 10.0),
            "hedge_tp_pct": (0.1, 20.0),
            "hedge_cooldown_seconds": (60, 3600),
        }

        changed = []
        for key, value in updates.items():
            if key not in ALLOWED_FIELDS:
                continue

            # Apply hard caps for numeric safety parameters
            if key in HARD_CAPS and isinstance(value, (int, float)):
                min_val, max_val = HARD_CAPS[key]
                clamped = max(min_val, min(max_val, float(value)))
                if isinstance(getattr(self.config, key, None), int):
                    clamped = int(clamped)
                if clamped != value:
                    logger.warning(
                        "Config hard cap applied: %s requested=%s clamped=%s (range %.1f-%.1f)",
                        key, value, clamped, min_val, max_val,
                    )
                value = clamped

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
            "total_pnl_pct": round(
                self.state.total_pnl / max(1, self.state.initial_portfolio) * 100, 2
            ),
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
            "kill_switch_reason": self.state.kill_switch_reason,
            "kill_switch_activated_at": self.state.kill_switch_activated_at,
            "current_drawdown_pct": round(self._current_drawdown_pct(), 2),
            "symbols": self.config.symbols,
            "timeframes": self.config.timeframes,
            "setup_breakdown": self._get_setup_breakdown(),
            "is_testnet": settings.binance_testnet if self.config.mode == BotMode.LIVE else False,
            "has_api_keys": bool(settings.binance_trade_api_key),
            "telegram_connected": bool(settings.telegram_bot_token and settings.telegram_chat_id),
            "config": self.get_config(),
            "wallet": self._wallet_cache,
            "wallet_error": getattr(self, "_wallet_error", None),
            "funding_rate": self._last_funding_rate,
            "funding_rates": self._funding_rates,
            "pending_orders": [
                {
                    "order_id": p.order_id, "symbol": p.symbol,
                    "direction": p.direction, "entry_price": p.entry_price,
                    "stop_loss": p.stop_loss, "take_profit_1": p.take_profit_1,
                    "setup_type": p.setup_type, "confidence": p.confidence,
                    "score": p.score, "timeframe": p.timeframe,
                    "created_at": p.created_at, "position_size_usdt": p.position_size_usdt,
                }
                for p in self.state.pending_orders
            ],
            "pending_count": len(self.state.pending_orders),
            "hedge": self._hedge_agent.get_status() if hasattr(self, "_hedge_agent") else {},
        }

    # ── Orchestrator Signal Integration ─────────────────────────────────

    async def _execute_approved_signals(self) -> int:
        """Fetch approved signals from orchestrator and execute them as trades."""
        try:
            from src.services.db import db_pool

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
            if self._wallet_cache and self._wallet_cache.get("positions"):
                for wp in self._wallet_cache["positions"]:
                    active_symbols.add(wp.get("symbol", ""))

            # Fetch actual Binance positions to prevent orphaned orders
            binance_position_symbols: set[str] = set()
            if self._trading_client:
                try:
                    live_positions = await self._trading_client.get_positions()
                    for p in live_positions:
                        if abs(float(p.get("positionAmt", p.get("position_amt", 0)))) > 0:
                            binance_position_symbols.add(p.get("symbol", ""))
                except Exception as e:
                    logger.warning("_execute_approved_signals: Binance position fetch failed: %s", e)

            for row in rows:
                symbol = row["symbol"]
                direction = row["direction"]
                signal_id = row["id"]

                # Mark signal as 'executing' IMMEDIATELY to prevent duplicate pickup
                try:
                    await db_pool.execute(
                        "UPDATE ualgo_signal SET status = 'executing' WHERE id = $1 AND status = 'approved'",
                        signal_id,
                    )
                except Exception as e:
                    logger.warning("Failed to mark signal %d as executing: %s", signal_id, e)

                if symbol in pending_symbols:
                    continue

                # Seal guard: skip if symbol already has sealed position
                if self._seal_guard:
                    position_side = "LONG" if direction in ("BUY", "LONG") else "SHORT"
                    if not await self._seal_guard.can_place_orders(symbol, position_side):
                        logger.info("[orchestrator] SEALED: %s/%s — skipping signal %d", symbol, position_side, row["id"])
                        await db_pool.execute(
                            "UPDATE ualgo_signal SET status = 'rejected', processed_at = NOW() WHERE id = $1",
                            row["id"],
                        )
                        continue

                # Binance position check: skip if already has open position
                if symbol in binance_position_symbols:
                    logger.info("[orchestrator] SKIP signal %d: %s already has open position on Binance", row["id"], symbol)
                    await db_pool.execute(
                        "UPDATE ualgo_signal SET status = 'rejected', processed_at = NOW() WHERE id = $1",
                        row["id"],
                    )
                    continue

                if self._wallet_cache and self._wallet_cache.get("total_wallet_balance", 0) > 0:
                    avail = self._wallet_cache.get("available_balance", 0)
                    total = self._wallet_cache.get("total_wallet_balance", 1)
                    if avail < total * 0.50:
                        logger.info(
                            "Available balance %.0f%% < 50%% — pausing new positions",
                            avail / total * 100,
                        )
                        break
                if self.state.daily_trades >= self.config.max_daily_trades:
                    break

                entry_price = float(row["entry_price"]) if row.get("entry_price") else None
                stop_loss = float(row["stop_loss"]) if row.get("stop_loss") else None
                take_profit = float(row["take_profit"]) if row.get("take_profit") else None
                confidence = float(row["confidence"]) if row.get("confidence") else 0
                risk_reward = float(row["risk_reward"]) if row.get("risk_reward") is not None else 0

                if not entry_price or not stop_loss or not take_profit:
                    logger.warning(
                        "[orchestrator] Signal %d missing entry/sl/tp — skipping", row["id"]
                    )
                    # Revert to approved so it can be retried (data might be filled later)
                    try:
                        await db_pool.execute(
                            "UPDATE ualgo_signal SET status = 'approved' WHERE id = $1 AND status = 'executing'",
                            signal_id,
                        )
                    except Exception:
                        pass
                    continue

                if confidence < self.config.min_confidence:
                    try:
                        await db_pool.execute(
                            "UPDATE ualgo_signal SET status = 'approved' WHERE id = $1 AND status = 'executing'",
                            signal_id,
                        )
                    except Exception:
                        pass
                    continue
                if risk_reward and risk_reward > 0 and risk_reward < self.config.min_risk_reward:
                    try:
                        await db_pool.execute(
                            "UPDATE ualgo_signal SET status = 'approved' WHERE id = $1 AND status = 'executing'",
                            signal_id,
                        )
                    except Exception:
                        pass
                    continue

                if direction in ("BUY", "LONG"):
                    direction = "LONG"
                elif direction in ("SELL", "SHORT"):
                    direction = "SHORT"
                else:
                    try:
                        await db_pool.execute(
                            "UPDATE ualgo_signal SET status = 'rejected' WHERE id = $1 AND status = 'executing'",
                            signal_id,
                        )
                    except Exception:
                        pass
                    continue

                sl_distance = abs(entry_price - stop_loss)
                tp1 = take_profit
                tp2 = entry_price + (2.0 * sl_distance if direction == "LONG" else -2.0 * sl_distance)
                tp3 = entry_price + (3.0 * sl_distance if direction == "LONG" else -3.0 * sl_distance)

                db_reasoning = row.get("reasoning")
                reasoning_list = []
                setup_type_label = "orchestrator_signal"

                if db_reasoning:
                    if isinstance(db_reasoning, str):
                        try:
                            db_reasoning = json.loads(db_reasoning)
                        except (json.JSONDecodeError, ValueError):
                            db_reasoning = {}

                    if isinstance(db_reasoning, dict):
                        tech = db_reasoning.get("technical", [])
                        if isinstance(tech, list):
                            reasoning_list.extend(tech[:5])
                        for t in tech:
                            if isinstance(t, str):
                                for st in ("wave3_ob_entry", "wave5_reversal", "corrective_fvg", "breaker_wave"):
                                    if st.replace("_", " ").lower() in t.lower() or st in t.lower():
                                        setup_type_label = st
                                        break
                        sentiment = db_reasoning.get("sentiment", {})
                        if isinstance(sentiment, dict):
                            regime = sentiment.get("regime", "")
                            sent_dir = sentiment.get("direction", "")
                            if regime:
                                reasoning_list.append(f"Market regime: {regime}")
                            if sent_dir:
                                reasoning_list.append(f"Sentiment: {sent_dir}")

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

                try:
                    await self._execute_trade(setup, symbol, timeframe)
                    await db_pool.execute(
                        "UPDATE ualgo_signal SET status = 'executed', processed_at = NOW() WHERE id = $1",
                        row["id"],
                    )
                except Exception as e:
                    logger.warning(
                        "[orchestrator] Signal %d execution failed, marking as failed: %s", row["id"], e
                    )
                    try:
                        await db_pool.execute(
                            "UPDATE ualgo_signal SET status = 'failed', processed_at = NOW() WHERE id = $1",
                            row["id"],
                        )
                    except Exception:
                        pass
                    continue

                executed += 1

            return executed

        except (OSError, RuntimeError) as e:
            logger.error("_execute_approved_signals DB error: %s", e)
            return 0

    async def _sync_binance_positions(self, positions: list[dict]):
        """Sync live Binance positions into active_trades state."""
        now = time.time()
        for pos in positions:
            symbol = pos.get("symbol", "")
            pos_amt = abs(float(pos.get("position_amt", 0)))
            if pos_amt == 0 or not symbol:
                continue

            pos_side = pos.get("position_side", pos.get("positionSide", ""))
            direction = "LONG" if float(pos.get("position_amt", 0)) > 0 else "SHORT"
            entry_price = float(pos.get("entry_price", 0))
            if entry_price <= 0:
                continue

            existing = next(
                (t for t in self.state.active_trades
                 if t.symbol == symbol
                 and (not self.config.hedge_mode or t.position_side == pos_side)),
                None,
            )
            if not existing:
                self._trade_counter += 1
                trade = ActiveTrade(
                    trade_id=f"SYNC_{self._trade_counter}_{symbol}_{int(now)}",
                    symbol=symbol, direction=direction,
                    entry_price=entry_price, stop_loss=0,
                    take_profit_1=0, take_profit_2=0, take_profit_3=0,
                    position_size_usdt=entry_price * pos_amt,
                    setup_type="synced", confidence=0.5, score=0,
                    entry_time=now, status="open", quantity=pos_amt,
                    timeframe="1h",
                    position_side=pos_side if self.config.hedge_mode else "",
                )
                self.state.active_trades.append(trade)
                logger.info("[sync] Added %s %s qty=%.6f entry=%.4f",
                            direction, symbol, pos_amt, entry_price)

    async def _reset_all_orders(self):
        """Cancel ALL open orders, then place correct SL/TP for each position."""
        if not self._trading_client:
            return

        try:
            positions = await self._trading_client.get_positions()
            active_symbols = {p["symbol"] for p in (positions or []) if abs(float(p.get("position_amt", 0))) > 0}

            for symbol in active_symbols:
                async with self._get_symbol_lock(symbol):
                    try:
                        await self._trading_client.cancel_all_symbol_orders(symbol)
                        logger.info("[reset_orders] Cancelled all orders for %s", symbol)
                    except (ConnectionError, TimeoutError, OSError, ValueError) as e:
                        logger.warning("[reset_orders] Cancel failed for %s: %s", symbol, e)

            await asyncio.sleep(1)

            now = time.time()
            for trade in self.state.active_trades:
                if trade.status not in ("open", "tp1_hit", "tp2_hit"):
                    continue
                try:
                    info = await self._trading_client.get_exchange_info(trade.symbol)
                    qty = self._trading_client.round_quantity(trade.quantity, info)
                    sl_side = "SELL" if trade.direction == "LONG" else "BUY"
                    pos_side = trade.position_side or None
                    if qty > 0:
                        await self._replace_orders_for_trade(trade, qty, sl_side, pos_side, info, now)
                except (ConnectionError, TimeoutError, OSError, ValueError) as e:
                    logger.error("[reset_orders] Failed to place orders for %s: %s", trade.symbol, e)

            try:
                await notify_orders_reset(len(self.state.active_trades), self.config)
            except (ImportError, OSError, ValueError):
                pass

        except (ConnectionError, TimeoutError, OSError) as e:
            logger.error("_reset_all_orders network error: %s", e)

    # ── Order Placement Helpers ─────────────────────────────────────────

    async def _reanalyze_position(
        self, trade: ActiveTrade, position_qty: float,
        sl_side: str, pos_side: str | None, info: dict, now: float,
    ) -> bool:
        """Re-analyze a position using fresh candle data from its timeframe."""
        tf = trade.timeframe or "1h"
        trade._last_analysis_time = now

        try:
            candles = await get_recent_candles(trade.symbol, tf, limit=200)
            if not candles or len(candles) < 60:
                logger.info("[reanalyze] %s %s: insufficient candles (%d)",
                            trade.symbol, tf, len(candles) if candles else 0)
                return False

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
                    except (ConnectionError, TimeoutError, OSError, ValueError):
                        pass

            setups = scan_elliott_smc_setups(
                candles,
                min_confidence=0.30,
                min_rr=0.5,
                enabled_setups=self.config.enabled_setups,
                enabled_indicators=self.config.enabled_indicators,
                funding_rate=funding_rate_pct,
                confluence_mode=self.config.confluence_mode,
                min_confluence=self.config.min_confluence,
            )

            matching = [s for s in setups if s.get("direction") == trade.direction]
            if not matching:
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

            mark_price = 0
            try:
                mp = await self._trading_client.get_mark_price(trade.symbol)
                if mp > 0:
                    mark_price = mp
            except (ConnectionError, TimeoutError, OSError, ValueError):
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

            sl_changed = abs(new_sl - trade.stop_loss) / max(trade.stop_loss, 0.0001) > 0.001
            tp_changed = abs(new_tp1 - trade.take_profit_1) / max(trade.take_profit_1, 0.0001) > 0.001

            if not sl_changed and not tp_changed:
                logger.debug("[reanalyze] %s %s: SL/TP unchanged", trade.symbol, tf)
                return False

            # Seal guard: block reanalysis price changes on sealed trades
            if hasattr(self, '_seal_guard') and self._seal_guard and trade.trade_id:
                if not await self._seal_guard.can_modify_orders(trade.trade_id):
                    logger.info("[reanalyze] SEALED: %s — blocking SL/TP reanalysis", trade.symbol)
                    return False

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

            await self._replace_orders_for_trade(trade, position_qty, sl_side, pos_side, info, now, force=True)

            try:
                _mark_for_pnl = mark_price if mark_price > 0 else trade.entry_price
                if trade.direction == "LONG":
                    _cur_pnl_pct = (_mark_for_pnl - trade.entry_price) / max(0.0001, trade.entry_price) * 100
                else:
                    _cur_pnl_pct = (trade.entry_price - _mark_for_pnl) / max(0.0001, trade.entry_price) * 100
                _cur_pnl_usdt = trade.position_size_usdt * _cur_pnl_pct / 100
                await send_alert(
                    f"🔄 <b>RE-ANALYZED {trade.symbol} ({tf})</b>\n"
                    f"SL: <code>${old_sl:,.4f}</code> → <code>${new_sl:,.4f}</code>\n"
                    f"TP1: <code>${old_tp1:,.4f}</code> → <code>${new_tp1:,.4f}</code>\n"
                    f"Current P&amp;L: <code>{_cur_pnl_pct:+.2f}% (${_cur_pnl_usdt:+,.2f})</code>"
                )
            except (OSError, ValueError):
                pass
            return True

        except (ConnectionError, TimeoutError, OSError) as e:
            logger.error("[reanalyze] Network error %s %s: %s", trade.symbol, tf, e)
            return False
        except (ValueError, KeyError) as e:
            logger.error("[reanalyze] Data error %s %s: %s", trade.symbol, tf, e)
            return False

    _ORDER_REPLACE_COOLDOWN = 60.0  # seconds

    async def _replace_orders_for_trade(
        self, trade: ActiveTrade, position_qty: float,
        sl_side: str, pos_side: str | None, info: dict, now: float,
        force: bool = False,
    ):
        """Cancel all orders for a symbol/positionSide, then place correct SL/TP.

        Args:
            force: Bypass cooldown for critical paths (partial close, no-orders recovery).
        """
        # Fast in-memory guard: skip if already placed and sealed (avoids DB query)
        if getattr(trade, '_orders_placed_once', False) and getattr(trade, '_sealed', False):
            logger.debug("IMMUTABLE: %s — orders placed and sealed, skipping", trade.symbol)
            return

        # Seal guard: sealed trades cannot have orders replaced
        if hasattr(self, '_seal_guard') and self._seal_guard:
            trade_id = trade.trade_id or str(getattr(trade, 'id', ''))
            if trade_id and not await self._seal_guard.can_modify_orders(trade_id):
                logger.info("SEALED: %s — blocking order replacement (mixin)", trade.symbol)
                if hasattr(self, '_reconciliation_service') and self._reconciliation_service:
                    await self._reconciliation_service.reconcile_single(trade_id)
                return

        # Cooldown: prevent multiple replacements within 60 seconds
        _cooldown_key = (trade.symbol, getattr(trade, 'position_side', ''))
        _last = self._last_order_replace.get(_cooldown_key, 0.0)
        if not force and time.time() - _last < self._ORDER_REPLACE_COOLDOWN:
            logger.warning(
                "COOLDOWN: %s — skipping order replacement (last=%.0fs ago)",
                trade.symbol, time.time() - _last,
            )
            return
        self._last_order_replace[_cooldown_key] = time.time()

        async with self._get_symbol_lock(trade.symbol):
            min_notional = info.get("min_notional", 5.0)

            for oid in [trade.sl_order_id, trade.tp1_order_id, trade.tp2_order_id, trade.tp3_order_id]:
                if oid and oid > 0:
                    try:
                        await self._trading_client.cancel_order(trade.symbol, oid)
                    except (ConnectionError, TimeoutError, OSError, ValueError):
                        pass

            try:
                if pos_side:
                    await self._trading_client.cancel_orders_for_position_side(trade.symbol, pos_side)
                else:
                    await self._trading_client.cancel_all_symbol_orders(trade.symbol)
            except (ConnectionError, TimeoutError, OSError, ValueError):
                pass

            trade.sl_order_id = 0
            trade.tp1_order_id = 0
            trade.tp2_order_id = 0
            trade.tp3_order_id = 0

            await asyncio.sleep(1)

            try:
                remaining = await self._trading_client.get_all_open_orders(trade.symbol)
                if remaining:
                    logger.warning(
                        "[orders] %s still has %d open orders after cancel — retrying",
                        trade.symbol, len(remaining),
                    )
                    try:
                        await self._trading_client.cancel_all_symbol_orders(trade.symbol)
                    except (ConnectionError, TimeoutError, OSError, ValueError):
                        pass
                    await asyncio.sleep(0.5)
            except (ConnectionError, TimeoutError, OSError, ValueError):
                pass

            if trade.stop_loss > 0 and position_qty > 0:
                sl_price = self._trading_client.round_price(trade.stop_loss, info)
                await self._place_sl_tp_order(
                    trade, "SL", position_qty, sl_price,
                    sl_side, pos_side, info, True, now,
                )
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

            # Auto-seal after first SL/TP placement — prevent reconciler from modifying
            if not getattr(trade, '_sealed', False) and self._seal_service and trade.sl_order_id:
                try:
                    # Compute actual TP quantities matching what was placed on exchange
                    tp_plan = self._build_tp_plan(trade, position_qty, info)
                    actual_tp1_qty = 0.0
                    actual_tp2_qty = 0.0
                    for label, _price, qty in tp_plan:
                        if label == "TP1":
                            actual_tp1_qty = qty
                        elif label == "TP2":
                            actual_tp2_qty = qty

                    # If only TP1 exists (no TP2), tp2 qty should be 0, not position_qty
                    has_tp2 = trade.take_profit_2 and trade.take_profit_2 > 0
                    seal_tp2_qty = actual_tp2_qty if has_tp2 else 0.0

                    await self._seal_service.seal(
                        trade_id=trade.trade_id,
                        symbol=trade.symbol,
                        position_side=trade.position_side or "BOTH",
                        entry_price=trade.entry_price,
                        stop_loss=trade.stop_loss,
                        tp1=trade.take_profit_1,
                        tp2=trade.take_profit_2 or 0.0,
                        sl_order_id=str(trade.sl_order_id),
                        tp1_order_id=str(trade.tp1_order_id),
                        tp2_order_id=str(trade.tp2_order_id) if trade.tp2_order_id else "0",
                        actual_sl_qty=position_qty,
                        actual_tp1_qty=actual_tp1_qty or position_qty,
                        actual_tp2_qty=seal_tp2_qty,
                    )
                    trade._sealed = True
                    logger.info("[orders] %s SEALED — SL/TP locked, no further modifications "
                                "(sl_qty=%.6f tp1_qty=%.6f tp2_qty=%.6f)",
                                trade.symbol, position_qty,
                                actual_tp1_qty or position_qty,
                                seal_tp2_qty)
                except Exception as e:
                    logger.warning("[orders] %s seal failed (orders still placed): %s", trade.symbol, e)

            self.save_state()

    async def _place_sl_tp_order(
        self,
        trade: ActiveTrade,
        label: str,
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
                if self._order_gateway:
                    o = await self._order_gateway.place_sl_order(
                        symbol=trade.symbol, side=side, quantity=qty,
                        stop_price=price, position_side=pos_side,
                        caller="orchestrator_place_sl",
                    )
                    if o.get("rejected"):
                        logger.warning("SL rejected by gateway for %s: %s", trade.symbol, o["reason"])
                        return
                else:
                    o = await self._trading_client.create_stop_loss_order(
                        symbol=trade.symbol, side=side, quantity=qty,
                        stop_price=price, position_side=pos_side,
                    )
                trade.sl_order_id = o.get("algoId", o.get("orderId", 0))
                trade._sl_last_placed = now
            else:
                if self._order_gateway:
                    o = await self._order_gateway.place_tp_order(
                        symbol=trade.symbol, side=side, quantity=qty,
                        stop_price=price, position_side=pos_side,
                        caller="orchestrator_place_tp",
                    )
                    if o.get("rejected"):
                        logger.warning("TP rejected by gateway for %s: %s", trade.symbol, o["reason"])
                        return
                else:
                    o = await self._trading_client.create_take_profit_order(
                        symbol=trade.symbol, side=side, quantity=qty,
                        stop_price=price, position_side=pos_side,
                    )
                oid = o.get("algoId", o.get("orderId", 0))
                if label == "TP2":
                    trade.tp2_order_id = oid
                elif label == "TP3":
                    trade.tp3_order_id = oid
                else:
                    trade.tp1_order_id = oid
                trade._tp_last_placed = now

            cooldown_key = f"_{label.lower().replace(' ', '_')}_last_placed"
            setattr(trade, cooldown_key, now)
            self.save_state()

            oid_display = trade.sl_order_id if is_sl else (
                trade.tp2_order_id if label == "TP2" else
                trade.tp3_order_id if label == "TP3" else
                trade.tp1_order_id
            )
            logger.info("[orders] %s PLACED %s: qty=%.6f price=%.4f id=%s",
                        label, trade.symbol, qty, price, oid_display)

        except Exception as e:
            logger.error("[orders] %s FAILED %s: %s", label, trade.symbol, e)

    # ── WebSocket Callbacks ─────────────────────────────────────────────

    async def _on_ws_order_update(self, symbol: str, order):
        """Handle real-time order update from Binance WebSocket."""
        if order.status not in ("FILLED", "PARTIALLY_FILLED"):
            return

        for trade in list(self.state.active_trades):
            if trade.symbol != symbol:
                continue
            # In hedge mode, skip trades that belong to the opposite positionSide
            if self.config.hedge_mode and trade.position_side:
                order_ps = order.position_side if hasattr(order, "position_side") else ""
                if order_ps and trade.position_side != order_ps:
                    continue
            if trade.status not in ("open", "tp1_hit", "tp2_hit"):
                continue

            if order.order_id == trade.sl_order_id or order.algo_id == trade.sl_order_id:
                logger.info("[WS] SL FILLED %s — closing trade", symbol)
                trade.exit_price = order.price or order.trigger_price or trade.stop_loss
                trade.exit_time = time.time()
                trade.status = "stopped"
                self._calculate_pnl(trade)
                self.state.active_trades.remove(trade)
                self.state.closed_trades.append(trade)
                self._update_portfolio(trade)
                self.save_state()
                for oid in (trade.tp1_order_id, trade.tp2_order_id):
                    if oid and oid > 0:
                        try:
                            await self._trading_client.cancel_order(symbol, oid)
                        except (ConnectionError, TimeoutError, OSError, ValueError):
                            pass
                try:
                    await send_alert(
                        f"\U0001f534 <b>SL HIT {trade.direction} {symbol}</b>\n"
                        f"P&L: <code>${trade.pnl_usdt:+,.2f} ({trade.pnl_pct:+.2f}%)</code>"
                    )
                except (OSError, ValueError):
                    pass
                try:
                    await message_bus.broadcast("ew-smc-bot", TOPIC_POSITION_CLOSED, {
                        "symbol": trade.symbol,
                        "direction": trade.direction,
                        "pnl": trade.pnl_usdt,
                        "exit_reason": "sl_hit",
                        "trade_id": trade.trade_id,
                    })
                except Exception:
                    pass
                break

            if order.order_id == trade.tp1_order_id or order.algo_id == trade.tp1_order_id:
                logger.info("[WS] TP1 FILLED %s — moving SL to breakeven", symbol)

                # Seal guard: verify trailing SL is allowed
                _ws_trail_ok = True
                if hasattr(self, '_seal_guard') and self._seal_guard and trade.trade_id:
                    _ws_trail_ok = await self._seal_guard.allow_trailing_sl(
                        trade.trade_id, "tp1_hit_trail_to_be"
                    )
                if not _ws_trail_ok:
                    logger.warning("[WS] SEALED: %s — TP1 SL trail blocked", symbol)
                    break

                trade.status = "tp1_hit"
                trade.tp1_order_id = 0

                if trade.sl_order_id and trade.sl_order_id > 0:
                    try:
                        await self._trading_client.cancel_order(symbol, trade.sl_order_id)
                    except (ConnectionError, TimeoutError, OSError, ValueError):
                        pass
                    trade.sl_order_id = 0

                try:
                    info = await self._trading_client.get_exchange_info(symbol)
                    be_price = trade.entry_price * (1.001 if trade.direction == "LONG" else 0.999)
                    be_price = self._trading_client.round_price(be_price, info)
                    sl_side = "SELL" if trade.direction == "LONG" else "BUY"
                    pos_side = trade.position_side or None
                    remaining_qty = self._trading_client.round_quantity(trade.quantity, info)
                    await self._place_sl_tp_order(
                        trade, "SL", remaining_qty, be_price,
                        sl_side, pos_side, info, True, time.time(),
                    )
                    trade.stop_loss = be_price
                    self.save_state()
                    if hasattr(self, '_seal_service') and self._seal_service is not None:
                        try:
                            await self._seal_service.mark_tp_filled(
                                trade.trade_id, tp_number=1, remaining_qty=remaining_qty
                            )
                            await self._seal_service.update_sl_after_trail(
                                trade.trade_id,
                                new_sl_order_id=str(trade.sl_order_id),
                                new_sl_price=be_price,
                                new_sl_qty=remaining_qty,
                            )
                        except Exception as _seal_err:
                            logger.warning("[WS] seal update on TP1 failed: %s", _seal_err)
                    await send_alert(
                        f"\U0001f3af <b>TP1 HIT {symbol}</b> — SL → breakeven\n"
                        f"New SL: <code>${be_price:,.4f}</code>"
                    )
                except (ConnectionError, TimeoutError, OSError, ValueError) as e:
                    logger.error("[WS] Failed to move SL to BE for %s: %s", symbol, e)
                break

            if order.order_id == trade.tp2_order_id or order.algo_id == trade.tp2_order_id:
                logger.info("[WS] TP2 FILLED %s — trade fully closed", symbol)
                trade.exit_price = order.price or order.trigger_price or trade.take_profit_2
                trade.exit_time = time.time()
                trade.status = "closed"
                self._calculate_pnl(trade)
                self.state.active_trades.remove(trade)
                self.state.closed_trades.append(trade)
                self._update_portfolio(trade)
                self.save_state()
                if hasattr(self, '_seal_service') and self._seal_service is not None:
                    try:
                        await self._seal_service.mark_tp_filled(
                            trade.trade_id, tp_number=2, remaining_qty=0.0
                        )
                        # Deactivate seal — position is fully closed
                        await self._seal_service.deactivate(trade.trade_id)
                    except Exception as _seal_err:
                        logger.warning("[WS] seal TP2 close update failed: %s", _seal_err)
                if trade.sl_order_id and trade.sl_order_id > 0:
                    try:
                        await self._trading_client.cancel_order(symbol, trade.sl_order_id)
                    except (ConnectionError, TimeoutError, OSError, ValueError):
                        pass
                try:
                    await send_alert(
                        f"\u2705 <b>TP2 HIT {trade.direction} {symbol}</b> — fully closed\n"
                        f"P&L: <code>${trade.pnl_usdt:+,.2f} ({trade.pnl_pct:+.2f}%)</code>"
                    )
                except (OSError, ValueError):
                    pass
                try:
                    await message_bus.broadcast("ew-smc-bot", TOPIC_POSITION_CLOSED, {
                        "symbol": trade.symbol,
                        "direction": trade.direction,
                        "pnl": trade.pnl_usdt,
                        "exit_reason": "tp2_hit",
                        "trade_id": trade.trade_id,
                    })
                except Exception:
                    pass
                break

    async def _on_ws_position_update(self, symbol: str, position):
        """Handle real-time position update from Binance WebSocket."""
        if position is None:
            stale = [
                t for t in list(self.state.active_trades)
                if t.symbol == symbol and t.status == "open"
            ]
            for t in stale:
                t.status = "closed"
                t.exit_time = time.time()
                self.state.active_trades.remove(t)
                self.state.closed_trades.append(t)
                logger.info("[WS] Position closed: %s", symbol)
            if stale:
                self.save_state()
        else:
            for trade in self.state.active_trades:
                if trade.symbol == symbol and trade.status == "open":
                    if abs(trade.quantity - position.quantity) / max(trade.quantity, 0.0001) > 0.01:
                        logger.info("[WS] Qty sync %s: %.6f → %.6f",
                                    symbol, trade.quantity, position.quantity)
                        trade.quantity = position.quantity
                        self.save_state()
                    break

    # ── Trade Execution ─────────────────────────────────────────────────

    async def _scan_for_setups(self):
        """Scan all configured symbol/timeframe pairs for setups."""
        active_position_symbols: set[str] = set()
        for t in self.state.active_trades:
            if t.status in ("open", "tp1_hit", "tp2_hit"):
                active_position_symbols.add(t.symbol)
                for q in ("USDT", "USDC"):
                    if t.symbol.endswith(q):
                        base = t.symbol[:-len(q)]
                        active_position_symbols.add(f"{base}USDT")
                        active_position_symbols.add(f"{base}USDC")
        if self._wallet_cache and self._wallet_cache.get("positions"):
            for wp in self._wallet_cache["positions"]:
                sym = wp.get("symbol", "")
                if sym:
                    active_position_symbols.add(sym)

        scannable = [s for s in self.config.symbols if s not in active_position_symbols]
        logger.info(
            "[scan] Starting scan for %d symbols (%d skipped — active positions), timeframes=%s",
            len(scannable), len(self.config.symbols) - len(scannable), self.config.timeframes,
        )

        for raw_symbol in scannable:
            symbol = await self._resolve_best_pair(raw_symbol)
            if symbol in active_position_symbols:
                continue

            funding_rate_pct = None
            if "funding_rate" in self.config.enabled_indicators:
                try:
                    fr_info = await get_funding_rate(symbol)
                    funding_rate_pct = fr_info["rate_pct"]
                    self._last_funding_rate = fr_info
                    self._funding_rates[symbol] = fr_info
                except (ConnectionError, TimeoutError, OSError, ValueError) as e:
                    logger.warning("Funding rate fetch failed for %s: %s", symbol, e)
                    cached = self._funding_rates.get(symbol)
                    if cached:
                        funding_rate_pct = cached["rate_pct"]

            for timeframe in self.config.timeframes:
                try:
                    base = symbol
                    for q in ("USDT", "USDC"):
                        if symbol.endswith(q):
                            base = symbol[:-len(q)]
                            break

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
                    best = setups[0]

                    # Publish wave context if available + store locally for hedge loop
                    ew_ctx = best.get("wave_context")
                    if ew_ctx and ew_ctx.get("wave_count"):
                        _wc_payload = {
                            "symbol": symbol,
                            "wave_count": ew_ctx["wave_count"],
                            "trend": ew_ctx.get("trend", "neutral"),
                            "confidence": best.get("confidence", 0),
                            "target": best.get("take_profit_1", 0),
                        }
                        self._wave_contexts[symbol] = _wc_payload
                        try:
                            await message_bus.broadcast("ew-smc-bot", TOPIC_EW_WAVE_CONTEXT, _wc_payload)
                        except Exception:
                            pass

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
                        if best["score"] > existing_pending.score + 5:
                            if self._trading_client:
                                try:
                                    await self._trading_client.cancel_order(
                                        existing_pending.symbol, existing_pending.order_id,
                                    )
                                except (ConnectionError, TimeoutError, OSError, ValueError):
                                    pass
                            self.state.pending_orders.remove(existing_pending)
                            logger.info("Replacing pending order: %s score %.1f → %.1f",
                                        symbol, existing_pending.score, best["score"])
                            await self._execute_trade(best, symbol, timeframe)
                    else:
                        await self._execute_trade(best, symbol, timeframe)

                except (ConnectionError, TimeoutError, OSError) as e:
                    logger.error("Scan network error for %s %s: %s", symbol, timeframe, e)
                except (ValueError, KeyError) as e:
                    logger.error("Scan data error for %s %s: %s", symbol, timeframe, e)

    async def _add_to_position(self, trade: ActiveTrade, setup: dict, symbol: str, timeframe: str):
        """Add to an existing position (DCA/pyramid) from a different timeframe signal."""
        if self.config.mode != BotMode.LIVE or not self._trading_client:
            return

        try:
            info = await self._trading_client.get_exchange_info(symbol)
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

            side = "BUY" if trade.direction == "LONG" else "SELL"
            pos_side = trade.position_side or None
            order = await self._gateway_entry_order(
                symbol=symbol, side=side, quantity=add_qty, position_side=pos_side,
                caller="orchestrator_dca",
            )
            if order.get("rejected"):
                logger.warning("DCA rejected: %s", order["reason"])
                return

            order_status = order.get("status", "")
            if order_status not in ("FILLED", "PARTIALLY_FILLED"):
                logger.warning("DCA order not filled for %s: status=%s", symbol, order_status)
                return

            fill_qty = float(order.get("executedQty", add_qty))
            fill_price = float(order.get("avgPrice", entry_price)) or entry_price

            avg_entry = (
                (trade.entry_price * trade.quantity + fill_price * fill_qty)
                / (trade.quantity + fill_qty)
            )
            trade.quantity += fill_qty
            trade.entry_price = avg_entry
            trade.position_size_usdt += position_size_usdt

            new_entry = TradeEntry(
                timeframe=timeframe,
                entry_price=fill_price,
                quantity=fill_qty,
                stop_loss=setup["stop_loss"],
                take_profit=setup["take_profit_1"],
                entry_time=time.time(),
            )
            if trade.entries is None:
                trade.entries = []
            trade.entries.append(new_entry)

            self.save_state()
            logger.info("DCA: added %.6f to %s %s, new qty=%.6f avg=%.4f",
                        fill_qty, trade.direction, symbol, trade.quantity, avg_entry)

            try:
                await send_alert(
                    f"📊 <b>DCA: Added to {trade.direction} {symbol} ({timeframe})</b>\n"
                    f"Added: <code>{fill_qty:.4f}</code> @ <code>${fill_price:,.4f}</code>\n"
                    f"Total qty: <code>{trade.quantity:.4f}</code>\n"
                    f"Avg entry: <code>${avg_entry:,.4f}</code>"
                )
            except (OSError, ValueError):
                pass

        except (ConnectionError, TimeoutError, OSError) as e:
            logger.error("DCA network error %s: %s", symbol, e)
        except (ValueError, KeyError) as e:
            logger.error("DCA data error %s: %s", symbol, e)

    async def _execute_trade(self, setup: dict, symbol: str, timeframe: str):
        """Execute a trade from a validated setup. If position already exists in same direction, add to it (DCA)."""
        if self._trading_client:
            try:
                await self._trading_client.get_exchange_info(symbol)
            except (ConnectionError, TimeoutError, OSError):
                logger.debug("SKIP %s — not available on exchange", symbol)
                return

        if not await self._is_top_volume_coin(symbol):
            logger.info("SKIP %s — not in top 10 volume coins (analysis continues)", symbol)
            return

        existing_trade = next(
            (t for t in self.state.active_trades
             if t.symbol == symbol and t.status in ("open", "tp1_hit", "tp2_hit")),
            None,
        )
        if existing_trade:
            if existing_trade.direction == setup["direction"]:
                existing_tfs = (
                    [e.timeframe for e in existing_trade.entries]
                    if existing_trade.entries else []
                )
                if timeframe in existing_tfs:
                    logger.info("SKIP %s %s — already have entry from this timeframe", symbol, timeframe)
                    return
                logger.info("DCA: adding to %s %s from %s timeframe",
                            symbol, existing_trade.direction, timeframe)
                await self._add_to_position(existing_trade, setup, symbol, timeframe)
                return
            else:
                logger.info("SKIP %s — opposite direction (have %s, signal %s)",
                            symbol, existing_trade.direction, setup["direction"])
                return

        fr_data = self._funding_rates.get(symbol, self._last_funding_rate or {})
        if fr_data and "funding_rate" in self.config.enabled_indicators:
            fr = fr_data.get("rate_pct", 0)
            direction = setup["direction"]
            if direction == "LONG" and fr > 0.03:
                logger.warning("REJECTED %s LONG: funding rate %.4f%% too high (>0.03%%)", symbol, fr)
                return
            elif direction == "SHORT" and fr < -0.01:
                logger.warning("REJECTED %s SHORT: funding rate %.4f%% too negative (<-0.01%%)", symbol, fr)
                return

        # Portfolio risk budget check
        try:
            if self._risk_manager and not self._risk_manager.can_open_position("ew-smc"):
                logger.warning("[%s] Blocked by portfolio risk budget", symbol)
                return
        except Exception as e:
            logger.debug("Risk budget check failed: %s", e)

        available_balance = self.state.portfolio_usdt
        if self._wallet_cache and self._wallet_cache.get("available_balance"):
            available_balance = self._wallet_cache["available_balance"]
        usable_balance = available_balance * (1 - self.config.reserved_balance_pct / 100.0)

        entry_price = setup["entry_price"]
        sl_distance = abs(entry_price - setup["stop_loss"])

        if sl_distance == 0 or entry_price == 0:
            return

        sl_pct = sl_distance / entry_price
        max_position_usdt = usable_balance * (self.config.max_position_pct / 100.0)
        max_loss_usdt = usable_balance * (self.config.max_risk_per_trade_pct / 100.0)
        risk_based_size = max_loss_usdt / sl_pct if sl_pct > 0 else max_position_usdt
        position_size_usdt = min(max_position_usdt, risk_based_size)

        if position_size_usdt < 50:
            logger.info("Position size too small ($%.2f) for %s, skipping", position_size_usdt, symbol)
            return

        self._trade_counter += 1
        trade_id = f"EW_{self._trade_counter}_{symbol}_{int(time.time())}"
        pos_side = (
            setup["direction"]
            if (self.config.hedge_mode and self.config.market_type == "futures") else ""
        )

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

        if self.config.mode == BotMode.LIVE and self._trading_client:
            try:
                if self._trading_client.market_type == "futures" and self.config.leverage >= 1:
                    await self._trading_client.set_margin_type(symbol, "ISOLATED")
                    await self._trading_client.set_leverage(symbol, self.config.leverage)

                info = await self._trading_client.get_exchange_info(symbol)
                effective_usdt = position_size_usdt * max(1, self.config.leverage)
                qty = self._trading_client.round_quantity(effective_usdt / entry_price, info)
                if qty <= 0:
                    logger.warning("Quantity too small for %s, skipping", symbol)
                    return

                side = "BUY" if setup["direction"] == "LONG" else "SELL"
                order = await self._gateway_entry_order(
                    symbol=symbol, side=side, quantity=qty,
                    position_side=pos_side or None,
                    caller="orchestrator_entry",
                )
                if order.get("rejected"):
                    logger.warning("Entry rejected: %s %s — %s", symbol, side, order["reason"])
                    return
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

                    self.state.active_trades.append(trade)
                    self.state.daily_trades += 1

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
                                trade.trade_id, setup["direction"], symbol,
                                trade.quantity, trade.entry_price)

                    try:
                        original_entry = setup["entry_price"]
                        actual_entry = trade.entry_price
                        ratio = (
                            actual_entry / original_entry
                            if original_entry > 0 and
                            abs(actual_entry - original_entry) / original_entry > 0.01
                            else 1.0
                        )
                        actual_sl = setup["stop_loss"] * ratio
                        actual_tp1 = setup["take_profit_1"] * ratio
                        actual_tp2 = setup.get("take_profit_2", 0)
                        actual_tp3 = setup.get("take_profit_3", 0)
                        if actual_tp2:
                            actual_tp2 *= ratio
                        if actual_tp3:
                            actual_tp3 *= ratio

                        mark_price = actual_entry
                        try:
                            mp = await self._trading_client.get_mark_price(symbol)
                            if mp > 0:
                                mark_price = mp
                        except (ConnectionError, TimeoutError, OSError, ValueError):
                            pass

                        if setup["direction"] == "LONG":
                            if actual_sl >= mark_price:
                                actual_sl = mark_price * 0.97
                            if actual_tp1 <= mark_price:
                                actual_tp1 = mark_price * 1.02
                        else:
                            if actual_sl <= mark_price:
                                actual_sl = mark_price * 1.03
                            if actual_tp1 >= mark_price:
                                actual_tp1 = mark_price * 0.98

                        trade.stop_loss = actual_sl
                        trade.take_profit_1 = actual_tp1
                        if actual_tp2:
                            trade.take_profit_2 = actual_tp2
                        if actual_tp3:
                            trade.take_profit_3 = actual_tp3

                        sl_side = "SELL" if setup["direction"] == "LONG" else "BUY"
                        pos_side_val = trade.position_side or None

                        async with self._get_symbol_lock(symbol):
                            try:
                                cancelled = await self._trading_client.cancel_all_symbol_orders(symbol)
                                if cancelled:
                                    logger.info("Cancelled %d existing orders on %s before placing SL/TP",
                                                cancelled, symbol)
                            except (ConnectionError, TimeoutError, OSError, ValueError):
                                pass

                        _now = time.time()
                        # SL placement — independent try/except so TP still runs on SL failure
                        try:
                            if self._order_gateway:
                                sl_o = await self._order_gateway.place_sl_order(
                                    symbol=symbol, side=sl_side, quantity=trade.quantity,
                                    stop_price=self._trading_client.round_price(actual_sl, info),
                                    position_side=pos_side_val,
                                    caller="orchestrator_setup_sl",
                                )
                                if sl_o.get("rejected"):
                                    logger.warning("SL rejected by gateway for %s: %s", symbol, sl_o["reason"])
                                    sl_o = None
                            else:
                                sl_o = await self._trading_client.create_stop_loss_order(
                                    symbol=symbol, side=sl_side, quantity=trade.quantity,
                                    stop_price=self._trading_client.round_price(actual_sl, info),
                                    position_side=pos_side_val,
                                )
                            if sl_o:
                                eid = sl_o.get("algoId", sl_o.get("orderId", 0))
                                trade.sl_order_id = eid
                                trade._sl_last_placed = _now
                                if trade.entries:
                                    trade.entries[0].sl_order_id = eid
                                logger.info("SL placed %s: id=%s qty=%.6f", symbol, eid, trade.quantity)
                        except Exception as e:
                            logger.error("SL FAILED %s: %s — TP placement will still proceed", symbol, e)

                        # TP placement — runs even if SL failed above
                        try:
                            min_notional = info.get("min_notional", 5.0)
                            total_qty = trade.quantity
                            tp_plans: list[tuple[str, float, float]] = []
                            if actual_tp1 > 0 and actual_tp2 > 0 and actual_tp3 > 0:
                                tp1_qty = self._trading_client.round_quantity(total_qty * 0.50, info)
                                tp2_qty = self._trading_client.round_quantity(total_qty * 0.30, info)
                                tp3_qty = self._trading_client.round_quantity(total_qty - tp1_qty - tp2_qty, info)
                                tp_plans = [("TP1", actual_tp1, tp1_qty), ("TP2", actual_tp2, tp2_qty), ("TP3", actual_tp3, tp3_qty)]
                            elif actual_tp1 > 0 and actual_tp2 > 0:
                                tp1_qty = self._trading_client.round_quantity(total_qty * 0.50, info)
                                tp2_qty = self._trading_client.round_quantity(total_qty - tp1_qty, info)
                                tp_plans = [("TP1", actual_tp1, tp1_qty), ("TP2", actual_tp2, tp2_qty)]
                            elif actual_tp1 > 0:
                                tp_plans = [("TP1", actual_tp1, total_qty)]

                            for tp_label, tp_price, tp_qty in tp_plans:
                                if tp_qty <= 0:
                                    continue
                                rounded_tp = self._trading_client.round_price(tp_price, info)
                                if tp_qty * rounded_tp < min_notional:
                                    continue
                                try:
                                    if self._order_gateway:
                                        tp_o = await self._order_gateway.place_tp_order(
                                            symbol=symbol, side=sl_side, quantity=tp_qty,
                                            stop_price=rounded_tp, position_side=pos_side_val,
                                            caller="orchestrator_setup_tp",
                                        )
                                        if tp_o.get("rejected"):
                                            logger.warning("%s rejected by gateway for %s: %s",
                                                           tp_label, symbol, tp_o["reason"])
                                            continue
                                    else:
                                        tp_o = await self._trading_client.create_take_profit_order(
                                            symbol=symbol, side=sl_side, quantity=tp_qty,
                                            stop_price=rounded_tp, position_side=pos_side_val,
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
                                    logger.error("%s FAILED %s: %s", tp_label, symbol, e)
                        except Exception as e:
                            logger.error("TP plan FAILED %s: %s", symbol, e)

                        # Mark orders as placed — prevent verify loop from touching
                        trade._orders_placed_once = True

                        # Auto-seal: lock SL/TP so verify loop + reconciliation don't re-place
                        if self._seal_service and trade.sl_order_id:
                            try:
                                await self._seal_service.seal(
                                    trade_id=trade.trade_id,
                                    symbol=symbol,
                                    position_side=pos_side_val or "BOTH",
                                    entry_price=trade.entry_price,
                                    stop_loss=trade.stop_loss,
                                    tp1=trade.take_profit_1,
                                    tp2=trade.take_profit_2 or 0.0,
                                    sl_order_id=str(trade.sl_order_id),
                                    tp1_order_id=str(trade.tp1_order_id) if trade.tp1_order_id else "0",
                                    tp2_order_id=str(trade.tp2_order_id) if trade.tp2_order_id else "0",
                                    actual_sl_qty=trade.quantity,
                                    actual_tp1_qty=trade.quantity * 0.50,
                                    actual_tp2_qty=trade.quantity * 0.50,
                                )
                                trade._sealed = True
                                await self._seal_service.record_placement(trade.trade_id)
                                logger.info(
                                    "SEALED after _execute_trade: %s SL=%s TP1=%s TP2=%s",
                                    symbol, trade.sl_order_id, trade.tp1_order_id, trade.tp2_order_id,
                                )
                            except Exception as seal_err:
                                logger.warning("Seal failed for %s (orders still placed): %s", symbol, seal_err)

                        self.save_state()

                    except Exception as e:
                        logger.error("SL/TP calculation/placement failed for %s: %s", symbol, e)

                    try:
                        _sl_ok = trade.sl_order_id > 0
                        await notify_new_trade(
                            trade, setup, self.config, _sl_ok,
                            trade.stop_loss, trade.take_profit_1,
                            trade.take_profit_2 or trade.take_profit_1,
                            timeframe,
                        )
                    except (ImportError, OSError, ValueError):
                        pass

                    self.save_state()

                    try:
                        await self._save_trade_to_db(trade)
                    except Exception as db_err:
                        logger.warning("DB persist failed for %s: %s", symbol, db_err)

                    # Publish position opened event
                    try:
                        await message_bus.broadcast("ew-smc-bot", TOPIC_POSITION_OPENED, {
                            "symbol": trade.symbol,
                            "direction": trade.direction,
                            "qty": trade.quantity,
                            "entry": trade.entry_price,
                            "sl": trade.stop_loss,
                            "tp1": trade.take_profit_1,
                            "tp2": getattr(trade, "take_profit_2", 0),
                            "tp3": getattr(trade, "take_profit_3", 0),
                            "trade_id": trade.trade_id,
                        })
                    except Exception as bus_err:
                        logger.debug("MessageBus publish failed (opened): %s", bus_err)

            except (ConnectionError, TimeoutError, OSError) as e:
                logger.error("Execute trade network error %s: %s", symbol, e)
            except (ValueError, KeyError) as e:
                logger.error("Execute trade data error %s: %s", symbol, e)
        else:
            # Paper mode: add trade without API calls
            self.state.active_trades.append(trade)
            self.state.daily_trades += 1
            self.save_state()
            logger.info("PAPER TRADE: %s %s %s entry=%.4f",
                        trade.trade_id, setup["direction"], symbol, entry_price)

            # Publish position opened event (paper mode)
            try:
                await message_bus.broadcast("ew-smc-bot", TOPIC_POSITION_OPENED, {
                    "symbol": trade.symbol,
                    "direction": trade.direction,
                    "qty": getattr(trade, "quantity", 0),
                    "entry": trade.entry_price,
                    "sl": trade.stop_loss,
                    "tp1": trade.take_profit_1,
                    "tp2": getattr(trade, "take_profit_2", 0),
                    "tp3": getattr(trade, "take_profit_3", 0),
                    "trade_id": trade.trade_id,
                })
            except Exception as bus_err:
                logger.debug("MessageBus publish failed (opened/paper): %s", bus_err)

    # ── Manual Trade API ─────────────────────────────────────────────────

    async def manual_open_trade(
        self, symbol: str, direction: str, amount_usdt: float,
        entry_price: float | None = None,
        stop_loss: float | None = None,
        take_profit: float | None = None,
    ) -> dict:
        """Open a manual trade from the web UI."""
        if not self._trading_client:
            raise ValueError("Trading client not initialized")
        if not self.state.is_running:
            raise RuntimeError("Bot must be running")

        symbol = await self._resolve_best_pair(symbol)

        if self._trading_client.market_type == "futures" and self.config.leverage >= 1:
            try:
                await self._trading_client.set_margin_type(symbol, "ISOLATED")
            except (ConnectionError, TimeoutError, OSError, ValueError):
                pass
            await self._trading_client.set_leverage(symbol, self.config.leverage)

        info = await self._trading_client.get_exchange_info(symbol)
        side = "BUY" if direction.upper() == "LONG" else "SELL"
        pos_side = (
            direction.upper()
            if (self.config.hedge_mode and self.config.market_type == "futures") else ""
        )

        if entry_price is None:
            ticker = await self._trading_client.get_mark_price(symbol)
            if ticker <= 0:
                raise ValueError(f"Cannot get price for {symbol}")
            calc_price = ticker
        else:
            calc_price = entry_price

        effective_usdt = amount_usdt * max(1, self.config.leverage)
        qty = self._trading_client.round_quantity(effective_usdt / calc_price, info)
        if qty <= 0:
            raise ValueError(f"Quantity too small for {symbol}")

        self._trade_counter += 1
        trade_id = f"MANUAL_{self._trade_counter}_{symbol}_{int(time.time())}"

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
                "entry_price": rounded_price, "quantity": qty, "status": "PENDING",
            }

        order = await self._gateway_entry_order(
            symbol=symbol, side=side, quantity=qty, position_side=pos_side or None,
            caller="orchestrator_manual",
        )
        if order.get("rejected"):
            raise RuntimeError(f"Manual order rejected: {order['reason']}")
        order_status = order.get("status", "")
        if order_status not in ("FILLED", "PARTIALLY_FILLED"):
            raise RuntimeError(f"Market order not filled: {order_status}")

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

        sl_auto = stop_loss is None
        tp_auto = take_profit is None
        sl_side = "SELL" if direction.upper() == "LONG" else "BUY"
        _pos_side = pos_side or None

        if sl_auto or tp_auto:
            analysis_ok = await self._reanalyze_position(
                trade, actual_qty, sl_side, _pos_side, info, time.time(),
            )
            if not analysis_ok or trade.stop_loss <= 0:
                if direction.upper() == "LONG":
                    trade.stop_loss = trade.stop_loss or actual_price * 0.97
                    trade.take_profit_1 = trade.take_profit_1 or actual_price * 1.04
                else:
                    trade.stop_loss = trade.stop_loss or actual_price * 1.03
                    trade.take_profit_1 = trade.take_profit_1 or actual_price * 0.96
            if not sl_auto:
                trade.stop_loss = stop_loss
            if not tp_auto:
                trade.take_profit_1 = take_profit
        else:
            trade.stop_loss = stop_loss
            trade.take_profit_1 = take_profit

        await self._replace_orders_for_trade(
            trade, actual_qty, sl_side, _pos_side, info, time.time(),
        )

        try:
            await self._save_trade_to_db(trade)
        except Exception as e:
            logger.warning("DB persist failed for manual %s: %s", symbol, e)

        try:
            de = "📈" if direction.upper() == "LONG" else "📉"
            _hedge_info = f"\nHedge Mode: <code>{pos_side}</code>" if self.config.hedge_mode else ""
            await send_alert(
                f"{de} <b>MANUAL {direction.upper()} {symbol}</b>\n"
                f"Entry: <code>${actual_price:,.4f}</code>\n"
                f"Size: <code>{actual_qty:.4f} (${amount_usdt:,.2f})</code>\n"
                f"Leverage: <code>{self.config.leverage}x</code>{_hedge_info}\n"
                f"SL: <code>${trade.stop_loss:,.4f}</code>\n"
                f"TP1: <code>${trade.take_profit_1:,.4f}</code>\n"
                f"{'🔬 TESTNET' if settings.binance_testnet else '💹 LIVE'}"
            )
        except (OSError, ValueError):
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
            raise ValueError("Trading client not initialized")

        trade = next(
            (t for t in self.state.active_trades
             if t.symbol == symbol and t.status in ("open", "tp1_hit", "tp2_hit")
             and (not position_side or t.position_side == position_side)),
            None,
        )
        if not trade:
            raise ValueError(f"No open position for {symbol}")

        info = await self._trading_client.get_exchange_info(symbol)
        close_side = "SELL" if trade.direction == "LONG" else "BUY"
        pos_side = trade.position_side or None
        qty = self._trading_client.round_quantity(trade.quantity, info)

        try:
            if pos_side and self.config.hedge_mode:
                await self._trading_client.cancel_orders_for_position_side(symbol, pos_side)
            else:
                await self._trading_client.cancel_all_symbol_orders(symbol)
        except (ConnectionError, TimeoutError, OSError, ValueError) as e:
            logger.warning("Cancel orders failed for %s: %s", symbol, e)

        order = await self._gateway_close_position(
            symbol=symbol, side=close_side, quantity=qty, position_side=pos_side,
            caller="orchestrator_close",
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

        trade.exit_price = fill_price
        trade.exit_time = time.time()
        trade.status = "closed"
        self._calculate_pnl(trade)
        self.state.active_trades.remove(trade)
        self.state.closed_trades.append(trade)
        self._update_portfolio(trade)
        self.save_state()

        try:
            pnl_icon = "🟢" if trade.pnl_usdt >= 0 else "🔴"
            await send_alert(
                f"{pnl_icon} <b>MANUAL CLOSE {trade.direction} {symbol}</b>\n"
                f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${fill_price:,.4f}</code>\n"
                f"P&L: <code>${trade.pnl_usdt:+,.2f} ({trade.pnl_pct:+.2f}%)</code>"
            )
        except (OSError, ValueError):
            pass

        try:
            await message_bus.broadcast("ew-smc-bot", TOPIC_POSITION_CLOSED, {
                "symbol": trade.symbol,
                "direction": trade.direction,
                "pnl": trade.pnl_usdt,
                "exit_reason": "manual_close",
                "trade_id": trade.trade_id,
            })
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
            raise ValueError("Trading client not initialized")
        if percent not in (25, 50, 75):
            raise ValueError("Percent must be 25, 50, or 75")

        trade = next(
            (t for t in self.state.active_trades
             if t.symbol == symbol and t.status in ("open", "tp1_hit", "tp2_hit")
             and (not position_side or t.position_side == position_side)),
            None,
        )
        if not trade:
            raise ValueError(f"No open position for {symbol}")

        info = await self._trading_client.get_exchange_info(symbol)
        close_side = "SELL" if trade.direction == "LONG" else "BUY"
        pos_side = trade.position_side or None

        close_qty = self._trading_client.round_quantity(trade.quantity * percent / 100, info)
        if close_qty <= 0:
            raise ValueError("Close quantity too small")

        order = await self._gateway_close_position(
            symbol=symbol, side=close_side, quantity=close_qty, position_side=pos_side,
            caller="orchestrator_partial_close",
        )

        if order.get("status") not in ("FILLED", "PARTIALLY_FILLED"):
            raise RuntimeError(f"Partial close not filled: {order.get('status')}")

        filled_qty = float(order.get("executedQty", close_qty))
        trade.quantity -= filled_qty
        remaining_qty = self._trading_client.round_quantity(trade.quantity, info)

        if remaining_qty > 0:
            await self._replace_orders_for_trade(
                trade, remaining_qty, close_side, pos_side, info, time.time(),
                force=True,  # Must update SL/TP quantities after partial close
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
        except (OSError, ValueError):
            pass

        return {
            "ok": True, "symbol": symbol,
            "closed_quantity": filled_qty,
            "remaining_quantity": remaining_qty,
            "percent": percent,
        }


# Backward-compatible alias
EWSMCBot = BotOrchestrator
