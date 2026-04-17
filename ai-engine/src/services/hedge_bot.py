"""Range-Based Hedge Bot — runs inside AI Engine on Binance Futures Testnet.

Strategy: Identifies support/resistance range via ATR, opens LONG at support
and SHORT at resistance on the same coin using Binance Futures hedge mode.
Both positions can be open simultaneously. Uses USDT-margined pairs.

Connects to Binance testnet via the shared BinanceTradingClient.
"""

import asyncio
import json
import logging
import os
import time
from dataclasses import dataclass, field

import httpx

from src.config import settings
from src.core.message_bus import (
    message_bus, AgentMessage,
    TOPIC_POSITION_OPENED, TOPIC_POSITION_CLOSED,
    TOPIC_POSITION_TP1_HIT, TOPIC_EW_WAVE_CONTEXT,
    TOPIC_HEDGE_OPENED, TOPIC_HEDGE_CLOSED, TOPIC_HEDGE_RANGE_UPDATE,
)
from src.core.portfolio_risk import PortfolioRiskManager
from src.indicators.market_regime import RegimeResult, detect_regime
from src.services.shared_wallet import shared_wallet

logger = logging.getLogger(__name__)

# Binance kline endpoint (public, no auth needed)
KLINE_MIRRORS = [
    "https://data-api.binance.vision",
    "https://api1.binance.com",
    "https://api.binance.com",
]


@dataclass
class HedgePosition:
    trade_id: str
    symbol: str
    direction: str  # LONG or SHORT
    position_side: str  # LONG or SHORT (Binance hedge mode)
    entry_price: float
    quantity: float
    stop_loss: float
    take_profit: float       # TP1 (EQ level)
    take_profit_2: float = 0.0  # TP2 (opposite OTE)
    entry_time: float = 0.0
    status: str = "open"  # open, tp1_hit, closed
    pnl: float = 0.0
    sl_order_id: int = 0
    tp_order_id: int = 0
    tp2_order_id: int = 0   # TP2 order ID
    _original_qty: float = 0.0  # For TP1 fill detection


class HedgeBotConfig:
    def __init__(self):
        self.mode = "testnet"
        self.symbols = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT"]
        self.max_portfolio_usdt = 5000.0
        self.max_hedge_positions = 5
        self.position_pct = 10.0  # % of balance per position
        self.max_risk_pct = 2.0  # max loss per trade as % of balance
        self.hedge_sl_pct = 3.0
        self.hedge_tp_pct = 2.0
        self.scan_interval = 300  # 5 minutes
        self.leverage = 1
        self.timeframe = "4h"
        self.atr_period = 14
        self.sr_touch_threshold = 0.003  # 0.3% from S/R level = "at level"
        self.fib_ote_level = 0.705      # Fibonacci OTE (0.618-0.786 range)
        self.tp1_qty_pct = 60.0         # TP1 closes 60%
        self.tp2_qty_pct = 40.0         # TP2 closes 40%


