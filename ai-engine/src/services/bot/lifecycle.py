"""Bot lifecycle mixin — startup, shutdown, and background scan/reconcile loops.

LifecycleMixin methods:
- start() / stop()
- _fetch_wallet()
- _scan_loop()
- _verify_sl_tp_loop()
- _check_pending_orders() / _validate_pending_setup() / _promote_pending_to_active()
"""

from __future__ import annotations

import asyncio
import json
import logging
import time
from contextlib import asynccontextmanager

from src.core.message_bus import message_bus, TOPIC_POSITION_TP1_HIT

logger = logging.getLogger(__name__)


@asynccontextmanager
async def _noop_ctx():
    """No-op async context manager used when seal_service is unavailable."""
    yield


class LifecycleMixin:
    """Bot lifecycle and background loop management."""

    # ── Startup / Shutdown ──────────────────────────────────────────────

    async def start(self, portfolio_usdt: float = 10000.0):
        """Start the bot scanning loop."""
        from src.config import settings
        from src.services.bot.state import BotMode
        from src.services.bot.notifier import notify_orders_reset
        from src.services.telegram_notifier import send_alert

        if self.load_state():
            logger.info("Resuming from saved state (portfolio=$%.2f, pnl=$%.2f)",
                        self.state.portfolio_usdt, self.state.total_pnl)
            if self.state.kill_switch_triggered:
                logger.warning(
                    "Kill switch was active from previous session — "
                    "manual deactivation required via API"
                )

            # Reset daily counters on restart if the day has changed
            from datetime import datetime
            today = datetime.utcnow().strftime("%Y-%m-%d")
            if self.state.current_day != today:
                logger.info(
                    "DAILY_RESET_ON_START: day changed %s → %s (trades: %d → 0, pnl: $%.2f → 0)",
                    self.state.current_day, today, self.state.daily_trades, self.state.daily_pnl,
                )
                self.state.current_day = today
                self.state.daily_trades = 0
                self.state.daily_pnl = 0.0
            else:
                logger.info(
                    "Resuming same day %s: daily_trades=%d, daily_pnl=$%.2f",
                    today, self.state.daily_trades, self.state.daily_pnl,
                )
        else:
            self.state.portfolio_usdt = portfolio_usdt
            self.state.initial_portfolio = portfolio_usdt
            self.state.max_portfolio = portfolio_usdt

        self.state.is_running = True

        # CRITICAL: Sync kill switch from DB (survives restarts)
        try:
            from src.services.db import db_pool
            if db_pool and not getattr(db_pool, '_should_use_memory', False):
                db_kill_switch = await db_pool.get_kill_switch_state()
                if db_kill_switch and not self.state.kill_switch_triggered:
                    self.state.kill_switch_triggered = True
                    self.state.is_running = False
                    logger.warning(
                        "Kill switch is ACTIVE in DB — bot will not start. "
                        "Deactivate via /bot-deploy/bot/kill-switch/deactivate"
                    )
                    return
        except Exception as e:
            logger.warning("Failed to check DB kill switch on startup: %s", e)

        if self.config.hedge_mode and self.config.market_type == "futures" and self._trading_client:
            try:
                await self._trading_client.set_position_mode(hedge=True)
                logger.info("Hedge mode activated on Binance Futures")
            except (ConnectionError, TimeoutError, OSError) as e:
                logger.warning("Failed to set hedge mode: %s", e)
            except ValueError as e:
                logger.warning("Invalid hedge mode setting: %s", e)

        self._wallet_error: str | None = None
        if self.config.mode == BotMode.LIVE and self._trading_client:
            try:
                wallet = await self._trading_client.get_wallet_summary()
                self._wallet_cache = wallet
                self._wallet_last_fetch = time.time()
                real_balance = wallet.get("total_wallet_balance", 0)
                if real_balance > 0:
                    self.state.portfolio_usdt = real_balance
                    if real_balance > self.state.initial_portfolio:
                        self.state.initial_portfolio = real_balance
                    if real_balance > self.state.max_portfolio:
                        self.state.max_portfolio = real_balance
                    logger.info("Portfolio synced from Binance wallet: $%.2f", real_balance)

                    # Sync shared wallet + risk manager
                    try:
                        self._shared_wallet.update(
                            total_balance=real_balance,
                            available_balance=wallet.get("available_balance", 0),
                            positions=wallet.get("positions", []),
                        )
                        self._risk_manager.update_balance(real_balance)
                    except Exception as e:
                        logger.debug("Shared wallet/risk sync failed on start: %s", e)
                else:
                    self._wallet_error = (
                        "Wallet returned zero balance — check API keys match the correct "
                        "environment (testnet vs live)"
                    )
                    logger.warning(self._wallet_error)

                if not self.state.active_trades:
                    try:
                        db_trades = await self._load_trades_from_db()
                        if db_trades:
                            self.state.active_trades = db_trades
                            logger.info("Restored %d trades from PostgreSQL", len(db_trades))
                    except (OSError, RuntimeError) as e:
                        logger.warning("DB trade load failed: %s", e)

                await self._sync_binance_positions(wallet.get("positions", []))
                await self._reset_all_orders()

            except (ConnectionError, TimeoutError, OSError) as e:
                self._wallet_error = f"Binance wallet sync failed: {e}"
                logger.error("Failed to sync wallet on start: %s (testnet=%s, keys_set=%s)",
                             e, settings.binance_testnet, bool(settings.binance_trade_api_key))
            except ValueError as e:
                self._wallet_error = f"Wallet data invalid: {e}"
                logger.error("Wallet sync value error: %s", e)

        try:
            from src.agents.risk_sentinel import risk_sentinel
            risk_sentinel.reset()
            logger.info("Risk sentinel counters reset")
        except ImportError:
            pass

        if not self.state.active_trades:
            try:
                from src.services.db import db_pool
                await db_pool.execute(
                    "UPDATE bot_trade SET status = 'closed', closed_at = NOW() "
                    "WHERE status IN ('open','tp1_hit','tp2_hit')"
                )
            except Exception as e:
                logger.warning("Failed to mark stale DB trades: %s", e)

        # Restore _sealed flags from DB for existing active trades
        if self.state.active_trades and hasattr(self, '_seal_guard') and self._seal_guard:
            for trade in self.state.active_trades:
                if trade.trade_id and trade.status in ("open", "tp1_hit", "tp2_hit"):
                    try:
                        if not await self._seal_guard.can_modify_orders(trade.trade_id):
                            trade._sealed = True
                            logger.info("[startup] Restored seal flag for %s (%s)", trade.symbol, trade.trade_id)
                    except Exception:
                        pass

        self._task = asyncio.create_task(self._scan_loop())
        self._sltp_task = asyncio.create_task(self._verify_sl_tp_loop())
        self._hedge_task = asyncio.create_task(self._hedge_loop())
        if hasattr(self, '_reconciliation_service') and self._reconciliation_service is not None:
            self._reconciliation_task = asyncio.create_task(self._reconciliation_service.start())

        if self.config.mode == BotMode.LIVE and self._trading_client:
            try:
                from src.services.binance_user_stream import start_user_stream
                self._user_stream = await start_user_stream(
                    api_key=self._trading_client.api_key,
                    api_secret=self._trading_client.api_secret,
                    testnet=self._trading_client.testnet,
                )
                # Register callbacks if stream supports them
                if self._user_stream and hasattr(self._user_stream, 'on_order_update'):
                    self._user_stream.on_order_update = self._on_ws_order_update
                if self._user_stream and hasattr(self._user_stream, 'on_position_update'):
                    self._user_stream.on_position_update = self._on_ws_position_update
                logger.info("User data stream started")
            except (ImportError, ConnectionError, OSError, TypeError) as e:
                logger.warning("User stream start failed: %s", e)

            try:
                from src.services.binance_user_stream import start_market_stream
                self._market_stream = await start_market_stream(
                    testnet=settings.binance_testnet,
                )
                logger.info("Market data stream started")
            except (ImportError, ConnectionError, OSError, TypeError) as e:
                logger.warning("Market stream start failed: %s", e)

        logger.info(
            "EW+SMC Bot started: mode=%s symbols=%d timeframes=%s leverage=%sx",
            self.config.mode.value, len(self.config.symbols),
            self.config.timeframes, self.config.leverage,
        )
        await send_alert(
            f"🚀 <b>EW+SMC Bot Started</b>\n"
            f"Mode: {self.config.mode.value} | Market: {self.config.market_type}\n"
            f"Symbols: {len(self.config.symbols)} | Leverage: {self.config.leverage}x\n"
            f"Portfolio: ${self.state.portfolio_usdt:,.2f}"
        )

    async def stop(self):
        """Stop the bot gracefully."""
        import json
        from src.services.bot.state import BotMode
        from src.services.telegram_notifier import send_alert

        self.state.is_running = False
        for task in (self._task,
                     getattr(self, "_sltp_task", None),
                     getattr(self, "_hedge_task", None),
                     getattr(self, "_reconciliation_task", None)):
            if task:
                task.cancel()
                try:
                    await task
                except asyncio.CancelledError:
                    pass

        if self._user_stream:
            try:
                from src.services.binance_user_stream import stop_user_stream
                await stop_user_stream()
            except (ImportError, OSError) as e:
                logger.warning("User stream stop error: %s", e)
            self._user_stream = None

        if hasattr(self, "_market_stream") and self._market_stream:
            try:
                from src.services.binance_user_stream import stop_market_stream
                await stop_market_stream()
            except (ImportError, OSError) as e:
                logger.warning("Market stream stop error: %s", e)
            self._market_stream = None

        if self.config.mode == BotMode.LIVE and self._trading_client:
            cancelled_symbols: set[str] = set()
            for trade in self.state.active_trades:
                try:
                    await self._trading_client.cancel_all_orders(trade.symbol)
                    cancelled_symbols.add(trade.symbol)
                    logger.info("Cancelled all orders for %s on stop", trade.symbol)
                except (ConnectionError, TimeoutError, OSError) as e:
                    logger.warning("Failed to cancel orders for %s: %s", trade.symbol, e)
            for pending in self.state.pending_orders:
                if pending.symbol not in cancelled_symbols:
                    try:
                        await self._trading_client.cancel_all_orders(pending.symbol)
                        logger.info("Cancelled pending orders for %s on stop", pending.symbol)
                    except (ConnectionError, TimeoutError, OSError) as e:
                        logger.warning("Failed to cancel pending for %s: %s", pending.symbol, e)
            self.state.pending_orders.clear()

        summary = self._generate_summary()
        self.save_state()
        logger.info("EW+SMC Bot stopped: %s", json.dumps(summary, indent=2))
        await send_alert(
            f"🛑 <b>EW+SMC Bot Stopped</b>\n"
            f"Total P&L: ${summary['total_pnl']:.2f} ({summary['total_pnl_pct']:.2f}%)\n"
            f"Trades: {summary['total_trades']} (W:{summary['wins']} L:{summary['losses']})\n"
            f"Win Rate: {summary['win_rate']:.1f}%\n"
            f"Profit Factor: {summary['profit_factor']:.2f}\n"
            f"Monthly P&L: ${summary['monthly_pnl']:.2f}"
        )
        return summary

    # ── Wallet Fetch ────────────────────────────────────────────────────

    async def _fetch_wallet(self):
        """Fetch wallet data from Binance (throttled to every 30s) and reconcile state."""
        if not self._trading_client:
            return
        now = time.time()
        if now - self._wallet_last_fetch < 30:
            return
        try:
            self._wallet_cache = await self._trading_client.get_wallet_summary()
            self._wallet_last_fetch = now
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
                        # Calculate and update drawdown from peak balance
                        try:
                            if not hasattr(self, '_peak_balance'):
                                self._peak_balance = wb
                            self._peak_balance = max(self._peak_balance, wb)
                            if self._peak_balance > 0:
                                drawdown_pct = ((self._peak_balance - wb) / self._peak_balance) * 100
                                self._risk_manager.update_drawdown(drawdown_pct)
                        except Exception as dd_err:
                            logger.debug("Drawdown update failed: %s", dd_err)
                except Exception as e:
                    logger.debug("Shared wallet/risk sync failed: %s", e)

            if self._wallet_cache:
                binance_symbols = {
                    p.get("symbol", "") for p in self._wallet_cache.get("positions", [])
                }
                stale = [t for t in self.state.active_trades if t.symbol not in binance_symbols]
                for s in stale:
                    self.state.active_trades.remove(s)
                    logger.info("Reconciled: removed closed trade %s", s.symbol)
                    try:
                        from src.services.db import db_pool
                        await db_pool.execute(
                            "UPDATE bot_trade SET status = 'closed', closed_at = NOW() "
                            "WHERE trade_id = $1",
                            s.trade_id,
                        )
                    except Exception as db_err:
                        logger.warning("DB reconcile update failed for %s: %s", s.trade_id, db_err)

        except (ConnectionError, TimeoutError, OSError) as e:
            self._wallet_error = f"Wallet fetch failed: {e}"
            from src.config import settings
            logger.warning("Wallet fetch failed: %s (testnet=%s)", e, settings.binance_testnet)

    # ── Main Scan Loop ──────────────────────────────────────────────────

    async def _scan_loop(self):
        """Main scanning loop — checks markets at configured interval."""
        while self.state.is_running:
            try:
                await self._fetch_wallet()
                self._check_daily_reset()
                self._check_monthly_reset()

                if self._check_kill_switch():
                    break

                if self.state.monthly_target_reached:
                    logger.info("Monthly target reached (%.1f%%). Pausing new trades.",
                                self.config.monthly_target_pct)
                    await self._check_open_positions()
                    self.save_state()
                    await asyncio.sleep(self.config.scan_interval_seconds)
                    continue

                if self._is_in_cooldown():
                    await asyncio.sleep(30)
                    continue

                await self._check_pending_orders()
                await self._check_open_positions()

                active_count = len(self.state.active_trades) + len(self.state.pending_orders)
                if self.state.daily_trades < self.config.max_daily_trades:
                    if active_count < self.config.max_open_positions:
                        executed = await self._execute_approved_signals()
                        if executed == 0:
                            await self._scan_for_setups()
                    else:
                        logger.info("[scan] Skipped — max positions reached (%d/%d)",
                                    active_count, self.config.max_open_positions)
                else:
                    logger.info("[scan] Skipped — daily trade limit reached (%d/%d)",
                                self.state.daily_trades, self.config.max_daily_trades)

                self.state.last_scan_time = time.time()
                self.save_state()
                await asyncio.sleep(self.config.scan_interval_seconds)

            except asyncio.CancelledError:
                break
            except (ConnectionError, TimeoutError, OSError) as e:
                logger.error("Bot scan loop network error: %s", e)
                await asyncio.sleep(60)
            except Exception as e:
                logger.error("Bot scan loop error: %s", e)
                await asyncio.sleep(60)

    # Timeframe → seconds mapping
    _TF_SECONDS = {
        "1m": 60, "3m": 180, "5m": 300, "15m": 900, "30m": 1800,
        "1h": 3600, "2h": 7200, "4h": 14400, "6h": 21600, "8h": 28800,
        "12h": 43200, "1d": 86400, "3d": 259200, "1w": 604800,
    }

    # ── SL/TP Reconciliation Loop ───────────────────────────────────────

    async def _verify_sl_tp_loop(self):
        """Pure reconciliation: POSITIONS vs OPEN ORDERS every 60s.

        Reduced from 15s to 60s to prevent race conditions with
        ReconciliationService (30s) and order cooldown (60s).
        """
        from src.services.bot.state import BotMode
        from src.services.bot.order_placer import classify_orders
        from src.services.telegram_notifier import send_alert

        await asyncio.sleep(60)

        # ── One-time startup flags ──
        # After bot restart, in-memory flags are lost. Sealed trades in DB
        # should have _orders_placed_once=True to prevent re-placement loops.
        _startup_restore_done = False
        _algo_migration_done = False

        while self.state.is_running:
            try:
                if self.config.mode != BotMode.LIVE or not self._trading_client:
                    await asyncio.sleep(5)
                    continue

                try:
                    live_positions = await self._trading_client.get_positions()
                except (ConnectionError, TimeoutError, OSError):
                    await asyncio.sleep(5)
                    continue

                pos_map: dict[tuple[str, str] | str, dict] = {}
                for p in (live_positions or []):
                    pos_key: tuple[str, str] | str = p["symbol"]
                    if self.config.hedge_mode:
                        ps = p.get("position_side", p.get("positionSide", ""))
                        pos_key = (p["symbol"], ps)
                    pos_map[pos_key] = p

                # ── One-time: cancel stale algo orders from pre-migration ──
                if not _algo_migration_done:
                    _algo_migration_done = True
                    try:
                        stale_algo = await self._trading_client.get_open_algo_orders()
                        if stale_algo:
                            logger.warning("[migration] Found %d stale algo orders — cancelling", len(stale_algo))
                            for ao in stale_algo:
                                algo_id = ao.get("algoId")
                                sym = ao.get("symbol", "?")
                                if algo_id:
                                    try:
                                        cp = self._trading_client._sign({"algoId": int(algo_id)})
                                        import httpx
                                        async with httpx.AsyncClient(timeout=10) as c:
                                            r = await c.delete(
                                                f"{self._trading_client.base_url}/fapi/v1/algoOrder",
                                                params=cp,
                                                headers=self._trading_client._headers(),
                                            )
                                            if r.is_success:
                                                logger.info("[migration] Cancelled algo order %s on %s", algo_id, sym)
                                            else:
                                                logger.warning("[migration] Algo cancel %s: %s", algo_id, r.text[:100])
                                    except Exception as e:
                                        logger.warning("[migration] Algo cancel %s error: %s", algo_id, e)
                            logger.info("[migration] Algo order cleanup complete")
                    except Exception as e:
                        logger.warning("[migration] Failed to fetch/cancel algo orders: %s", e)

                # SL/TP are now regular STOP_MARKET/TAKE_PROFIT_MARKET orders,
                # visible in get_open_orders(). No algo order fetch needed.
                all_orders: dict[str, list[dict]] = {}
                try:
                    raw_orders = await self._trading_client.get_open_orders()
                    for o in raw_orders:
                        sym = o.get("symbol", "")
                        if sym:
                            all_orders.setdefault(sym, []).append(o)
                except (ConnectionError, TimeoutError, OSError):
                    pass

                # ── Startup: restore _orders_placed_once from seal DB ──
                if not _startup_restore_done:
                    _startup_restore_done = True
                    for t in self.state.active_trades:
                        if not getattr(t, '_orders_placed_once', False):
                            # Check seal DB — sealed means orders were placed
                            if hasattr(self, '_seal_guard') and self._seal_guard and t.trade_id:
                                try:
                                    can_mod = await self._seal_guard.can_modify_orders(t.trade_id)
                                    if not can_mod:
                                        t._orders_placed_once = True
                                        t._sealed = True
                                        logger.info("[startup] Restored _orders_placed_once for sealed trade %s %s",
                                                    t.symbol, t.trade_id)
                                except Exception:
                                    pass

                now = time.time()
                state_changed = False
                position_symbols: set[str] = set()

                for pos_key, pos_data in pos_map.items():
                    symbol = pos_data["symbol"]
                    position_symbols.add(symbol)
                    pos_amt = abs(float(pos_data.get("position_amt", 0)))
                    if pos_amt == 0:
                        continue

                    pos_side_val = pos_data.get("position_side", pos_data.get("positionSide", ""))
                    direction = pos_data.get(
                        "side", "LONG" if float(pos_data.get("position_amt", 0)) > 0 else "SHORT"
                    )

                    symbol_orders = all_orders.get(symbol, [])
                    if self.config.hedge_mode and pos_side_val:
                        symbol_orders = [
                            o for o in symbol_orders if o.get("positionSide", "") == pos_side_val
                        ]

                    sl_orders, tp_orders = classify_orders(symbol_orders)
                    sl_count = len(sl_orders)
                    tp_count = len(tp_orders)

                    trade = next(
                        (t for t in self.state.active_trades
                         if t.symbol == symbol and t.status in ("open", "tp1_hit", "tp2_hit")
                         and (not self.config.hedge_mode or t.position_side == pos_side_val)),
                        None,
                    )
                    if not trade:
                        # POLICY: Do NOT adopt unknown positions — log and skip.
                        # Adopted trades had conf=0.5/rr=0 which degraded win rate.
                        entry_price = float(pos_data.get("entry_price", 0))
                        logger.warning(
                            "[reconcile] UNTRACKED POSITION: %s %s qty=%.6f entry=%.4f — NOT adopting",
                            direction, symbol, pos_amt, entry_price,
                        )
                        try:
                            from src.services.telegram_notifier import send_alert as _tg
                            await _tg(
                                f"⚠️ <b>Untracked Position</b>\n"
                                f"{symbol} {direction} qty={pos_amt:.6f}\n"
                                f"Entry: ${entry_price:,.2f}\n"
                                f"<i>Not adopted — close manually if unintended</i>"
                            )
                        except Exception:
                            pass
                        continue

                    info = await self._trading_client.get_exchange_info(symbol)
                    sl_side = "SELL" if trade.direction == "LONG" else "BUY"
                    pos_side = trade.position_side or None
                    position_qty = self._trading_client.round_quantity(pos_amt, info)

                    if not getattr(trade, "_original_qty", 0) or trade._original_qty <= 0:
                        trade._original_qty = trade.quantity

                    # Seal guard: skip sealed trades — SL/TP immutable
                    if getattr(trade, '_sealed', False):
                        logger.debug("[reconcile] SEALED (cached): %s — skipping", symbol)
                        continue
                    if hasattr(self, '_seal_guard') and self._seal_guard and trade.trade_id:
                        if not await self._seal_guard.can_modify_orders(trade.trade_id):
                            logger.debug("[reconcile] SEALED (DB): %s — skipping SL/TP verification", symbol)
                            trade._sealed = True  # Cache for next cycle
                            continue

                    # Orders already placed — don't cancel/re-place, only allow TP trail
                    if getattr(trade, '_orders_placed_once', False):
                        # Still allow TP1/TP2 trail (SL→BE, SL→TP1) but block
                        # "NO orders" path which cancels everything and re-places
                        if sl_count >= 1 and tp_count >= 1:
                            # Normal state: orders exist, check for TP hit trail only
                            pass  # fall through to TP hit detection below
                        elif sl_count == 0 and tp_count == 0:
                            # Orders may have been filled or disappeared — DON'T re-place
                            logger.warning(
                                "[reconcile] %s _orders_placed_once=True but 0 SL 0 TP on exchange — "
                                "NOT re-placing (may be filled or demo API limitation)",
                                symbol,
                            )
                            continue
                        else:
                            # Partial orders exist — don't touch
                            logger.debug("[reconcile] %s _orders_placed_once: sl=%d tp=%d — keeping", symbol, sl_count, tp_count)
                            continue

                    if sl_count >= 1 and tp_count >= 1:
                        if pos_amt < trade._original_qty * 0.55 and trade.status == "open":
                            # TP1 filled — move SL to breakeven (ALLOWED trailing)
                            # Seal guard: verify trailing is permitted
                            _trail_allowed = True
                            if hasattr(self, '_seal_guard') and self._seal_guard and trade.trade_id:
                                _trail_allowed = await self._seal_guard.allow_trailing_sl(
                                    trade.trade_id, "tp1_hit_trail_to_be"
                                )
                            if not _trail_allowed:
                                logger.warning("[reconcile] SEALED: %s — SL trail to BE blocked", symbol)
                            else:
                                trade.status = "tp1_hit"
                                be_price = trade.entry_price * (
                                    1.001 if trade.direction == "LONG" else 0.999
                                )
                                be_price = self._trading_client.round_price(be_price, info)

                                # ── ATOMIC SEAL UPDATE: cancel SL → place SL → update seal ──
                                async def _atomic_tp1_trail():
                                    for sl_o in sl_orders:
                                        oid = sl_o.get("orderId")
                                        if oid:
                                            logger.info(
                                                "ORDER_AUDIT: CANCEL SL %s id=%s pos_side=%s caller=lifecycle_tp1_trail",
                                                symbol, oid, pos_side,
                                            )
                                            try:
                                                await self._trading_client.cancel_order(symbol, int(oid))
                                            except (ConnectionError, TimeoutError, OSError, ValueError):
                                                pass
                                    await self._place_sl_tp_order(
                                        trade, "SL", position_qty, be_price,
                                        sl_side, pos_side, info, True, now,
                                    )
                                    trade.stop_loss = be_price
                                    if hasattr(self, '_seal_service') and self._seal_service:
                                        await self._seal_service.mark_tp_filled(
                                            trade.trade_id, tp_number=1,
                                            remaining_qty=position_qty,
                                        )
                                        await self._seal_service.update_sl_after_trail(
                                            trade.trade_id,
                                            new_sl_order_id=str(trade.sl_order_id),
                                            new_sl_price=be_price,
                                            new_sl_qty=position_qty,
                                        )
                                        # Record placement INSIDE atomic_update to prevent race
                                        await self._seal_service.record_placement(trade.trade_id)

                                try:
                                    if hasattr(self, '_seal_service') and self._seal_service:
                                        seal = await self._seal_service._db.get_seal_by_trade(trade.trade_id)
                                        if seal and seal.id:
                                            async with self._seal_service.atomic_update(seal.id):
                                                await _atomic_tp1_trail()
                                        else:
                                            await _atomic_tp1_trail()
                                    else:
                                        await _atomic_tp1_trail()

                                    logger.info("[reconcile] %s TP1 hit — SL moved to breakeven $%.4f",
                                                symbol, be_price)
                                    await send_alert(
                                        f"🎯 <b>TP1 HIT {symbol}</b> — SL → breakeven\n"
                                        f"New SL: <code>${be_price:,.4f}</code> (entry ±0.1%)"
                                    )
                                    try:
                                        await message_bus.broadcast("ew-smc-bot", TOPIC_POSITION_TP1_HIT, {
                                            "symbol": symbol,
                                            "new_sl": be_price,
                                            "remaining_qty": position_qty,
                                            "trade_id": trade.trade_id,
                                        })
                                    except Exception as e:
                                        logger.debug("Failed to publish TP1 hit: %s", e)
                                except (ConnectionError, TimeoutError, OSError, ValueError) as e:
                                    logger.error("[reconcile] Failed to move SL to BE for %s: %s",
                                                 symbol, e)
                                state_changed = True
                        elif pos_amt < trade._original_qty * 0.25 and trade.status == "tp1_hit":
                            # TP2 filled — move SL from breakeven to TP1 price (ALLOWED trailing)
                            # Seal guard: verify trailing is permitted
                            _trail_allowed = True
                            if hasattr(self, '_seal_guard') and self._seal_guard and trade.trade_id:
                                _trail_allowed = await self._seal_guard.allow_trailing_sl(
                                    trade.trade_id, "tp2_hit_trail_to_tp1"
                                )
                            if not _trail_allowed:
                                logger.warning("[reconcile] SEALED: %s — SL trail to TP1 blocked", symbol)
                            else:
                                trade.status = "tp2_hit"
                                if trade.take_profit_1 <= 0:
                                    logger.error("[reconcile] %s TP2 hit but take_profit_1=0 — keeping current SL", symbol)
                                    state_changed = True
                                else:
                                    tp1_price = self._trading_client.round_price(trade.take_profit_1, info)
                                    position_qty = self._trading_client.round_quantity(pos_amt, info)

                                    # ── ATOMIC SEAL UPDATE: cancel SL → place SL → update seal ──
                                    async def _atomic_tp2_trail():
                                        for sl_o in sl_orders:
                                            oid = sl_o.get("orderId")
                                            if oid:
                                                logger.info(
                                                    "ORDER_AUDIT: CANCEL SL %s id=%s pos_side=%s caller=lifecycle_tp2_trail",
                                                    symbol, oid, pos_side,
                                                )
                                                try:
                                                    await self._trading_client.cancel_order(symbol, int(oid))
                                                except (ConnectionError, TimeoutError, OSError, ValueError):
                                                    pass
                                        await self._place_sl_tp_order(
                                            trade, "SL", position_qty, tp1_price,
                                            sl_side, pos_side, info, True, now,
                                        )
                                        trade.stop_loss = tp1_price
                                        if hasattr(self, '_seal_service') and self._seal_service:
                                            await self._seal_service.mark_tp_filled(
                                                trade.trade_id, tp_number=2,
                                                remaining_qty=position_qty,
                                            )
                                            await self._seal_service.update_sl_after_trail(
                                                trade.trade_id,
                                                new_sl_order_id=str(trade.sl_order_id),
                                                new_sl_price=tp1_price,
                                                new_sl_qty=position_qty,
                                            )
                                            # Record placement INSIDE atomic_update to prevent race
                                            await self._seal_service.record_placement(trade.trade_id)

                                    try:
                                        if hasattr(self, '_seal_service') and self._seal_service:
                                            seal = await self._seal_service._db.get_seal_by_trade(trade.trade_id)
                                            if seal and seal.id:
                                                async with self._seal_service.atomic_update(seal.id):
                                                    await _atomic_tp2_trail()
                                            else:
                                                await _atomic_tp2_trail()
                                        else:
                                            await _atomic_tp2_trail()

                                        logger.info("[reconcile] %s TP2 hit — SL moved to TP1 $%.4f",
                                                    symbol, tp1_price)
                                        await send_alert(
                                            f"🎯 <b>TP2 HIT {symbol}</b> — SL → TP1\n"
                                            f"New SL: <code>${tp1_price:,.4f}</code> (locked profit)"
                                        )
                                    except (ConnectionError, TimeoutError, OSError, ValueError) as e:
                                        logger.error("[reconcile] Failed to move SL to TP1 for %s: %s",
                                                     symbol, e)
                                    state_changed = True
                        elif sl_count > 1 or tp_count > 2:
                            await self._cleanup_excess_orders(
                                symbol, pos_side, sl_orders, tp_orders, expected_tp_count=2
                            )
                            state_changed = True

                    elif sl_count == 1 and tp_count == 0:
                        pass

                    elif sl_count == 0 and tp_count == 0:
                        # Orders were placed before — they may have been filled.
                        # Do NOT re-place; only log warning.
                        if getattr(trade, '_orders_placed_once', False):
                            logger.warning(
                                "[reconcile] %s _orders_placed_once=True but 0 SL 0 TP — "
                                "NOT re-placing (orders may have been filled)",
                                symbol,
                            )
                        else:
                            if trade.stop_loss <= 0:
                                if trade.direction == "LONG":
                                    trade.stop_loss = trade.entry_price * 0.97
                                    trade.take_profit_1 = trade.take_profit_1 or trade.entry_price * 1.04
                                else:
                                    trade.stop_loss = trade.entry_price * 1.03
                                    trade.take_profit_1 = trade.take_profit_1 or trade.entry_price * 0.96

                            # Check if seal was recently placed
                            _skip_placement = False
                            if hasattr(self, '_seal_service') and self._seal_service:
                                _skip_placement = await self._seal_service.is_recently_placed(
                                    trade.trade_id, grace_seconds=60.0,
                                )
                            if _skip_placement:
                                logger.info("[reconcile] %s NO orders but recently placed — skipping", symbol)
                            else:
                                _has_coord = hasattr(self, '_seal_service') and self._seal_service
                                _coord_ctx = self._seal_service.coordination() if _has_coord else _noop_ctx()
                                async with _coord_ctx:
                                    logger.info("[reconcile] %s NO orders — placing 1 SL + 2 TP", symbol)
                                    await self._replace_orders_for_trade(
                                        trade, position_qty, sl_side, pos_side, info, now,
                                    )
                                if hasattr(self, '_seal_service') and self._seal_service:
                                    await self._seal_service.record_placement(trade.trade_id)
                                state_changed = True

                    elif sl_count == 0 and tp_count >= 1:
                        pass

                    if abs(trade.quantity - pos_amt) / max(trade.quantity, 0.0001) > 0.01:
                        trade.quantity = pos_amt
                        state_changed = True

                for symbol, orders in all_orders.items():
                    if not orders or symbol in position_symbols:
                        continue
                    async with self._get_symbol_lock(symbol):
                        try:
                            c = await self._trading_client.cancel_all_symbol_orders(symbol)
                            if c:
                                logger.info("[reconcile] Cancelled %d orphan orders for %s", c, symbol)
                        except (ConnectionError, TimeoutError, OSError, ValueError):
                            pass

                stale = [t for t in self.state.active_trades
                         if t.status == "open" and t.symbol not in position_symbols]
                for s in stale:
                    self.state.active_trades.remove(s)
                    logger.info("[reconcile] Removed stale trade %s", s.symbol)
                    state_changed = True

                if state_changed:
                    self.save_state()

                if live_positions and now - self._wallet_last_fetch > 30:
                    try:
                        self._wallet_cache = await self._trading_client.get_wallet_summary()
                        self._wallet_last_fetch = now
                    except (ConnectionError, TimeoutError, OSError):
                        pass

            except asyncio.CancelledError:
                break
            except (ConnectionError, TimeoutError, OSError) as e:
                logger.error("Reconcile loop network error: %s", e)
            except Exception as e:
                logger.error("Reconcile loop error: %s", e)

            ws_connected = self._user_stream and self._user_stream._running
            sleep_time = 60 if ws_connected else 30  # min 30s to prevent order spam
            await asyncio.sleep(sleep_time)

    # ── Pending Order Management ────────────────────────────────────────

    async def _check_pending_orders(self):
        """Check pending limit orders: filled? still valid? better setup available?"""
        from src.services.telegram_notifier import send_alert

        if not self._trading_client:
            return

        for pending in list(self.state.pending_orders):
            try:
                order = await self._trading_client.get_order(pending.symbol, pending.order_id)
                status = order.get("status", "")

                if status == "FILLED":
                    await self._promote_pending_to_active(pending, order)
                    self.state.pending_orders.remove(pending)
                    logger.info("Pending order FILLED: %s %s @ %s",
                                pending.symbol, pending.direction, pending.entry_price)

                elif status in ("CANCELED", "EXPIRED", "REJECTED"):
                    self.state.pending_orders.remove(pending)
                    logger.info("Pending order %s: %s", status, pending.symbol)

                else:
                    still_valid = await self._validate_pending_setup(pending)
                    if not still_valid:
                        try:
                            await self._trading_client.cancel_order(
                                pending.symbol, pending.order_id
                            )
                        except (ConnectionError, TimeoutError, OSError, ValueError):
                            pass
                        self.state.pending_orders.remove(pending)
                        logger.info("Pending order cancelled — setup invalidated: %s %s",
                                    pending.symbol, pending.setup_type)
                        await send_alert(
                            f"❌ <b>Order Cancelled: {pending.symbol}</b>\n"
                            f"Setup invalidated ({pending.setup_type})\n"
                            f"Entry was: ${pending.entry_price:,.2f}"
                        )

            except (ConnectionError, TimeoutError, OSError) as e:
                logger.error("Error checking pending order %s: %s", pending.symbol, e)
            except (KeyError, ValueError) as e:
                logger.error("Pending order data error %s: %s", pending.symbol, e)

    async def _validate_pending_setup(self, pending) -> bool:
        """Re-scan and check if the original setup is still valid."""
        from src.services.binance_ws import get_recent_candles
        from src.indicators.elliott_smc_setup import scan_elliott_smc_setups

        try:
            candles = await get_recent_candles(pending.symbol, pending.timeframe, limit=200)
            if not candles or len(candles) < 60:
                return False

            setups = scan_elliott_smc_setups(
                candles,
                min_confidence=self.config.min_confidence,
                min_rr=self.config.min_risk_reward,
                enabled_setups=self.config.enabled_setups,
                enabled_indicators=self.config.enabled_indicators,
            )

            if not setups:
                return False

            for s in setups:
                if (s["direction"] == pending.direction
                        and s["setup_type"] == pending.setup_type
                        and abs(s["entry_price"] - pending.entry_price)
                        / max(0.01, pending.entry_price) < 0.02):
                    return True
            return False

        except (ConnectionError, TimeoutError, OSError) as e:
            logger.warning("Setup validation network error for %s: %s", pending.symbol, e)
            return True  # Keep on transient failure
        except (ValueError, KeyError) as e:
            logger.warning("Setup validation data error for %s: %s", pending.symbol, e)
            return True

    async def _promote_pending_to_active(self, pending, fill_order: dict):
        """Convert a filled pending order to an ActiveTrade with SL + TP orders."""
        from src.services.bot.state import ActiveTrade
        from src.services.telegram_notifier import send_alert

        fill_price = float(
            fill_order.get("avgPrice") or fill_order.get("price") or pending.entry_price
        )

        self._trade_counter += 1
        trade = ActiveTrade(
            trade_id=f"EW_{self._trade_counter}_{pending.symbol}_{int(time.time())}",
            symbol=pending.symbol,
            direction=pending.direction,
            entry_price=fill_price,
            stop_loss=pending.stop_loss,
            take_profit_1=pending.take_profit_1,
            take_profit_2=pending.take_profit_2,
            take_profit_3=pending.take_profit_3,
            position_size_usdt=pending.position_size_usdt,
            setup_type=pending.setup_type,
            confidence=pending.confidence,
            score=pending.score,
            entry_time=time.time(),
            reasoning=pending.reasoning,
            order_id=pending.order_id,
            quantity=pending.quantity,
            position_side=pending.position_side,
        )

        logger.info("Promoted pending → active: %s — SL/TP will be placed by verify loop",
                    pending.symbol)
        self.state.active_trades.append(trade)

        await send_alert(
            f"🚨 <b>WARNING: No SL/TP for {pending.symbol}!</b>\n"
            f"Position is OPEN — SL/TP will be placed by verify loop.\n"
            f"Entry: ${fill_price:,.2f} | Direction: {pending.direction}"
        )

        direction_emoji = "🟢" if pending.direction == "LONG" else "🔴"
        await send_alert(
            f"{direction_emoji} <b>Order Filled: {pending.symbol}</b>\n"
            f"Type: {pending.setup_type}\n"
            f"Direction: {pending.direction}\n"
            f"Fill Price: ${fill_price:,.2f}\n"
            f"SL: ${pending.stop_loss:,.2f} | TP1: ${pending.take_profit_1:,.2f}\n"
            f"Size: ${pending.position_size_usdt:,.2f}"
        )
