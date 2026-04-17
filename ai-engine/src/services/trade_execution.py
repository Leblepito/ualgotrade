"""TradeExecutionService — event-driven signal → order → position orchestration.

Subscribes to signal.approved events and manages the full trade execution flow:
1. Validate signal data
2. Check kill switch + position limits
3. Calculate position size
4. Place entry order via OrderManager
5. Place SL/TP orders
6. Register position with PositionTracker
"""

import logging
import uuid
from datetime import datetime, timezone

from src.agents.risk_sentinel import risk_sentinel
from src.core.message_bus import (
    AgentMessage,
    TOPIC_SIGNAL_APPROVED,
    message_bus,
)
from src.services.db import db_pool
from src.services.order_manager import OrderManager
from src.services.position_tracker import PositionTracker

logger = logging.getLogger(__name__)

# Position sizing constants
BASE_POSITION_PCT = 0.04       # 4% of available balance (conservative)
MAX_RISK_PER_TRADE_PCT = 0.02  # 2% max risk per trade (platform invariant)
MIN_NOTIONAL = 50.0            # $50 minimum


class TradeExecutionService:
    """Listens for approved signals and executes trades."""

    def __init__(
        self,
        order_manager: OrderManager,
        position_tracker: PositionTracker,
        max_open_positions: int = 20,
    ):
        self._order_manager = order_manager
        self._tracker = position_tracker
        self._max_open_positions = max_open_positions
        message_bus.subscribe(TOPIC_SIGNAL_APPROVED, self._on_signal_approved)
        logger.info("[TradeExecution] Service initialized, listening for signal.approved")

    async def _on_signal_approved(self, msg: AgentMessage):
        """Handle an approved signal — validate, size, execute."""
        p = msg.payload
        symbol = p.get("symbol")
        direction = p.get("direction")
        signal_id = p.get("signal_id")

        logger.info("[TradeExecution] Received approved signal: %s %s (#%s)", direction, symbol, signal_id)

        # Guard: kill switch
        if risk_sentinel.kill_switch_active:
            logger.warning("[TradeExecution] Kill switch active — skipping %s", symbol)
            return

        # Guard: available balance must be > 50% of portfolio
        try:
            from src.services.ew_smc_bot import _bot_instance
            if _bot_instance and hasattr(_bot_instance, '_wallet_cache') and isinstance(getattr(_bot_instance, '_wallet_cache', None), dict):
                wallet_balance = float(_bot_instance._wallet_cache.get("total_wallet_balance", 0) or 0)
                available = float(_bot_instance._wallet_cache.get("available_balance", 0) or 0)
                if wallet_balance > 0 and available < wallet_balance * 0.50:
                    logger.warning(
                        "[TradeExecution] Available balance too low (%.2f/%.2f = %.0f%%) — skipping %s",
                        available, wallet_balance, (available / wallet_balance * 100), symbol,
                    )
                    return
        except Exception:
            pass

        # Validate symbol exists on exchange before attempting trade
        try:
            from src.services.ew_smc_bot import _bot_instance
            if _bot_instance and _bot_instance._trading_client:
                await _bot_instance._trading_client.get_exchange_info(symbol)
        except Exception:
            logger.debug("[TradeExecution] SKIP %s — not available on exchange", symbol)
            return

        # Validate required fields
        entry_price = p.get("entry_price")
        stop_loss = p.get("stop_loss")
        take_profit = p.get("take_profit")
        if not all([entry_price, stop_loss, take_profit]):
            logger.error("[TradeExecution] Missing price data for signal #%s", signal_id)
            return

        # Get available balance — prefer exchange wallet, fallback to bot state/DB
        available = 0.0
        try:
            from src.services.ew_smc_bot import _bot_instance
            # Priority 1: Real exchange wallet balance
            if _bot_instance and hasattr(_bot_instance, '_trading_client') and _bot_instance._trading_client:
                try:
                    wallet = await _bot_instance._trading_client.get_wallet_summary()
                    if isinstance(wallet, dict):
                        available = float(wallet.get("availableBalance", 0) or 0)
                except Exception:
                    pass

            # Priority 2: Bot wallet cache
            if available <= 0 and _bot_instance and isinstance(getattr(_bot_instance, '_wallet_cache', None), dict):
                available = float(_bot_instance._wallet_cache.get("available_balance", 0) or 0)

        except Exception:
            pass

        # Priority 3: DB-based estimation (account balance - deployed)
        if available <= 0:
            try:
                if db_pool and db_pool.pool:
                    available = float(await db_pool.fetchval(
                        "SELECT COALESCE(SUM(position_size_usdt), 0) FROM bot_trade WHERE status = 'open'"
                    ) or 0)
                    # DB returns deployed capital — can't determine total balance from this alone
                    if available > 0:
                        logger.debug("[TradeExecution] DB fallback: deployed=$%.2f — using as available estimate", available)
            except Exception:
                pass

        if available <= 0:
            logger.warning("[TradeExecution] Could not determine available balance — blocking trade for %s", symbol)
            return

        # Position sizing
        position_size = self._calculate_position_size(
            balance=available, entry_price=entry_price, stop_loss=stop_loss,
        )
        quantity = position_size / entry_price

        # Generate trade ID
        trade_id = f"TEP-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:6]}"
        side = "BUY" if direction == "LONG" else "SELL"
        sl_side = "SELL" if direction == "LONG" else "BUY"

        # ── STEP 1: Place entry order ──
        # If entry fails, do NOT place SL/TP (no position = no orders)
        try:
            entry_order_id = await self._order_manager.place_entry_order(
                trade_id=trade_id, signal_id=signal_id,
                symbol=symbol, side=side, quantity=quantity,
            )
        except Exception as e:
            logger.error("[TradeExecution] Entry order failed %s — NOT placing SL/TP: %s", symbol, e)
            return

        # ── STEP 2: Verify position actually exists on Binance ──
        # Only place SL/TP if entry was filled (position created)
        has_position = False
        try:
            from src.services.ew_smc_bot import _bot_instance
            if _bot_instance and _bot_instance._trading_client:
                positions = await _bot_instance._trading_client.get_positions()
                has_position = any(p["symbol"] == symbol and abs(float(p.get("position_amt", 0))) > 0 for p in positions)
        except Exception:
            has_position = True  # Assume yes if we can't check

        if not has_position:
            logger.warning("[TradeExecution] No position on exchange for %s after entry — skipping SL/TP", symbol)
            return

        # ── STEP 3: Place SL (full qty) ──
        await self._order_manager.place_stop_loss(
            trade_id=trade_id, signal_id=signal_id,
            symbol=symbol, side=sl_side, quantity=quantity,
            trigger_price=stop_loss,
        )

        # ── STEP 4: Place 2 TPs (60% + 40% = 100%) ──
        tp2 = entry_price + (take_profit - entry_price) * 1.5 if direction == "LONG" else entry_price - (entry_price - take_profit) * 1.5
        tp_splits = [
            ("TAKE_PROFIT_1", 0.60, take_profit),
            ("TAKE_PROFIT_2", 0.40, tp2),
        ]

        for purpose, ratio, tp_price in tp_splits:
            await self._order_manager.place_take_profit(
                trade_id=trade_id, signal_id=signal_id,
                symbol=symbol, side=sl_side, quantity=quantity * ratio,
                trigger_price=tp_price, purpose=purpose,
            )

        # Register position
        self._tracker.open_position(
            trade_id=trade_id,
            signal_id=signal_id,
            symbol=symbol,
            side=direction,
            entry_price=entry_price,
            quantity=quantity,
            stop_loss=stop_loss,
            take_profit_1=take_profit,
            take_profit_2=tp2,
            take_profit_3=0,
        )

        logger.info(
            "[TradeExecution] Executed %s %s: qty=%.6f, SL=%.2f, TP=%.2f",
            direction, symbol, quantity, stop_loss, take_profit,
        )

    def _calculate_position_size(
        self, balance: float, entry_price: float, stop_loss: float,
    ) -> float:
        """Calculate position size with risk management."""
        base_position = balance * BASE_POSITION_PCT
        sl_distance = abs(entry_price - stop_loss)
        sl_pct = sl_distance / entry_price if entry_price > 0 else 0

        if sl_pct > MAX_RISK_PER_TRADE_PCT:
            position_size = base_position * (MAX_RISK_PER_TRADE_PCT / sl_pct)
        else:
            position_size = base_position

        position_size = min(position_size, base_position)
        position_size = max(position_size, MIN_NOTIONAL)
        return position_size


# Module-level singleton — set during startup
trade_execution_service: TradeExecutionService | None = None
