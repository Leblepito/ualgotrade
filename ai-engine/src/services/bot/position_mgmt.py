"""Position management mixin — position checking, PnL, risk controls, and reporting.

PositionMgmtMixin methods:
- _check_open_positions() / _check_live_orders()
- _calculate_pnl() / _update_portfolio()
- _current_drawdown_pct() / _check_kill_switch()
- _is_in_cooldown() / _check_daily_reset() / _check_monthly_reset()
- _get_setup_breakdown() / _generate_summary() / get_trades_history()
"""

from __future__ import annotations

import asyncio
import logging
import time
from datetime import datetime

logger = logging.getLogger(__name__)


class PositionMgmtMixin:
    """Position tracking, PnL calculation, risk management, and reporting."""

    # ── Position Monitoring ─────────────────────────────────────────────

    async def _check_open_positions(self):
        """Check all open positions for SL/TP hits."""
        from src.services.binance_ws import get_current_price
        from src.services.bot.state import BotMode
        from src.services.telegram_notifier import send_alert

        trades_to_close = []

        for trade in self.state.active_trades:
            if trade.status not in ("open", "tp1_hit", "tp2_hit"):
                continue

            if self.config.mode == BotMode.LIVE and self._trading_client and trade.order_id:
                try:
                    await self._check_live_orders(trade, trades_to_close)
                except (ConnectionError, TimeoutError, OSError) as e:
                    logger.error("Live order check failed for %s: %s", trade.trade_id, e)
                except (KeyError, ValueError) as e:
                    logger.error("Live order data error for %s: %s", trade.trade_id, e)
                continue

            current_price = await get_current_price(trade.symbol)
            if current_price is None:
                continue

            is_long = trade.direction == "LONG"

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
                    dur = int(time.time() - (trade.entry_time or time.time()))
                    total = self.state.win_count + self.state.loss_count
                    wr = self.state.win_count / max(1, total) * 100
                    await send_alert(
                        f"🔴 <b>CLOSED {trade.direction} {trade.symbol} — SL Hit</b>\n"
                        f"━━━━━━━━━━━━━━━━━━━\n"
                        f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${current_price:,.4f}</code>\n"
                        f"P&amp;L: <code>${trade.pnl_usdt:,.2f} ({trade.pnl_pct:+.2f}%)</code>\n"
                        f"Duration: <code>{dur//3600}h {(dur%3600)//60}m</code>\n"
                        f"━━━━━━━━━━━━━━━━━━━\n"
                        f"Win Rate: <code>{wr:.1f}% ({self.state.win_count}W / {self.state.loss_count}L)</code>\n"
                        f"Daily P&amp;L: <code>${self.state.daily_pnl:,.2f}</code>\n"
                        f"Portfolio: <code>${self.state.portfolio_usdt:,.2f}</code>"
                    )
                except (OSError, ValueError):
                    pass
                continue

            if trade.status == "open":
                if (is_long and current_price >= trade.take_profit_1) or \
                   (not is_long and current_price <= trade.take_profit_1):
                    trade.status = "tp1_hit"
                    trade.stop_loss = trade.entry_price
                    if is_long:
                        partial_pnl = (trade.position_size_usdt * 0.5
                                       * (current_price - trade.entry_price) / trade.entry_price)
                    else:
                        partial_pnl = (trade.position_size_usdt * 0.5
                                       * (trade.entry_price - current_price) / trade.entry_price)
                    self.state.total_pnl += partial_pnl
                    self.state.daily_pnl += partial_pnl
                    self.state.monthly_pnl += partial_pnl
                    self.state.portfolio_usdt += partial_pnl
                    logger.info("TP1 hit: %s partial=$%.2f SL→BE", trade.trade_id, partial_pnl)
                    try:
                        dur = int(time.time() - (trade.entry_time or time.time()))
                        pnl_pct = partial_pnl / max(0.01, trade.position_size_usdt * 0.5) * 100
                        total = self.state.win_count + self.state.loss_count
                        wr = self.state.win_count / max(1, total) * 100
                        await send_alert(
                            f"✅ <b>CLOSED {trade.direction} {trade.symbol} — TP1 Hit</b>\n"
                            f"━━━━━━━━━━━━━━━━━━━\n"
                            f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${current_price:,.4f}</code>\n"
                            f"P&amp;L: <code>+${partial_pnl:,.2f} ({pnl_pct:+.2f}%)</code> (50% closed)\n"
                            f"Duration: <code>{dur//3600}h {(dur%3600)//60}m</code>\n"
                            f"━━━━━━━━━━━━━━━━━━━\n"
                            f"Win Rate: <code>{wr:.1f}% ({self.state.win_count}W / {self.state.loss_count}L)</code>\n"
                            f"Daily P&amp;L: <code>${self.state.daily_pnl:,.2f}</code>\n"
                            f"Portfolio: <code>${self.state.portfolio_usdt:,.2f}</code>\n"
                            f"SL moved to breakeven: <code>${trade.entry_price:,.4f}</code>"
                        )
                    except (OSError, ValueError):
                        pass
                    continue

            if trade.status == "tp1_hit":
                if (is_long and current_price >= trade.take_profit_2) or \
                   (not is_long and current_price <= trade.take_profit_2):
                    trade.status = "tp2_hit"
                    trade.stop_loss = trade.take_profit_1
                    if is_long:
                        partial_pnl = (trade.position_size_usdt * 0.3
                                       * (current_price - trade.entry_price) / trade.entry_price)
                    else:
                        partial_pnl = (trade.position_size_usdt * 0.3
                                       * (trade.entry_price - current_price) / trade.entry_price)
                    self.state.total_pnl += partial_pnl
                    self.state.daily_pnl += partial_pnl
                    self.state.monthly_pnl += partial_pnl
                    self.state.portfolio_usdt += partial_pnl
                    logger.info("TP2 hit: %s partial=$%.2f SL→TP1", trade.trade_id, partial_pnl)
                    try:
                        dur = int(time.time() - (trade.entry_time or time.time()))
                        pnl_pct = partial_pnl / max(0.01, trade.position_size_usdt * 0.3) * 100
                        total = self.state.win_count + self.state.loss_count
                        wr = self.state.win_count / max(1, total) * 100
                        await send_alert(
                            f"✅ <b>CLOSED {trade.direction} {trade.symbol} — TP2 Hit</b>\n"
                            f"━━━━━━━━━━━━━━━━━━━\n"
                            f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${current_price:,.4f}</code>\n"
                            f"P&amp;L: <code>+${partial_pnl:,.2f} ({pnl_pct:+.2f}%)</code> (30% closed)\n"
                            f"Duration: <code>{dur//3600}h {(dur%3600)//60}m</code>\n"
                            f"━━━━━━━━━━━━━━━━━━━\n"
                            f"Win Rate: <code>{wr:.1f}% ({self.state.win_count}W / {self.state.loss_count}L)</code>\n"
                            f"Daily P&amp;L: <code>${self.state.daily_pnl:,.2f}</code>\n"
                            f"Portfolio: <code>${self.state.portfolio_usdt:,.2f}</code>\n"
                            f"SL moved to TP1: <code>${trade.take_profit_1:,.4f}</code>"
                        )
                    except (OSError, ValueError):
                        pass
                    continue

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
                        dur = int(time.time() - (trade.entry_time or time.time()))
                        total = self.state.win_count + self.state.loss_count
                        wr = self.state.win_count / max(1, total) * 100
                        await send_alert(
                            f"🎯 <b>CLOSED {trade.direction} {trade.symbol} — TP3 Hit (Full Close)</b>\n"
                            f"━━━━━━━━━━━━━━━━━━━\n"
                            f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${current_price:,.4f}</code>\n"
                            f"P&amp;L: <code>+${trade.pnl_usdt:,.2f} ({trade.pnl_pct:+.2f}%)</code>\n"
                            f"Duration: <code>{dur//3600}h {(dur%3600)//60}m</code>\n"
                            f"━━━━━━━━━━━━━━━━━━━\n"
                            f"Win Rate: <code>{wr:.1f}% ({self.state.win_count}W / {self.state.loss_count}L)</code>\n"
                            f"Daily P&amp;L: <code>${self.state.daily_pnl:,.2f}</code>\n"
                            f"Portfolio: <code>${self.state.portfolio_usdt:,.2f}</code>"
                        )
                    except (OSError, ValueError):
                        pass
                    continue

        for trade in trades_to_close:
            self.state.active_trades.remove(trade)
            self.state.closed_trades.append(trade)
            self._update_portfolio(trade)

    async def _check_live_orders(self, trade, trades_to_close: list):
        """Check Binance order statuses for a live trade."""
        from src.services.telegram_notifier import send_alert

        info = await self._trading_client.get_exchange_info(trade.symbol)
        sl_side = "SELL" if trade.direction == "LONG" else "BUY"
        pos_side = trade.position_side or None

        sl_status = "UNKNOWN"
        if trade.sl_order_id:
            try:
                sl = await self._trading_client.get_order(trade.symbol, trade.sl_order_id)
                sl_status = sl.get("status", "UNKNOWN")
            except (ConnectionError, TimeoutError, OSError):
                sl_status = "UNKNOWN"

            if sl_status == "FILLED":
                trade.exit_price = (
                    float(sl.get("avgPrice", sl.get("price", 0))) or trade.stop_loss
                )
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
                        except (ConnectionError, TimeoutError, OSError, ValueError):
                            pass
                logger.info("LIVE SL filled: %s PnL=$%.2f", trade.trade_id, trade.pnl_usdt)
                try:
                    dur = int(trade.exit_time - (trade.entry_time or trade.exit_time))
                    total = self.state.win_count + self.state.loss_count
                    wr = self.state.win_count / max(1, total) * 100
                    await send_alert(
                        f"🔴 <b>CLOSED {trade.direction} {trade.symbol} — SL Hit</b>\n"
                        f"━━━━━━━━━━━━━━━━━━━\n"
                        f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${trade.exit_price:,.4f}</code>\n"
                        f"P&amp;L: <code>${trade.pnl_usdt:,.2f} ({trade.pnl_pct:+.2f}%)</code>\n"
                        f"Duration: <code>{dur//3600}h {(dur%3600)//60}m</code>\n"
                        f"━━━━━━━━━━━━━━━━━━━\n"
                        f"Win Rate: <code>{wr:.1f}% ({self.state.win_count}W / {self.state.loss_count}L)</code>\n"
                        f"Daily P&amp;L: <code>${self.state.daily_pnl:,.2f}</code>\n"
                        f"Portfolio: <code>${self.state.portfolio_usdt:,.2f}</code>"
                    )
                except (OSError, ValueError):
                    pass
                return

        needs_recreate = (
            not trade.sl_order_id
            or sl_status in ("CANCELED", "CANCELLED", "EXPIRED")
        )

        if needs_recreate:
            # Seal guard: if trade is sealed, delegate SL recovery to ReconciliationService
            _sealed = getattr(trade, '_sealed', False)
            if not _sealed and hasattr(self, '_seal_guard') and self._seal_guard and trade.trade_id:
                if not await self._seal_guard.can_modify_orders(trade.trade_id):
                    _sealed = True
            if _sealed:
                logger.info("SEALED: %s — SL re-creation delegated to ReconciliationService",
                            trade.symbol)
                if hasattr(self, '_reconciliation_service') and self._reconciliation_service:
                    try:
                        await self._reconciliation_service.reconcile_single(trade.trade_id)
                    except Exception as _re:
                        logger.warning("Reconciliation delegation failed for %s: %s", trade.symbol, _re)
                return

            try:
                sl_on_ex, _ = await self._count_exchange_protection_orders(
                    trade.symbol,
                    trade.position_side if self.config.hedge_mode else None,
                )
                if sl_on_ex:
                    oid = sl_on_ex[0].get("algoId") or sl_on_ex[0].get("orderId", 0)
                    trade.sl_order_id = int(oid) if oid else 0
                    logger.info("SL re-create skipped for %s — SL already on exchange (id=%s)",
                                trade.symbol, oid)
                else:
                    mark = await self._trading_client.get_mark_price(trade.symbol)
                    sl_price = trade.stop_loss
                    if trade.direction == "LONG" and sl_price >= mark:
                        sl_price = mark * 0.97
                    elif trade.direction == "SHORT" and sl_price <= mark:
                        sl_price = mark * 1.03

                    if self._order_gateway:
                        sl_o = await self._order_gateway.place_sl_order(
                            symbol=trade.symbol, side=sl_side, quantity=trade.quantity,
                            stop_price=self._trading_client.round_price(sl_price, info),
                            position_side=pos_side,
                            caller="position_mgmt_sl_recovery",
                        )
                        if sl_o.get("rejected"):
                            logger.warning("SL recovery rejected by gateway for %s: %s",
                                           trade.symbol, sl_o["reason"])
                            sl_o = None
                    else:
                        sl_o = await self._trading_client.create_stop_loss_order(
                            symbol=trade.symbol, side=sl_side, quantity=trade.quantity,
                            stop_price=self._trading_client.round_price(sl_price, info),
                            position_side=pos_side,
                        )
                    if sl_o:
                        trade.sl_order_id = sl_o.get("algoId", sl_o.get("orderId", 0))
                        trade.stop_loss = sl_price
                        logger.info("Re-created SL for %s: id=%s price=%.4f",
                                    trade.symbol, trade.sl_order_id, sl_price)
            except (ConnectionError, TimeoutError, OSError, ValueError) as e:
                logger.error("Failed to re-create SL for %s: %s", trade.symbol, e)

        if trade.status == "open" and trade.tp1_order_id:
            try:
                tp1 = await self._trading_client.get_order(trade.symbol, trade.tp1_order_id)
                tp1_status = tp1.get("status", "UNKNOWN")
            except (ConnectionError, TimeoutError, OSError):
                tp1_status = "UNKNOWN"

            if tp1_status == "FILLED":
                fill_price = float(tp1.get("price", trade.take_profit_1))
                trade.exit_price = fill_price
                trade.exit_time = time.time()
                trade.status = "closed"
                self._calculate_pnl(trade)
                trades_to_close.append(trade)
                self.state.win_count += 1

                try:
                    await self._trading_client.cancel_order(trade.symbol, trade.sl_order_id)
                except (ConnectionError, TimeoutError, OSError, ValueError):
                    pass
                trade.sl_order_id = 0

                logger.info("LIVE TP filled (full close): %s PnL=$%.2f (%.2f%%)",
                            trade.trade_id, trade.pnl_usdt, trade.pnl_pct)
                try:
                    dur = int(trade.exit_time - (trade.entry_time or trade.exit_time))
                    total = self.state.win_count + self.state.loss_count
                    wr = self.state.win_count / max(1, total) * 100
                    await send_alert(
                        f"✅ <b>CLOSED {trade.direction} {trade.symbol} — TP Hit</b>\n"
                        f"━━━━━━━━━━━━━━━━━━━\n"
                        f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${fill_price:,.4f}</code>\n"
                        f"P&amp;L: <code>+${trade.pnl_usdt:,.2f} ({trade.pnl_pct:+.2f}%)</code>\n"
                        f"Duration: <code>{dur//3600}h {(dur%3600)//60}m</code>\n"
                        f"━━━━━━━━━━━━━━━━━━━\n"
                        f"Win Rate: <code>{wr:.1f}% ({self.state.win_count}W / {self.state.loss_count}L)</code>\n"
                        f"Daily P&amp;L: <code>${self.state.daily_pnl:,.2f}</code>\n"
                        f"Portfolio: <code>${self.state.portfolio_usdt:,.2f}</code>"
                    )
                except (OSError, ValueError):
                    pass

    # ── PnL & Portfolio ─────────────────────────────────────────────────

    def _calculate_pnl(self, trade):
        """Calculate final PnL for a trade (full position close)."""
        if trade.direction == "LONG":
            pnl_pct = (trade.exit_price - trade.entry_price) / trade.entry_price * 100
        else:
            pnl_pct = (trade.entry_price - trade.exit_price) / trade.entry_price * 100
        trade.pnl_pct = pnl_pct
        trade.pnl_usdt = trade.position_size_usdt * pnl_pct / 100

    def _update_portfolio(self, trade):
        """Update portfolio value after closing a trade."""
        self.state.total_pnl += trade.pnl_usdt
        self.state.daily_pnl += trade.pnl_usdt
        self.state.monthly_pnl += trade.pnl_usdt
        self.state.portfolio_usdt += trade.pnl_usdt
        self.state.max_portfolio = max(self.state.max_portfolio, self.state.portfolio_usdt)

        from src.services.db import db_pool
        asyncio.create_task(db_pool.execute(
            """UPDATE bot_trade SET status = 'closed', pnl_usdt = $1, pnl_pct = $2,
               exit_price = $3, closed_at = NOW() WHERE trade_id = $4""",
            trade.pnl_usdt, trade.pnl_pct, trade.exit_price, trade.trade_id,
        ))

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

    # ── Risk Management ─────────────────────────────────────────────────

    def _current_drawdown_pct(self) -> float:
        """Calculate current drawdown from peak."""
        if self.state.max_portfolio <= 0:
            return 0.0
        return (
            (self.state.max_portfolio - self.state.portfolio_usdt)
            / self.state.max_portfolio * 100
        )

    def _check_kill_switch(self) -> bool:
        """Check if drawdown exceeds kill switch threshold."""
        from src.services.telegram_notifier import send_alert

        dd = self._current_drawdown_pct()
        if dd >= self.config.max_drawdown_pct:
            from datetime import datetime, timezone
            reason = f"Drawdown {dd:.2f}% exceeded limit {self.config.max_drawdown_pct:.1f}%"
            self.state.kill_switch_triggered = True
            self.state.kill_switch_reason = reason
            self.state.kill_switch_activated_at = datetime.now(timezone.utc).isoformat()
            self.state.is_running = False
            logger.warning("KILL SWITCH: drawdown %.2f%% exceeded limit %.2f%%",
                           dd, self.config.max_drawdown_pct)

            # CRITICAL: Persist kill switch to DB so it survives restart
            try:
                from src.services.db import db_pool
                if db_pool and not getattr(db_pool, '_should_use_memory', False):
                    asyncio.create_task(
                        db_pool.set_kill_switch_state(True, reason, "bot_drawdown")
                    )
            except Exception as e:
                logger.error("Failed to persist kill switch to DB: %s", e)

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
        from src.services.telegram_notifier import send_alert

        this_month = datetime.utcnow().strftime("%Y-%m")
        if self.state.current_month != this_month:
            if self.state.current_month:
                logger.info("=== MONTHLY RESET === (prev month PnL: $%.2f)",
                            self.state.monthly_pnl)
            self.state.current_month = this_month
            self.state.monthly_pnl = 0.0
            self.state.monthly_target_reached = False

        if self.config.monthly_target_pct > 0:
            monthly_return = (
                self.state.monthly_pnl / max(1, self.state.portfolio_usdt) * 100
            )
            if monthly_return >= self.config.monthly_target_pct:
                if not self.state.monthly_target_reached:
                    self.state.monthly_target_reached = True
                    asyncio.create_task(send_alert(
                        f"🎉 <b>Monthly Target Reached!</b>\n"
                        f"Monthly PnL: ${self.state.monthly_pnl:,.2f} ({monthly_return:.2f}%)\n"
                        f"Target: {self.config.monthly_target_pct:.1f}%\n"
                        f"New trades paused until next month"
                    ))

    # ── Reporting ───────────────────────────────────────────────────────

    def _get_setup_breakdown(self) -> dict:
        """Get performance breakdown by setup type."""
        breakdown: dict = {}
        for t in self.state.closed_trades:
            st = t.setup_type
            if st not in breakdown:
                breakdown[st] = {"count": 0, "wins": 0, "pnl": 0.0}
            breakdown[st]["count"] += 1
            breakdown[st]["pnl"] = round(breakdown[st]["pnl"] + t.pnl_usdt, 2)
            if t.pnl_usdt > 0:
                breakdown[st]["wins"] += 1
        for st in breakdown:
            breakdown[st]["win_rate"] = round(
                breakdown[st]["wins"] / max(1, breakdown[st]["count"]) * 100, 1
            )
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
            "total_pnl_pct": round(
                self.state.total_pnl / max(1, self.state.initial_portfolio) * 100, 2
            ),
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
