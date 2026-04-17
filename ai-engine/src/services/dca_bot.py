"""DCA Bot — Dollar Cost Averaging automated trading engine.

Düzenli aralıklarla veya fiyat düşüşünde otomatik alım yapar.
Paper mode'da simüle edilir; live mod için exchange bağlantısı gerekir.
"""

from __future__ import annotations

import logging
import time
import uuid
from dataclasses import dataclass, field
from typing import Optional

import httpx
import structlog

logger = structlog.get_logger()

INTERVAL_SECONDS: dict[str, int] = {
    "1h": 3600,
    "4h": 14400,
    "1d": 86400,
    "1w": 604800,
}


@dataclass
class DCABotConfig:
    symbol: str = "BTCUSDT"
    order_amount: float = 100.0        # USDT per order
    interval: str = "1d"              # 1h | 4h | 1d | 1w
    deviation_threshold: float = 3.0  # % drop to trigger safety order
    deviation_multiplier: float = 2.0  # multiply order_amount for safety orders
    max_safety_orders: int = 3
    take_profit: float = 5.0          # % above average entry
    stop_loss: Optional[float] = None  # optional % stop
    is_paper: bool = True


@dataclass
class DCAEntry:
    price: float
    amount_usdt: float
    quantity: float
    is_safety: bool
    timestamp: float = field(default_factory=time.time)


@dataclass
class DCABotState:
    bot_id: str
    config: DCABotConfig
    status: str = "stopped"
    started_at: Optional[float] = None
    last_buy_time: float = 0.0
    last_safety_time: float = 0.0     # cooldown: prevents safety orders firing every tick
    entries: list[DCAEntry] = field(default_factory=list)
    safety_order_count: int = 0
    total_invested: float = 0.0
    average_entry_price: float = 0.0
    total_quantity: float = 0.0
    current_price: float = 0.0
    unrealized_pnl: float = 0.0
    unrealized_pnl_pct: float = 0.0
    total_pnl: float = 0.0            # realized
    cycles_completed: int = 0


# In-memory registry
_dca_bots: dict[str, DCABotState] = {}


