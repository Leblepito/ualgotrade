"""OrderGateway — Single entry point for ALL order placement.

Every order in u2Algo MUST go through this gateway. No bot, agent, or loop
may call BinanceTradingClient.create_*_order() directly.

Responsibilities:
- Per-symbol async lock to prevent concurrent orders on same symbol
- Deduplication: reject duplicate entry orders within cooldown window
- Position guard: check Binance positions before opening new ones
- Rate limiting: max N orders per minute
- Audit logging: every order attempt is recorded
- Kill switch check: refuse all orders when kill switch is active

Usage:
    gateway = OrderGateway(trading_client)
    result = await gateway.place_entry_order(symbol, side, qty, position_side, caller="scanner")
    result = await gateway.place_sl_order(symbol, side, qty, stop_price, position_side, caller="lifecycle")
    result = await gateway.place_tp_order(symbol, side, qty, stop_price, position_side, caller="lifecycle")
"""

import asyncio
import logging
import time
from typing import Optional

logger = logging.getLogger(__name__)

# Cooldown: same symbol+side entry within this window is rejected
ENTRY_COOLDOWN_SECONDS = 30.0

# Max orders per minute (across all symbols)
MAX_ORDERS_PER_MINUTE = 30

# Max SL/TP per symbol+positionSide (invariant: 1 SL + max 2 TP)
MAX_SL_PER_POSITION = 1
MAX_TP_PER_POSITION = 2


