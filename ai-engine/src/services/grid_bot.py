"""Grid Bot — Automated grid trading engine.

Fiyat aralığını eşit grid'lere böler, her grid sınırında alım/satım yapar.
Paper mode'da simüle edilir; live mod için exchange bağlantısı gerekir.
"""

from __future__ import annotations

import asyncio
import logging
import time
import uuid
from dataclasses import dataclass, field
from typing import Optional

import httpx
import structlog

logger = structlog.get_logger()


@dataclass
class GridBotConfig:
    symbol: str = "BTCUSDT"
    lower_price: float = 0.0
    upper_price: float = 0.0
    grid_count: int = 10
    total_investment: float = 1000.0
    leverage: int = 1
    stop_loss: Optional[float] = None
    take_profit: Optional[float] = None
    is_paper: bool = True


@dataclass
class GridLevel:
    index: int
    price: float
    order_size: float   # USDT per grid
    quantity: float     # coin quantity at this price level


@dataclass
class GridBotState:
    bot_id: str
    config: GridBotConfig
    status: str = "stopped"          # stopped | running | paused
    started_at: Optional[float] = None
    grid_levels: list[GridLevel] = field(default_factory=list)
    triggered_count: int = 0
    total_pnl: float = 0.0
    total_pnl_pct: float = 0.0
    current_price: float = 0.0
    orders_placed: int = 0
    last_triggered_at: float = 0.0  # cooldown: prevents same level firing every tick


# In-memory registry: bot_id -> GridBotState
_grid_bots: dict[str, GridBotState] = {}


class GridBotService:
    """Manages Grid Bot lifecycle and calculation."""

    SLIPPAGE_PCT = 0.0005
    COMMISSION_PCT = 0.001

    # ------------------------------------------------------------------ #
    # Public helpers
    # ------------------------------------------------------------------ #

    def calculate_grid_levels(self, config: GridBotConfig) -> list[GridLevel]:
        """Divide [lower_price, upper_price] into grid_count levels."""
        n = config.grid_count
        lower = config.lower_price
        upper = config.upper_price

        if n < 2 or lower <= 0 or upper <= lower:
            return []

        step = (upper - lower) / n
        order_size = config.total_investment / n   # USDT per grid

        levels: list[GridLevel] = []
        for i in range(n + 1):
            price = round(lower + step * i, 8)
            quantity = round(order_size / price, 8) if price > 0 else 0.0
            levels.append(GridLevel(index=i, price=price, order_size=order_size, quantity=quantity))

        return levels

    def calculate_expected_profit(self, config: GridBotConfig) -> dict:
        """Estimate expected profit based on grid spacing and investment."""
        n = config.grid_count
        lower = config.lower_price
        upper = config.upper_price

        if n < 2 or lower <= 0 or upper <= lower:
            return {"error": "Invalid config"}

        grid_spacing = (upper - lower) / n
        grid_spacing_pct = grid_spacing / lower * 100
        order_size_usdt = config.total_investment / n

        # Each filled grid generates: (grid_spacing / entry_price) * order_size - 2 commissions
        # Approximate: profit_per_grid ≈ grid_spacing_pct/100 * order_size - 2 * commission
        commission_per_grid = order_size_usdt * self.COMMISSION_PCT * 2
        profit_per_grid = (grid_spacing_pct / 100) * order_size_usdt - commission_per_grid

        # Assumptions: price oscillates through all grids once per day
        daily_cycles = 2   # conservative estimate
        daily_pnl = profit_per_grid * n * daily_cycles
        weekly_pnl = daily_pnl * 7
        monthly_pnl = daily_pnl * 30

        daily_roi = daily_pnl / config.total_investment * 100
        monthly_roi = monthly_pnl / config.total_investment * 100

        return {
            "grid_spacing_usdt": round(grid_spacing, 4),
            "grid_spacing_pct": round(grid_spacing_pct, 3),
            "order_size_usdt": round(order_size_usdt, 2),
            "profit_per_grid_usdt": round(profit_per_grid, 4),
            "commission_per_grid_usdt": round(commission_per_grid, 6),
            "est_daily_pnl_usdt": round(daily_pnl, 2),
            "est_weekly_pnl_usdt": round(weekly_pnl, 2),
            "est_monthly_pnl_usdt": round(monthly_pnl, 2),
            "est_daily_roi_pct": round(daily_roi, 3),
            "est_monthly_roi_pct": round(monthly_roi, 2),
            "note": "Estimate assumes 2 full-range cycles/day. Actual results vary.",
        }

    def calculate(self, config: GridBotConfig) -> dict:
        """Full calculation: grid levels + profit estimates."""
        levels = self.calculate_grid_levels(config)
        profit = self.calculate_expected_profit(config)

        return {
            "symbol": config.symbol,
            "lower_price": config.lower_price,
            "upper_price": config.upper_price,
            "grid_count": config.grid_count,
            "total_investment": config.total_investment,
            "leverage": config.leverage,
            "grid_levels": [
                {"index": l.index, "price": l.price,
                 "order_size_usdt": l.order_size, "quantity": l.quantity}
                for l in levels
            ],
            "profit_estimate": profit,
        }

    # ------------------------------------------------------------------ #
    # Bot lifecycle
    # ------------------------------------------------------------------ #

    def start(self, config: GridBotConfig) -> GridBotState:
        """Start a new grid bot instance."""
        bot_id = f"grid-{uuid.uuid4().hex[:8]}"
        levels = self.calculate_grid_levels(config)

        state = GridBotState(
            bot_id=bot_id,
            config=config,
            status="running",
            started_at=time.time(),
            grid_levels=levels,
        )
        _grid_bots[bot_id] = state

        logger.info(
            "grid_bot_started",
            bot_id=bot_id,
            symbol=config.symbol,
            grids=config.grid_count,
            is_paper=config.is_paper,
        )
        return state

    def stop(self, bot_id: str) -> Optional[GridBotState]:
        """Stop an active grid bot."""
        state = _grid_bots.get(bot_id)
        if state:
            state.status = "stopped"
            logger.info("grid_bot_stopped", bot_id=bot_id)
        return state

    def get_status(self, bot_id: str) -> Optional[dict]:
        """Return current bot state as dict."""
        state = _grid_bots.get(bot_id)
        if not state:
            return None
        return _state_to_dict(state)

    def list_all(self) -> list[dict]:
        """Return all grid bot states."""
        return [_state_to_dict(s) for s in _grid_bots.values()]

    async def update_price(self, bot_id: str) -> None:
        """Fetch current price and simulate grid trigger (paper mode)."""
        state = _grid_bots.get(bot_id)
        if not state or state.status != "running":
            return

        try:
            async with httpx.AsyncClient(timeout=5) as client:
                resp = await client.get(
                    f"https://api.binance.com/api/v3/ticker/price?symbol={state.config.symbol}"
                )
                resp.raise_for_status()
                price = float(resp.json()["price"])

            state.current_price = price
            _simulate_paper_fill(state, price)

        except Exception as exc:
            logger.warning("grid_bot_price_update_failed", bot_id=bot_id, error=str(exc))