class DCABotService:
    """Manages DCA Bot lifecycle and calculation."""

    COMMISSION_PCT = 0.001

    # ------------------------------------------------------------------ #
    # Calculation helpers
    # ------------------------------------------------------------------ #

    def calculate_projection(self, config: DCABotConfig, projection_days: int = 30) -> dict:
        """Project total accumulated coin and average cost after projection_days."""
        interval_sec = INTERVAL_SECONDS.get(config.interval, 86400)
        cycles_per_day = 86400 / interval_sec
        total_cycles = int(cycles_per_day * projection_days)

        # Base accumulation
        base_invested = total_cycles * config.order_amount
        # Safety orders: assume triggered once every N base orders
        safety_trigger_rate = 0.3   # 30% of intervals trigger a safety order (conservative)
        safety_cycles = int(total_cycles * safety_trigger_rate)
        safety_cycles = min(safety_cycles, config.max_safety_orders * (total_cycles // max(1, config.max_safety_orders)))
        safety_invested = safety_cycles * config.order_amount * config.deviation_multiplier

        total_invested = base_invested + safety_invested
        total_orders = total_cycles + safety_cycles

        # Commission cost
        total_commission = total_invested * self.COMMISSION_PCT

        return {
            "projection_days": projection_days,
            "total_cycles": total_cycles,
            "base_orders": total_cycles,
            "safety_orders_est": safety_cycles,
            "total_orders": total_orders,
            "base_invested_usdt": round(base_invested, 2),
            "safety_invested_usdt": round(safety_invested, 2),
            "total_invested_usdt": round(total_invested, 2),
            "total_commission_usdt": round(total_commission, 2),
            "interval": config.interval,
            "order_amount_usdt": config.order_amount,
            "take_profit_pct": config.take_profit,
            "note": "Safety orders assume 30% trigger rate. Actual results vary with market conditions.",
        }

    # ------------------------------------------------------------------ #
    # Bot lifecycle
    # ------------------------------------------------------------------ #

    def start(self, config: DCABotConfig) -> DCABotState:
        bot_id = f"dca-{uuid.uuid4().hex[:8]}"
        state = DCABotState(
            bot_id=bot_id,
            config=config,
            status="running",
            started_at=time.time(),
            last_buy_time=time.time(),
        )
        _dca_bots[bot_id] = state

        logger.info(
            "dca_bot_started",
            bot_id=bot_id,
            symbol=config.symbol,
            interval=config.interval,
            is_paper=config.is_paper,
        )
        return state

    def stop(self, bot_id: str) -> Optional[DCABotState]:
        state = _dca_bots.get(bot_id)
        if state:
            state.status = "stopped"
            logger.info("dca_bot_stopped", bot_id=bot_id)
        return state

    def get_status(self, bot_id: str) -> Optional[dict]:
        state = _dca_bots.get(bot_id)
        if not state:
            return None
        return _state_to_dict(state)

    def list_all(self) -> list[dict]:
        return [_state_to_dict(s) for s in _dca_bots.values()]

    async def update_price(self, bot_id: str) -> None:
        """Fetch price and evaluate DCA + safety order triggers (paper mode)."""
        state = _dca_bots.get(bot_id)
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
            _evaluate_dca_triggers(state, price)
            _update_unrealized_pnl(state, price)
            _check_take_profit(state, price)

        except Exception as exc:
            logger.warning("dca_bot_price_update_failed", bot_id=bot_id, error=str(exc))


def _evaluate_dca_triggers(state: DCABotState, current_price: float) -> None:
    """Determine if a base DCA order or safety order should fire (paper mode)."""
    if not state.config.is_paper:
        return

    now = time.time()
    interval_sec = INTERVAL_SECONDS.get(state.config.interval, 86400)

    # Base DCA: interval elapsed
    if now - state.last_buy_time >= interval_sec:
        _execute_paper_buy(state, current_price, is_safety=False)
        state.last_buy_time = now

    # Safety order: price dropped below average entry by deviation_threshold%
    # Cooldown: at least one full interval must pass between safety orders to prevent
    # rapid exhaustion of max_safety_orders when update_price() is called frequently.
    elif (
        state.average_entry_price > 0
        and state.safety_order_count < state.config.max_safety_orders
        and current_price < state.average_entry_price * (1 - state.config.deviation_threshold / 100)
        and now - state.last_safety_time >= interval_sec
    ):
        _execute_paper_buy(state, current_price, is_safety=True)
        state.last_safety_time = now


def _execute_paper_buy(state: DCABotState, price: float, is_safety: bool) -> None:
    """Record a paper buy entry."""
    cfg = state.config
    amount = cfg.order_amount * (cfg.deviation_multiplier if is_safety else 1.0)
    commission = amount * DCABotService.COMMISSION_PCT
    net_amount = amount - commission
    quantity = net_amount / price if price > 0 else 0.0

    entry = DCAEntry(
        price=price,
        amount_usdt=amount,
        quantity=quantity,
        is_safety=is_safety,
    )
    state.entries.append(entry)
    state.total_invested += amount
    state.total_quantity += quantity

    if state.total_quantity > 0:
        state.average_entry_price = state.total_invested / state.total_quantity

    if is_safety:
        state.safety_order_count += 1

    logger.info(
        "dca_paper_buy",
        bot_id=state.bot_id,
        price=price,
        amount=amount,
        is_safety=is_safety,
    )


def _update_unrealized_pnl(state: DCABotState, current_price: float) -> None:
    if state.total_quantity <= 0 or state.total_invested <= 0:
        state.unrealized_pnl = 0.0
        state.unrealized_pnl_pct = 0.0
        return

    market_value = state.total_quantity * current_price
    state.unrealized_pnl = round(market_value - state.total_invested, 4)
    state.unrealized_pnl_pct = round(state.unrealized_pnl / state.total_invested * 100, 4)


def _check_take_profit(state: DCABotState, current_price: float) -> None:
    """Simulate take-profit close in paper mode."""
    if (
        state.config.is_paper
        and state.average_entry_price > 0
        and state.total_quantity > 0
        and current_price >= state.average_entry_price * (1 + state.config.take_profit / 100)
    ):
        # Realize the profit
        sell_value = state.total_quantity * current_price
        commission = sell_value * DCABotService.COMMISSION_PCT
        realized = sell_value - commission - state.total_invested
        state.total_pnl += realized
        state.cycles_completed += 1

        logger.info(
            "dca_take_profit_hit",
            bot_id=state.bot_id,
            realized_pnl=round(realized, 4),
            cycle=state.cycles_completed,
        )

        # Reset position
        state.entries.clear()
        state.total_invested = 0.0
        state.total_quantity = 0.0
        state.average_entry_price = 0.0
        state.safety_order_count = 0
        state.unrealized_pnl = 0.0
        state.unrealized_pnl_pct = 0.0
        state.last_buy_time = time.time()


def _state_to_dict(state: DCABotState) -> dict:
    cfg = state.config
    uptime_s = int(time.time() - state.started_at) if state.started_at else 0
    return {
        "bot_id": state.bot_id,
        "symbol": cfg.symbol,
        "status": state.status,
        "is_paper": cfg.is_paper,
        "interval": cfg.interval,
        "order_amount": cfg.order_amount,
        "deviation_threshold": cfg.deviation_threshold,
        "max_safety_orders": cfg.max_safety_orders,
        "take_profit": cfg.take_profit,
        "current_price": state.current_price,
        "average_entry_price": round(state.average_entry_price, 4),
        "total_quantity": round(state.total_quantity, 8),
        "total_invested": round(state.total_invested, 2),
        "unrealized_pnl": round(state.unrealized_pnl, 4),
        "unrealized_pnl_pct": round(state.unrealized_pnl_pct, 4),
        "total_pnl": round(state.total_pnl, 4),
        "safety_order_count": state.safety_order_count,
        "cycles_completed": state.cycles_completed,
        "entry_count": len(state.entries),
        "uptime_seconds": uptime_s,
    }


# Singleton
dca_bot_service = DCABotService()
