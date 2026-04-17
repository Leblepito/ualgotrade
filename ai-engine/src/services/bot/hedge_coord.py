"""Hedge coordination mixin — hedge loop and hedge execution methods.

HedgeCoordMixin methods:
- _hedge_loop()
- _execute_hedge_reduce()
- _execute_hedge_reduce_all()
- _execute_hedge_open()
"""

from __future__ import annotations

import asyncio
import logging
import time

logger = logging.getLogger(__name__)


class HedgeCoordMixin:
    """Hedge agent coordination and execution."""

    async def _hedge_loop(self):
        """Every 5s: analyze positions for hedge signals and auto-execute."""
        from src.services.bot.state import BotMode
        from src.services.telegram_notifier import send_alert

        await asyncio.sleep(10)

        while self.state.is_running:
            if self.state.kill_switch_triggered:
                logger.warning("[hedge_coord] Kill switch active — stopping hedge loop")
                break
            try:
                if self.config.mode != BotMode.LIVE or not self._trading_client:
                    await asyncio.sleep(5)
                    continue

                if not self.state.active_trades and not (
                    self._wallet_cache and self._wallet_cache.get("positions")
                ):
                    await asyncio.sleep(5)
                    continue

                active_hedges = [
                    t for t in self.state.active_trades
                    if t._is_hedge and t.status in ("open", "pending_hedge")
                ]

                # Pass wave contexts for proactive hedge analysis
                _wave_ctx = getattr(self, '_wave_contexts', None) or {}
                hedge_signals = await self._hedge_agent.analyze_positions(
                    self.state.active_trades,
                    self._wallet_cache,
                    self._funding_rates,
                    active_hedges=active_hedges,
                    wave_context=_wave_ctx,
                )

                # Resolve conflicts: keep only highest-priority signal per symbol
                try:
                    from src.agents.hedge_agent import resolve_hedge_conflicts
                    hedge_signals = resolve_hedge_conflicts(hedge_signals)
                except Exception as _e:
                    logger.debug("Hedge conflict resolution failed: %s", _e)

                for hs in hedge_signals:
                    if hs.urgency == "high":
                        await send_alert(
                            f"🛡️ <b>HEDGE: {hs.symbol}</b>\n"
                            f"Action: {hs.action}\n"
                            f"{hs.reason}"
                        )

                        if hs.action == "hedge" and hs.suggested_size_pct > 0:
                            await self._execute_hedge_open(hs)
                        elif hs.action == "reduce" and hs.suggested_size_pct > 0:
                            await self._execute_hedge_reduce(hs)
                        elif hs.action == "reduce_all":
                            await self._execute_hedge_reduce_all(hs)

            except asyncio.CancelledError:
                break
            except (ConnectionError, TimeoutError, OSError) as e:
                logger.error("Hedge loop network error: %s", e)
            except (ValueError, KeyError) as e:
                logger.error("Hedge loop data error: %s", e)

            await asyncio.sleep(5)

    async def _execute_hedge_reduce(self, hs):
        """Reduce a position by suggested percentage."""
        from src.services.telegram_notifier import send_alert

        try:
            trade = next(
                (t for t in self.state.active_trades
                 if t.symbol == hs.symbol and t.status == "open" and not t._is_hedge),
                None,
            )
            if not trade or not self._trading_client:
                return

            info = await self._trading_client.get_exchange_info(hs.symbol)
            reduce_qty = self._trading_client.round_quantity(
                trade.quantity * (hs.suggested_size_pct / 100), info
            )
            if reduce_qty <= 0:
                return

            close_side = "SELL" if trade.direction == "LONG" else "BUY"
            pos_side = trade.position_side or None

            order = await self._trading_client.create_market_order(
                symbol=hs.symbol, side=close_side,
                quantity=reduce_qty, position_side=pos_side,
            )

            if order.get("status") in ("FILLED", "PARTIALLY_FILLED"):
                fill_qty = float(order.get("executedQty", reduce_qty))
                trade.quantity -= fill_qty
                self.save_state()

                new_qty = self._trading_client.round_quantity(trade.quantity, info)
                if new_qty > 0:
                    await self._replace_orders_for_trade(
                        trade, new_qty, close_side, pos_side, info, time.time()
                    )
                else:
                    trade.status = "closed"
                    trade.exit_time = time.time()
                    self.save_state()

                await send_alert(
                    f"🛡️ <b>HEDGE EXECUTED: {hs.symbol}</b>\n"
                    f"Reduced {fill_qty} ({hs.suggested_size_pct:.0f}%)\n"
                    f"Remaining: {trade.quantity}\n"
                    f"Reason: {hs.reason}"
                )
                logger.info("[hedge] Reduced %s by %.6f — %s", hs.symbol, fill_qty, hs.reason)

        except (ConnectionError, TimeoutError, OSError) as e:
            logger.error("[hedge] Reduce network error %s: %s", hs.symbol, e)
        except (ValueError, KeyError) as e:
            logger.error("[hedge] Reduce data error %s: %s", hs.symbol, e)

    async def _execute_hedge_reduce_all(self, hs):
        """Reduce all positions by suggested percentage (portfolio-level hedge)."""
        from src.services.telegram_notifier import send_alert

        if not self._trading_client:
            return

        reduced = 0
        for trade in list(self.state.active_trades):
            if trade.status != "open":
                continue
            try:
                info = await self._trading_client.get_exchange_info(trade.symbol)
                reduce_qty = self._trading_client.round_quantity(
                    trade.quantity * (hs.suggested_size_pct / 100), info
                )
                if reduce_qty <= 0:
                    continue

                close_side = "SELL" if trade.direction == "LONG" else "BUY"
                pos_side = trade.position_side or None

                order = await self._trading_client.create_market_order(
                    symbol=trade.symbol, side=close_side,
                    quantity=reduce_qty, position_side=pos_side,
                )

                if order.get("status") in ("FILLED", "PARTIALLY_FILLED"):
                    fill_qty = float(order.get("executedQty", reduce_qty))
                    trade.quantity -= fill_qty
                    reduced += 1

                    new_qty = self._trading_client.round_quantity(trade.quantity, info)
                    if new_qty > 0:
                        sl_side = "SELL" if trade.direction == "LONG" else "BUY"
                        await self._replace_orders_for_trade(
                            trade, new_qty, sl_side, trade.position_side or None,
                            info, time.time(),
                        )
                    else:
                        trade.status = "closed"
                        trade.exit_time = time.time()

            except (ConnectionError, TimeoutError, OSError) as e:
                logger.error("[hedge] Reduce-all network error %s: %s", trade.symbol, e)
            except (ValueError, KeyError) as e:
                logger.error("[hedge] Reduce-all data error %s: %s", trade.symbol, e)

        if reduced > 0:
            self.save_state()
            await send_alert(
                f"🛡️ <b>PORTFOLIO HEDGE</b>\n"
                f"Reduced {reduced} positions by {hs.suggested_size_pct:.0f}%\n"
                f"Reason: {hs.reason}"
            )

    async def _execute_hedge_open(self, hs):
        """Open a counter-position to hedge an existing trade.

        Uses sentinel pattern to prevent orphan adoption race condition.
        """
        from src.services.bot.state import ActiveTrade
        from src.services.telegram_notifier import send_alert

        if not self.config.hedge_mode or self.config.market_type != "futures":
            logger.warning("[hedge] Cannot open hedge — hedge_mode not enabled")
            return

        if not self._trading_client:
            return

        active_hedges = [
            t for t in self.state.active_trades
            if t._is_hedge and t.status in ("open", "tp1_hit")
        ]
        if len(active_hedges) >= self.config.max_hedge_positions:
            logger.info("[hedge] Max hedge positions reached (%d/%d)",
                        len(active_hedges), self.config.max_hedge_positions)
            return

        last_hedge = self._last_hedge_time.get(hs.symbol, 0)
        if time.time() - last_hedge < self.config.hedge_cooldown_seconds:
            logger.info("[hedge] Cooldown active for %s", hs.symbol)
            return

        if any(
            t._is_hedge and t.symbol == hs.symbol and t.direction == hs.direction
            and t.status in ("open", "pending_hedge")
            for t in self.state.active_trades
        ):
            logger.info("[hedge] Already have hedge for %s %s", hs.symbol, hs.direction)
            return

        parent_trade = next(
            (t for t in self.state.active_trades
             if t.symbol == hs.symbol and t.status == "open" and not t._is_hedge),
            None,
        )
        if not parent_trade:
            logger.warning("[hedge] No parent trade found for %s", hs.symbol)
            return

        sentinel = None
        try:
            info = await self._trading_client.get_exchange_info(hs.symbol)
            hedge_qty = self._trading_client.round_quantity(
                parent_trade.quantity * (hs.suggested_size_pct / 100), info
            )
            if hedge_qty <= 0:
                return

            min_notional = info.get("min_notional", 5.0)
            mark_price = 0
            try:
                mark_price = await self._trading_client.get_mark_price(hs.symbol)
            except (ConnectionError, TimeoutError, OSError):
                pass
            if mark_price <= 0:
                mark_price = parent_trade.entry_price

            if hedge_qty * mark_price < min_notional:
                logger.info("[hedge] Hedge qty too small for min notional: %s", hs.symbol)
                return

            self._trade_counter += 1
            sentinel_id = f"HEDGE_{self._trade_counter}_{hs.symbol}_{int(time.time())}"
            sentinel = ActiveTrade(
                trade_id=sentinel_id,
                symbol=hs.symbol,
                direction=hs.direction,
                entry_price=0, stop_loss=0,
                take_profit_1=0, take_profit_2=0, take_profit_3=0,
                position_size_usdt=0,
                setup_type="hedge_defense",
                confidence=0, score=0,
                entry_time=time.time(),
                status="pending_hedge",
                quantity=0,
                position_side=hs.direction,
                _is_hedge=True,
                _hedge_parent_id=parent_trade.trade_id,
            )
            self.state.active_trades.append(sentinel)
            self.save_state()

            order_side = "BUY" if hs.direction == "LONG" else "SELL"
            if hasattr(self, '_order_gateway') and self._order_gateway:
                order = await self._order_gateway.place_entry_order(
                    symbol=hs.symbol, side=order_side, quantity=hedge_qty,
                    position_side=hs.direction,
                    caller="hedge_open",
                )
                if order.get("rejected"):
                    self.state.active_trades.remove(sentinel)
                    self.save_state()
                    logger.warning("[hedge] Entry rejected by gateway: %s", order["reason"])
                    return
            else:
                order = await self._trading_client.create_market_order(
                    symbol=hs.symbol, side=order_side, quantity=hedge_qty,
                    position_side=hs.direction,
                )

            if not order or order.get("status") not in ("FILLED", "PARTIALLY_FILLED", "NEW"):
                self.state.active_trades.remove(sentinel)
                self.save_state()
                logger.error("[hedge] Market order failed for %s", hs.symbol)
                return

            fill_price = float(order.get("avgPrice", order.get("price", mark_price)))
            fill_qty = float(order.get("executedQty", hedge_qty))
            if fill_price <= 0:
                fill_price = mark_price

            sentinel.entry_price = fill_price
            sentinel.quantity = fill_qty
            sentinel.position_size_usdt = fill_price * fill_qty
            sentinel.order_id = int(order.get("orderId", 0))
            sentinel.status = "open"

            if hs.direction == "LONG":
                sentinel.stop_loss = self._trading_client.round_price(
                    fill_price * (1 - self.config.hedge_sl_pct / 100), info
                )
                sentinel.take_profit_1 = self._trading_client.round_price(
                    fill_price * (1 + self.config.hedge_tp_pct / 100), info
                )
            else:
                sentinel.stop_loss = self._trading_client.round_price(
                    fill_price * (1 + self.config.hedge_sl_pct / 100), info
                )
                sentinel.take_profit_1 = self._trading_client.round_price(
                    fill_price * (1 - self.config.hedge_tp_pct / 100), info
                )
            sentinel.take_profit_2 = 0
            sentinel.take_profit_3 = 0

            # NOTE: _last_hedge_time is in-memory only — resets on restart.
            # Cooldown persistence gap: hedge cooldown will not survive process restart.
            self._last_hedge_time[hs.symbol] = time.time()
            # Persist cooldown via state save
            if hasattr(self, '_save_state_fn') and self._save_state_fn:
                self._save_state_fn()
            self.save_state()

            sl_side = "SELL" if hs.direction == "LONG" else "BUY"
            rounded_qty = self._trading_client.round_quantity(fill_qty, info)
            now = time.time()

            # NOTE: Previously used cancel_orders_for_position_side() here which
            # would destroy parent position's SL/TP orders on the same positionSide.
            # Hedge is newly opened — no stale orders to cancel. Skip blanket cancel.
            # If old hedge orders exist, reconciler handles them independently.

            if sentinel.stop_loss > 0 and rounded_qty > 0:
                await self._place_sl_tp_order(
                    sentinel, "SL", rounded_qty,
                    self._trading_client.round_price(sentinel.stop_loss, info),
                    sl_side, hs.direction, info, True, now,
                )
            for tp_label, tp_price, tp_qty in self._build_tp_plan(sentinel, rounded_qty, info):
                min_not = info.get("min_notional", 5.0)
                if tp_qty > 0 and tp_qty * tp_price >= min_not:
                    await self._place_sl_tp_order(
                        sentinel, tp_label, tp_qty, tp_price,
                        sl_side, hs.direction, info, False, now,
                    )
            self.save_state()

            await send_alert(
                f"🛡️ <b>HEDGE OPENED: {hs.symbol}</b>\n"
                f"━━━━━━━━━━━━━━━━━━━\n"
                f"Direction: <code>{hs.direction}</code>\n"
                f"Entry: <code>${fill_price:,.4f}</code>\n"
                f"Qty: <code>{fill_qty:.6f}</code>\n"
                f"SL: <code>${sentinel.stop_loss:,.4f}</code>\n"
                f"TP: <code>${sentinel.take_profit_1:,.4f}</code>\n"
                f"Reason: {hs.reason}\n"
                f"Parent: <code>{parent_trade.trade_id}</code>"
            )
            logger.info(
                "[hedge] OPENED %s %s: qty=%.6f entry=%.4f SL=%.4f TP=%.4f parent=%s",
                hs.direction, hs.symbol, fill_qty, fill_price,
                sentinel.stop_loss, sentinel.take_profit_1, parent_trade.trade_id,
            )

        except (ConnectionError, TimeoutError, OSError) as e:
            logger.error("[hedge] Open hedge network error %s: %s", hs.symbol, e)
            if sentinel and sentinel in self.state.active_trades \
                    and sentinel.status == "pending_hedge":
                self.state.active_trades.remove(sentinel)
                self.save_state()
        except (ValueError, KeyError) as e:
            logger.error("[hedge] Open hedge data error %s: %s", hs.symbol, e)
            if sentinel and sentinel in self.state.active_trades \
                    and sentinel.status == "pending_hedge":
                self.state.active_trades.remove(sentinel)
                self.save_state()
