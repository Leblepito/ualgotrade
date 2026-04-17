"""Trade execution — open positions, DCA, manual trades.

Orchestrates market order placement, SL/TP setup, position sizing,
and Telegram notifications for new trades.

Dependencies: trading_client, order_placer, state, config, notifier module.
"""

import asyncio
import logging
import time

import httpx

from src.config import settings
from src.core.portfolio_risk import PortfolioRiskManager
from src.services.binance_ws import get_24h_volume
from src.services.setup_manager import save_setup
from src.services.telegram_notifier import send_alert

from src.services.bot.state import (
    BotMode, BotConfig, ActiveTrade, PendingOrder, TradeEntry, BotState,
)
from src.services.bot.order_placer import OrderPlacer

logger = logging.getLogger(__name__)


class TradeExecutor:
    """Handles trade execution: opening, DCA, and manual trades."""

    def __init__(
        self,
        trading_client,
        order_placer: OrderPlacer | None,
        state: BotState,
        config: BotConfig,
        notifier_module=None,
        *,
        save_state_fn=None,
        save_trade_to_db_fn=None,
        reanalyze_position_fn=None,
        wallet_cache_ref=None,
        funding_rates_ref=None,
        last_funding_rate_ref=None,
        trade_counter_ref: list | None = None,
        risk_manager: PortfolioRiskManager | None = None,
        order_gateway=None,
    ):
        self._client = trading_client
        self._order_placer = order_placer
        self._gateway = order_gateway
        self._state = state
        self._config = config
        self._notifier = notifier_module

        # Callbacks into the main bot
        self._save_state = save_state_fn or (lambda: None)
        self._save_trade_to_db = save_trade_to_db_fn
        self._reanalyze_position = reanalyze_position_fn

        # Shared mutable refs (the bot owns these, we just read)
        self._wallet_cache_ref = wallet_cache_ref          # callable -> dict|None
        self._funding_rates_ref = funding_rates_ref        # callable -> dict
        self._last_funding_rate_ref = last_funding_rate_ref # callable -> dict|None
        self._trade_counter_ref = trade_counter_ref or [0]  # mutable list [int]
        self._risk_manager = risk_manager

        # Volume filter state (private to executor)
        self._top_volume_coins: list[str] = []
        self._top_volume_last_fetch: float = 0
        self._top_volume_count: int = 10

    # ── Helpers ────────────────────────────────────────────────────────

    def _next_trade_id(self, prefix: str, symbol: str) -> str:
        self._trade_counter_ref[0] += 1
        return f"{prefix}_{self._trade_counter_ref[0]}_{symbol}_{int(time.time())}"

    def _get_wallet_cache(self) -> dict | None:
        if callable(self._wallet_cache_ref):
            return self._wallet_cache_ref()
        return self._wallet_cache_ref

    def _get_funding_rates(self) -> dict:
        if callable(self._funding_rates_ref):
            return self._funding_rates_ref()
        return self._funding_rates_ref or {}

    def _get_last_funding_rate(self) -> dict | None:
        if callable(self._last_funding_rate_ref):
            return self._last_funding_rate_ref()
        return self._last_funding_rate_ref

    # ── Volume Filter ──────────────────────────────────────────────────

    async def _refresh_top_volume_coins(self):
        """Fetch 24h ticker from Binance and pick top N USDT coins by volume."""
        now = time.time()
        if now - self._top_volume_last_fetch < 300:  # Cache 5 min
            return

        try:
            mirrors = [
                "https://data-api.binance.vision",
                "https://api1.binance.com",
                "https://api.binance.com",
            ]
            for mirror in mirrors:
                try:
                    async with httpx.AsyncClient(timeout=10) as client:
                        r = await client.get(f"{mirror}/api/v3/ticker/24hr")
                        if r.status_code != 200:
                            continue
                        tickers = r.json()
                        # Filter USDT pairs that are in our config symbols
                        usdt_tickers = [
                            t for t in tickers
                            if t["symbol"].endswith("USDT")
                            and t["symbol"] in self._config.symbols
                        ]
                        # Sort by 24h quote volume descending
                        usdt_tickers.sort(key=lambda t: float(t.get("quoteVolume", 0)), reverse=True)
                        self._top_volume_coins = [t["symbol"] for t in usdt_tickers[:self._top_volume_count]]
                        self._top_volume_last_fetch = now
                        logger.info("Top %d volume coins: %s", self._top_volume_count,
                                    ", ".join(self._top_volume_coins))
                        return
                except Exception:
                    continue
        except Exception as e:
            logger.warning("Failed to fetch volume data: %s", e)

    async def _is_top_volume_coin(self, symbol: str) -> bool:
        """Check if symbol is in the top N coins by 24h volume."""
        await self._refresh_top_volume_coins()
        if not self._top_volume_coins:
            return True  # If fetch failed, don't block trades
        return symbol in self._top_volume_coins

    # ── Resolve Best Pair ──────────────────────────────────────────────

    async def _resolve_best_pair(self, symbol: str) -> str:
        """Pick USDT or USDC pair based on 24h volume.

        If auto_quote_select is off, appends USDT if needed and returns.
        Extracts base asset (e.g. BTC from BTCUSDT), checks volume for
        both USDT and USDC pairs, and returns the higher-volume one.

        Accepts both formats:
          - "BTC" (base only) -> resolves to "BTCUSDT" or "BTCUSDC"
          - "BTCUSDT" (full pair) -> re-evaluates best quote
        """
        # Extract base asset from symbol (strip known quote currencies)
        base = symbol
        for quote in ("USDT", "USDC", "BUSD", "FDUSD"):
            if symbol.upper().endswith(quote):
                base = symbol[:-len(quote)]
                break

        # If base == symbol, the input was a bare asset name (e.g. "BTC")
        # Default to USDT pair
        if base == symbol:
            base = symbol  # Already just the base asset
            if not self._config.auto_quote_select:
                return f"{base}USDT"
        elif not self._config.auto_quote_select:
            return symbol

        usdt_sym = f"{base}USDT"
        usdc_sym = f"{base}USDC"

        try:
            vol_usdt, vol_usdc = await asyncio.gather(
                get_24h_volume(usdt_sym),
                get_24h_volume(usdc_sym),
            )
            chosen = usdt_sym if vol_usdt >= vol_usdc else usdc_sym
            if chosen != symbol:
                logger.info(
                    "Auto-quote: %s -> %s (USDT vol=%.0f, USDC vol=%.0f)",
                    symbol, chosen, vol_usdt, vol_usdc,
                )
            return chosen
        except Exception as e:
            logger.warning("Auto-quote resolve failed for %s: %s -- defaulting to USDT", symbol, e)
            return usdt_sym

    # ── DCA (Add to Position) ──────────────────────────────────────────

    async def _add_to_position(self, trade: ActiveTrade, setup: dict, symbol: str, timeframe: str):
        """Add to an existing position (DCA/pyramid) from a different timeframe signal."""
        if self._config.mode != BotMode.LIVE or not self._client:
            return

        try:
            info = await self._client.get_exchange_info(symbol)

            # Position sizing: risk-based
            available_balance = self._state.portfolio_usdt
            wc = self._get_wallet_cache()
            if wc and wc.get("available_balance"):
                available_balance = wc["available_balance"]
            usable_balance = available_balance * (1 - self._config.reserved_balance_pct / 100.0)

            entry_price = setup["entry_price"]
            max_position_usdt = usable_balance * (self._config.max_position_pct / 100.0)
            sl_distance = abs(entry_price - setup["stop_loss"])
            sl_pct = sl_distance / entry_price if entry_price > 0 else 0.05
            max_loss_usdt = usable_balance * (self._config.max_risk_per_trade_pct / 100.0)
            risk_based_size = max_loss_usdt / sl_pct if sl_pct > 0 else max_position_usdt
            position_size_usdt = min(max_position_usdt, risk_based_size)

            if position_size_usdt < 50:
                logger.info("DCA size too small ($%.2f) for %s", position_size_usdt, symbol)
                return

            effective_usdt = position_size_usdt * max(1, self._config.leverage)
            add_qty = self._client.round_quantity(effective_usdt / entry_price, info)
            if add_qty <= 0:
                return

            # Place MARKET order to add to position (DCA)
            side = "BUY" if trade.direction == "LONG" else "SELL"
            pos_side = trade.position_side or None
            if self._gateway:
                order = await self._gateway.place_entry_order(
                    symbol=symbol, side=side, quantity=add_qty, position_side=pos_side,
                    caller="executor_dca",
                )
                if order.get("rejected"):
                    logger.warning("DCA rejected by gateway: %s", order["reason"])
                    return
            else:
                order = await self._client.create_market_order(
                    symbol=symbol, side=side, quantity=add_qty, position_side=pos_side,
                )

            order_status = order.get("status", "")
            if order_status not in ("FILLED", "PARTIALLY_FILLED"):
                logger.warning("DCA order not filled for %s: status=%s", symbol, order_status)
                return

            # Get actual fill
            fills = order.get("fills", [])
            if fills:
                fill_qty = sum(float(f["qty"]) for f in fills)
                fill_cost = sum(float(f["price"]) * float(f["qty"]) for f in fills)
                fill_price = fill_cost / fill_qty if fill_qty else entry_price
            else:
                fill_qty = float(order.get("executedQty", add_qty))
                fill_price = float(order.get("avgPrice", entry_price)) or entry_price

            # Record new entry
            new_entry = TradeEntry(
                timeframe=timeframe,
                entry_price=fill_price,
                quantity=fill_qty,
                stop_loss=setup["stop_loss"],
                take_profit=setup["take_profit_1"],
                entry_time=time.time(),
            )
            if not trade.entries:
                trade.entries = []
            trade.entries.append(new_entry)

            # Update trade totals
            old_qty = trade.quantity
            trade.quantity = old_qty + fill_qty
            trade.entry_price = (trade.entry_price * old_qty + fill_price * fill_qty) / trade.quantity
            trade.position_size_usdt += position_size_usdt

            # Cancel existing SL/TP and re-place for TOTAL position quantity
            # DCA is seal-aware: deactivate old seal → cancel → place → new seal
            close_side = "SELL" if trade.direction == "LONG" else "BUY"
            pos_side = trade.position_side or None

            # Deactivate existing seal before DCA order changes
            _seal_service = getattr(self, '_seal_service', None)
            if _seal_service:
                await _seal_service.deactivate(trade.trade_id)
                logger.info("DCA: deactivated seal for %s before order replacement", symbol)

            # Cancel old SL
            if trade.sl_order_id:
                try:
                    await self._client.cancel_order(symbol, trade.sl_order_id)
                except Exception:
                    pass
                trade.sl_order_id = 0

            # Cancel old TP
            if trade.tp1_order_id:
                try:
                    await self._client.cancel_order(symbol, trade.tp1_order_id)
                except Exception:
                    pass
                trade.tp1_order_id = 0

            # Cancel TP2 if present
            if getattr(trade, 'tp2_order_id', 0) and trade.tp2_order_id:
                try:
                    await self._client.cancel_order(symbol, trade.tp2_order_id)
                except Exception:
                    pass
                trade.tp2_order_id = 0

            try:
                mark_price = await self._client.get_mark_price(symbol)
            except Exception:
                mark_price = fill_price

            # Recalculate SL/TP based on new average entry
            esl = trade.stop_loss  # keep existing SL level
            is_long = trade.direction == "LONG"
            if is_long and esl >= mark_price: esl = mark_price * 0.97
            elif not is_long and esl <= mark_price: esl = mark_price * 1.03

            total_qty = self._client.round_quantity(trade.quantity, info)

            # Place single SL for total position
            _dca_now = time.time()
            _new_sl_oid = ""
            try:
                if self._gateway:
                    sl_o = await self._gateway.place_sl_order(
                        symbol=symbol, side=close_side, quantity=total_qty,
                        stop_price=self._client.round_price(esl, info),
                        position_side=pos_side,
                        caller="executor_dca_sl",
                        force=True,
                    )
                    if sl_o.get("rejected"):
                        logger.warning("DCA SL rejected by gateway %s: %s", symbol, sl_o["reason"])
                    else:
                        trade.sl_order_id = sl_o.get("algoId", sl_o.get("orderId", 0))
                        _new_sl_oid = str(trade.sl_order_id)
                        trade._sl_last_placed = _dca_now
                        trade.stop_loss = esl
                        logger.info("DCA SL re-placed %s: id=%s qty=%.6f", symbol, trade.sl_order_id, total_qty)
                else:
                    sl_o = await self._client.create_stop_loss_order(
                        symbol=symbol, side=close_side, quantity=total_qty,
                        stop_price=self._client.round_price(esl, info),
                        position_side=pos_side,
                    )
                    trade.sl_order_id = sl_o.get("algoId", sl_o.get("orderId", 0))
                    _new_sl_oid = str(trade.sl_order_id)
                    trade._sl_last_placed = _dca_now
                    trade.stop_loss = esl
                    logger.info("DCA SL re-placed %s: id=%s qty=%.6f", symbol, trade.sl_order_id, total_qty)
            except Exception as e:
                logger.error("DCA SL failed %s: %s", symbol, e)

            # Place single TP for total position
            etp = trade.take_profit_1
            if is_long and etp <= mark_price: etp = mark_price * 1.02
            elif not is_long and etp >= mark_price: etp = mark_price * 0.98

            min_notional = info.get("min_notional", 5.0)
            tp_notional = total_qty * etp
            _new_tp1_oid = ""
            if tp_notional >= min_notional:
                try:
                    if self._gateway:
                        tp_o = await self._gateway.place_tp_order(
                            symbol=symbol, side=close_side, quantity=total_qty,
                            stop_price=self._client.round_price(etp, info),
                            position_side=pos_side,
                            caller="executor_dca_tp",
                        )
                        if tp_o.get("rejected"):
                            logger.warning("DCA TP rejected by gateway %s: %s", symbol, tp_o["reason"])
                        else:
                            trade.tp1_order_id = tp_o.get("algoId", tp_o.get("orderId", 0))
                            _new_tp1_oid = str(trade.tp1_order_id)
                            trade._tp_last_placed = _dca_now
                            trade.take_profit_1 = etp
                            logger.info("DCA TP re-placed %s: id=%s qty=%.6f", symbol, trade.tp1_order_id, total_qty)
                    else:
                        tp_o = await self._client.create_take_profit_order(
                            symbol=symbol, side=close_side, quantity=total_qty,
                            stop_price=self._client.round_price(etp, info),
                            position_side=pos_side,
                        )
                        trade.tp1_order_id = tp_o.get("algoId", tp_o.get("orderId", 0))
                        _new_tp1_oid = str(trade.tp1_order_id)
                        trade._tp_last_placed = _dca_now
                        trade.take_profit_1 = etp
                        logger.info("DCA TP re-placed %s: id=%s qty=%.6f", symbol, trade.tp1_order_id, total_qty)
                except Exception as e:
                    logger.error("DCA TP failed %s: %s", symbol, e)
            else:
                logger.warning("DCA TP SKIPPED %s: notional $%.2f < min $%.2f", symbol, tp_notional, min_notional)

            # Create new seal after DCA order replacement
            if _seal_service and _new_sl_oid:
                try:
                    await _seal_service.seal(
                        trade_id=trade.trade_id,
                        symbol=symbol,
                        position_side=pos_side or "BOTH",
                        entry_price=trade.entry_price,
                        stop_loss=esl,
                        tp1=etp,
                        tp2=getattr(trade, 'take_profit_2', 0) or 0,
                        sl_order_id=_new_sl_oid,
                        tp1_order_id=_new_tp1_oid,
                        tp2_order_id="",
                        actual_sl_qty=total_qty,
                        actual_tp1_qty=total_qty,
                        actual_tp2_qty=0,
                    )
                    await _seal_service.record_placement(trade.trade_id)
                    logger.info("DCA: new seal created for %s", symbol)
                except Exception as e:
                    logger.error("DCA: seal creation failed for %s: %s", symbol, e)

            self._save_state()

            logger.info("DCA FILLED: %s +%.6f @ %.4f (total qty=%.6f, entries=%d)",
                        symbol, fill_qty, fill_price, trade.quantity, len(trade.entries))

            coin = symbol.replace("USDT", "")
            de = "\U0001f7e2" if trade.direction == "LONG" else "\U0001f534"
            await send_alert(
                f"{de} <b>DCA: {symbol} ({timeframe})</b>\n\n"
                f"Added: {fill_qty} {coin} @ ${fill_price:,.4f}\n"
                f"SL: ${esl:,.4f} | TP: ${etp:,.4f}\n"
                f"Total: {trade.quantity} {coin}\n"
                f"Entries: {len(trade.entries)} ({', '.join(e.timeframe for e in trade.entries)})"
            )

        except Exception as e:
            logger.error("DCA failed for %s: %s", symbol, e)

    # ── Main Trade Execution ───────────────────────────────────────────

    async def execute_trade(self, setup: dict, symbol: str, timeframe: str):
        """Execute a trade from a validated setup. If position already exists in same direction, add to it (DCA).

        Only opens positions for top 10 coins by 24h volume. Analysis/signals
        still run on all configured symbols -- this filter only applies to
        actual position opening.
        """
        # -- KILL SWITCH GUARD: reject trade if kill switch is active --
        if self._state.kill_switch_triggered:
            logger.warning("[executor] Kill switch active — rejecting trade %s", symbol)
            return

        # -- SYMBOL VALIDATION: verify symbol exists on exchange --
        if self._client:
            try:
                await self._client.get_exchange_info(symbol)
            except Exception:
                logger.debug("SKIP %s -- not available on exchange", symbol)
                return

        # -- VOLUME FILTER: only trade top 10 by 24h volume --
        if not await self._is_top_volume_coin(symbol):
            logger.info("SKIP %s -- not in top 10 volume coins (analysis continues)", symbol)
            return

        # -- CHECK EXISTING POSITION --
        existing_trade = next(
            (t for t in self._state.active_trades
             if t.symbol == symbol and t.status in ("open", "tp1_hit", "tp2_hit")),
            None
        )
        if existing_trade:
            # Same direction -> DCA (add to position)
            if existing_trade.direction == setup["direction"]:
                # Check if this timeframe already has an entry
                existing_tfs = [e.timeframe for e in existing_trade.entries] if existing_trade.entries else []
                if timeframe in existing_tfs:
                    logger.info("SKIP %s %s -- already have entry from this timeframe", symbol, timeframe)
                    return
                # Proceed to add to position (DCA)
                logger.info("DCA: adding to %s %s from %s timeframe", symbol, existing_trade.direction, timeframe)
                await self._add_to_position(existing_trade, setup, symbol, timeframe)
                return
            else:
                # Opposite direction -> skip (can't hedge in one-way mode)
                logger.info("SKIP %s -- opposite direction (have %s, signal %s)",
                            symbol, existing_trade.direction, setup["direction"])
                return

        # Funding rate guard
        funding_rates = self._get_funding_rates()
        last_fr = self._get_last_funding_rate()
        fr_data = funding_rates.get(symbol, last_fr or {})
        if fr_data and "funding_rate" in self._config.enabled_indicators:
            fr = fr_data.get("rate_pct", 0)
            direction = setup["direction"]
            if direction == "LONG" and fr > 0.08:
                logger.warning("REJECTED %s LONG: funding rate %.4f%% too high (>0.08%%)", symbol, fr)
                return
            elif direction == "SHORT" and fr < -0.05:
                logger.warning("REJECTED %s SHORT: funding rate %.4f%% too negative (<-0.05%%)", symbol, fr)
                return

        # Portfolio risk budget check
        try:
            if self._risk_manager and not self._risk_manager.can_open_position("ew-smc"):
                logger.warning("[%s] Blocked by portfolio risk budget", symbol)
                return None
        except Exception as e:
            logger.debug("Risk budget check failed: %s", e)

        # Position sizing
        available_balance = self._state.portfolio_usdt
        wc = self._get_wallet_cache()
        if wc and wc.get("available_balance"):
            available_balance = wc["available_balance"]
        usable_balance = available_balance * (1 - self._config.reserved_balance_pct / 100.0)

        entry_price = setup["entry_price"]
        sl_distance = abs(entry_price - setup["stop_loss"])

        if sl_distance == 0 or entry_price == 0:
            return

        sl_pct = sl_distance / entry_price

        # Look for grade-based position sizing override
        _grade_pct = None
        if isinstance(setup, dict):
            _grade_pct = setup.get("_position_pct_override")
        elif hasattr(setup, '_position_pct_override'):
            _grade_pct = setup._position_pct_override

        # Hard caps: max 25% per asset, max 2% risk per trade (invariant #13)
        _HARD_MAX_POSITION_PCT = 25.0
        _HARD_MAX_RISK_PCT = 2.0

        if _grade_pct is not None:
            effective_pos_pct = min(_grade_pct, _HARD_MAX_POSITION_PCT)
            max_position_usdt = usable_balance * (effective_pos_pct / 100.0)
        else:
            effective_pos_pct = min(self._config.max_position_pct, _HARD_MAX_POSITION_PCT)
            max_position_usdt = usable_balance * (effective_pos_pct / 100.0)

        effective_risk_pct = min(self._config.max_risk_per_trade_pct, _HARD_MAX_RISK_PCT)
        max_loss_usdt = usable_balance * (effective_risk_pct / 100.0)
        if sl_pct > 0:
            risk_based_size = max_loss_usdt / sl_pct
        else:
            risk_based_size = max_position_usdt

        position_size_usdt = min(max_position_usdt, risk_based_size)

        if position_size_usdt < 50:
            logger.info("Position size too small ($%.2f) for %s, skipping", position_size_usdt, symbol)
            return

        trade_id = self._next_trade_id("EW", symbol)

        # Determine position_side for hedge mode
        pos_side = setup["direction"] if (self._config.hedge_mode and self._config.market_type == "futures") else ""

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
            position_side=pos_side,
            timeframe=timeframe,
        )

        # -- Live order placement --
        if self._config.mode == BotMode.LIVE and self._client:
            try:
                # Set leverage and margin type for futures
                if self._client.market_type == "futures" and self._config.leverage >= 1:
                    await self._client.set_margin_type(symbol, "ISOLATED")
                    await self._client.set_leverage(symbol, self._config.leverage)

                info = await self._client.get_exchange_info(symbol)
                effective_usdt = position_size_usdt * max(1, self._config.leverage)
                qty = self._client.round_quantity(
                    effective_usdt / entry_price, info,
                )
                if qty <= 0:
                    logger.warning("Quantity too small for %s, skipping", symbol)
                    return

                rounded_entry = self._client.round_price(entry_price, info)

                # 1. Place MARKET order for immediate fill (via gateway)
                side = "BUY" if setup["direction"] == "LONG" else "SELL"
                if self._gateway:
                    order = await self._gateway.place_entry_order(
                        symbol=symbol, side=side, quantity=qty,
                        position_side=pos_side or None,
                        caller="executor_entry",
                    )
                    if order.get("rejected"):
                        logger.warning("Entry rejected by gateway: %s %s — %s", symbol, side, order["reason"])
                        return
                else:
                    order = await self._client.create_market_order(
                        symbol=symbol, side=side, quantity=qty,
                        position_side=pos_side or None,
                    )
                order_id = order.get("orderId", 0)
                order_status = order.get("status", "")

                if order_status in ("FILLED", "PARTIALLY_FILLED"):
                    trade.order_id = order_id
                    trade.quantity = qty
                    fills = order.get("fills", [])
                    if fills:
                        total_qty = sum(float(f["qty"]) for f in fills)
                        total_cost = sum(float(f["price"]) * float(f["qty"]) for f in fills)
                        trade.entry_price = total_cost / total_qty if total_qty else entry_price
                        trade.quantity = total_qty
                    else:
                        avg_price = float(order.get("avgPrice", 0))
                        if avg_price > 0:
                            trade.entry_price = avg_price
                        cum_qty = float(order.get("executedQty", 0))
                        if cum_qty > 0:
                            trade.quantity = cum_qty

                    # IMMEDIATELY add to state (before anything else can fail)
                    self._state.active_trades.append(trade)
                    self._state.daily_trades += 1

                    # Record first entry
                    first_entry = TradeEntry(
                        timeframe=timeframe,
                        entry_price=trade.entry_price,
                        quantity=trade.quantity,
                        stop_loss=setup["stop_loss"],
                        take_profit=setup["take_profit_1"],
                        entry_time=time.time(),
                    )
                    trade.entries = [first_entry]

                    self._save_state()
                    logger.info("MARKET FILLED: %s %s %s qty=%.6f entry=%.4f",
                                trade.trade_id, setup["direction"], symbol, trade.quantity, trade.entry_price)

                    # SL/TP calculation + placement (wrapped in try-except)
                    sl_tp_ok = False
                    actual_sl = actual_tp1 = actual_tp2 = 0.0
                    try:
                        original_entry = setup["entry_price"]
                        actual_entry = trade.entry_price
                        ratio = actual_entry / original_entry if original_entry > 0 and abs(actual_entry - original_entry) / original_entry > 0.01 else 1.0

                        actual_sl = setup["stop_loss"] * ratio
                        actual_tp1 = setup["take_profit_1"] * ratio
                        actual_tp2 = setup.get("take_profit_2", 0)
                        if actual_tp2: actual_tp2 *= ratio

                        # Validate SL/TP against MARK PRICE
                        mark_price = actual_entry
                        try:
                            mp = await self._client.get_mark_price(symbol)
                            if mp > 0:
                                mark_price = mp
                        except Exception:
                            pass

                        if setup["direction"] == "LONG":
                            if actual_sl >= mark_price:
                                actual_sl = mark_price * 0.97
                                logger.info("Adjusted SL below mark: %s -> %.4f", symbol, actual_sl)
                            if actual_tp1 <= mark_price:
                                actual_tp1 = mark_price * 1.02
                        else:
                            if actual_sl <= mark_price:
                                actual_sl = mark_price * 1.03
                                logger.info("Adjusted SL above mark: %s -> %.4f", symbol, actual_sl)
                            if actual_tp1 >= mark_price:
                                actual_tp1 = mark_price * 0.98

                        trade.stop_loss = actual_sl
                        trade.take_profit_1 = actual_tp1
                        if actual_tp2: trade.take_profit_2 = actual_tp2

                        sl_side = "SELL" if setup["direction"] == "LONG" else "BUY"

                        # Cancel existing orders for this symbol/side before placing fresh SL/TP
                        # In hedge mode, only cancel orders for this positionSide to avoid
                        # wiping the opposite side's SL/TP orders.
                        pos_side = trade.position_side or None
                        try:
                            if self._config.hedge_mode and pos_side:
                                cancelled = await self._client.cancel_orders_for_position_side(symbol, pos_side)
                            else:
                                cancelled = await self._client.cancel_all_symbol_orders(symbol)
                            if cancelled:
                                logger.info("Cancelled %d existing orders on %s/%s before placing SL/TP", cancelled, symbol, pos_side or "ALL")
                        except Exception:
                            pass

                        # Place exactly 1 SL
                        _now = time.time()
                        try:
                            if self._gateway:
                                sl_o = await self._gateway.place_sl_order(
                                    symbol=symbol, side=sl_side, quantity=trade.quantity,
                                    stop_price=self._client.round_price(actual_sl, info),
                                    position_side=pos_side,
                                    caller="executor_initial_sl",
                                )
                                if sl_o.get("rejected"):
                                    logger.warning("Initial SL rejected by gateway %s: %s", symbol, sl_o["reason"])
                                else:
                                    eid = sl_o.get("algoId", sl_o.get("orderId", 0))
                                    trade.sl_order_id = eid
                                    trade._sl_last_placed = _now
                                    if trade.entries:
                                        trade.entries[0].sl_order_id = eid
                                    logger.info("SL placed %s: id=%s qty=%.6f", symbol, eid, trade.quantity)
                            else:
                                sl_o = await self._client.create_stop_loss_order(
                                    symbol=symbol, side=sl_side, quantity=trade.quantity,
                                    stop_price=self._client.round_price(actual_sl, info),
                                    position_side=pos_side,
                                )
                                eid = sl_o.get("algoId", sl_o.get("orderId", 0))
                                trade.sl_order_id = eid
                                trade._sl_last_placed = _now
                                if trade.entries:
                                    trade.entries[0].sl_order_id = eid
                                logger.info("SL placed %s: id=%s qty=%.6f", symbol, eid, trade.quantity)
                        except Exception as e:
                            logger.error("SL failed %s: %s", symbol, e)

                        # Place TP orders (max 2: TP1 60% + TP2 40% — TP3 REMOVED per invariant)
                        try:
                            min_notional = info.get("min_notional", 5.0)
                            total_qty = trade.quantity
                            tp_plans: list[tuple[str, float, float]] = []
                            if actual_tp1 > 0 and actual_tp2 > 0:
                                tp1_qty = self._client.round_quantity(total_qty * 0.60, info)
                                tp2_qty = self._client.round_quantity(total_qty - tp1_qty, info)
                                tp_plans = [("TP1", actual_tp1, tp1_qty), ("TP2", actual_tp2, tp2_qty)]
                            elif actual_tp1 > 0:
                                tp_plans = [("TP1", actual_tp1, total_qty)]

                            for tp_label, tp_price, tp_qty in tp_plans:
                                if tp_qty <= 0:
                                    continue
                                rounded_tp = self._client.round_price(tp_price, info)
                                if tp_qty * rounded_tp < min_notional:
                                    logger.warning("%s SKIPPED %s: notional $%.2f < min $%.2f",
                                                   tp_label, symbol, tp_qty * rounded_tp, min_notional)
                                    continue
                                _tp_caller = f"executor_initial_{tp_label.lower()}"
                                if self._gateway:
                                    tp_o = await self._gateway.place_tp_order(
                                        symbol=symbol, side=sl_side, quantity=tp_qty,
                                        stop_price=rounded_tp, position_side=pos_side,
                                        caller=_tp_caller,
                                    )
                                    if tp_o.get("rejected"):
                                        logger.warning("%s rejected by gateway %s: %s", tp_label, symbol, tp_o["reason"])
                                        continue
                                else:
                                    tp_o = await self._client.create_take_profit_order(
                                        symbol=symbol, side=sl_side, quantity=tp_qty,
                                        stop_price=rounded_tp, position_side=pos_side,
                                    )
                                eid = tp_o.get("algoId", tp_o.get("orderId", 0))
                                if "1" in tp_label or tp_label == "TP":
                                    trade.tp1_order_id = eid
                                elif "2" in tp_label:
                                    trade.tp2_order_id = eid
                                trade._tp_last_placed = _now
                                logger.info("%s placed %s: id=%s qty=%.6f price=%.4f",
                                            tp_label, symbol, eid, tp_qty, rounded_tp)
                        except Exception as e:
                            logger.error("TP failed %s: %s", symbol, e)

                        self._save_state()

                        # SEAL immediately — prevent verify loop from touching these orders
                        _seal_svc = getattr(self, '_seal_service', None) or getattr(self, '_order_placer', None) and getattr(self._order_placer, '_seal_guard', None)
                        if hasattr(self, '_seal_service') and self._seal_service and trade.sl_order_id:
                            try:
                                await self._seal_service.seal(
                                    trade_id=trade.trade_id,
                                    symbol=symbol,
                                    position_side=pos_side or "BOTH",
                                    entry_price=trade.entry_price,
                                    stop_loss=actual_sl,
                                    tp1=actual_tp1,
                                    tp2=actual_tp2 or 0.0,
                                    sl_order_id=str(trade.sl_order_id),
                                    tp1_order_id=str(trade.tp1_order_id) if trade.tp1_order_id else "0",
                                    tp2_order_id=str(trade.tp2_order_id) if trade.tp2_order_id else "0",
                                    actual_sl_qty=trade.quantity,
                                    actual_tp1_qty=trade.quantity * 0.60 if actual_tp2 else trade.quantity,
                                    actual_tp2_qty=trade.quantity * 0.40 if actual_tp2 else 0.0,
                                )
                                await self._seal_service.record_placement(trade.trade_id)
                                trade._sealed = True
                                logger.info("SEALED %s — SL/TP locked, no further modifications", symbol)
                            except Exception as seal_err:
                                logger.error("Seal failed %s: %s", symbol, seal_err)

                    except Exception as calc_err:
                        logger.error("SL/TP calculation failed for %s: %s", symbol, calc_err)

                    # Telegram -- always send (even if SL/TP failed)
                    try:
                        _dir = setup["direction"]
                        _is_long = _dir == "LONG"
                        de = "\U0001f4c8" if _is_long else "\U0001f4c9"
                        coin = symbol.replace("USDT", "").replace("USDC", "")
                        _ep = trade.entry_price
                        _sl_pct = abs(actual_sl - _ep) / max(0.0001, _ep) * 100 if actual_sl else 0
                        _tp1_pct = abs(actual_tp1 - _ep) / max(0.0001, _ep) * 100 if actual_tp1 else 0
                        _tp2_pct = abs(actual_tp2 - _ep) / max(0.0001, _ep) * 100 if actual_tp2 else 0
                        # TP3 removed — max 2 TP per invariant
                        _rr = _tp1_pct / max(0.01, _sl_pct) if _sl_pct > 0 else 0
                        _notional = trade.quantity * _ep
                        _portfolio = self._state.portfolio_usdt
                        _active_count = len(self._state.active_trades)
                        _sl_sign = "-" if _is_long else "+"
                        _tp_sign = "+" if _is_long else "-"
                        # Build reasoning summary
                        _reasons = setup.get("reasoning", [])
                        _reason_text = "\n".join(f"  \u2022 {r}" for r in _reasons[:5]) if _reasons else "  (no reasoning)"
                        # Indicators used
                        _indicators = ", ".join(self._config.enabled_indicators) if self._config.enabled_indicators else "default"
                        # Confluence info
                        _confluence = f"{self._config.confluence_mode}"
                        if self._config.confluence_mode == "THRESHOLD":
                            _confluence += f" (min {self._config.min_confluence})"
                        # Hedge info
                        _hedge_info = ""
                        if self._config.hedge_mode:
                            _hedge_info = f"\nHedge Mode: <code>{trade.position_side}</code>"
                        # SL/TP source
                        _sl_src = "analysis" if sl_tp_ok else "fallback %"

                        msg = (
                            f"{de} <b>NEW {_dir} {symbol} ({timeframe})</b>\n"
                            f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                            f"<b>Algorithm:</b> <code>{setup['setup_type']}</code>\n"
                            f"<b>Confidence:</b> <code>{setup['confidence']:.0%}</code> | R:R: <code>{_rr:.1f}x</code>\n"
                            f"<b>Score:</b> <code>{setup.get('score', 0):.1f}</code>\n"
                            f"<b>Confluence:</b> <code>{_confluence}</code>\n"
                            f"<b>Indicators:</b> <code>{_indicators}</code>\n"
                            f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                            f"Entry: <code>${_ep:,.4f}</code>\n"
                            f"Size: <code>{trade.quantity:.4f} {coin} (${_notional:,.2f})</code>\n"
                            f"Leverage: <code>{self._config.leverage}x</code> | Market: <code>{self._config.market_type}</code>{_hedge_info}\n"
                            f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                            f"SL: <code>${actual_sl:,.4f} ({_sl_sign}{_sl_pct:.1f}%)</code> [{_sl_src}]\n"
                        )
                        if actual_tp1:
                            msg += f"TP1: <code>${actual_tp1:,.4f} ({_tp_sign}{_tp1_pct:.1f}%)</code> \u2014 60%\n"
                        if actual_tp2:
                            msg += f"TP2: <code>${actual_tp2:,.4f} ({_tp_sign}{_tp2_pct:.1f}%)</code> \u2014 40%\n"
                        msg += (
                            f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                            f"<b>Reasoning:</b>\n{_reason_text}\n"
                            f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                            f"Portfolio: <code>${_portfolio:,.2f}</code> | Active: <code>{_active_count}</code>\n"
                            f"{'\u2705 SL+TP OK' if sl_tp_ok else '\u26a0\ufe0f NO SL/TP'} | "
                            f"{'\U0001f52c TESTNET' if settings.binance_testnet else '\U0001f4b9 LIVE'}"
                        )
                        await send_alert(msg)
                    except Exception:
                        pass  # Don't let Telegram failure affect anything

                    self._save_state()

                    # Persist trade to PostgreSQL (survives Railway deploys)
                    if self._save_trade_to_db:
                        try:
                            await self._save_trade_to_db(trade)
                        except Exception as db_err:
                            logger.warning("DB persist failed for %s: %s", symbol, db_err)

                    return
                else:
                    # Market order returned NEW -- Binance testnet sometimes does this
                    logger.info("MARKET order status=%s for %s -- checking fill...", order_status, symbol)
                    filled = False
                    for wait_attempt in range(5):
                        await asyncio.sleep(1)
                        try:
                            check = await self._client.get_order(symbol, order_id)
                            check_status = check.get("status", "")
                            if check_status in ("FILLED", "PARTIALLY_FILLED"):
                                avg_price = float(check.get("avgPrice", 0))
                                exec_qty = float(check.get("executedQty", 0))
                                if avg_price > 0:
                                    trade.entry_price = avg_price
                                if exec_qty > 0:
                                    trade.quantity = exec_qty
                                trade.order_id = order_id
                                filled = True
                                logger.info("MARKET order filled after %ds: %s avg=%.4f qty=%.6f",
                                            wait_attempt + 1, symbol, avg_price, exec_qty)
                                break
                            elif check_status in ("CANCELED", "EXPIRED", "REJECTED"):
                                logger.warning("MARKET order %s for %s", check_status, symbol)
                                break
                        except Exception:
                            pass

                    if filled:
                        self._state.active_trades.append(trade)
                        self._state.daily_trades += 1
                        self._save_state()

                        # SL/TP: calculate and save to trade state
                        try:
                            original_entry = setup["entry_price"]
                            actual_entry = trade.entry_price
                            ratio = actual_entry / original_entry if original_entry > 0 and abs(actual_entry - original_entry) / original_entry > 0.01 else 1.0
                            trade.stop_loss = setup["stop_loss"] * ratio
                            trade.take_profit_1 = setup["take_profit_1"] * ratio
                            logger.info("Trade filled (poll) %s -- SL/TP will be placed by verify loop", symbol)
                        except Exception as e:
                            logger.error("SL/TP calc failed for %s: %s", symbol, e)
                            await send_alert(f"\U0001f527 SL/TP Calc Error: {symbol}\n{str(e)[:300]}")

                        # Telegram
                        try:
                            _dir2 = setup["direction"]
                            _is_long2 = _dir2 == "LONG"
                            de2 = "\U0001f4c8" if _is_long2 else "\U0001f4c9"
                            coin2 = symbol.replace("USDT", "").replace("USDC", "")
                            _ep2 = trade.entry_price
                            _asl2 = trade.stop_loss
                            _atp1_2 = trade.take_profit_1
                            _sl_pct2 = abs(_asl2 - _ep2) / max(0.0001, _ep2) * 100 if _asl2 else 0
                            _tp1_pct2 = abs(_atp1_2 - _ep2) / max(0.0001, _ep2) * 100 if _atp1_2 else 0
                            _rr2 = _tp1_pct2 / max(0.01, _sl_pct2) if _sl_pct2 > 0 else 0
                            _notional2 = trade.quantity * _ep2
                            _sl_sign2 = "-" if _is_long2 else "+"
                            _tp_sign2 = "+" if _is_long2 else "-"
                            await send_alert(
                                f"{de2} <b>NEW {_dir2} {symbol} ({timeframe})</b>\n"
                                f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                                f"Entry: <code>${_ep2:,.4f}</code>\n"
                                f"Size: <code>{trade.quantity:.4f} {coin2} (${_notional2:,.2f})</code>\n"
                                f"Leverage: <code>{self._config.leverage}x</code>\n"
                                f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                                f"SL: <code>${_asl2:,.4f} ({_sl_sign2}{_sl_pct2:.1f}%)</code>\n"
                                f"TP1: <code>${_atp1_2:,.4f} ({_tp_sign2}{_tp1_pct2:.1f}%)</code> \u2014 50%\n"
                                f"R:R: <code>{_rr2:.1f}x</code> | Conf: <code>{setup['confidence']:.0%}</code>\n"
                                f"Setup: <i>{setup['setup_type']}</i>\n"
                                f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                                f"Portfolio: <code>${self._state.portfolio_usdt:,.2f}</code>\n"
                                f"Active: <code>{len(self._state.active_trades)} positions</code>\n"
                                f"{'\u2705 SL+TP set' if trade.sl_order_id else '\u26a0\ufe0f NO SL/TP'} | "
                                f"{'\U0001f52c TESTNET' if settings.binance_testnet else '\U0001f4b9 LIVE'}"
                            )
                        except Exception:
                            pass
                        self._save_state()
                        return
                    else:
                        # Really failed -- cancel and alert
                        try:
                            await self._client.cancel_order(symbol, order_id)
                        except Exception:
                            pass
                        await send_alert(
                            f"\u274c <b>Order Failed: {symbol}</b>\n"
                            f"MARKET order did not fill after 5s\n"
                            f"Status: {order_status} | OrderId: {order_id}"
                        )
                        return

            except Exception as e:
                logger.error("Live order placement failed for %s: %s", symbol, e)
                try:
                    await self._client.cancel_all_orders(symbol)
                except Exception:
                    pass
                return

        self._state.active_trades.append(trade)
        self._state.daily_trades += 1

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

        # Send Telegram alert (paper mode)
        try:
            _dir_p = setup["direction"]
            _is_long_p = _dir_p == "LONG"
            _de_p = "\U0001f4c8" if _is_long_p else "\U0001f4c9"
            _coin_p = symbol.replace("USDT", "").replace("USDC", "")
            _ep_p = entry_price
            _sl_p = setup["stop_loss"]
            _tp1_p = setup["take_profit_1"]
            _tp2_p = setup.get("take_profit_2", 0)
            _sl_pct_p = abs(_sl_p - _ep_p) / max(0.0001, _ep_p) * 100
            _tp1_pct_p = abs(_tp1_p - _ep_p) / max(0.0001, _ep_p) * 100
            _tp2_pct_p = abs(_tp2_p - _ep_p) / max(0.0001, _ep_p) * 100 if _tp2_p else 0
            _rr_p = _tp1_pct_p / max(0.01, _sl_pct_p) if _sl_pct_p > 0 else 0
            _qty_p = trade.quantity if trade.quantity > 0 else position_size_usdt / max(0.0001, _ep_p)
            _notional_p = _qty_p * _ep_p
            _sl_sign_p = "-" if _is_long_p else "+"
            _tp_sign_p = "+" if _is_long_p else "-"
            _msg_p = (
                f"{_de_p} <b>NEW {_dir_p} {symbol} ({timeframe})</b>\n"
                f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                f"Entry: <code>${_ep_p:,.4f}</code>\n"
                f"Size: <code>{_qty_p:.4f} {_coin_p} (${_notional_p:,.2f})</code>\n"
                f"Leverage: <code>{self._config.leverage}x</code>\n"
                f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                f"SL: <code>${_sl_p:,.4f} ({_sl_sign_p}{_sl_pct_p:.1f}%)</code>\n"
                f"TP1: <code>${_tp1_p:,.4f} ({_tp_sign_p}{_tp1_pct_p:.1f}%)</code> \u2014 60%\n"
            )
            if _tp2_p:
                _msg_p += f"TP2: <code>${_tp2_p:,.4f} ({_tp_sign_p}{_tp2_pct_p:.1f}%)</code> \u2014 40%\n"
            _msg_p += (
                f"R:R: <code>{_rr_p:.1f}x</code> | Conf: <code>{setup['confidence']:.0%}</code>\n"
                f"Setup: <i>{setup['setup_type']}</i>\n"
                f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                f"Portfolio: <code>${self._state.portfolio_usdt:,.2f}</code>\n"
                f"Active: <code>{len(self._state.active_trades)} positions</code>\n"
                f"\U0001f4c4 PAPER"
            )
            await send_alert(_msg_p)
        except Exception:
            pass

    # ── Manual Trading ─────────────────────────────────────────────────

    async def manual_open_trade(
        self, symbol: str, direction: str, amount_usdt: float,
        entry_price: float | None = None,
        stop_loss: float | None = None,
        take_profit: float | None = None,
    ) -> dict:
        """Open a manual trade from the web UI.

        - entry_price=None -> MARKET order (immediate fill)
        - entry_price set -> LIMIT order (added to pending_orders)
        - stop_loss/take_profit=None -> bot auto-calculates via EW+SMC analysis
        """
        if not self._client:
            raise Exception("Trading client not initialized")
        if not self._state.is_running:
            raise Exception("Bot must be running")

        # Resolve symbol (USDT vs USDC by volume)
        symbol = await self._resolve_best_pair(symbol)

        # Set leverage + margin type for futures
        if self._client.market_type == "futures" and self._config.leverage >= 1:
            try:
                await self._client.set_margin_type(symbol, "ISOLATED")
            except Exception:
                pass  # Already set
            await self._client.set_leverage(symbol, self._config.leverage)

        info = await self._client.get_exchange_info(symbol)
        side = "BUY" if direction.upper() == "LONG" else "SELL"
        pos_side = direction.upper() if (self._config.hedge_mode and self._config.market_type == "futures") else ""

        # Calculate quantity
        if entry_price is None:
            ticker = await self._client.get_mark_price(symbol)
            if ticker <= 0:
                raise Exception(f"Cannot get price for {symbol}")
            calc_price = ticker
        else:
            calc_price = entry_price

        effective_usdt = amount_usdt * max(1, self._config.leverage)
        qty = self._client.round_quantity(effective_usdt / calc_price, info)
        if qty <= 0:
            raise Exception(f"Quantity too small for {symbol}")

        trade_id = self._next_trade_id("MANUAL", symbol)

        # -- LIMIT ORDER -> pending --
        if entry_price is not None:
            rounded_price = self._client.round_price(entry_price, info)
            order = await self._client.create_limit_order(
                symbol=symbol, side=side, quantity=qty,
                price=rounded_price, position_side=pos_side or None,
            )
            order_id = order.get("orderId", 0)

            pending = PendingOrder(
                order_id=order_id, symbol=symbol, direction=direction.upper(),
                entry_price=rounded_price, stop_loss=stop_loss or 0,
                take_profit_1=take_profit or 0, take_profit_2=0, take_profit_3=0,
                position_size_usdt=amount_usdt, quantity=qty,
                setup_type="manual", confidence=1.0, score=100,
                timeframe="1h", created_at=time.time(),
                position_side=pos_side,
            )
            self._state.pending_orders.append(pending)
            self._save_state()
            logger.info("MANUAL LIMIT order: %s %s %s qty=%.6f price=%.4f",
                         trade_id, direction, symbol, qty, rounded_price)
            return {
                "ok": True, "trade_id": trade_id, "symbol": symbol,
                "direction": direction.upper(), "order_type": "LIMIT",
                "entry_price": rounded_price, "quantity": qty,
                "status": "PENDING",
            }

        # -- MARKET ORDER -> immediate fill (via gateway) --
        if self._gateway:
            order = await self._gateway.place_entry_order(
                symbol=symbol, side=side, quantity=qty,
                position_side=pos_side or None,
                caller="executor_manual",
            )
            if order.get("rejected"):
                raise Exception(f"Manual order rejected by gateway: {order['reason']}")
        else:
            order = await self._client.create_market_order(
                symbol=symbol, side=side, quantity=qty,
                position_side=pos_side or None,
            )
        order_status = order.get("status", "")
        if order_status not in ("FILLED", "PARTIALLY_FILLED"):
            raise Exception(f"Market order not filled: {order_status}")

        # Extract fill price
        fills = order.get("fills", [])
        if fills:
            total_qty = sum(float(f["qty"]) for f in fills)
            total_cost = sum(float(f["price"]) * float(f["qty"]) for f in fills)
            actual_price = total_cost / total_qty if total_qty else calc_price
            actual_qty = total_qty
        else:
            actual_price = float(order.get("avgPrice", 0)) or calc_price
            actual_qty = float(order.get("executedQty", 0)) or qty

        trade = ActiveTrade(
            trade_id=trade_id, symbol=symbol, direction=direction.upper(),
            entry_price=actual_price, stop_loss=stop_loss or 0,
            take_profit_1=take_profit or 0, take_profit_2=0, take_profit_3=0,
            position_size_usdt=round(amount_usdt, 2),
            setup_type="manual", confidence=1.0, score=100,
            entry_time=time.time(), status="open",
            order_id=order.get("orderId", 0), quantity=actual_qty,
            position_side=pos_side, timeframe="1h",
        )
        trade.entries = [TradeEntry(
            timeframe="1h", entry_price=actual_price,
            quantity=actual_qty, stop_loss=stop_loss or 0,
            take_profit=take_profit or 0, entry_time=time.time(),
        )]

        self._state.active_trades.append(trade)
        self._state.daily_trades += 1
        self._save_state()

        # -- Auto SL/TP --
        sl_auto = stop_loss is None
        tp_auto = take_profit is None
        sl_side = "SELL" if direction.upper() == "LONG" else "BUY"
        _pos_side = pos_side or None

        if sl_auto or tp_auto:
            # Try EW+SMC analysis first
            analysis_ok = False
            if self._reanalyze_position:
                analysis_ok = await self._reanalyze_position(
                    trade, actual_qty, sl_side, _pos_side, info, time.time(),
                )
            # If analysis didn't set SL/TP, use fallback percentages
            if not analysis_ok or trade.stop_loss <= 0:
                if direction.upper() == "LONG":
                    trade.stop_loss = trade.stop_loss or actual_price * 0.97
                    trade.take_profit_1 = trade.take_profit_1 or actual_price * 1.04
                else:
                    trade.stop_loss = trade.stop_loss or actual_price * 1.03
                    trade.take_profit_1 = trade.take_profit_1 or actual_price * 0.96
            # If user provided one but not the other, keep user's value
            if not sl_auto:
                trade.stop_loss = stop_loss
            if not tp_auto:
                trade.take_profit_1 = take_profit
        else:
            trade.stop_loss = stop_loss
            trade.take_profit_1 = take_profit

        # Place SL/TP orders
        if self._order_placer:
            await self._order_placer.replace_orders_for_trade(
                trade, actual_qty, sl_side, _pos_side, info, time.time(),
            )

        # Persist to DB
        if self._save_trade_to_db:
            try:
                await self._save_trade_to_db(trade)
            except Exception as e:
                logger.warning("DB persist failed for manual %s: %s", symbol, e)

        # Telegram alert
        try:
            de = "\U0001f4c8" if direction.upper() == "LONG" else "\U0001f4c9"
            _sl_source = "auto (EW+SMC analysis)" if sl_auto else "manual"
            _tp_source = "auto (EW+SMC analysis)" if tp_auto else "manual"
            if sl_auto and trade.stop_loss == (actual_price * 0.97 if direction.upper() == "LONG" else actual_price * 1.03):
                _sl_source = "auto (fallback \u00b13%)"
            if tp_auto and trade.take_profit_1 == (actual_price * 1.04 if direction.upper() == "LONG" else actual_price * 0.96):
                _tp_source = "auto (fallback \u00b14%)"
            _hedge_info = f"\nHedge Mode: <code>{pos_side}</code>" if self._config.hedge_mode else ""
            await send_alert(
                f"{de} <b>MANUAL {direction.upper()} {symbol}</b>\n"
                f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                f"<b>Source:</b> <code>Web UI (manual)</code>\n"
                f"Entry: <code>${actual_price:,.4f}</code>\n"
                f"Size: <code>{actual_qty:.4f} (${amount_usdt:,.2f})</code>\n"
                f"Leverage: <code>{self._config.leverage}x</code> | Market: <code>{self._config.market_type}</code>{_hedge_info}\n"
                f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                f"SL: <code>${trade.stop_loss:,.4f}</code> [{_sl_source}]\n"
                f"TP1: <code>${trade.take_profit_1:,.4f}</code> [{_tp_source}]\n"
                f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                f"Orders: <code>1 SL + 2 TP = 3 orders</code>\n"
                f"{'\U0001f52c TESTNET' if settings.binance_testnet else '\U0001f4b9 LIVE'}"
            )
        except Exception:
            pass

        self._save_state()
        return {
            "ok": True, "trade_id": trade_id, "symbol": symbol,
            "direction": direction.upper(), "order_type": "MARKET",
            "entry_price": actual_price, "quantity": actual_qty,
            "stop_loss": trade.stop_loss, "take_profit_1": trade.take_profit_1,
            "sl_auto": sl_auto, "tp_auto": tp_auto,
        }
