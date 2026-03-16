"""Range-Based Hedge Bot — runs inside AI Engine on Binance Futures Testnet.

Strategy: Identifies support/resistance range via ATR, opens LONG at support
and SHORT at resistance on the same coin using Binance Futures hedge mode.
Both positions can be open simultaneously. Uses USDC-margined pairs.

Connects to Binance testnet via the shared BinanceTradingClient.
"""

import asyncio
import logging
import os
import time
from dataclasses import dataclass, field

import httpx

from src.config import settings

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
    take_profit: float
    entry_time: float
    status: str = "open"  # open, closed
    pnl: float = 0.0
    sl_order_id: int = 0
    tp_order_id: int = 0


class HedgeBotConfig:
    def __init__(self):
        self.mode = "testnet"
        self.symbols = ["BTCUSDC", "ETHUSDC", "SOLUSDC"]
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


class HedgeBot:
    """Range-based hedge bot with real Binance testnet execution.

    Strategy:
    1. Fetch candles → calculate ATR-based support/resistance
    2. Price near support → open LONG (position_side=LONG)
    3. Price near resistance → open SHORT (position_side=SHORT)
    4. Both can be open simultaneously (Binance hedge mode)
    5. SL/TP placed for each position independently
    6. Uses USDC-margined futures on testnet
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
            except Exception as e:
                self._wallet_error = f"Wallet sync failed: {e}"
                logger.error("Wallet sync failed: %s", e)

            self.config.mode = "testnet" if is_testnet else "live"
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

        # Start scanning loop
        self._scan_task = asyncio.create_task(self._scan_loop())

    async def stop(self):
        self.is_running = False
        if self._scan_task:
            self._scan_task.cancel()
            try:
                await self._scan_task
            except asyncio.CancelledError:
                pass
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
            "strategy_description": "Long at support, short at resistance — USDC futures, hedge mode",
        }

    def get_trades(self) -> list:
        return [
            {
                "trade_id": h.trade_id, "symbol": h.symbol,
                "direction": h.direction, "entry_price": h.entry_price,
                "quantity": h.quantity, "stop_loss": h.stop_loss,
                "take_profit": h.take_profit, "pnl": h.pnl,
                "status": h.status, "entry_time": h.entry_time,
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

    async def _check_symbol(self, symbol: str):
        """Check if price is near S/R for a hedge entry.

        Uses WebSocket book ticker for real-time price (<10ms).
        Falls back to kline REST if WS not available.
        S/R levels recalculated from klines every scan cycle.
        """
        if not self._trading_client:
            return

        open_count = sum(1 for h in self.active_hedges if h.status == "open")
        if open_count >= self.config.max_hedge_positions:
            return

        open_for_symbol = [h for h in self.active_hedges if h.symbol == symbol and h.status == "open"]

        # Real-time price from WS (fallback to klines)
        price = 0
        if self._market_stream and self._market_stream.is_connected():
            price = self._market_stream.get_price(symbol)

        # S/R levels — recalculate from klines periodically
        sr = self._sr_cache.get(symbol)
        needs_sr_refresh = not sr or time.time() - sr.get("updated_at", 0) > self.config.scan_interval
        if needs_sr_refresh or price <= 0:
            klines = await self._fetch_klines(symbol, self.config.timeframe)
            sr = self._calculate_sr(klines)
            if not sr:
                return
            self._sr_cache[symbol] = {**sr, "updated_at": time.time()}
            if price <= 0:
                price = sr["current_price"]

        support = sr["support"]
        resistance = sr["resistance"]
        threshold = self.config.sr_touch_threshold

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

    async def _open_hedge(self, symbol: str, direction: str, price: float, entry_level: float, target_level: float):
        """Open a hedge position on Binance testnet."""
        if not self._trading_client:
            return

        try:
            info = await self._trading_client.get_exchange_info(symbol)

            # Position sizing: position_pct% of balance, max loss = max_risk_pct% of balance
            available = self.config.max_portfolio_usdt
            if self._wallet_cache and self._wallet_cache.get("available_balance"):
                available = self._wallet_cache["available_balance"]

            position_usdt = available * (self.config.position_pct / 100)

            # SL/TP based on config percentages
            if direction == "LONG":
                sl = price * (1 - self.config.hedge_sl_pct / 100)
                tp = price * (1 + self.config.hedge_tp_pct / 100)
                side = "BUY"
                position_side = "LONG"
            else:
                sl = price * (1 + self.config.hedge_sl_pct / 100)
                tp = price * (1 - self.config.hedge_tp_pct / 100)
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

            hedge = HedgePosition(
                trade_id=trade_id, symbol=symbol,
                direction=direction, position_side=position_side,
                entry_price=fill_price, quantity=fill_qty,
                stop_loss=self._trading_client.round_price(sl, info),
                take_profit=self._trading_client.round_price(tp, info),
                entry_time=time.time(),
            )

            # Place SL order
            sl_side = "SELL" if direction == "LONG" else "BUY"
            try:
                sl_order = await self._trading_client.create_stop_loss_order(
                    symbol=symbol, side=sl_side, quantity=fill_qty,
                    stop_price=hedge.stop_loss, position_side=position_side,
                )
                hedge.sl_order_id = sl_order.get("algoId", sl_order.get("orderId", 0))
            except Exception as e:
                logger.error("Hedge SL failed %s: %s", symbol, e)

            # Place TP order
            try:
                tp_order = await self._trading_client.create_take_profit_order(
                    symbol=symbol, side=sl_side, quantity=fill_qty,
                    stop_price=hedge.take_profit, position_side=position_side,
                )
                hedge.tp_order_id = tp_order.get("algoId", tp_order.get("orderId", 0))
            except Exception as e:
                logger.error("Hedge TP failed %s: %s", symbol, e)

            self.active_hedges.append(hedge)
            logger.info("HEDGE OPENED: %s %s qty=%.6f entry=$%.4f SL=$%.4f TP=$%.4f",
                        direction, symbol, fill_qty, fill_price, hedge.stop_loss, hedge.take_profit)

        except Exception as e:
            logger.error("Failed to open hedge %s %s: %s", direction, symbol, e)

    async def _reconcile_positions(self):
        """Check Binance positions and close hedges that no longer exist."""
        if not self._trading_client:
            return

        try:
            positions = await self._trading_client.get_positions()
            live_keys = set()
            for p in positions:
                ps = p.get("position_side", p.get("positionSide", ""))
                live_keys.add((p["symbol"], ps))

            stale = []
            for h in self.active_hedges:
                if h.status != "open":
                    continue
                if (h.symbol, h.position_side) not in live_keys:
                    stale.append(h)

            for h in stale:
                h.status = "closed"
                # Estimate PnL from entry vs current mark price (if available)
                try:
                    klines = await self._fetch_klines(h.symbol, "1m", 1)
                    if klines:
                        current_price = float(klines[-1][4])  # close price
                        if h.direction == "LONG":
                            h.pnl = (current_price - h.entry_price) * h.quantity
                        else:
                            h.pnl = (h.entry_price - current_price) * h.quantity
                        self.total_pnl += h.pnl
                except Exception:
                    pass
                self.active_hedges.remove(h)
                self.closed_hedges.append(h)
                logger.info("Hedge position closed: %s %s pnl=%.4f (no longer on exchange)", h.direction, h.symbol, h.pnl)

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
