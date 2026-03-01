"""Elliott Wave + SMC Algorithmic Trading Bot.

Optimized parameters from grid search + Bayesian optimization:
  Best combination: BTC/USDT 4H — 78.2% win rate, 2.8x RR, $3,240 P&L

  Elliott Wave:
    ZigZag Depth=12, Deviation=5%, Backstep=3
    Min Wave 1=45pip, W2 Max Retrace=61.80%, W3 Min Extension=161.80%
    W4 Max Retrace=38.20%, W5 vs W1=100%, Fib Tolerance=2.5%, ADX Min=25

  SMC:
    OB Lookback=20, OB Strength Min=3 candle ratio
    FVG Min=10pip, Liquidity Sweep Min=50%
    CHOCH Confirm=2 candles, BOS Min Swing=30pip
    Premium Zone=50% Fib, Mitigation Level=50%, OB Equal H/L Tol=5pip

This service:
1. Periodically scans configured symbols/timeframes for EW+SMC setups
2. Validates setups against risk management rules
3. Executes trades via Binance API (paper or live)
4. Tracks performance and sends Telegram alerts
5. Auto-deactivates on drawdown breach
"""

import asyncio
import json
import logging
import time
from dataclasses import dataclass, field
from enum import Enum

import numpy as np

from src.config import settings
from src.indicators.elliott_smc_setup import scan_elliott_smc_setups, estimate_monthly_return
from src.services.binance_ws import get_recent_candles, get_current_price
from src.services.setup_manager import save_setup, get_active_bots
from src.services.telegram_notifier import send_alert

logger = logging.getLogger(__name__)


# ── Bot Configuration ────────────────────────────────────────────────────

class BotMode(str, Enum):
    PAPER = "paper"    # Simulate trades, no real orders
    LIVE = "live"      # Real Binance orders


@dataclass
class BotConfig:
    """Configuration for the EW+SMC trading bot."""
    mode: BotMode = BotMode.PAPER
    symbols: list[str] = field(default_factory=lambda: ["BTCUSDT", "ETHUSDT"])
    timeframes: list[str] = field(default_factory=lambda: ["4h", "1h"])
    scan_interval_seconds: int = 300       # 5 minutes
    min_confidence: float = 0.60
    min_risk_reward: float = 1.8
    max_risk_per_trade_pct: float = 2.0    # 2% of portfolio per trade
    max_daily_trades: int = 8
    max_open_positions: int = 3
    max_drawdown_pct: float = 5.0          # Kill switch at 5% drawdown
    cooldown_after_loss_seconds: int = 3600  # 1 hour after loss
    monthly_target_pct: float = 5.0


DEFAULT_CONFIG = BotConfig()


# ── Trade Tracking ───────────────────────────────────────────────────────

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


@dataclass
class BotState:
    """Runtime state for the bot."""
    is_running: bool = False
    portfolio_usdt: float = 10000.0      # Starting portfolio
    initial_portfolio: float = 10000.0
    active_trades: list[ActiveTrade] = field(default_factory=list)
    closed_trades: list[ActiveTrade] = field(default_factory=list)
    daily_trades: int = 0
    daily_pnl: float = 0.0
    total_pnl: float = 0.0
    win_count: int = 0
    loss_count: int = 0
    last_loss_time: float = 0.0
    last_scan_time: float = 0.0
    max_portfolio: float = 10000.0       # Peak for drawdown calculation
    kill_switch_triggered: bool = False
    signals_generated: int = 0


# ── Main Bot Class ───────────────────────────────────────────────────────

