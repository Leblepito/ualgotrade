"""DEPRECATED — OrderReconciler is not instantiated anywhere in production.

Reconciliation is handled by:
- lifecycle.py: _verify_sl_tp_loop (unsealed trades, 60s cycle)
- reconciliation.py: ReconciliationService (sealed trades, 30s cycle)

This file is kept for reference only. Do not add new functionality here.
"""

import asyncio
import logging
import time
from typing import Callable

from src.config import settings
from src.indicators.elliott_smc_setup import scan_elliott_smc_setups
from src.services.binance_ws import get_recent_candles
from src.services.funding_rate import get_funding_rate
from src.services.telegram_notifier import send_alert
from src.services.bot.state import ActiveTrade, BotMode

logger = logging.getLogger(__name__)


class OrderReconciler:
    """Reconciles exchange positions with open orders on a 15-second loop."""

    _TF_SECONDS = {
        "1m": 60, "3m": 180, "5m": 300, "15m": 900, "30m": 1800,
        "1h": 3600, "2h": 7200, "4h": 14400, "6h": 21600, "8h": 28800,
        "12h": 43200, "1d": 86400, "3d": 259200, "1w": 604800,
    }

    def __init__(
        self,
        trading_client,
        order_placer,
        state,
        config,
        *,
        save_state_fn: Callable[[], None] | None = None,
        trade_counter_ref: list[int] | None = None,
        funding_rates: dict | None = None,
        wallet_cache_ref: list | None = None,
        wallet_last_fetch_ref: list[float] | None = None,
    ):
        self._client = trading_client
        self._order_placer = order_placer
        self._state = state
        self._config = config
        self._save_state_fn = save_state_fn or (lambda: None)
        self._trade_counter_ref = trade_counter_ref or [0]
        self._funding_rates = funding_rates if funding_rates is not None else {}
        self._wallet_cache_ref = wallet_cache_ref or [None]
        self._wallet_last_fetch_ref = wallet_last_fetch_ref or [0.0]
        self._seal_guard = None  # Set externally after construction

    # ── Public entry point ─────────────────────────────────────────

    async def run_loop(self):
        """Simple reconciliation loop: POSITIONS vs OPEN ORDERS.

        Every 15s:
        1. Read OPEN ORDERS from Binance
        2. Read POSITIONS from Binance
        3. Compare:
           - Position YES + Orders NO  -> place SL/TP
           - Position NO  + Orders YES -> cancel orders
           - Position YES + Orders YES -> verify qty, trailing, re-analysis
           - Position NO  + Orders NO  -> nothing
        """
        await asyncio.sleep(15)
        _ORDER_COOLDOWN = 120

        while self._state.is_running:
            try:
                if self._config.mode != BotMode.LIVE or not self._client:
                    await asyncio.sleep(5)
                    continue

                # ════════════════════════════════════════════════════
                #  STEP 1: Read POSITIONS from Binance
                # ════════════════════════════════════════════════════
                try:
                    live_positions = await self._client.get_positions()
                except Exception:
                    await asyncio.sleep(5)
                    continue

                pos_map: dict[tuple[str, str] | str, dict] = {}  # (symbol, positionSide) or symbol -> position data
                for p in (live_positions or []):
                    pos_key: tuple[str, str] | str = p["symbol"]
                    if self._config.hedge_mode:
                        ps = p.get("position_side", p.get("positionSide", ""))
                        pos_key = (p["symbol"], ps)
                    pos_map[pos_key] = p

                # ════════════════════════════════════════════════════
                #  STEP 2: Read ALL OPEN ORDERS from Binance
                # ════════════════════════════════════════════════════
                all_orders: dict[str, list[dict]] = {}  # symbol -> orders
                try:
                    # SL/TP are now regular orders, visible in get_open_orders().
                    # No algo order fetch needed.
                    raw_orders = await self._client.get_open_orders()
                    for o in raw_orders:
                        sym = o.get("symbol", "")
                        if sym:
                            all_orders.setdefault(sym, []).append(o)
                except Exception:
                    pass

                # ════════════════════════════════════════════════════
                #  STEP 3: COMPARE — reconcile positions vs orders
                # ════════════════════════════════════════════════════
                now = time.time()
                state_changed = False
                position_symbols = set()

                # ── 3A: For each POSITION — ensure SL/TP orders exist ──
                for pos_key, pos_data in pos_map.items():
                    symbol = pos_data["symbol"]
                    position_symbols.add(symbol)
                    pos_amt = abs(float(pos_data.get("position_amt", 0)))
                    if pos_amt == 0:
                        continue

                    pos_side_val = pos_data.get("position_side", pos_data.get("positionSide", ""))
                    direction = pos_data.get("side", "LONG" if float(pos_data.get("position_amt", 0)) > 0 else "SHORT")

                    # Get orders for this symbol, filter by positionSide in hedge mode
                    symbol_orders = all_orders.get(symbol, [])
                    if self._config.hedge_mode and pos_side_val:
                        symbol_orders = [o for o in symbol_orders if o.get("positionSide", "") == pos_side_val]

                    # Classify orders
                    sl_orders = [o for o in symbol_orders if "STOP" in (o.get("type", "") or "").upper() and "PROFIT" not in (o.get("type", "") or "").upper()]
                    tp_orders = [o for o in symbol_orders if "PROFIT" in (o.get("type", "") or "").upper()]
                    has_sl = len(sl_orders) > 0
                    has_tp = len(tp_orders) > 0

                    # Find or create matching trade in state
                    trade = next(
                        (t for t in self._state.active_trades
                         if t.symbol == symbol and t.status in ("open", "tp1_hit", "tp2_hit")
                         and (not self._config.hedge_mode or t.position_side == pos_side_val)),
                        None,
                    )

                    if not trade:
                        # Adopt orphan position
                        entry_price = float(pos_data.get("entry_price", 0))
                        if entry_price <= 0:
                            continue
                        self._trade_counter_ref[0] += 1
                        trade = ActiveTrade(
                            trade_id=f"ADOPT_{self._trade_counter_ref[0]}_{symbol}_{int(now)}",
                            symbol=symbol, direction=direction,
                            entry_price=entry_price, stop_loss=0,
                            take_profit_1=0, take_profit_2=0, take_profit_3=0,
                            position_size_usdt=entry_price * pos_amt,
                            setup_type="adopted", confidence=0.5, score=0,
                            entry_time=now, status="open", quantity=pos_amt,
                            timeframe="1h",
                            position_side=pos_side_val if self._config.hedge_mode else "",
                        )
                        self._state.active_trades.append(trade)
                        state_changed = True
                        logger.info("[reconcile] ADOPTED %s %s qty=%.6f", direction, symbol, pos_amt)
                        try:
                            _notional = entry_price * pos_amt
                            _hedge_info = f"\nHedge Mode: <code>{pos_side_val}</code>" if self._config.hedge_mode else ""
                            await send_alert(
                                f"\U0001f517 <b>ADOPTED {direction} {symbol}</b>\n"
                                f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                                f"<b>Source:</b> <code>Binance position (no bot trade)</code>\n"
                                f"Entry: <code>${entry_price:,.4f}</code>\n"
                                f"Size: <code>{pos_amt:.4f} (${_notional:,.2f})</code>\n"
                                f"Leverage: <code>{self._config.leverage}x</code>{_hedge_info}\n"
                                f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                                f"SL/TP: <code>will be set by EW+SMC analysis or fallback %</code>\n"
                                f"{'\U0001f52c TESTNET' if settings.binance_testnet else '\U0001f4b9 LIVE'}"
                            )
                        except Exception:
                            pass

                    if self._seal_guard:
                        trade_id = getattr(trade, 'trade_id', None) or str(getattr(trade, 'id', ''))
                        if trade_id and not await self._seal_guard.can_modify_orders(trade_id):
                            logger.debug(f"SEALED: Skipping reconciliation for {trade_id}")
                            continue  # ReconciliationService handles sealed trades

                    # Sync quantity
                    if abs(trade.quantity - pos_amt) / max(trade.quantity, 0.0001) > 0.01:
                        trade.quantity = pos_amt
                        state_changed = True

                    info = await self._client.get_exchange_info(symbol)
                    sl_side = "SELL" if trade.direction == "LONG" else "BUY"
                    pos_side = trade.position_side or None
                    position_qty = self._client.round_quantity(pos_amt, info)

                    # ── Trailing profit (SKIP for sealed trades) ──
                    if getattr(trade, '_sealed', False):
                        continue  # Sealed: SL/TP immutable until SL/TP fills
                    mark_price = float(pos_data.get("mark_price", 0))
                    if mark_price > 0 and trade.entry_price > 0:
                        if trade.direction == "LONG":
                            pnl_pct = (mark_price - trade.entry_price) / trade.entry_price * 100
                        else:
                            pnl_pct = (trade.entry_price - mark_price) / trade.entry_price * 100

                        if pnl_pct >= 5.0:
                            new_sl = trade.entry_price * (1.002 if trade.direction == "LONG" else 0.998)
                            new_sl = self._client.round_price(new_sl, info)
                            new_tp = mark_price * (1.03 if trade.direction == "LONG" else 0.97)
                            new_tp = self._client.round_price(new_tp, info)
                            moved = False
                            if (trade.direction == "LONG" and new_sl > trade.stop_loss) or \
                               (trade.direction == "SHORT" and new_sl < trade.stop_loss):
                                trade.stop_loss = new_sl
                                moved = True
                            if (trade.direction == "LONG" and new_tp > trade.take_profit_1) or \
                               (trade.direction == "SHORT" and new_tp < trade.take_profit_1):
                                trade.take_profit_1 = new_tp
                                moved = True
                            if moved:
                                await self._order_placer.replace_orders_for_trade(trade, position_qty, sl_side, pos_side, info, now)
                                state_changed = True
                                continue

                    # ── Timeframe re-analysis (SKIP for sealed trades) ──
                    if not getattr(trade, '_sealed', False):
                        tf_seconds = self._TF_SECONDS.get(trade.timeframe, 3600)
                        if now - (trade._last_analysis_time or 0) >= tf_seconds:
                            changed = await self._reanalyze_position(trade, position_qty, sl_side, pos_side, info, now)
                            if changed:
                                state_changed = True
                                continue

                    # ── Position has NO orders -> place SL/TP (SKIP for sealed) ──
                    if not has_sl and not has_tp and not getattr(trade, '_sealed', False):
                        cooldown_ok = now - getattr(trade, '_last_order_attempt', 0) > _ORDER_COOLDOWN
                        if cooldown_ok:
                            # If trade has no SL/TP levels, set fallback
                            if trade.stop_loss <= 0:
                                if trade.direction == "LONG":
                                    trade.stop_loss = trade.entry_price * 0.97
                                    trade.take_profit_1 = trade.take_profit_1 or trade.entry_price * 1.04
                                else:
                                    trade.stop_loss = trade.entry_price * 1.03
                                    trade.take_profit_1 = trade.take_profit_1 or trade.entry_price * 0.96
                            _sl_source = "fallback \u00b13%" if trade.stop_loss == trade.entry_price * (0.97 if trade.direction == "LONG" else 1.03) else "analysis"
                            logger.info("[reconcile] %s has position but NO orders \u2014 placing SL/TP", symbol)
                            await self._order_placer.replace_orders_for_trade(trade, position_qty, sl_side, pos_side, info, now)
                            trade._last_order_attempt = now
                            state_changed = True
                            try:
                                await send_alert(
                                    f"\U0001f6e1\ufe0f <b>SL/TP PLACED {symbol}</b>\n"
                                    f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                                    f"<b>Reason:</b> <code>Position had no protection orders</code>\n"
                                    f"<b>SL source:</b> <code>{_sl_source}</code>\n"
                                    f"SL: <code>${trade.stop_loss:,.4f}</code>\n"
                                    f"TP1: <code>${trade.take_profit_1:,.4f}</code>\n"
                                    f"Qty: <code>{position_qty:.4f}</code>\n"
                                    f"Setup: <code>{trade.setup_type}</code>"
                                )
                            except Exception:
                                pass

                    # ── Position has SL but no TP (or vice versa) -> place missing ──
                    elif not has_sl and has_tp and trade.stop_loss > 0:
                        cooldown_ok = now - getattr(trade, '_sl_last_placed', 0) > _ORDER_COOLDOWN
                        if cooldown_ok:
                            async with self._order_placer.get_symbol_lock(symbol):
                                sl_price = self._client.round_price(trade.stop_loss, info)
                                await self._order_placer.place_sl_tp_order(trade, "SL", position_qty, sl_price, sl_side, pos_side, info, True, now)
                            state_changed = True

                    elif has_sl and not has_tp and trade.take_profit_1 > 0:
                        cooldown_ok = now - getattr(trade, '_tp_last_placed', 0) > _ORDER_COOLDOWN
                        if cooldown_ok:
                            async with self._order_placer.get_symbol_lock(symbol):
                                min_notional = info.get("min_notional", 5.0)
                                for tp_label, tp_price, tp_qty in self._order_placer.build_tp_plan(trade, position_qty, info):
                                    if tp_qty > 0 and tp_qty * tp_price >= min_notional:
                                        await self._order_placer.place_sl_tp_order(trade, tp_label, tp_qty, tp_price, sl_side, pos_side, info, False, now)
                            state_changed = True

                    # ── Excess orders -> clean up (rule: 1 SL + max 2 TP) ──
                    elif has_sl and has_tp:
                        if len(sl_orders) > 1 or len(tp_orders) > 2:
                            await self._order_placer.cleanup_excess_orders(symbol, pos_side, sl_orders, tp_orders, expected_tp_count=2)
                            state_changed = True

                # ── 3B: Orders WITHOUT position -> CANCEL ──
                for symbol, orders in all_orders.items():
                    if not orders:
                        continue
                    if symbol in position_symbols:
                        continue
                    # This symbol has orders but NO position -> cancel all
                    try:
                        # In hedge mode, cancel per positionSide
                        if self._config.hedge_mode:
                            for order in orders:
                                try:
                                    await self._client.cancel_order(symbol, int(order.get("orderId", 0)))
                                except Exception:
                                    pass
                        else:
                            c = await self._client.cancel_all_symbol_orders(symbol)
                            if c:
                                logger.info("[reconcile] Cancelled %d orphan orders for %s (no position)", c, symbol)
                    except Exception:
                        pass

                # ── 3C: Remove stale trades from state ──
                stale = [t for t in self._state.active_trades
                         if t.status == "open" and t.symbol not in position_symbols
                         and t.status != "pending_hedge"]
                for s in stale:
                    self._state.active_trades.remove(s)
                    logger.info("[reconcile] Removed stale trade %s (no position on exchange)", s.symbol)
                    state_changed = True

                if state_changed:
                    self._save_state_fn()

                # Update wallet cache periodically (every 30s)
                if live_positions and now - self._wallet_last_fetch_ref[0] > 30:
                    try:
                        self._wallet_cache_ref[0] = await self._client.get_wallet_summary()
                        self._wallet_last_fetch_ref[0] = now
                    except Exception:
                        pass

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error("Verify loop error: %s", e)

            await asyncio.sleep(15)  # Check every 15s

    # ── Re-analysis ────────────────────────────────────────────────

    async def _reanalyze_position(
        self, trade: "ActiveTrade", position_qty: float,
        sl_side: str, pos_side: str | None, info: dict, now: float,
    ) -> bool:
        """Re-analyze a position using fresh candle data from its timeframe.

        Fetches candles -> runs scan_elliott_smc_setups -> finds matching direction setup
        -> updates SL/TP -> cancels old orders -> places new.
        Returns True if SL/TP changed and orders were replaced.
        """
        tf = trade.timeframe or "1h"
        trade._last_analysis_time = now  # Mark as analyzed regardless of outcome

        try:
            candles = await get_recent_candles(trade.symbol, tf, limit=200)
            if not candles or len(candles) < 60:
                logger.info("[reanalyze] %s %s: insufficient candles (%d)",
                            trade.symbol, tf, len(candles) if candles else 0)
                return False

            # Fetch funding rate for analysis
            funding_rate_pct = None
            if "funding_rate" in self._config.enabled_indicators:
                cached_fr = self._funding_rates.get(trade.symbol)
                if cached_fr:
                    funding_rate_pct = cached_fr.get("rate_pct")
                else:
                    try:
                        fr_info = await get_funding_rate(trade.symbol)
                        funding_rate_pct = fr_info["rate_pct"]
                        self._funding_rates[trade.symbol] = fr_info
                    except Exception:
                        pass

            setups = scan_elliott_smc_setups(
                candles,
                min_confidence=0.30,  # Lower threshold — we already have the position
                min_rr=0.5,
                enabled_setups=self._config.enabled_setups,
                enabled_indicators=self._config.enabled_indicators,
                funding_rate=funding_rate_pct,
                confluence_mode=self._config.confluence_mode,
                min_confluence=self._config.min_confluence,
            )

            # Find setup matching our direction (LONG or SHORT)
            matching = [s for s in setups if s.get("direction") == trade.direction]

            if not matching:
                # No matching setup — keep existing SL/TP, just verify orders
                logger.info("[reanalyze] %s %s: no %s setup found \u2014 keeping current SL/TP",
                            trade.symbol, tf, trade.direction)
                return False

            best = matching[0]
            new_sl = best.get("stop_loss", 0)
            new_tp1 = best.get("take_profit_1", 0)
            new_tp2 = best.get("take_profit_2", 0)
            new_tp3 = best.get("take_profit_3", 0)

            if new_sl <= 0 or new_tp1 <= 0:
                return False

            # Validate SL/TP against mark price
            mark_price = 0
            try:
                mp = await self._client.get_mark_price(trade.symbol)
                if mp > 0:
                    mark_price = mp
            except Exception:
                pass

            if mark_price > 0:
                if trade.direction == "LONG":
                    if new_sl >= mark_price:
                        new_sl = mark_price * 0.97
                    if new_tp1 <= mark_price:
                        new_tp1 = mark_price * 1.02
                else:
                    if new_sl <= mark_price:
                        new_sl = mark_price * 1.03
                    if new_tp1 >= mark_price:
                        new_tp1 = mark_price * 0.98

            # Check if anything actually changed (within 0.1% tolerance)
            sl_changed = abs(new_sl - trade.stop_loss) / max(trade.stop_loss, 0.0001) > 0.001
            tp_changed = abs(new_tp1 - trade.take_profit_1) / max(trade.take_profit_1, 0.0001) > 0.001

            if not sl_changed and not tp_changed:
                logger.debug("[reanalyze] %s %s: SL/TP unchanged", trade.symbol, tf)
                return False

            # Update trade SL/TP
            old_sl, old_tp1 = trade.stop_loss, trade.take_profit_1
            trade.stop_loss = new_sl
            trade.take_profit_1 = new_tp1
            if new_tp2 > 0:
                trade.take_profit_2 = new_tp2
            if new_tp3 > 0:
                trade.take_profit_3 = new_tp3

            logger.info(
                "[reanalyze] %s %s: SL %.4f\u2192%.4f  TP1 %.4f\u2192%.4f  (conf=%.2f score=%.1f)",
                trade.symbol, tf, old_sl, new_sl, old_tp1, new_tp1,
                best.get("confidence", 0), best.get("score", 0),
            )

            # Cancel old orders and place new with updated SL/TP
            await self._order_placer.replace_orders_for_trade(trade, position_qty, sl_side, pos_side, info, now)

            try:
                _sl_arr = "\u2b06" if new_sl > old_sl else "\u2b07"
                _tp_arr = "\u2b06" if new_tp1 > old_tp1 else "\u2b07"
                # Current unrealised P&L
                _mark_for_pnl = mark_price if mark_price > 0 else trade.entry_price
                if trade.direction == "LONG":
                    _cur_pnl_pct = (_mark_for_pnl - trade.entry_price) / max(0.0001, trade.entry_price) * 100
                else:
                    _cur_pnl_pct = (trade.entry_price - _mark_for_pnl) / max(0.0001, trade.entry_price) * 100
                _cur_pnl_usdt = trade.position_size_usdt * _cur_pnl_pct / 100
                # Count updated orders
                _orders_placed = 1  # SL
                if new_tp1 > 0: _orders_placed += 1
                if (new_tp2 if new_tp2 else 0) > 0: _orders_placed += 1
                if (new_tp3 if new_tp3 else 0) > 0: _orders_placed += 1
                _tp_count = _orders_placed - 1
                _best_type = best.get("setup_type", "unknown") if best else "unknown"
                _best_conf = best.get("confidence", 0) if best else 0
                _best_reasons = best.get("reasoning", []) if best else []
                _reason_text = "\n".join(f"  \u2022 {r}" for r in _best_reasons[:3]) if _best_reasons else "  (EW+SMC re-scan)"
                await send_alert(
                    f"\U0001f504 <b>RE-ANALYZED {trade.symbol} ({tf})</b>\n"
                    f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                    f"<b>Algorithm:</b> <code>{_best_type}</code> | Conf: <code>{_best_conf:.0%}</code>\n"
                    f"<b>Indicators:</b> <code>{', '.join(self._config.enabled_indicators)}</code>\n"
                    f"SL: <code>${old_sl:,.4f}</code> \u2192 <code>${new_sl:,.4f}</code> {_sl_arr}\n"
                    f"TP1: <code>${old_tp1:,.4f}</code> \u2192 <code>${new_tp1:,.4f}</code> {_tp_arr}\n"
                    f"Current P&amp;L: <code>{_cur_pnl_pct:+.2f}% (${_cur_pnl_usdt:+,.2f})</code>\n"
                    f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                    f"<b>Reasoning:</b>\n{_reason_text}\n"
                    f"Orders updated: <code>1 SL + {_tp_count} TP</code>"
                )
            except Exception:
                pass
            return True

        except Exception as e:
            logger.error("[reanalyze] Failed %s %s: %s", trade.symbol, tf, e)
            return False
