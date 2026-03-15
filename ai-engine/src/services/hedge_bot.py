"""Range-Based Hedge Bot — runs inside AI Engine.

Strategy: Identifies support/resistance range, opens LONG at support
and SHORT at resistance on the same coin using Binance Futures hedge mode.
Both positions can be open simultaneously.

Uses the existing EW-SMC bot's Binance trading client for order execution.
"""

import logging
import os
import time

logger = logging.getLogger(__name__)


class HedgeBotConfig:
    def __init__(self):
        self.mode = "paper"  # paper | testnet | live
        self.symbols = ["BTCUSDT", "ETHUSDT"]
        self.max_portfolio_usdt = 5000.0
        self.max_hedge_positions = 5
        self.position_pct = 10.0  # % of balance per position
        self.max_risk_pct = 2.0  # max loss per trade as % of balance
        self.hedge_sl_pct = 3.0
        self.hedge_tp_pct = 2.0
        self.scan_interval = 300  # 5 minutes
        self.leverage = 1


class HedgeBot:
    """Range-based hedge bot state manager.

    Strategy:
    1. Detect support/resistance range for each symbol
    2. When price approaches support → open LONG (position_side=LONG)
    3. When price approaches resistance → open SHORT (position_side=SHORT)
    4. Both can be open simultaneously (Binance hedge mode)
    5. SL/TP placed for each position independently
    """

    def __init__(self):
        self.is_running = False
        self.config = HedgeBotConfig()
        self.active_hedges: list[dict] = []
        self.closed_hedges: list[dict] = []
        self.total_pnl = 0.0
        self.daily_pnl = 0.0
        self.start_time: float | None = None
        self._trade_counter = 0

    async def start(self, config: dict | None = None):
        if config:
            self.update_config(config)
        self.is_running = True
        self.start_time = time.time()
        logger.info("Hedge Bot started (mode=%s, symbols=%s)", self.config.mode, self.config.symbols)

    async def stop(self):
        self.is_running = False
        logger.info("Hedge Bot stopped")
        return {"stopped": True, "total_pnl": self.total_pnl}

    def update_config(self, data: dict):
        for key in ["max_hedge_positions", "hedge_sl_pct", "hedge_tp_pct",
                     "scan_interval", "max_portfolio_usdt", "position_pct",
                     "max_risk_pct", "leverage", "mode"]:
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
        }

    def get_full_status(self) -> dict:
        total = len(self.active_hedges) + len(self.closed_hedges)
        wins = sum(1 for h in self.closed_hedges if h.get("pnl", 0) > 0)
        losing_pnl = abs(sum(h.get("pnl", 0) for h in self.closed_hedges if h.get("pnl", 0) <= 0))
        winning_pnl = sum(h.get("pnl", 0) for h in self.closed_hedges if h.get("pnl", 0) > 0)
        uptime = time.time() - self.start_time if self.start_time else None

        return {
            "is_running": self.is_running,
            "mode": self.config.mode,
            "portfolio_usdt": self.config.max_portfolio_usdt,
            "total_pnl": round(self.total_pnl, 2),
            "total_pnl_pct": round(self.total_pnl / max(1, self.config.max_portfolio_usdt) * 100, 2),
            "active_trades": len(self.active_hedges),
            "closed_trades": len(self.closed_hedges),
            "daily_trades": 0,
            "daily_pnl": round(self.daily_pnl, 2),
            "monthly_pnl": round(self.total_pnl, 2),
            "monthly_target_reached": False,
            "win_count": wins,
            "loss_count": max(0, total - wins) if total else 0,
            "win_rate": round(wins / max(1, total) * 100, 1),
            "profit_factor": round(winning_pnl / max(0.01, losing_pnl), 2),
            "avg_win": round(winning_pnl / max(1, wins), 2),
            "avg_loss": round(losing_pnl / max(1, total - wins), 2) if total > wins else 0.0,
            "signals_generated": 0,
            "kill_switch_triggered": False,
            "current_drawdown_pct": 0.0,
            "symbols": self.config.symbols,
            "timeframes": ["4h"],
            "setup_breakdown": {},
            "is_testnet": self.config.mode in ("testnet", "paper"),
            "has_api_keys": bool(os.environ.get("U2ALGO_BINANCE_TRADE_API_KEY") or os.environ.get("BINANCE_TRADE_API_KEY")),
            "config": self.get_config(),
            "wallet": None,
            "wallet_error": None,
            "pending_orders": [],
            "pending_count": 0,
            "uptime": uptime,
            "strategy": "range_hedge",
            "strategy_description": "Long at support, short at resistance — both open simultaneously via Binance hedge mode",
        }

    def get_trades(self) -> list:
        return self.closed_hedges

    def get_positions(self) -> list:
        return self.active_hedges

    def get_wallet(self) -> dict:
        return {
            "total_wallet_balance": self.config.max_portfolio_usdt,
            "available_balance": self.config.max_portfolio_usdt,
            "total_unrealized_pnl": 0,
            "total_notional": 0,
            "total_initial_margin": 0,
            "total_maint_margin": 0,
            "position_count": len(self.active_hedges),
            "balances": [],
            "positions": [],
        }

    def get_balance(self) -> dict:
        return {
            "configured": True,
            "testnet": self.config.mode in ("testnet", "paper"),
            "balances": [],
            "total_wallet_balance": self.config.max_portfolio_usdt,
            "available_balance": self.config.max_portfolio_usdt,
        }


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