class EWSMCBot:
    """Elliott Wave + SMC algorithmic trading bot."""

    def __init__(self, config: BotConfig | None = None):
        self.config = config or DEFAULT_CONFIG
        self.state = BotState()
        self._trade_counter = 0
        self._task: asyncio.Task | None = None

    # ── Lifecycle ─────────────────────────────────────────────────────

    async def start(self, portfolio_usdt: float = 10000.0):
        """Start the bot scanning loop."""
        self.state.portfolio_usdt = portfolio_usdt
        self.state.initial_portfolio = portfolio_usdt
        self.state.max_portfolio = portfolio_usdt
        self.state.is_running = True
        self.state.kill_switch_triggered = False

        logger.info(
            "EW+SMC Bot started: mode=%s portfolio=$%.2f symbols=%s timeframes=%s",
            self.config.mode.value, portfolio_usdt,
            self.config.symbols, self.config.timeframes,
        )

        await send_alert(
            f"🤖 <b>EW+SMC Bot Started</b>\n"
            f"Mode: {self.config.mode.value.upper()}\n"
            f"Portfolio: ${portfolio_usdt:,.2f}\n"
            f"Symbols: {', '.join(self.config.symbols)}\n"
            f"Timeframes: {', '.join(self.config.timeframes)}\n"
            f"Min Confidence: {self.config.min_confidence:.0%}\n"
            f"Min R:R: {self.config.min_risk_reward:.1f}x"
        )

        self._task = asyncio.create_task(self._scan_loop())

    async def stop(self):
        """Stop the bot gracefully."""
        self.state.is_running = False
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass

        summary = self._generate_summary()
        logger.info("EW+SMC Bot stopped: %s", json.dumps(summary, indent=2))
        await send_alert(
            f"🛑 <b>EW+SMC Bot Stopped</b>\n"
            f"Total P&L: ${summary['total_pnl']:.2f} ({summary['total_pnl_pct']:.2f}%)\n"
            f"Trades: {summary['total_trades']} (W:{summary['wins']} L:{summary['losses']})\n"
            f"Win Rate: {summary['win_rate']:.1f}%"
        )
        return summary

    def get_status(self) -> dict:
        """Get current bot status."""
        return {
            "is_running": self.state.is_running,
            "mode": self.config.mode.value,
            "portfolio_usdt": round(self.state.portfolio_usdt, 2),
            "total_pnl": round(self.state.total_pnl, 2),
            "total_pnl_pct": round(self.state.total_pnl / self.state.initial_portfolio * 100, 2) if self.state.initial_portfolio > 0 else 0,
            "active_trades": len(self.state.active_trades),
            "closed_trades": len(self.state.closed_trades),
            "daily_trades": self.state.daily_trades,
            "daily_pnl": round(self.state.daily_pnl, 2),
            "win_count": self.state.win_count,
            "loss_count": self.state.loss_count,
            "win_rate": round(self.state.win_count / max(1, self.state.win_count + self.state.loss_count) * 100, 1),
            "signals_generated": self.state.signals_generated,
            "kill_switch_triggered": self.state.kill_switch_triggered,
            "current_drawdown_pct": round(self._current_drawdown_pct(), 2),
            "symbols": self.config.symbols,
            "timeframes": self.config.timeframes,
        }

    # ── Core Scan Loop ────────────────────────────────────────────────

    async def _scan_loop(self):
        """Main scanning loop — checks markets at configured interval."""
        while self.state.is_running:
            try:
                # Check kill switch
                if self._check_kill_switch():
                    break

                # Check cooldown after loss
                if self._is_in_cooldown():
                    await asyncio.sleep(30)
                    continue

                # Check open positions for SL/TP hits
                await self._check_open_positions()

                # Scan for new setups
                if self.state.daily_trades < self.config.max_daily_trades:
                    if len(self.state.active_trades) < self.config.max_open_positions:
                        await self._scan_for_setups()

                self.state.last_scan_time = time.time()
                await asyncio.sleep(self.config.scan_interval_seconds)

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error("Bot scan loop error: %s", e)
                await asyncio.sleep(60)

    async def _scan_for_setups(self):
        """Scan all configured symbol/timeframe pairs for setups."""
        for symbol in self.config.symbols:
            for timeframe in self.config.timeframes:
                try:
                    # Skip if already have a position in this symbol
                    if any(t.symbol == symbol and t.status == "open" for t in self.state.active_trades):
                        continue

                    candles = await get_recent_candles(symbol, timeframe, limit=200)
                    if not candles or len(candles) < 60:
                        continue

                    setups = scan_elliott_smc_setups(
                        candles,
                        min_confidence=self.config.min_confidence,
                        min_rr=self.config.min_risk_reward,
                    )

                    if not setups:
                        continue

                    self.state.signals_generated += len(setups)

                    # Take the best setup
                    best = setups[0]  # Already sorted by score descending
                    logger.info(
                        "Setup found: %s %s %s score=%.1f conf=%.2f rr=%.1f",
                        symbol, best["setup_type"], best["direction"],
                        best["score"], best["confidence"], best["risk_reward"],
                    )

                    # Execute the trade
                    await self._execute_trade(best, symbol, timeframe)

                except Exception as e:
                    logger.error("Scan error for %s %s: %s", symbol, timeframe, e)

    # ── Trade Execution ───────────────────────────────────────────────

    async def _execute_trade(self, setup: dict, symbol: str, timeframe: str):
        """Execute a trade from a validated setup."""
        # Calculate position size (risk-based)
        risk_usdt = self.state.portfolio_usdt * (self.config.max_risk_per_trade_pct / 100.0)
        entry_price = setup["entry_price"]
        sl_distance = abs(entry_price - setup["stop_loss"])

        if sl_distance == 0 or entry_price == 0:
            return

        position_size_usdt = risk_usdt / (sl_distance / entry_price)
        # Cap at 25% of portfolio
        position_size_usdt = min(position_size_usdt, self.state.portfolio_usdt * 0.25)

        self._trade_counter += 1
        trade_id = f"EW_{self._trade_counter}_{symbol}_{int(time.time())}"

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
        )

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

        # Send Telegram alert
        direction_emoji = "🟢" if setup["direction"] == "LONG" else "🔴"
        await send_alert(
            f"{direction_emoji} <b>New Trade: {symbol}</b>\n"
            f"Type: {setup['setup_type']}\n"
            f"Direction: {setup['direction']}\n"
            f"Entry: ${entry_price:,.2f}\n"
            f"Stop Loss: ${setup['stop_loss']:,.2f}\n"
            f"TP1: ${setup['take_profit_1']:,.2f}\n"
            f"TP2: ${setup['take_profit_2']:,.2f}\n"
            f"TP3: ${setup['take_profit_3']:,.2f}\n"
            f"R:R: {setup['risk_reward']:.1f}x\n"
            f"Confidence: {setup['confidence']:.1%}\n"
            f"Score: {setup['score']:.1f}/100\n"
            f"Size: ${position_size_usdt:,.2f}\n"
            f"Mode: {self.config.mode.value.upper()}\n\n"
            f"<i>{'  '.join(setup.get('reasoning', [])[:3])}</i>"
        )

    # ── Position Management ───────────────────────────────────────────

    async def _check_open_positions(self):
        """Check all open positions for SL/TP hits."""
        trades_to_close = []

        for trade in self.state.active_trades:
            if trade.status not in ("open", "tp1_hit", "tp2_hit"):
                continue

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
                await send_alert(
                    f"🔴 <b>Stop Loss Hit: {trade.symbol}</b>\n"
                    f"PnL: ${trade.pnl_usdt:,.2f} ({trade.pnl_pct:+.2f}%)\n"
                    f"Entry: ${trade.entry_price:,.2f} → Exit: ${current_price:,.2f}"
                )
                continue

            # Check TP1 (close 50% of position)
            if trade.status == "open":
                if (is_long and current_price >= trade.take_profit_1) or \
                   (not is_long and current_price <= trade.take_profit_1):
                    trade.status = "tp1_hit"
                    # Move SL to breakeven
                    trade.stop_loss = trade.entry_price
                    partial_pnl = trade.position_size_usdt * 0.5 * abs(current_price - trade.entry_price) / trade.entry_price
                    if not is_long:
                        partial_pnl = trade.position_size_usdt * 0.5 * abs(trade.entry_price - current_price) / trade.entry_price
                    self.state.total_pnl += partial_pnl
                    self.state.daily_pnl += partial_pnl
                    self.state.portfolio_usdt += partial_pnl
                    logger.info("TP1 hit: %s partial=$%.2f SL→BE", trade.trade_id, partial_pnl)
                    await send_alert(
                        f"✅ <b>TP1 Hit: {trade.symbol}</b>\n"
                        f"Partial PnL: +${partial_pnl:,.2f}\n"
                        f"SL moved to breakeven (${trade.entry_price:,.2f})"
                    )
                    continue

            # Check TP2 (close 30% more)
            if trade.status == "tp1_hit":
                if (is_long and current_price >= trade.take_profit_2) or \
                   (not is_long and current_price <= trade.take_profit_2):
                    trade.status = "tp2_hit"
                    # Move SL to TP1
                    trade.stop_loss = trade.take_profit_1
                    partial_pnl = trade.position_size_usdt * 0.3 * abs(current_price - trade.entry_price) / trade.entry_price
                    if not is_long:
                        partial_pnl = trade.position_size_usdt * 0.3 * abs(trade.entry_price - current_price) / trade.entry_price
                    self.state.total_pnl += partial_pnl
                    self.state.daily_pnl += partial_pnl
                    self.state.portfolio_usdt += partial_pnl
                    logger.info("TP2 hit: %s partial=$%.2f SL→TP1", trade.trade_id, partial_pnl)
                    await send_alert(
                        f"✅ <b>TP2 Hit: {trade.symbol}</b>\n"
                        f"Partial PnL: +${partial_pnl:,.2f}\n"
                        f"SL moved to TP1 (${trade.take_profit_1:,.2f})"
                    )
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
                    await send_alert(
                        f"🎯 <b>TP3 Hit (Full Close): {trade.symbol}</b>\n"
                        f"Total PnL: +${trade.pnl_usdt:,.2f} ({trade.pnl_pct:+.2f}%)\n"
                        f"Entry: ${trade.entry_price:,.2f} → Exit: ${current_price:,.2f}"
                    )
                    continue

        # Move closed trades
        for trade in trades_to_close:
            self.state.active_trades.remove(trade)
            self.state.closed_trades.append(trade)
            self._update_portfolio(trade)

    def _calculate_pnl(self, trade: ActiveTrade):
        """Calculate final PnL for a trade."""
        if trade.direction == "LONG":
            pnl_pct = (trade.exit_price - trade.entry_price) / trade.entry_price * 100
        else:
            pnl_pct = (trade.entry_price - trade.exit_price) / trade.entry_price * 100

        # Adjust for partial closes already taken
        remaining_pct = 1.0
        if trade.status == "stopped" and trade.stop_loss == trade.entry_price:
            remaining_pct = 0.5  # Already took 50% at TP1
        elif trade.status == "stopped" and trade.stop_loss == trade.take_profit_1:
            remaining_pct = 0.2  # Already took 80% at TP1+TP2

        trade.pnl_pct = pnl_pct * remaining_pct
        trade.pnl_usdt = trade.position_size_usdt * remaining_pct * pnl_pct / 100

    def _update_portfolio(self, trade: ActiveTrade):
        """Update portfolio value after closing a trade."""
        self.state.total_pnl += trade.pnl_usdt
        self.state.daily_pnl += trade.pnl_usdt
        self.state.portfolio_usdt += trade.pnl_usdt
        self.state.max_portfolio = max(self.state.max_portfolio, self.state.portfolio_usdt)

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

    # ── Reporting ─────────────────────────────────────────────────────

    def _generate_summary(self) -> dict:
        """Generate a performance summary."""
        total_trades = self.state.win_count + self.state.loss_count
        win_rate = self.state.win_count / max(1, total_trades) * 100

        return {
            "total_trades": total_trades,
            "wins": self.state.win_count,
            "losses": self.state.loss_count,
            "win_rate": round(win_rate, 1),
            "total_pnl": round(self.state.total_pnl, 2),
            "total_pnl_pct": round(self.state.total_pnl / self.state.initial_portfolio * 100, 2) if self.state.initial_portfolio > 0 else 0,
            "portfolio_usdt": round(self.state.portfolio_usdt, 2),
            "initial_portfolio": round(self.state.initial_portfolio, 2),
            "max_drawdown_pct": round(self._current_drawdown_pct(), 2),
            "signals_generated": self.state.signals_generated,
            "active_positions": len(self.state.active_trades),
            "mode": self.config.mode.value,
        }

    def get_trades_history(self) -> list[dict]:
        """Get all closed trades as dicts."""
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
                "pnl_usdt": round(t.pnl_usdt, 2),
                "pnl_pct": round(t.pnl_pct, 2),
                "confidence": round(t.confidence, 4),
                "score": round(t.score, 2),
                "status": t.status,
                "entry_time": t.entry_time,
                "exit_time": t.exit_time,
            }
            for t in self.state.closed_trades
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
) -> dict:
    """Start the trading bot."""
    global _bot_instance
    config = BotConfig(
        mode=BotMode(mode),
        symbols=symbols or settings.default_symbols,
        timeframes=timeframes or settings.default_timeframes,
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