_GRID_TRIGGER_COOLDOWN_S = 60  # seconds between fills for the same grid level


def _simulate_paper_fill(state: GridBotState, current_price: float) -> None:
    """Simulate grid trigger when price crosses a grid level (paper mode).

    Cooldown guard: a fill can only occur once per _GRID_TRIGGER_COOLDOWN_S seconds
    to prevent the same level from triggering on every rapid price-update tick.
    """
    if not state.config.is_paper or not state.grid_levels:
        return

    now = time.time()
    if now - state.last_triggered_at < _GRID_TRIGGER_COOLDOWN_S:
        return  # cooldown: skip until enough time has passed

    # Find crossed levels (simplistic: check if current_price is near any level ±0.1%)
    for level in state.grid_levels:
        if level.price <= 0:
            continue
        distance_pct = abs(current_price - level.price) / level.price * 100
        if distance_pct < 0.1:   # within 0.1% of a grid level
            # Simulate fill: earn grid_spacing profit
            commission = level.order_size * 0.001 * 2
            grid_spacing = (state.config.upper_price - state.config.lower_price) / state.config.grid_count
            profit = (grid_spacing / level.price) * level.order_size - commission
            state.total_pnl += profit
            state.triggered_count += 1
            state.orders_placed += 2  # buy + sell
            state.last_triggered_at = now
            if state.config.total_investment > 0:
                state.total_pnl_pct = state.total_pnl / state.config.total_investment * 100
            break  # one trigger per price check


def _state_to_dict(state: GridBotState) -> dict:
    cfg = state.config
    uptime_s = int(time.time() - state.started_at) if state.started_at else 0
    return {
        "bot_id": state.bot_id,
        "symbol": cfg.symbol,
        "status": state.status,
        "is_paper": cfg.is_paper,
        "lower_price": cfg.lower_price,
        "upper_price": cfg.upper_price,
        "grid_count": cfg.grid_count,
        "total_investment": cfg.total_investment,
        "leverage": cfg.leverage,
        "current_price": state.current_price,
        "total_pnl": round(state.total_pnl, 4),
        "total_pnl_pct": round(state.total_pnl_pct, 4),
        "triggered_count": state.triggered_count,
        "orders_placed": state.orders_placed,
        "uptime_seconds": uptime_s,
    }


# Singleton
grid_bot_service = GridBotService()