class HedgeBot:
    """Range-based hedge bot with real Binance testnet execution.

    Strategy:
    1. Fetch candles → calculate ATR-based support/resistance
    2. Price near support → open LONG (position_side=LONG)
    3. Price near resistance → open SHORT (position_side=SHORT)
    4. Both can be open simultaneously (Binance hedge mode)
    5. SL/TP placed for each position independently
    6. Uses USDT-margined futures on testnet
    """

    def __init__(self):
        self.is_running = False
        self.config = HedgeBotConfig()
        self.active_hedges: list[HedgePosition] = []
        self.closed_hedges: list[HedgePosition] = []
        self.total_pnl = 0.0
        self.daily_pnl = 0.0
        self.start_time: float | None = None
        self._trade_counter = 0
        self._trading_client = None
        self._market_stream = None
        self._scan_task: asyncio.Task | None = None
        self._wallet_cache: dict | None = None
        self._wallet_error: str | None = None
        self._sr_cache: dict[str, dict] = {}  # symbol -> {support, resistance, updated_at}
        self._current_regime: RegimeResult | None = None
        self._shared_wallet = shared_wallet
        self._risk_manager = PortfolioRiskManager(total_balance=0)
        self._ewsmc_positions: dict = {}   # symbol -> position data from EW-SMC bot
        self._wave_contexts: dict = {}     # symbol -> wave context from EW-SMC bot
        # Order Seal — prevent duplicate SL/TP
        self._seal_guard = None
        self._seal_service = None

    async def start(self, config: dict | None = None):
        if config:
            self.update_config(config)

        # Initialize Binance trading client
        api_key = settings.binance_trade_api_key
        api_secret = settings.binance_trade_api_secret
        is_testnet = settings.binance_testnet

        if api_key and api_secret:
            from src.services.binance_trading import BinanceTradingClient
            self._trading_client = BinanceTradingClient(
                api_key=api_key,
                api_secret=api_secret,
                testnet=is_testnet,
                market_type="futures",
                hedge_mode=True,
            )
            logger.info("Hedge Bot trading client initialized (testnet=%s)", is_testnet)

            # Enable hedge mode on Binance
            try:
                await self._trading_client.set_position_mode(hedge=True)
                logger.info("Binance hedge mode enabled")
            except Exception as e:
                logger.warning("Failed to set hedge mode (may already be enabled): %s", e)

            # Sync wallet
            try:
                self._wallet_cache = await self._trading_client.get_wallet_summary()
                self._wallet_error = None
                balance = self._wallet_cache.get("total_wallet_balance", 0)
                if balance > 0:
                    self.config.max_portfolio_usdt = balance
                    logger.info("Wallet synced: $%.2f", balance)
                    try:
                        self._shared_wallet.update(
                            total_balance=balance,
                            available_balance=self._wallet_cache.get("available_balance", 0),
                            positions=self._wallet_cache.get("positions", []),
                        )
                        self._risk_manager.update_balance(balance)
                    except Exception as e:
                        logger.debug("Shared wallet/risk sync failed on start: %s", e)
            except Exception as e:
                self._wallet_error = f"Wallet sync failed: {e}"
                logger.error("Wallet sync failed: %s", e)

            self.config.mode = "testnet" if is_testnet else "live"

            # Initialize Order Seal system
            try:
                from src.services.order_seal import OrderSealGuard, OrderSealService
                from src.services.db import db_pool
                self._seal_guard = OrderSealGuard(db_pool)
                self._seal_service = OrderSealService(db_pool, message_bus)
                logger.info("[hedge] Order seal system initialized")
            except Exception as e:
                logger.warning("[hedge] Order seal init failed (non-fatal): %s", e)
        else:
            logger.warning("No Binance API keys — running in paper mode")
            self.config.mode = "paper"

        self.is_running = True
        self.start_time = time.time()

        # Get market stream for real-time prices (started by EWSMCBot or standalone)
        try:
            from src.services.binance_user_stream import get_market_stream
            self._market_stream = get_market_stream()
        except Exception:
            self._market_stream = None

        logger.info("Hedge Bot started (mode=%s, symbols=%s, ws_prices=%s)",
                     self.config.mode, self.config.symbols, self._market_stream is not None)

        # Subscribe to EW-SMC bot events via MessageBus
        message_bus.subscribe(TOPIC_POSITION_OPENED, self._on_ewsmc_position_opened)
        message_bus.subscribe(TOPIC_POSITION_CLOSED, self._on_ewsmc_position_closed)
        message_bus.subscribe(TOPIC_POSITION_TP1_HIT, self._on_ewsmc_tp1_hit)
        message_bus.subscribe(TOPIC_EW_WAVE_CONTEXT, self._on_wave_context)

        # Restore _sealed flags from DB for existing hedge positions
        if self.active_hedges and self._seal_guard:
            for h in self.active_hedges:
                trade_id = getattr(h, 'trade_id', None)
                if trade_id:
                    try:
                        if not await self._seal_guard.can_modify_orders(trade_id):
                            h._sealed = True
                            logger.info("[hedge] Restored seal for %s (%s)", h.symbol, trade_id)
                    except Exception:
                        pass

        # Start scanning loop
        self._scan_task = asyncio.create_task(self._scan_loop())

        # Save config for auto-restart on deploy/crash (async I/O with sync fallback)
        try:
            config_path = os.getenv("BOT_CONFIG_FILE", "/tmp/bot_last_config.json")
            saved = {}
            if os.path.exists(config_path):
                try:
                    import aiofiles
                    async with aiofiles.open(config_path) as f:
                        saved = json.loads(await f.read())
                except ImportError:
                    with open(config_path) as f:
                        saved = json.loads(f.read())
            saved["hedge"] = {
                "symbols": self.config.symbols,
                "leverage": self.config.leverage,
                "timeframe": self.config.timeframe,
                "scan_interval": self.config.scan_interval,
                "max_hedge_positions": self.config.max_hedge_positions,
                "position_pct": self.config.position_pct,
                "max_risk_pct": self.config.max_risk_pct,
            }
            try:
                import aiofiles
                async with aiofiles.open(config_path, "w") as f:
                    await f.write(json.dumps(saved))
            except ImportError:
                with open(config_path, "w") as f:
                    f.write(json.dumps(saved))
            logger.info("Hedge Bot config saved for auto-restart")
        except Exception as e:
            logger.warning("Failed to save hedge config: %s", e)

    async def stop(self):
        self.is_running = False
        if self._scan_task:
            self._scan_task.cancel()
            try:
                await self._scan_task
            except asyncio.CancelledError:
                pass

        # Unsubscribe from EW-SMC events
        message_bus.unsubscribe(TOPIC_POSITION_OPENED, self._on_ewsmc_position_opened)
        message_bus.unsubscribe(TOPIC_POSITION_CLOSED, self._on_ewsmc_position_closed)
        message_bus.unsubscribe(TOPIC_POSITION_TP1_HIT, self._on_ewsmc_tp1_hit)
        message_bus.unsubscribe(TOPIC_EW_WAVE_CONTEXT, self._on_wave_context)

        logger.info("Hedge Bot stopped")
        return {"stopped": True, "total_pnl": self.total_pnl}

    def update_config(self, data: dict):
        for key in ["max_hedge_positions", "hedge_sl_pct", "hedge_tp_pct",
                     "scan_interval", "max_portfolio_usdt", "position_pct",
                     "max_risk_pct", "leverage", "mode", "timeframe",
                     "atr_period", "sr_touch_threshold"]:
            if key in data:
                setattr(self.config, key, data[key])
        if "symbols" in data and isinstance(data["symbols"], list):
            self.config.symbols = data["symbols"]

    def get_config(self) -> dict:
        return {
            "mode": self.config.mode,
            "symbols": self.config.symbols,
            "max_portfolio_usdt": self.config.max_portfolio_usdt,
            "max_hedge_positions": self.config.max_hedge_positions,
            "position_pct": self.config.position_pct,
            "max_risk_pct": self.config.max_risk_pct,
            "hedge_sl_pct": self.config.hedge_sl_pct,
            "hedge_tp_pct": self.config.hedge_tp_pct,
            "scan_interval": self.config.scan_interval,
            "leverage": self.config.leverage,
            "timeframe": self.config.timeframe,
        }

    def get_full_status(self) -> dict:
        active = [h for h in self.active_hedges if h.status == "open"]
        closed = self.closed_hedges
        total = len(active) + len(closed)
        wins = sum(1 for h in closed if h.pnl > 0)
        losing_pnl = abs(sum(h.pnl for h in closed if h.pnl <= 0))
        winning_pnl = sum(h.pnl for h in closed if h.pnl > 0)
        uptime = time.time() - self.start_time if self.start_time else None

        return {
            "is_running": self.is_running,
            "mode": self.config.mode,
            "portfolio_usdt": self.config.max_portfolio_usdt,
            "total_pnl": round(self.total_pnl, 2),
            "total_pnl_pct": round(self.total_pnl / max(1, self.config.max_portfolio_usdt) * 100, 2),
            "active_trades": len(active),
            "closed_trades": len(closed),
            "daily_trades": 0,
            "daily_pnl": round(self.daily_pnl, 2),
            "monthly_pnl": round(self.total_pnl, 2),
            "monthly_target_reached": False,
            "win_count": wins,
            "loss_count": max(0, len(closed) - wins),
            "win_rate": round(wins / max(1, total) * 100, 1),
            "profit_factor": round(winning_pnl / max(0.01, losing_pnl), 2),
            "avg_win": round(winning_pnl / max(1, wins), 2),
            "avg_loss": round(losing_pnl / max(1, len(closed) - wins), 2) if len(closed) > wins else 0.0,
            "signals_generated": 0,
            "kill_switch_triggered": False,
            "current_drawdown_pct": 0.0,
            "symbols": self.config.symbols,
            "timeframes": [self.config.timeframe],
            "setup_breakdown": {},
            "is_testnet": self.config.mode == "testnet",
            "has_api_keys": bool(settings.binance_trade_api_key),
            "config": self.get_config(),
            "wallet": self._wallet_cache,
            "wallet_error": self._wallet_error,
            "pending_orders": [],
            "pending_count": 0,
            "uptime": uptime,
            "strategy": "range_hedge",
            "strategy_description": "Long at support, short at resistance — USDT futures, hedge mode",
        }

    def get_trades(self) -> list:
        return [
            {
                "trade_id": h.trade_id, "symbol": h.symbol,
                "direction": h.direction, "entry_price": h.entry_price,
                "quantity": h.quantity, "stop_loss": h.stop_loss,
                "take_profit": h.take_profit, "pnl": h.pnl,
                "status": h.status, "entry_time": h.entry_time,
                "source": "hedge",
            }
            for h in self.closed_hedges
        ]

    def get_positions(self) -> list:
        return [
            {
                "trade_id": h.trade_id, "symbol": h.symbol,
                "direction": h.direction, "position_side": h.position_side,
                "entry_price": h.entry_price, "quantity": h.quantity,
                "stop_loss": h.stop_loss, "take_profit": h.take_profit,
                "status": h.status, "entry_time": h.entry_time,
                "sl_order_id": h.sl_order_id, "tp_order_id": h.tp_order_id,
                "source": "hedge",
            }
            for h in self.active_hedges if h.status == "open"
        ]

    def get_wallet(self) -> dict:
        if self._wallet_cache:
            return self._wallet_cache
        return {
            "total_wallet_balance": self.config.max_portfolio_usdt,
            "available_balance": self.config.max_portfolio_usdt,
            "total_unrealized_pnl": 0, "total_notional": 0,
            "total_initial_margin": 0, "total_maint_margin": 0,
            "position_count": len([h for h in self.active_hedges if h.status == "open"]),
            "balances": [], "positions": [],
        }

    def get_balance(self) -> dict:
        wb = self._wallet_cache.get("total_wallet_balance", 0) if self._wallet_cache else self.config.max_portfolio_usdt
        ab = self._wallet_cache.get("available_balance", 0) if self._wallet_cache else self.config.max_portfolio_usdt
        return {
            "configured": bool(settings.binance_trade_api_key),
            "testnet": self.config.mode == "testnet",
            "total_wallet_balance": wb,
            "available_balance": ab,
            "balances": self._wallet_cache.get("balances", []) if self._wallet_cache else [],
        }

    # ── EW-SMC Event Handlers ─────────────────────────────────────

    async def _on_ewsmc_position_opened(self, msg: AgentMessage):
        self._ewsmc_positions[msg.payload["symbol"]] = msg.payload

    async def _on_ewsmc_position_closed(self, msg: AgentMessage):
        self._ewsmc_positions.pop(msg.payload.get("symbol"), None)

    async def _on_ewsmc_tp1_hit(self, msg: AgentMessage):
        symbol = msg.payload.get("symbol", "?")
        logger.info("[Hedge] EW-SMC TP1 hit on %s", symbol)

    async def _on_wave_context(self, msg: AgentMessage):
        import time as _time
        payload = {**msg.payload, "timestamp": _time.time()}
        self._wave_contexts[msg.payload["symbol"]] = payload

    # ── Wave-Aware Hedge Logic ───────────────────────────────────

    def _wave_position_scale(self, symbol: str, direction: str) -> float:
        """Scale position size based on EW wave context.

        Boosts (1.3) when direction aligns with trend on impulsive waves (1, 3).
        Reduces (0.7) when direction opposes trend on impulsive waves.
        Returns 1.0 for no context, low confidence, or non-impulsive waves.
        """
        ctx = self._wave_contexts.get(symbol)
        if not ctx or ctx.get("confidence", 0) < 0.60:
            return 1.0
        # Expire stale wave context (>5 min)
        import time as _time
        if _time.time() - ctx.get("timestamp", 0) > 300:
            return 1.0

        trend = ctx.get("trend", "")
        wave = ctx.get("wave_count", 0)

        if wave not in (1, 3):
            return 1.0

        if trend == "bullish":
            return 1.3 if direction == "LONG" else 0.7
        elif trend == "bearish":
            return 1.3 if direction == "SHORT" else 0.7

        return 1.0

    def _should_preemptive_hedge(self, symbol: str) -> bool:
        """Return True if wave 5 completion suggests an imminent reversal.

        Triggers preemptive counter-position when wave count is 5
        and confidence is at least 0.65. Wave context expires after 5 minutes.
        """
        ctx = self._wave_contexts.get(symbol)
        if not ctx:
            return False
        # Expire stale wave context (>5 min)
        import time as _time
        if _time.time() - ctx.get("timestamp", 0) > 300:
            self._wave_contexts.pop(symbol, None)
            return False
        return ctx.get("wave_count") == 5 and ctx.get("confidence", 0) >= 0.65

    # ── Scanning Loop ──────────────────────────────────────────────

    async def _scan_loop(self):
        """Main loop: fetch S/R levels, check price, open hedges."""
        await asyncio.sleep(5)  # Wait for startup

        while self.is_running:
            try:
                # Refresh wallet every 60s
                if self._trading_client:
                    try:
                        self._wallet_cache = await self._trading_client.get_wallet_summary()
                        self._wallet_error = None
                        # Sync shared wallet + risk manager
                        if self._wallet_cache:
                            try:
                                wb = self._wallet_cache.get("total_wallet_balance", 0)
                                ab = self._wallet_cache.get("available_balance", 0)
                                pos = self._wallet_cache.get("positions", [])
                                self._shared_wallet.update(
                                    total_balance=wb,
                                    available_balance=ab,
                                    positions=pos,
                                )
                                if wb > 0:
                                    self._risk_manager.update_balance(wb)
                            except Exception as e:
                                logger.debug("Shared wallet/risk sync failed: %s", e)
                    except Exception as e:
                        self._wallet_error = f"Wallet fetch failed: {e}"

                # Check positions — remove closed ones
                if self._trading_client:
                    await self._reconcile_positions()

                # Scan for new hedge opportunities
                for symbol in self.config.symbols:
                    try:
                        await self._check_symbol(symbol)
                    except Exception as e:
                        logger.warning("Hedge scan failed for %s: %s", symbol, e)

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error("Hedge scan loop error: %s", e)

            await asyncio.sleep(self.config.scan_interval)

    async def _fetch_klines(self, symbol: str, interval: str = "4h", limit: int = 100) -> list:
        """Fetch klines from Binance public API."""
        async with httpx.AsyncClient(timeout=10) as client:
            for mirror in KLINE_MIRRORS:
                try:
                    r = await client.get(
                        f"{mirror}/api/v3/klines",
                        params={"symbol": symbol, "interval": interval, "limit": limit},
                    )
                    if r.status_code == 200:
                        return r.json()
                except Exception:
                    continue
        return []

    def _dynamic_touch_threshold(self, candles: list) -> float:
        """Calculate dynamic S/R touch threshold based on ATR volatility.

        threshold = ATR / mid_price * 0.15, clamped to [0.001, 0.01].
        Falls back to config.sr_touch_threshold if fewer than 14 candles.
        """
        if len(candles) < 14:
            return self.config.sr_touch_threshold

        closes = [float(k[4]) for k in candles]
        highs = [float(k[2]) for k in candles]
        lows = [float(k[3]) for k in candles]

        trs = []
        for i in range(1, len(closes)):
            tr = max(
                highs[i] - lows[i],
                abs(highs[i] - closes[i - 1]),
                abs(lows[i] - closes[i - 1]),
            )
            trs.append(tr)

        atr = sum(trs[-14:]) / 14
        mid_price = (highs[-1] + lows[-1]) / 2 if highs[-1] != lows[-1] else closes[-1]
        if mid_price <= 0:
            return self.config.sr_touch_threshold

        threshold = (atr / mid_price) * 0.15
        return max(0.001, min(0.01, threshold))

    def _calculate_sr_enhanced(self, candles: list, ob_zones: list = None, fvg_zones: list = None, *, base_sr: dict = None):
        """Calculate S/R with OB/FVG adjustments.

        1. Use base_sr if provided, otherwise compute from _calculate_sr
        2. Adjust support down if bullish OB nearby (within 15% of range)
        3. Adjust resistance up if bearish OB nearby
        4. Extend support if unfilled bullish FVG below
        5. Extend resistance if unfilled bearish FVG above
        Returns (support, resistance).
        """
        sr = base_sr or self._calculate_sr(candles)
        if not sr:
            return None
        support = sr["support"]
        resistance = sr["resistance"]
        range_size = resistance - support

        if ob_zones:
            for ob in ob_zones:
                if ob.get("mitigated", False):
                    continue
                if ob["type"] == "bullish":
                    # Bullish OB near support → adjust support to OB low
                    if abs(ob["high"] - support) <= range_size * 0.15:
                        support = min(support, ob["low"])
                elif ob["type"] == "bearish":
                    # Bearish OB near resistance → adjust resistance to OB high
                    if abs(ob["low"] - resistance) <= range_size * 0.15:
                        resistance = max(resistance, ob["high"])

        if fvg_zones:
            for fvg in fvg_zones:
                if fvg.get("filled", False):
                    continue
                if fvg["type"] == "bullish" and fvg["high"] <= support:
                    # Unfilled bullish FVG below support → extend support down
                    support = min(support, fvg["low"])
                elif fvg["type"] == "bearish" and fvg["low"] >= resistance:
                    # Unfilled bearish FVG above resistance → extend resistance up
                    resistance = max(resistance, fvg["high"])

        return (support, resistance)

    def _calculate_sr(self, klines: list) -> dict | None:
        """Calculate support/resistance using ATR-based method."""
        if len(klines) < self.config.atr_period + 5:
            return None

        closes = [float(k[4]) for k in klines]
        highs = [float(k[2]) for k in klines]
        lows = [float(k[3]) for k in klines]

        # ATR calculation
        trs = []
        for i in range(1, len(closes)):
            tr = max(highs[i] - lows[i], abs(highs[i] - closes[i - 1]), abs(lows[i] - closes[i - 1]))
            trs.append(tr)

        atr = sum(trs[-self.config.atr_period:]) / self.config.atr_period
        current_price = closes[-1]

        # Recent high/low as resistance/support (last 20 candles)
        recent_highs = highs[-20:]
        recent_lows = lows[-20:]
        resistance = max(recent_highs)
        support = min(recent_lows)

        # Validate range is meaningful (at least 1 ATR apart)
        if resistance - support < atr:
            return None

        return {
            "support": support,
            "resistance": resistance,
            "atr": atr,
            "current_price": current_price,
            "range_pct": round((resistance - support) / current_price * 100, 2),
        }

    def _get_scaled_position_pct(self, regime: RegimeResult) -> float:
        """Return position_pct scaled by regime's position_scale."""
        return self.config.position_pct * regime.position_scale

    def _calculate_tp_split(self, range_pct: float, qty: float) -> list:
        """Return TP split plan based on range width.

        Narrow  (<2%): single TP  — 100%
        Normal (2-5%): two TPs   — 60% / 40%
        Wide   (>5%): three TPs  — 50% / 30% / 20%
        """
        if range_pct < 2.0:
            return [{"qty_pct": 100.0, "level": "tp1"}]
        elif range_pct <= 5.0:
            return [
                {"qty_pct": 60.0, "level": "tp1"},
                {"qty_pct": 40.0, "level": "tp2"},
            ]
        else:
            return [
                {"qty_pct": 50.0, "level": "tp1"},
                {"qty_pct": 30.0, "level": "tp2"},
                {"qty_pct": 20.0, "level": "tp3"},
            ]

    async def _check_symbol(self, symbol: str):
        """Check if price is near S/R for a hedge entry.

        Uses WebSocket book ticker for real-time price (<10ms).
        Falls back to kline REST if WS not available.
        S/R levels recalculated from klines every scan cycle.
        """
        if not self._trading_client:
            return

        # --- Regime gate: skip trending markets ---
        try:
            regime_klines = await self._fetch_klines(symbol, "4h")
            # Convert raw Binance kline arrays to dicts for detect_regime
            # (Binance returns list-of-lists: [timestamp, open, high, low, close, volume, ...])
            if regime_klines and isinstance(regime_klines[0], (list, tuple)):
                regime_candles = [
                    {"open": float(k[1]), "high": float(k[2]), "low": float(k[3]), "close": float(k[4]), "volume": float(k[5])}
                    for k in regime_klines
                ]
            else:
                regime_candles = regime_klines or []
            regime = detect_regime(regime_candles)
            if regime.regime == "TRENDING":
                logger.info("REGIME SKIP: %s is TRENDING (ADX=%.2f) — skipping", symbol, regime.adx_value)
                return None
            self._current_regime = regime
        except Exception as e:
            logger.warning("Regime detection failed for %s: %s — proceeding without filter", symbol, e)

        open_count = sum(1 for h in self.active_hedges if h.status in ("open", "tp1_hit"))
        if open_count >= self.config.max_hedge_positions:
            return

        open_for_symbol = [h for h in self.active_hedges if h.symbol == symbol and h.status in ("open", "tp1_hit")]

        # Real-time price from WS (fallback to klines)
        price = 0
        if self._market_stream and self._market_stream.is_connected():
            price = self._market_stream.get_price(symbol)

        # S/R levels — recalculate from klines periodically
        sr = self._sr_cache.get(symbol)
        klines = None
        needs_sr_refresh = not sr or time.time() - sr.get("updated_at", 0) > self.config.scan_interval
        if needs_sr_refresh or price <= 0:
            klines = await self._fetch_klines(symbol, self.config.timeframe)
            sr = self._calculate_sr(klines)
            if not sr:
                return
            # Enhance S/R with OB/FVG zones (reuse base sr to avoid double calc)
            enhanced = self._calculate_sr_enhanced(klines, base_sr=sr)
            if enhanced:
                sr["support"], sr["resistance"] = enhanced
            self._sr_cache[symbol] = {**sr, "updated_at": time.time()}
            if price <= 0:
                price = sr["current_price"]

            # Publish range update event (throttled: max once per 5 min per symbol)
            try:
                await message_bus.publish(
                    AgentMessage(
                        sender="hedge_bot",
                        topic=TOPIC_HEDGE_RANGE_UPDATE,
                        payload={
                            "symbol": symbol,
                            "support": sr["support"],
                            "resistance": sr["resistance"],
                            "atr": sr["atr"],
                            "range_pct": sr.get("range_pct", 0),
                        },
                    ),
                    throttle_key=f"hedge_range_{symbol}",
                    throttle_seconds=300,
                )
            except Exception:
                pass

        support = sr["support"]
        resistance = sr["resistance"]
        threshold = self._dynamic_touch_threshold(klines) if klines else self.config.sr_touch_threshold

        # Check LONG signal: price near support
        has_long = any(h.direction == "LONG" for h in open_for_symbol)
        if not has_long and price <= support * (1 + threshold):
            logger.info("HEDGE SIGNAL: %s at support $%.4f (price=$%.4f)", symbol, support, price)
            await self._open_hedge(symbol, "LONG", price, support, resistance)

        # Check SHORT signal: price near resistance
        has_short = any(h.direction == "SHORT" for h in open_for_symbol)
        if not has_short and price >= resistance * (1 - threshold):
            logger.info("HEDGE SIGNAL: %s at resistance $%.4f (price=$%.4f)", symbol, resistance, price)
            await self._open_hedge(symbol, "SHORT", price, resistance, support)

        # Refresh position state after S/R signals to prevent duplicate wave-5 hedge
        open_for_symbol = [h for h in self.active_hedges if h.symbol == symbol and h.status in ("open", "tp1_hit")]
        has_long = any(h.direction == "LONG" for h in open_for_symbol)
        has_short = any(h.direction == "SHORT" for h in open_for_symbol)

        # Wave-5 preemptive hedge: open counter-position before reversal
        if self._should_preemptive_hedge(symbol):
            ctx = self._wave_contexts.get(symbol, {})
            trend = ctx.get("trend", "")
            if trend == "bullish" and not has_short:
                logger.info("PREEMPTIVE HEDGE: %s wave-5 bullish — opening SHORT counter-position", symbol)
                await self._open_hedge(symbol, "SHORT", price, resistance, support)
            elif trend == "bearish" and not has_long:
                logger.info("PREEMPTIVE HEDGE: %s wave-5 bearish — opening LONG counter-position", symbol)
                await self._open_hedge(symbol, "LONG", price, support, resistance)

    async def _open_hedge(self, symbol: str, direction: str, price: float, entry_level: float, target_level: float):
        """Open a hedge position on Binance testnet."""
        if not self._trading_client:
            return

        # Portfolio risk budget check
        try:
            if not self._risk_manager.can_open_position("hedge"):
                logger.warning("[%s] Blocked by portfolio risk budget", symbol)
                return
        except Exception as e:
            logger.debug("Risk budget check failed: %s", e)

        try:
            info = await self._trading_client.get_exchange_info(symbol)

            # Position sizing: position_pct% of balance, max loss = max_risk_pct% of balance
            available = self.config.max_portfolio_usdt
            if self._wallet_cache and self._wallet_cache.get("available_balance"):
                available = self._wallet_cache["available_balance"]

            effective_pct = (
                self._get_scaled_position_pct(self._current_regime)
                if self._current_regime
                else self.config.position_pct
            )
            position_usdt = available * (effective_pct / 100)

            # Wave-aware position scaling
            wave_scale = self._wave_position_scale(symbol, direction)
            if wave_scale != 1.0:
                logger.info("WAVE SCALE: %s %s scale=%.2f", symbol, direction, wave_scale)
            position_usdt *= wave_scale

            # Fibonacci range levels for SL/TP
            sr = self._sr_cache.get(symbol)
            if not sr:
                logger.warning("No S/R cache for %s — skipping hedge", symbol)
                return

            support = sr["support"]
            resistance = sr["resistance"]
            range_size = resistance - support
            eq = support + range_size * 0.5
            atr = sr["atr"]

            if direction == "LONG":
                sl = support - atr * 0.5
                tp1 = eq                                              # 0.5 level
                tp2 = support + range_size * self.config.fib_ote_level  # 0.705 level
                side = "BUY"
                position_side = "LONG"
            else:
                sl = resistance + atr * 0.5
                tp1 = eq                                                          # 0.5 level
                tp2 = support + range_size * (1 - self.config.fib_ote_level)      # 0.295 level
                side = "SELL"
                position_side = "SHORT"

            # Risk check: max loss at SL
            sl_distance_pct = abs(price - sl) / price
            max_loss = available * (self.config.max_risk_pct / 100)
            if position_usdt * sl_distance_pct > max_loss:
                position_usdt = max_loss / sl_distance_pct

            # Set leverage and margin
            try:
                await self._trading_client.set_margin_type(symbol, "ISOLATED")
                await self._trading_client.set_leverage(symbol, self.config.leverage)
            except Exception:
                pass

            qty = self._trading_client.round_quantity(position_usdt / price, info)
            if qty <= 0:
                return

            # Place MARKET order
            order = await self._trading_client.create_market_order(
                symbol=symbol, side=side, quantity=qty, position_side=position_side,
            )

            order_status = order.get("status", "")
            if order_status not in ("FILLED", "PARTIALLY_FILLED", "NEW"):
                logger.warning("Hedge order not filled: %s %s status=%s", symbol, direction, order_status)
                return

            # Get fill price
            fills = order.get("fills", [])
            if fills:
                fill_qty = sum(float(f["qty"]) for f in fills)
                fill_cost = sum(float(f["price"]) * float(f["qty"]) for f in fills)
                fill_price = fill_cost / fill_qty if fill_qty else price
            else:
                fill_qty = float(order.get("executedQty", qty))
                fill_price = float(order.get("avgPrice", price)) or price

            self._trade_counter += 1
            trade_id = f"HEDGE_{self._trade_counter}_{symbol}_{direction}_{int(time.time())}"

            # Smart TP split based on range width
            range_pct = sr.get("range_pct", 3.0)
            tp_split = self._calculate_tp_split(range_pct, fill_qty)

            # Map TP levels to prices
            tp_prices = {"tp1": tp1, "tp2": tp2}
            if len(tp_split) >= 3:
                # TP3 for wide ranges: use 0.85 fib level (closer to opposite boundary)
                if direction == "LONG":
                    tp3 = support + range_size * 0.85
                else:
                    tp3 = support + range_size * 0.15
                tp_prices["tp3"] = tp3

            hedge = HedgePosition(
                trade_id=trade_id, symbol=symbol,
                direction=direction, position_side=position_side,
                entry_price=fill_price, quantity=fill_qty,
                stop_loss=self._trading_client.round_price(sl, info),
                take_profit=self._trading_client.round_price(tp1, info),
                take_profit_2=self._trading_client.round_price(tp2, info) if len(tp_split) >= 2 else 0.0,
                entry_time=time.time(),
                _original_qty=fill_qty,
            )

            # Place SL (full qty)
            sl_side = "SELL" if direction == "LONG" else "BUY"
            try:
                sl_order = await self._trading_client.create_stop_loss_order(
                    symbol=symbol, side=sl_side, quantity=fill_qty,
                    stop_price=hedge.stop_loss, position_side=position_side,
                )
                hedge.sl_order_id = sl_order.get("algoId", sl_order.get("orderId", 0))
            except Exception as e:
                logger.error("Hedge SL failed %s: %s", symbol, e)

            # Place TP orders based on smart split
            remaining_qty = fill_qty
            for i, tp_info in enumerate(tp_split):
                level = tp_info["level"]
                tp_price = tp_prices.get(level)
                if not tp_price:
                    continue

                if i < len(tp_split) - 1:
                    tp_qty = self._trading_client.round_quantity(fill_qty * tp_info["qty_pct"] / 100, info)
                    remaining_qty -= tp_qty
                else:
                    tp_qty = self._trading_client.round_quantity(remaining_qty, info)

                if tp_qty <= 0:
                    continue

                try:
                    tp_order = await self._trading_client.create_take_profit_order(
                        symbol=symbol, side=sl_side, quantity=tp_qty,
                        stop_price=self._trading_client.round_price(tp_price, info),
                        position_side=position_side,
                    )
                    order_id = tp_order.get("algoId", tp_order.get("orderId", 0))
                    if level == "tp1":
                        hedge.tp_order_id = order_id
                    elif level == "tp2":
                        hedge.tp2_order_id = order_id
                    # tp3 order id not tracked in HedgePosition (no field)
                except Exception as e:
                    logger.error("Hedge %s failed %s: %s", level.upper(), symbol, e)

            self.active_hedges.append(hedge)
            tp_count = len(tp_split)
            logger.info(
                "HEDGE OPENED: %s %s qty=%.6f entry=$%.4f SL=$%.4f TPs=%d range=%.1f%%",
                direction, symbol, fill_qty, fill_price, hedge.stop_loss, tp_count, range_pct,
            )

            # Auto-seal: lock SL/TP orders — prevent duplicate placement
            if self._seal_service and hedge.sl_order_id:
                try:
                    await self._seal_service.seal(
                        trade_id=hedge.trade_id,
                        symbol=hedge.symbol,
                        position_side=hedge.position_side or "BOTH",
                        entry_price=hedge.entry_price,
                        stop_loss=hedge.stop_loss,
                        tp1=hedge.take_profit,
                        tp2=hedge.take_profit_2 or hedge.take_profit,
                        sl_order_id=str(hedge.sl_order_id),
                        tp1_order_id=str(hedge.tp_order_id),
                        tp2_order_id=str(hedge.tp2_order_id or hedge.tp_order_id),
                        actual_sl_qty=fill_qty,
                        actual_tp1_qty=fill_qty * (self.config.tp1_qty_pct / 100),
                        actual_tp2_qty=fill_qty * (self.config.tp2_qty_pct / 100),
                    )
                    hedge._sealed = True
                    logger.info("[hedge] %s SEALED — SL/TP locked", hedge.symbol)
                except Exception as e:
                    logger.warning("[hedge] seal failed (orders still placed): %s", e)
                    hedge._sealed = True  # In-memory protection

            # Telegram alert
            try:
                from src.services.telegram_notifier import send_alert
                _range_pct = sr.get("range_pct", 0)
                tp_lines = []
                for tp_info in tp_split:
                    level = tp_info["level"]
                    tp_price_val = tp_prices.get(level, 0)
                    tp_lines.append(
                        f"{level.upper()}: <code>${tp_price_val:,.4f}</code> — {tp_info['qty_pct']:.0f}%"
                    )
                tp_text = "\n".join(tp_lines)
                await send_alert(
                    f"\U0001f6e1\ufe0f <b>HEDGE {direction} {symbol}</b>\n"
                    f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                    f"<b>Strategy:</b> <code>Fibonacci Range</code>\n"
                    f"<b>Range:</b> <code>${support:,.4f} - ${resistance:,.4f} ({_range_pct}%)</code>\n"
                    f"Entry: <code>${fill_price:,.4f}</code>\n"
                    f"Size: <code>{fill_qty:.4f} (${fill_qty * fill_price:,.2f})</code>\n"
                    f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                    f"SL: <code>${hedge.stop_loss:,.4f}</code> (S/R - ATR\u00d70.5)\n"
                    f"{tp_text}\n"
                    f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                    f"Orders: <code>1 SL + {tp_count} TP = {1 + tp_count}</code>"
                )
            except Exception:
                pass

            # Publish hedge.opened event via MessageBus
            try:
                await message_bus.publish(AgentMessage(
                    sender="hedge_bot",
                    topic=TOPIC_HEDGE_OPENED,
                    payload={
                        "symbol": symbol, "direction": direction,
                        "qty": fill_qty, "entry_price": fill_price,
                        "range_high": resistance, "range_low": support,
                        "stop_loss": hedge.stop_loss,
                        "take_profit": hedge.take_profit,
                        "trade_id": trade_id,
                    },
                ))
            except Exception as e:
                logger.warning("Failed to publish hedge.opened: %s", e)

        except Exception as e:
            logger.error("Failed to open hedge %s %s: %s", direction, symbol, e)

    async def _reconcile_positions(self):
        """Check Binance positions. Detect TP1 fill -> move SL to breakeven."""
        if not self._trading_client:
            return

        try:
            positions = await self._trading_client.get_positions()
            live_map = {}
            for p in positions:
                ps = p.get("position_side", p.get("positionSide", ""))
                live_map[(p["symbol"], ps)] = p

            stale = []
            for h in self.active_hedges:
                if h.status not in ("open", "tp1_hit"):
                    continue

                # Seal guard: skip sealed positions — SL/TP immutable
                if getattr(h, '_sealed', False):
                    continue
                if self._seal_guard:
                    trade_id = getattr(h, 'trade_id', None)
                    if trade_id:
                        try:
                            if not await self._seal_guard.can_modify_orders(trade_id):
                                h._sealed = True
                                logger.debug("[hedge] SEALED: %s — skipping reconciliation", h.symbol)
                                continue
                        except Exception:
                            pass

                key = (h.symbol, h.position_side)
                pos = live_map.get(key)

                if not pos:
                    # Position gone — mark closed
                    stale.append(h)
                    continue

                pos_qty = abs(float(pos.get("position_amt", 0)))
                if pos_qty == 0:
                    stale.append(h)
                    continue

                # TP1 fill detection: qty dropped >40% from original
                if h.status == "open" and h._original_qty > 0:
                    if pos_qty < h._original_qty * 0.55:
                        # TP1 filled — move SL to breakeven
                        h.status = "tp1_hit"
                        logger.info("[hedge] %s %s TP1 hit — moving SL to breakeven", h.direction, h.symbol)

                        # Cancel old SL
                        if h.sl_order_id:
                            try:
                                await self._trading_client.cancel_order(h.symbol, h.sl_order_id)
                            except Exception:
                                pass

                        # Place new SL at breakeven
                        try:
                            info = await self._trading_client.get_exchange_info(h.symbol)
                            be_price = h.entry_price * (1.001 if h.direction == "LONG" else 0.999)
                            be_price = self._trading_client.round_price(be_price, info)
                            sl_side = "SELL" if h.direction == "LONG" else "BUY"
                            remaining_qty = self._trading_client.round_quantity(pos_qty, info)

                            sl_order = await self._trading_client.create_stop_loss_order(
                                symbol=h.symbol, side=sl_side, quantity=remaining_qty,
                                stop_price=be_price, position_side=h.position_side,
                            )
                            h.sl_order_id = sl_order.get("algoId", sl_order.get("orderId", 0))
                            h.stop_loss = be_price
                            logger.info("[hedge] %s SL moved to breakeven $%.4f", h.symbol, be_price)
                        except Exception as e:
                            logger.error("[hedge] Failed to move SL to BE for %s: %s", h.symbol, e)

                # Sync quantity
                h.quantity = pos_qty

                # Retry missing SL/TP orders (order_id == 0 means initial placement failed)
                if h.sl_order_id == 0 and h.stop_loss > 0:
                    try:
                        info = await self._trading_client.get_exchange_info(h.symbol)
                        sl_side = "SELL" if h.direction == "LONG" else "BUY"
                        qty = self._trading_client.round_quantity(pos_qty, info)
                        sl_order = await self._trading_client.create_stop_loss_order(
                            symbol=h.symbol, side=sl_side, quantity=qty,
                            stop_price=h.stop_loss, position_side=h.position_side,
                        )
                        h.sl_order_id = sl_order.get("algoId", sl_order.get("orderId", 0))
                        logger.info("[hedge] Retry SL placed for %s: id=%s", h.symbol, h.sl_order_id)
                    except Exception as e:
                        logger.error("[hedge] Retry SL failed %s: %s", h.symbol, e)

                if h.tp_order_id == 0 and h.take_profit > 0:
                    try:
                        info = await self._trading_client.get_exchange_info(h.symbol)
                        sl_side = "SELL" if h.direction == "LONG" else "BUY"
                        tp1_qty = self._trading_client.round_quantity(pos_qty * self.config.tp1_qty_pct / 100, info)
                        tp1_order = await self._trading_client.create_take_profit_order(
                            symbol=h.symbol, side=sl_side, quantity=tp1_qty,
                            stop_price=h.take_profit, position_side=h.position_side,
                        )
                        h.tp_order_id = tp1_order.get("algoId", tp1_order.get("orderId", 0))
                        logger.info("[hedge] Retry TP1 placed for %s: id=%s", h.symbol, h.tp_order_id)
                    except Exception as e:
                        logger.error("[hedge] Retry TP1 failed %s: %s", h.symbol, e)

                if h.tp2_order_id == 0 and h.take_profit_2 > 0:
                    try:
                        info = await self._trading_client.get_exchange_info(h.symbol)
                        sl_side = "SELL" if h.direction == "LONG" else "BUY"
                        tp2_qty = self._trading_client.round_quantity(pos_qty * self.config.tp2_qty_pct / 100, info)
                        tp2_order = await self._trading_client.create_take_profit_order(
                            symbol=h.symbol, side=sl_side, quantity=tp2_qty,
                            stop_price=h.take_profit_2, position_side=h.position_side,
                        )
                        h.tp2_order_id = tp2_order.get("algoId", tp2_order.get("orderId", 0))
                        logger.info("[hedge] Retry TP2 placed for %s: id=%s", h.symbol, h.tp2_order_id)
                    except Exception as e:
                        logger.error("[hedge] Retry TP2 failed %s: %s", h.symbol, e)

            # Close stale hedges
            for h in stale:
                h.status = "closed"
                try:
                    klines = await self._fetch_klines(h.symbol, "1m", 1)
                    if klines:
                        current_price = float(klines[-1][4])
                        if h.direction == "LONG":
                            h.pnl = (current_price - h.entry_price) * h.quantity
                        else:
                            h.pnl = (h.entry_price - current_price) * h.quantity
                        self.total_pnl += h.pnl
                except Exception:
                    pass
                self.active_hedges.remove(h)
                self.closed_hedges.append(h)
                logger.info("[hedge] Closed: %s %s pnl=%.4f", h.direction, h.symbol, h.pnl)

                # Publish hedge.closed event via MessageBus
                try:
                    await message_bus.publish(AgentMessage(
                        sender="hedge_bot",
                        topic=TOPIC_HEDGE_CLOSED,
                        payload={
                            "symbol": h.symbol, "direction": h.direction,
                            "pnl": h.pnl, "trade_id": h.trade_id,
                            "entry_price": h.entry_price,
                        },
                    ))
                except Exception as e:
                    logger.warning("Failed to publish hedge.closed: %s", e)

        except Exception as e:
            logger.warning("Hedge reconciliation failed: %s", e)


# Module-level singleton
_hedge_bot = HedgeBot()


async def hedge_bot_status() -> dict:
    return _hedge_bot.get_full_status()


async def start_hedge_bot(config: dict | None = None):
    await _hedge_bot.start(config)


async def stop_hedge_bot():
    return await _hedge_bot.stop()


async def hedge_bot_trades() -> list:
    return _hedge_bot.get_trades()


async def hedge_bot_config() -> dict:
    return _hedge_bot.get_config()


async def update_hedge_bot_config(updates: dict) -> dict:
    _hedge_bot.update_config(updates)
    return _hedge_bot.get_config()