class OrderGateway:
    """Centralized order gateway — the ONLY path to Binance order placement."""

    def __init__(self, trading_client):
        self._client = trading_client
        # Per-symbol locks to serialize order operations
        self._symbol_locks: dict[str, asyncio.Lock] = {}
        # Track recent entry orders for deduplication
        # Key: (symbol, position_side) → timestamp of last entry
        self._recent_entries: dict[tuple[str, str], float] = {}
        # Track placed SL/TP counts per position
        # Key: (symbol, position_side) → {"sl": count, "tp": count}
        self._sl_tp_counts: dict[tuple[str, str], dict[str, int]] = {}
        # Rate limiting: list of order timestamps
        self._order_timestamps: list[float] = []
        # Kill switch flag
        self._kill_switch_active = False
        self._kill_switch_reason: str | None = None

    def _get_lock(self, symbol: str) -> asyncio.Lock:
        """Get or create a per-symbol lock."""
        if symbol not in self._symbol_locks:
            self._symbol_locks[symbol] = asyncio.Lock()
        return self._symbol_locks[symbol]

    def _check_rate_limit(self) -> bool:
        """Return True if within rate limits."""
        now = time.time()
        # Remove timestamps older than 60 seconds
        self._order_timestamps = [t for t in self._order_timestamps if now - t < 60]
        return len(self._order_timestamps) < MAX_ORDERS_PER_MINUTE

    def _record_order(self) -> None:
        """Record an order timestamp for rate limiting."""
        self._order_timestamps.append(time.time())

    def activate_kill_switch(self, reason: str) -> None:
        """Activate kill switch — all order placement is blocked."""
        self._kill_switch_active = True
        self._kill_switch_reason = reason
        logger.critical("ORDER_GATEWAY: Kill switch ACTIVATED — %s", reason)

    def deactivate_kill_switch(self) -> None:
        """Deactivate kill switch."""
        self._kill_switch_active = False
        self._kill_switch_reason = None
        logger.info("ORDER_GATEWAY: Kill switch deactivated")

    def reset_position_tracking(self, symbol: str, position_side: str) -> None:
        """Reset SL/TP tracking when a position is fully closed."""
        key = (symbol, position_side)
        self._sl_tp_counts.pop(key, None)
        self._recent_entries.pop(key, None)
        logger.info("ORDER_GATEWAY: Reset tracking for %s %s", symbol, position_side)

    def get_sl_tp_counts(self, symbol: str, position_side: str) -> dict[str, int]:
        """Get current SL/TP counts for a position."""
        key = (symbol, position_side)
        return self._sl_tp_counts.get(key, {"sl": 0, "tp": 0}).copy()

    # ── Entry Orders ──────────────────────────────────────────────────

    async def place_entry_order(
        self,
        symbol: str,
        side: str,
        quantity: float,
        position_side: str | None = None,
        *,
        caller: str = "unknown",
    ) -> dict:
        """Place a MARKET entry order (open position).

        Args:
            symbol: Trading pair (e.g. BTCUSDT)
            side: BUY or SELL
            quantity: Order quantity
            position_side: LONG or SHORT (hedge mode)
            caller: Who is placing this order (for audit)

        Returns:
            Exchange order response dict, or {"rejected": True, "reason": str}
        """
        pos_side = (position_side or ("LONG" if side.upper() == "BUY" else "SHORT")).upper()
        key = (symbol, pos_side)

        # Pre-checks (no lock needed)
        if self._kill_switch_active:
            reason = f"Kill switch active: {self._kill_switch_reason}"
            logger.warning("ORDER_GATEWAY: REJECTED entry %s %s by %s — %s", symbol, side, caller, reason)
            return {"rejected": True, "reason": reason}

        if not self._check_rate_limit():
            reason = f"Rate limit exceeded ({MAX_ORDERS_PER_MINUTE}/min)"
            logger.warning("ORDER_GATEWAY: REJECTED entry %s %s by %s — %s", symbol, side, caller, reason)
            return {"rejected": True, "reason": reason}

        lock = self._get_lock(symbol)
        async with lock:
            # Deduplication: reject if same symbol+side entry within cooldown
            last_entry = self._recent_entries.get(key, 0)
            elapsed = time.time() - last_entry
            if elapsed < ENTRY_COOLDOWN_SECONDS:
                reason = f"Duplicate entry — last entry {elapsed:.0f}s ago (cooldown {ENTRY_COOLDOWN_SECONDS}s)"
                logger.warning("ORDER_GATEWAY: REJECTED entry %s %s by %s — %s", symbol, side, caller, reason)
                return {"rejected": True, "reason": reason}

            # Position guard: check if already has position on exchange
            try:
                account = await self._client.get_account()
                for pos in account.get("positions", []):
                    if pos["symbol"] == symbol and pos.get("positionSide") == pos_side:
                        if float(pos.get("positionAmt", 0)) != 0:
                            reason = f"Already has {pos_side} position on {symbol} (qty={pos['positionAmt']})"
                            logger.warning("ORDER_GATEWAY: REJECTED entry %s %s by %s — %s", symbol, side, caller, reason)
                            return {"rejected": True, "reason": reason}
            except Exception as e:
                logger.warning("ORDER_GATEWAY: Position check failed for %s: %s — proceeding", symbol, e)

            # Place the order
            logger.info(
                "ORDER_GATEWAY: PLACING entry %s %s qty=%.6f positionSide=%s caller=%s",
                symbol, side, quantity, pos_side, caller,
            )
            try:
                result = await self._client.create_market_order(symbol, side, quantity, pos_side)
                self._recent_entries[key] = time.time()
                self._sl_tp_counts[key] = {"sl": 0, "tp": 0}
                self._record_order()
                logger.info(
                    "ORDER_GATEWAY: ENTRY FILLED %s %s qty=%.6f orderId=%s caller=%s",
                    symbol, side, quantity, result.get("orderId"), caller,
                )
                return result
            except Exception as e:
                logger.error(
                    "ORDER_GATEWAY: ENTRY FAILED %s %s qty=%.6f caller=%s — %s",
                    symbol, side, quantity, caller, e,
                )
                raise

    # ── Stop Loss Orders ──────────────────────────────────────────────

    async def place_sl_order(
        self,
        symbol: str,
        side: str,
        quantity: float,
        stop_price: float,
        position_side: str | None = None,
        *,
        caller: str = "unknown",
        force: bool = False,
    ) -> dict:
        """Place a STOP_MARKET (stop loss) order.

        Enforces invariant: max 1 SL per (symbol, positionSide).
        Set force=True only for legitimate SL replacement (e.g. breakeven move).
        """
        pos_side = (position_side or ("LONG" if side.upper() == "BUY" else "SHORT")).upper()
        key = (symbol, pos_side)

        if self._kill_switch_active:
            return {"rejected": True, "reason": f"Kill switch: {self._kill_switch_reason}"}

        if not self._check_rate_limit():
            return {"rejected": True, "reason": "Rate limit exceeded"}

        lock = self._get_lock(symbol)
        async with lock:
            counts = self._sl_tp_counts.get(key, {"sl": 0, "tp": 0})

            if not force and counts.get("sl", 0) >= MAX_SL_PER_POSITION:
                reason = f"Max SL reached ({MAX_SL_PER_POSITION}) for {symbol} {pos_side}"
                logger.warning("ORDER_GATEWAY: REJECTED SL %s by %s — %s", symbol, caller, reason)
                return {"rejected": True, "reason": reason}

            logger.info(
                "ORDER_GATEWAY: PLACING SL %s %s stopPrice=%.6f qty=%.6f caller=%s",
                symbol, side, stop_price, quantity, caller,
            )
            try:
                result = await self._client.create_stop_loss_order(
                    symbol, side, quantity, stop_price, position_side=pos_side,
                )
                if key not in self._sl_tp_counts:
                    self._sl_tp_counts[key] = {"sl": 0, "tp": 0}
                if force:
                    self._sl_tp_counts[key]["sl"] = 1  # Reset to 1 on force replace
                else:
                    self._sl_tp_counts[key]["sl"] = counts.get("sl", 0) + 1
                self._record_order()
                logger.info(
                    "ORDER_GATEWAY: SL PLACED %s orderId=%s caller=%s",
                    symbol, result.get("orderId"), caller,
                )
                return result
            except Exception as e:
                logger.error("ORDER_GATEWAY: SL FAILED %s caller=%s — %s", symbol, caller, e)
                raise

    # ── Take Profit Orders ────────────────────────────────────────────

    async def place_tp_order(
        self,
        symbol: str,
        side: str,
        quantity: float,
        stop_price: float,
        position_side: str | None = None,
        *,
        caller: str = "unknown",
    ) -> dict:
        """Place a TAKE_PROFIT_MARKET order.

        Enforces invariant: max 2 TP per (symbol, positionSide).
        """
        pos_side = (position_side or ("LONG" if side.upper() == "BUY" else "SHORT")).upper()
        key = (symbol, pos_side)

        if self._kill_switch_active:
            return {"rejected": True, "reason": f"Kill switch: {self._kill_switch_reason}"}

        if not self._check_rate_limit():
            return {"rejected": True, "reason": "Rate limit exceeded"}

        lock = self._get_lock(symbol)
        async with lock:
            counts = self._sl_tp_counts.get(key, {"sl": 0, "tp": 0})

            if counts.get("tp", 0) >= MAX_TP_PER_POSITION:
                reason = f"Max TP reached ({MAX_TP_PER_POSITION}) for {symbol} {pos_side}"
                logger.warning("ORDER_GATEWAY: REJECTED TP %s by %s — %s", symbol, caller, reason)
                return {"rejected": True, "reason": reason}

            logger.info(
                "ORDER_GATEWAY: PLACING TP %s %s stopPrice=%.6f qty=%.6f caller=%s",
                symbol, side, stop_price, quantity, caller,
            )
            try:
                result = await self._client.create_take_profit_order(
                    symbol, side, quantity, stop_price, position_side=pos_side,
                )
                if key not in self._sl_tp_counts:
                    self._sl_tp_counts[key] = {"sl": 0, "tp": 0}
                self._sl_tp_counts[key]["tp"] = counts.get("tp", 0) + 1
                self._record_order()
                logger.info(
                    "ORDER_GATEWAY: TP PLACED %s orderId=%s caller=%s",
                    symbol, result.get("orderId"), caller,
                )
                return result
            except Exception as e:
                logger.error("ORDER_GATEWAY: TP FAILED %s caller=%s — %s", symbol, caller, e)
                raise

    # ── Cancel Orders ─────────────────────────────────────────────────

    async def cancel_order(
        self,
        symbol: str,
        order_id: int,
        *,
        caller: str = "unknown",
        order_type: str = "",
        position_side: str = "",
    ) -> dict:
        """Cancel a single order.

        Decrements SL/TP count if order_type specified.
        """
        lock = self._get_lock(symbol)
        async with lock:
            logger.info(
                "ORDER_GATEWAY: CANCELLING %s orderId=%s type=%s caller=%s",
                symbol, order_id, order_type, caller,
            )
            try:
                result = await self._client.cancel_order(symbol, order_id)

                # Decrement tracking
                if position_side and order_type:
                    key = (symbol, position_side.upper())
                    counts = self._sl_tp_counts.get(key)
                    if counts:
                        if "sl" in order_type.lower() or "stop" in order_type.lower():
                            counts["sl"] = max(0, counts["sl"] - 1)
                        elif "tp" in order_type.lower() or "profit" in order_type.lower():
                            counts["tp"] = max(0, counts["tp"] - 1)

                return result
            except Exception as e:
                logger.error("ORDER_GATEWAY: CANCEL FAILED %s orderId=%s — %s", symbol, order_id, e)
                raise

    async def cancel_all_orders(
        self,
        symbol: str,
        *,
        caller: str = "unknown",
        position_side: str = "",
    ) -> dict:
        """Cancel all open orders for a symbol."""
        lock = self._get_lock(symbol)
        async with lock:
            logger.info("ORDER_GATEWAY: CANCEL ALL %s caller=%s", symbol, caller)
            try:
                result = await self._client.cancel_all_symbol_orders(symbol)
                # Reset tracking
                if position_side:
                    key = (symbol, position_side.upper())
                    self._sl_tp_counts.pop(key, None)
                else:
                    # Clear all position sides for this symbol
                    for k in list(self._sl_tp_counts.keys()):
                        if k[0] == symbol:
                            del self._sl_tp_counts[k]
                return result
            except Exception as e:
                logger.error("ORDER_GATEWAY: CANCEL ALL FAILED %s — %s", symbol, e)
                raise

    # ── Close Position ────────────────────────────────────────────────

    async def close_position(
        self,
        symbol: str,
        side: str,
        quantity: float,
        position_side: str | None = None,
        *,
        caller: str = "unknown",
    ) -> dict:
        """Close a position with a MARKET order. Also cancels open orders."""
        pos_side = (position_side or ("LONG" if side.upper() == "SELL" else "SHORT")).upper()

        lock = self._get_lock(symbol)
        async with lock:
            logger.info(
                "ORDER_GATEWAY: CLOSING position %s %s qty=%.6f caller=%s",
                symbol, pos_side, quantity, caller,
            )
            # Cancel existing orders first
            try:
                await self._client.cancel_all_symbol_orders(symbol)
            except Exception:
                pass

            try:
                result = await self._client.create_market_order(symbol, side, quantity, pos_side)
                self.reset_position_tracking(symbol, pos_side)
                self._record_order()
                logger.info(
                    "ORDER_GATEWAY: POSITION CLOSED %s %s orderId=%s caller=%s",
                    symbol, pos_side, result.get("orderId"), caller,
                )
                return result
            except Exception as e:
                logger.error("ORDER_GATEWAY: CLOSE FAILED %s %s — %s", symbol, pos_side, e)
                raise

    # ── Diagnostics ───────────────────────────────────────────────────

    def get_status(self) -> dict:
        """Return gateway status for monitoring."""
        now = time.time()
        recent = [t for t in self._order_timestamps if now - t < 60]
        return {
            "kill_switch_active": self._kill_switch_active,
            "kill_switch_reason": self._kill_switch_reason,
            "orders_last_minute": len(recent),
            "rate_limit": MAX_ORDERS_PER_MINUTE,
            "tracked_positions": {
                f"{k[0]}_{k[1]}": v for k, v in self._sl_tp_counts.items()
            },
            "active_locks": [s for s, l in self._symbol_locks.items() if l.locked()],
            "recent_entries": {
                f"{k[0]}_{k[1]}": round(now - ts, 1)
                for k, ts in self._recent_entries.items()
                if now - ts < ENTRY_COOLDOWN_SECONDS
            },
        }
