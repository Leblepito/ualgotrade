"""Setup scanner — market scanning, signal execution, position monitoring.

Extracts the scanning / monitoring loop from EWSMCBot into a composable class.
Dependencies: binance_ws helpers, indicators, funding rate, telegram notifier.
"""

from __future__ import annotations

import asyncio
import json
import logging
import time
from dataclasses import dataclass
from typing import TYPE_CHECKING, Callable, Awaitable

from src.indicators.elliott_smc_setup import scan_elliott_smc_setups
from src.services.binance_ws import get_recent_candles, get_current_price, get_24h_volume
from src.services.funding_rate import get_funding_rate
from src.services.telegram_notifier import send_alert

from src.core.message_bus import (
    message_bus, TOPIC_POSITION_TP1_HIT, TOPIC_POSITION_CLOSED,
    TOPIC_EW_WAVE_CONTEXT, TOPIC_HEDGE_RANGE_UPDATE,
)
from src.services.bot.state import (
    BotMode, BotConfig, ActiveTrade, PendingOrder, BotState,
)

if TYPE_CHECKING:
    from typing import Protocol

    class TradeExecutor(Protocol):
        async def execute_trade(self, setup: dict, symbol: str, timeframe: str) -> None: ...

logger = logging.getLogger(__name__)


@dataclass
class SetupGrade:
    label: str        # "A+", "A", "B", "C"
    position_pct: float
    should_trade: bool


def classify_setup_grade(confidence: float) -> SetupGrade:
    """Classify setup quality and determine position sizing."""
    if confidence >= 0.80:
        return SetupGrade(label="A+", position_pct=10.0, should_trade=True)
    elif confidence >= 0.65:
        return SetupGrade(label="A", position_pct=7.0, should_trade=True)
    elif confidence >= 0.55:
        return SetupGrade(label="B", position_pct=4.0, should_trade=True)
    else:
        return SetupGrade(label="C", position_pct=0.0, should_trade=False)


class SetupScanner:
    """Scans markets for EW+SMC setups and monitors open / pending positions."""

    def __init__(
        self,
        executor: "TradeExecutor",
        state: BotState,
        config: BotConfig,
        trading_client,
        *,
        save_state_fn: Callable[[], None] | None = None,
        fetch_wallet_fn: Callable[[], Awaitable[None]] | None = None,
        check_daily_reset_fn: Callable[[], None] | None = None,
        check_monthly_reset_fn: Callable[[], None] | None = None,
        check_kill_switch_fn: Callable[[], bool] | None = None,
        is_in_cooldown_fn: Callable[[], bool] | None = None,
        calculate_pnl_fn: Callable[[ActiveTrade], None] | None = None,
        update_portfolio_fn: Callable[[ActiveTrade], None] | None = None,
        check_live_orders_fn: Callable[[ActiveTrade, list], Awaitable[None]] | None = None,
        wallet_cache: dict | None = None,
        trade_counter: int = 0,
    ):
        self._executor = executor
        self._state = state
        self._config = config
        self._client = trading_client

        # Callbacks — default to no-ops where safe
        self._save_state = save_state_fn or (lambda: None)
        self._fetch_wallet = fetch_wallet_fn or self._noop_async
        self._check_daily_reset = check_daily_reset_fn or (lambda: None)
        self._check_monthly_reset = check_monthly_reset_fn or (lambda: None)
        self._check_kill_switch = check_kill_switch_fn or (lambda: False)
        self._is_in_cooldown = is_in_cooldown_fn or (lambda: False)
        self._calculate_pnl = calculate_pnl_fn or (lambda _t: None)
        self._update_portfolio = update_portfolio_fn or (lambda _t: None)
        self._check_live_orders = check_live_orders_fn

        # Shared mutable references
        self._wallet_cache = wallet_cache
        self._trade_counter = trade_counter

        # Per-symbol funding-rate cache (local)
        self._funding_rates: dict[str, dict] = {}
        self._last_funding_rate: dict | None = None

        # Range context from Hedge Bot (Phase 3B)
        self._range_contexts: dict = {}
        message_bus.subscribe(TOPIC_HEDGE_RANGE_UPDATE, self._on_range_update)

    def stop(self):
        """Unsubscribe from message bus to prevent leaks."""
        message_bus.unsubscribe(TOPIC_HEDGE_RANGE_UPDATE, self._on_range_update)

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    @staticmethod
    async def _noop_async() -> None:  # noqa: D401
        """Async no-op placeholder."""

    async def _on_range_update(self, msg) -> None:
        """Handle hedge bot range updates — store per-symbol range context."""
        self._range_contexts[msg.payload["symbol"]] = msg.payload

    # ------------------------------------------------------------------
    # Public: property access for mutable counters
    # ------------------------------------------------------------------

    @property
    def trade_counter(self) -> int:
        return self._trade_counter

    @trade_counter.setter
    def trade_counter(self, value: int) -> None:
        self._trade_counter = value

    @property
    def wallet_cache(self) -> dict | None:
        return self._wallet_cache

    @wallet_cache.setter
    def wallet_cache(self, value: dict | None) -> None:
        self._wallet_cache = value

    # ------------------------------------------------------------------
    # 1. _scan_loop
    # ------------------------------------------------------------------

    async def scan_loop(self) -> None:
        """Main scanning loop — checks markets at configured interval."""
        while self._state.is_running:
            try:
                # Fetch wallet data periodically (for live mode)
                await self._fetch_wallet()

                # Daily/monthly reset
                self._check_daily_reset()
                self._check_monthly_reset()

                # Check kill switch
                if self._check_kill_switch():
                    break

                # Check monthly target
                if self._state.monthly_target_reached:
                    logger.info("Monthly target reached (%.1f%%). Pausing new trades.",
                                self._config.monthly_target_pct)
                    await self.check_open_positions()
                    self._save_state()
                    await asyncio.sleep(self._config.scan_interval_seconds)
                    continue

                # Check cooldown after loss
                if self._is_in_cooldown():
                    await asyncio.sleep(30)
                    continue

                # Check pending limit orders (fill? invalidate?)
                await self.check_pending_orders()

                # Check open positions for SL/TP hits
                await self.check_open_positions()

                # Scan for new setups (pending + active count against max positions)
                active_count = len(self._state.active_trades) + len(self._state.pending_orders)
                if self._state.daily_trades < self._config.max_daily_trades:
                    if active_count < self._config.max_open_positions:
                        # PRIMARY: Execute approved signals from orchestrator (AI Swarm)
                        executed = await self.execute_approved_signals()
                        # SECONDARY: If no approved signals found, run own EW+SMC scan
                        if executed == 0:
                            await self.scan_for_setups()
                    else:
                        logger.info("[scan] Skipped — max positions reached (%d/%d)",
                                    active_count, self._config.max_open_positions)
                else:
                    logger.info("[scan] Skipped — daily trade limit reached (%d/%d)",
                                self._state.daily_trades, self._config.max_daily_trades)

                self._state.last_scan_time = time.time()
                self._save_state()
                await asyncio.sleep(self._config.scan_interval_seconds)

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error("Bot scan loop error: %s", e)
                await asyncio.sleep(60)

    # ------------------------------------------------------------------
    # 2. _scan_for_setups
    # ------------------------------------------------------------------

    async def scan_for_setups(self) -> None:
        """Scan all configured symbol/timeframe pairs for setups.

        Coins with active positions are SKIPPED entirely (no new signals).
        The verify loop handles SL/TP for existing positions separately.
        """
        # Build set of symbols that already have an active position
        active_position_symbols: set[str] = set()
        for t in self._state.active_trades:
            if t.status in ("open", "tp1_hit", "tp2_hit"):
                active_position_symbols.add(t.symbol)
                # Also add base+USDT/USDC variants
                for q in ("USDT", "USDC"):
                    if t.symbol.endswith(q):
                        base = t.symbol[:-len(q)]
                        active_position_symbols.add(f"{base}USDT")
                        active_position_symbols.add(f"{base}USDC")
        # Also include Binance wallet positions
        if self._wallet_cache and self._wallet_cache.get("positions"):
            for wp in self._wallet_cache["positions"]:
                sym = wp.get("symbol", "")
                if sym:
                    active_position_symbols.add(sym)

        scannable = [s for s in self._config.symbols if s not in active_position_symbols]
        logger.info("[scan] Starting scan for %d symbols (%d skipped — active positions), timeframes=%s",
                    len(scannable), len(self._config.symbols) - len(scannable), self._config.timeframes)

        for raw_symbol in scannable:
            # Auto-resolve best quote currency (USDT vs USDC) by volume
            symbol = await self.resolve_best_pair(raw_symbol)

            # Double-check resolved symbol isn't active either
            if symbol in active_position_symbols:
                continue

            # Fetch funding rate once per symbol (shared across timeframes)
            funding_rate_pct = None
            if "funding_rate" in self._config.enabled_indicators:
                try:
                    fr_info = await get_funding_rate(symbol)
                    funding_rate_pct = fr_info["rate_pct"]
                    self._last_funding_rate = fr_info
                    self._funding_rates[symbol] = fr_info
                except Exception as e:
                    logger.warning("Funding rate fetch failed for %s: %s", symbol, e)
                    # Use cached value if available
                    cached = self._funding_rates.get(symbol)
                    if cached:
                        funding_rate_pct = cached["rate_pct"]

            for timeframe in self._config.timeframes:
                try:
                    # Extract base asset for duplicate checking
                    base = symbol
                    for q in ("USDT", "USDC"):
                        if symbol.endswith(q):
                            base = symbol[:-len(q)]
                            break

                    # DCA logic is handled inside execute_trade:
                    # - Same symbol + same direction + different timeframe -> adds to position
                    # - Same symbol + same direction + same timeframe -> skips
                    # - Same symbol + opposite direction -> skips

                    candles = await get_recent_candles(symbol, timeframe, limit=200)
                    if not candles or len(candles) < 60:
                        logger.info("[scan] %s %s: skipped — only %d candles (need 60)",
                                    symbol, timeframe, len(candles) if candles else 0)
                        continue

                    setups = scan_elliott_smc_setups(
                        candles,
                        min_confidence=self._config.min_confidence,
                        min_rr=self._config.min_risk_reward,
                        enabled_setups=self._config.enabled_setups,
                        enabled_indicators=self._config.enabled_indicators,
                        funding_rate=funding_rate_pct,
                        confluence_mode=self._config.confluence_mode,
                        min_confluence=self._config.min_confluence,
                    )

                    if not setups:
                        logger.info("[scan] %s %s: no setups found (conf>=%.2f, rr>=%.1f)",
                                    symbol, timeframe, self._config.min_confidence,
                                    self._config.min_risk_reward)
                        continue

                    self._state.signals_generated += len(setups)

                    # Take the best setup
                    best = setups[0]

                    # Apply range confluence bonus (Phase 3B)
                    range_ctx = self._range_contexts.get(symbol)
                    if range_ctx:
                        from src.indicators.elliott_smc_setup import apply_range_confluence_bonus
                        ew_ctx_bonus = best.get("wave_context")
                        range_bonus = apply_range_confluence_bonus(
                            setup_entry=best["entry_price"],
                            setup_direction=best["direction"],
                            range_support=range_ctx.get("support"),
                            range_resistance=range_ctx.get("resistance"),
                            wave_count=ew_ctx_bonus.get("wave_count", 0) if ew_ctx_bonus else 0,
                        )
                        if range_bonus > 0:
                            best["confidence"] = min(0.95, best["confidence"] + range_bonus)
                            logger.info(
                                "[scan] %s range confluence bonus +%.2f → conf=%.2f",
                                symbol, range_bonus, best["confidence"],
                            )

                    # Publish wave context if available
                    ew_ctx = best.get("wave_context")
                    if ew_ctx and ew_ctx.get("wave_count"):
                        try:
                            await message_bus.broadcast("ew-smc-bot", TOPIC_EW_WAVE_CONTEXT, {
                                "symbol": symbol,
                                "wave_count": ew_ctx["wave_count"],
                                "trend": ew_ctx.get("trend", "neutral"),
                                "confidence": best.get("confidence", 0),
                                "target": best.get("take_profit_1", 0),
                            })
                        except Exception:
                            pass

                    # Apply wave quality bonus (Phase 3A)
                    try:
                        from src.indicators.elliott_wave import calculate_wave_quality_bonus
                        ew_data = best.get("wave_context") or best.get("elliott_wave") or {}
                        _fib_val = ew_data.get("fib_validation", {}) if isinstance(ew_data.get("fib_validation"), dict) else {}
                        bonus = calculate_wave_quality_bonus(
                            w2_retrace_pct=_fib_val.get("w2_retrace", 0),
                            w3_extension=_fib_val.get("w3_extension", 0),
                            multi_tf_aligned=best.get("_multi_tf_aligned", False),
                            volume_confirms=best.get("_volume_confirms", False),
                        )
                        if bonus > 0:
                            best["confidence"] = min(0.95, best.get("confidence", 0) + bonus)
                            logger.info("[scan] %s wave quality bonus +%.2f → conf=%.2f",
                                        symbol, bonus, best["confidence"])
                    except Exception as e:
                        logger.debug("[scan] Wave quality bonus failed: %s", e)

                    # Grade the setup — skip C-grade (low confidence)
                    grade = classify_setup_grade(best["confidence"])
                    if not grade.should_trade:
                        logger.info(f"[{symbol}] Setup skipped: grade={grade.label} conf={best['confidence']:.2f}")
                        continue
                    best["_grade"] = grade
                    best["_position_pct_override"] = grade.position_pct

                    # In hedge mode, skip only if same direction already active
                    if self._config.hedge_mode and self._config.market_type == "futures":
                        has_same_direction = any(
                            t.status == "open"
                            and (t.symbol == symbol or t.symbol.startswith(base))
                            and t.direction == best["direction"]
                            for t in self._state.active_trades
                        )
                        if has_same_direction:
                            continue

                    logger.info(
                        "Setup found: %s %s %s score=%.1f conf=%.2f rr=%.1f",
                        symbol, best["setup_type"], best["direction"],
                        best["score"], best["confidence"], best["risk_reward"],
                    )

                    # Check if there's already a pending order for this symbol
                    # In hedge mode, only match same direction
                    if self._config.hedge_mode and self._config.market_type == "futures":
                        existing_pending = next(
                            (p for p in self._state.pending_orders
                             if (p.symbol == symbol or p.symbol.startswith(base))
                             and p.direction == best["direction"]),
                            None,
                        )
                    else:
                        existing_pending = next(
                            (p for p in self._state.pending_orders
                             if p.symbol == symbol or p.symbol.startswith(base)),
                            None,
                        )

                    if existing_pending:
                        # Replace only if new setup is significantly better (+5 score)
                        if best["score"] > existing_pending.score + 5:
                            if self._client:
                                try:
                                    await self._client.cancel_order(
                                        existing_pending.symbol, existing_pending.order_id,
                                    )
                                except Exception:
                                    pass
                            self._state.pending_orders.remove(existing_pending)
                            logger.info(
                                "Replacing pending order: %s score %.1f → %.1f",
                                symbol, existing_pending.score, best["score"],
                            )
                            await self._executor.execute_trade(best, symbol, timeframe)
                        # else: current pending is good enough, skip
                    else:
                        await self._executor.execute_trade(best, symbol, timeframe)

                except Exception as e:
                    logger.error("Scan error for %s %s: %s", symbol, timeframe, e)

    # ------------------------------------------------------------------
    # 3. _execute_approved_signals
    # ------------------------------------------------------------------

    async def execute_approved_signals(self) -> int:
        """Fetch approved signals from orchestrator and execute them as trades.

        Returns number of signals executed.
        """
        try:
            from src.services.db import db_pool

            # Fetch recent approved signals not yet executed (last 10 minutes)
            rows = await db_pool.fetch(
                """SELECT id, symbol, direction, confidence, entry_price, stop_loss,
                          take_profit, risk_reward, timeframe, reasoning, created_at
                   FROM ualgo_signal
                   WHERE status = 'approved'
                     AND created_at > NOW() - INTERVAL '10 minutes'
                   ORDER BY confidence DESC, created_at DESC
                   LIMIT 10""",
            )

            if not rows:
                return 0

            executed = 0
            active_symbols = {(t.symbol, getattr(t, 'position_side', '')) for t in self._state.active_trades}
            pending_symbols = {p.symbol for p in self._state.pending_orders}
            # Also include wallet positions (Binance) to avoid duplicate orders
            if self._wallet_cache and self._wallet_cache.get("positions"):
                for wp in self._wallet_cache["positions"]:
                    active_symbols.add((wp.get("symbol", ""), wp.get("positionSide", "")))

            for row in rows:
                symbol = row["symbol"]
                direction = row["direction"]

                # Skip if pending order exists for this symbol
                if symbol in pending_symbols:
                    continue

                # NOTE: We do NOT skip if symbol is in active_symbols
                # execute_trade handles DCA logic — if same direction, it adds to position
                # If same timeframe already entered, execute_trade will skip

                # Check balance limit: stop if available balance < 50% of portfolio
                if self._wallet_cache and self._wallet_cache.get("total_wallet_balance", 0) > 0:
                    avail = self._wallet_cache.get("available_balance", 0)
                    total = self._wallet_cache.get("total_wallet_balance", 1)
                    if avail < total * 0.50:
                        logger.info("Available balance %.0f%% < 50%% — pausing new positions", avail / total * 100)
                        break
                if self._state.daily_trades >= self._config.max_daily_trades:
                    break

                entry_price = float(row["entry_price"]) if row.get("entry_price") else None
                stop_loss = float(row["stop_loss"]) if row.get("stop_loss") else None
                take_profit = float(row["take_profit"]) if row.get("take_profit") else None
                confidence = float(row["confidence"]) if row.get("confidence") else 0
                risk_reward = float(row["risk_reward"]) if row.get("risk_reward") is not None else 0

                # Validate required fields
                if not entry_price or not stop_loss or not take_profit:
                    logger.warning("[orchestrator] Signal %d missing entry/sl/tp — skipping", row["id"])
                    continue

                # Check confidence threshold
                if confidence < self._config.min_confidence:
                    continue

                # Check risk/reward threshold
                if risk_reward and risk_reward > 0 and risk_reward < self._config.min_risk_reward:
                    continue

                # Normalize direction
                if direction in ("BUY", "LONG"):
                    direction = "LONG"
                elif direction in ("SELL", "SHORT"):
                    direction = "SHORT"
                else:
                    continue

                # Calculate TP levels from single take_profit
                sl_distance = abs(entry_price - stop_loss)
                tp1 = take_profit
                tp2 = entry_price + (2.0 * sl_distance if direction == "LONG" else -2.0 * sl_distance)
                tp3 = entry_price + (3.0 * sl_distance if direction == "LONG" else -3.0 * sl_distance)

                # Parse reasoning from DB signal (orchestrator saves detailed analysis)
                db_reasoning = row.get("reasoning")
                reasoning_list: list[str] = []
                setup_type_label = "orchestrator_signal"

                if db_reasoning:
                    if isinstance(db_reasoning, str):
                        try:
                            db_reasoning = json.loads(db_reasoning)
                        except Exception:
                            db_reasoning = {}

                    if isinstance(db_reasoning, dict):
                        # Extract technical reasoning
                        tech = db_reasoning.get("technical", [])
                        if isinstance(tech, list):
                            reasoning_list.extend(tech[:5])

                        # Extract setup type from technical reasoning
                        for t in tech:
                            if isinstance(t, str):
                                for st in ("wave3_ob_entry", "wave5_reversal", "corrective_fvg", "breaker_wave"):
                                    if st.replace("_", " ").lower() in t.lower() or st in t.lower():
                                        setup_type_label = st
                                        break

                        # Sentiment info
                        sentiment = db_reasoning.get("sentiment", {})
                        if isinstance(sentiment, dict):
                            regime = sentiment.get("regime", "")
                            sent_dir = sentiment.get("direction", "")
                            if regime:
                                reasoning_list.append(f"Market regime: {regime}")
                            if sent_dir:
                                reasoning_list.append(f"Sentiment: {sent_dir}")

                        # Confidence blend
                        blend = db_reasoning.get("confidence_blend", {})
                        if isinstance(blend, dict):
                            tech_conf = blend.get("technical", 0)
                            sent_conf = blend.get("sentiment", 0)
                            if tech_conf:
                                reasoning_list.append(f"Technical conf: {tech_conf:.0%}")

                        # Consensus votes
                        votes = db_reasoning.get("consensus_votes", [])
                        if isinstance(votes, list):
                            for v in votes[:3]:
                                if isinstance(v, dict):
                                    agent = v.get("agent", "")
                                    vote = v.get("vote", "")
                                    reason = v.get("reason", "")
                                    if agent and vote:
                                        reasoning_list.append(f"{agent}: {vote} — {reason[:60]}")

                if not reasoning_list:
                    reasoning_list = [f"Orchestrator approved signal #{row['id']}"]

                setup = {
                    "setup_type": setup_type_label,
                    "direction": direction,
                    "entry_price": entry_price,
                    "stop_loss": stop_loss,
                    "take_profit_1": tp1,
                    "take_profit_2": tp2,
                    "take_profit_3": tp3,
                    "confidence": confidence,
                    "risk_reward": risk_reward if risk_reward > 0 else abs(tp1 - entry_price) / max(0.0001, sl_distance),
                    "score": confidence * 100,
                    "reasoning": reasoning_list,
                }

                timeframe = row.get("timeframe", "1h") or "1h"

                logger.info(
                    "[orchestrator] Executing approved signal #%d: %s %s conf=%.2f rr=%.1f entry=%.4f",
                    row["id"], symbol, direction, confidence, setup["risk_reward"], entry_price,
                )

                await self._executor.execute_trade(setup, symbol, timeframe)

                # Mark signal as executed in DB
                try:
                    await db_pool.execute(
                        "UPDATE ualgo_signal SET status = 'executed', processed_at = NOW() WHERE id = $1",
                        row["id"],
                    )
                except Exception as e:
                    logger.warning("[orchestrator] Failed to mark signal %d as executed: %s", row["id"], e)

                executed += 1
                active_symbols.add((symbol, direction))

            if executed > 0:
                logger.info("[orchestrator] Executed %d approved signals as trades", executed)

            return executed

        except Exception as e:
            logger.error("[orchestrator] Failed to fetch/execute approved signals: %s", e)
            return 0

    # ------------------------------------------------------------------
    # 4. _resolve_best_pair
    # ------------------------------------------------------------------

    async def resolve_best_pair(self, symbol: str) -> str:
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
                    "Auto-quote: %s → %s (USDT vol=%.0f, USDC vol=%.0f)",
                    symbol, chosen, vol_usdt, vol_usdc,
                )
            return chosen
        except Exception as e:
            logger.warning("Auto-quote resolve failed for %s: %s — defaulting to USDT", symbol, e)
            return usdt_sym

    # ------------------------------------------------------------------
    # 5. _check_open_positions  (paper-mode SL/TP check)
    # ------------------------------------------------------------------

    async def check_open_positions(self) -> None:
        """Check all open positions for SL/TP hits."""
        trades_to_close: list[ActiveTrade] = []

        for trade in self._state.active_trades:
            if trade.status not in ("open", "tp1_hit", "tp2_hit"):
                continue

            # ── Live mode: check Binance order status ────────────────
            if self._config.mode == BotMode.LIVE and self._client and trade.order_id:
                try:
                    if self._check_live_orders is not None:
                        await self._check_live_orders(trade, trades_to_close)
                except Exception as e:
                    logger.error("Live order check failed for %s: %s", trade.trade_id, e)
                continue

            # ── Paper mode: price-based checks ───────────────────────
            current_price = await get_current_price(trade.symbol)
            if current_price is None:
                continue

            is_long = trade.direction == "LONG"

            # Check stop loss
            if (is_long and current_price <= trade.stop_loss) or \
               (not is_long and current_price >= trade.stop_loss):
                trade.exit_price = current_price
                trade.exit_time = time.time()
                trade.status = "stopped"
                self._calculate_pnl(trade)
                trades_to_close.append(trade)
                self._state.loss_count += 1
                self._state.last_loss_time = time.time()
                logger.info("Trade stopped out: %s PnL=$%.2f", trade.trade_id, trade.pnl_usdt)
                try:
                    await message_bus.broadcast("ew-smc-bot", TOPIC_POSITION_CLOSED, {
                        "symbol": trade.symbol,
                        "direction": trade.direction,
                        "pnl": trade.pnl_usdt,
                        "exit_reason": "sl_hit",
                        "trade_id": trade.trade_id,
                    })
                except Exception:
                    pass
                try:
                    _dur_sl = int(time.time() - (trade.entry_time or time.time()))
                    _dur_h_sl = _dur_sl // 3600
                    _dur_m_sl = (_dur_sl % 3600) // 60
                    _total_closed = self._state.win_count + self._state.loss_count
                    _wr_sl = self._state.win_count / max(1, _total_closed) * 100
                    await send_alert(
                        f"\U0001f534 <b>CLOSED {trade.direction} {trade.symbol} — SL Hit</b>\n"
                        f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                        f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${current_price:,.4f}</code>\n"
                        f"P&amp;L: <code>${trade.pnl_usdt:,.2f} ({trade.pnl_pct:+.2f}%)</code>\n"
                        f"Duration: <code>{_dur_h_sl}h {_dur_m_sl}m</code>\n"
                        f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                        f"Win Rate: <code>{_wr_sl:.1f}% ({self._state.win_count}W / {self._state.loss_count}L)</code>\n"
                        f"Daily P&amp;L: <code>${self._state.daily_pnl:,.2f}</code>\n"
                        f"Portfolio: <code>${self._state.portfolio_usdt:,.2f}</code>"
                    )
                except Exception:
                    pass
                continue

            # Check TP1 (close 50% of position)
            if trade.status == "open":
                if (is_long and current_price >= trade.take_profit_1) or \
                   (not is_long and current_price <= trade.take_profit_1):
                    trade.status = "tp1_hit"
                    trade.stop_loss = trade.entry_price  # Move SL to breakeven
                    if is_long:
                        partial_pnl = trade.position_size_usdt * 0.5 * (current_price - trade.entry_price) / trade.entry_price
                    else:
                        partial_pnl = trade.position_size_usdt * 0.5 * (trade.entry_price - current_price) / trade.entry_price
                    self._state.total_pnl += partial_pnl
                    self._state.daily_pnl += partial_pnl
                    self._state.monthly_pnl += partial_pnl
                    self._state.portfolio_usdt += partial_pnl
                    logger.info("TP1 hit: %s partial=$%.2f SL→BE", trade.trade_id, partial_pnl)
                    try:
                        await message_bus.broadcast("ew-smc-bot", TOPIC_POSITION_TP1_HIT, {
                            "symbol": trade.symbol,
                            "new_sl": trade.entry_price,
                            "remaining_qty": trade.position_size_usdt * 0.5,
                            "trade_id": trade.trade_id,
                        })
                    except Exception:
                        pass
                    try:
                        _dur_tp1 = int(time.time() - (trade.entry_time or time.time()))
                        _dur_h_tp1 = _dur_tp1 // 3600
                        _dur_m_tp1 = (_dur_tp1 % 3600) // 60
                        _pnl_pct_tp1 = partial_pnl / max(0.01, trade.position_size_usdt * 0.5) * 100
                        _total_tp1 = self._state.win_count + self._state.loss_count
                        _wr_tp1 = self._state.win_count / max(1, _total_tp1) * 100
                        await send_alert(
                            f"\u2705 <b>CLOSED {trade.direction} {trade.symbol} — TP1 Hit</b>\n"
                            f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                            f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${current_price:,.4f}</code>\n"
                            f"P&amp;L: <code>+${partial_pnl:,.2f} ({_pnl_pct_tp1:+.2f}%)</code> (50% closed)\n"
                            f"Duration: <code>{_dur_h_tp1}h {_dur_m_tp1}m</code>\n"
                            f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                            f"Win Rate: <code>{_wr_tp1:.1f}% ({self._state.win_count}W / {self._state.loss_count}L)</code>\n"
                            f"Daily P&amp;L: <code>${self._state.daily_pnl:,.2f}</code>\n"
                            f"Portfolio: <code>${self._state.portfolio_usdt:,.2f}</code>\n"
                            f"SL moved to breakeven: <code>${trade.entry_price:,.4f}</code>"
                        )
                    except Exception:
                        pass
                    continue

            # Check TP2 (close 30% more)
            if trade.status == "tp1_hit":
                if (is_long and current_price >= trade.take_profit_2) or \
                   (not is_long and current_price <= trade.take_profit_2):
                    trade.status = "tp2_hit"
                    trade.stop_loss = trade.take_profit_1  # Move SL to TP1
                    if is_long:
                        partial_pnl = trade.position_size_usdt * 0.3 * (current_price - trade.entry_price) / trade.entry_price
                    else:
                        partial_pnl = trade.position_size_usdt * 0.3 * (trade.entry_price - current_price) / trade.entry_price
                    self._state.total_pnl += partial_pnl
                    self._state.daily_pnl += partial_pnl
                    self._state.monthly_pnl += partial_pnl
                    self._state.portfolio_usdt += partial_pnl
                    logger.info("TP2 hit: %s partial=$%.2f SL→TP1", trade.trade_id, partial_pnl)
                    try:
                        _dur_tp2 = int(time.time() - (trade.entry_time or time.time()))
                        _dur_h_tp2 = _dur_tp2 // 3600
                        _dur_m_tp2 = (_dur_tp2 % 3600) // 60
                        _pnl_pct_tp2 = partial_pnl / max(0.01, trade.position_size_usdt * 0.3) * 100
                        _total_tp2 = self._state.win_count + self._state.loss_count
                        _wr_tp2 = self._state.win_count / max(1, _total_tp2) * 100
                        await send_alert(
                            f"\u2705 <b>CLOSED {trade.direction} {trade.symbol} — TP2 Hit</b>\n"
                            f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                            f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${current_price:,.4f}</code>\n"
                            f"P&amp;L: <code>+${partial_pnl:,.2f} ({_pnl_pct_tp2:+.2f}%)</code> (30% closed)\n"
                            f"Duration: <code>{_dur_h_tp2}h {_dur_m_tp2}m</code>\n"
                            f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                            f"Win Rate: <code>{_wr_tp2:.1f}% ({self._state.win_count}W / {self._state.loss_count}L)</code>\n"
                            f"Daily P&amp;L: <code>${self._state.daily_pnl:,.2f}</code>\n"
                            f"Portfolio: <code>${self._state.portfolio_usdt:,.2f}</code>\n"
                            f"SL moved to TP1: <code>${trade.take_profit_1:,.4f}</code>"
                        )
                    except Exception:
                        pass
                    continue

            # Check TP3 (close remaining 20%)
            if trade.status == "tp2_hit":
                if (is_long and current_price >= trade.take_profit_3) or \
                   (not is_long and current_price <= trade.take_profit_3):
                    trade.exit_price = current_price
                    trade.exit_time = time.time()
                    trade.status = "closed"
                    self._calculate_pnl(trade)
                    trades_to_close.append(trade)
                    self._state.win_count += 1
                    logger.info("TP3 hit (full close): %s PnL=$%.2f", trade.trade_id, trade.pnl_usdt)
                    try:
                        await message_bus.broadcast("ew-smc-bot", TOPIC_POSITION_CLOSED, {
                            "symbol": trade.symbol,
                            "direction": trade.direction,
                            "pnl": trade.pnl_usdt,
                            "exit_reason": "tp3_hit",
                            "trade_id": trade.trade_id,
                        })
                    except Exception:
                        pass
                    try:
                        _dur_tp3 = int(time.time() - (trade.entry_time or time.time()))
                        _dur_h_tp3 = _dur_tp3 // 3600
                        _dur_m_tp3 = (_dur_tp3 % 3600) // 60
                        _total_tp3 = self._state.win_count + self._state.loss_count
                        _wr_tp3 = self._state.win_count / max(1, _total_tp3) * 100
                        await send_alert(
                            f"\U0001f3af <b>CLOSED {trade.direction} {trade.symbol} — TP3 Hit (Full Close)</b>\n"
                            f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                            f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${current_price:,.4f}</code>\n"
                            f"P&amp;L: <code>+${trade.pnl_usdt:,.2f} ({trade.pnl_pct:+.2f}%)</code>\n"
                            f"Duration: <code>{_dur_h_tp3}h {_dur_m_tp3}m</code>\n"
                            f"\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\n"
                            f"Win Rate: <code>{_wr_tp3:.1f}% ({self._state.win_count}W / {self._state.loss_count}L)</code>\n"
                            f"Daily P&amp;L: <code>${self._state.daily_pnl:,.2f}</code>\n"
                            f"Portfolio: <code>${self._state.portfolio_usdt:,.2f}</code>"
                        )
                    except Exception:
                        pass
                    continue

        # Move closed trades
        for trade in trades_to_close:
            self._state.active_trades.remove(trade)
            self._state.closed_trades.append(trade)
            self._update_portfolio(trade)

    # ------------------------------------------------------------------
    # 6. _check_pending_orders
    # ------------------------------------------------------------------

    async def check_pending_orders(self) -> None:
        """Check pending limit orders: filled? still valid? better setup available?"""
        if not self._client:
            return

        for pending in list(self._state.pending_orders):
            try:
                order = await self._client.get_order(pending.symbol, pending.order_id)
                status = order.get("status", "")

                if status == "FILLED":
                    # Order filled — promote to active trade with SL + TP
                    await self.promote_pending_to_active(pending, order)
                    self._state.pending_orders.remove(pending)
                    logger.info("Pending order FILLED: %s %s @ %s",
                                pending.symbol, pending.direction, pending.entry_price)

                elif status in ("CANCELED", "EXPIRED", "REJECTED"):
                    self._state.pending_orders.remove(pending)
                    logger.info("Pending order %s: %s", status, pending.symbol)

                else:
                    # Still pending (NEW / PARTIALLY_FILLED) — validate setup
                    still_valid = await self._validate_pending_setup(pending)
                    if not still_valid:
                        try:
                            await self._client.cancel_order(pending.symbol, pending.order_id)
                        except Exception:
                            pass
                        self._state.pending_orders.remove(pending)
                        logger.info("Pending order cancelled — setup invalidated: %s %s",
                                    pending.symbol, pending.setup_type)
                        await send_alert(
                            f"\u274c <b>Order Cancelled: {pending.symbol}</b>\n"
                            f"Setup invalidated ({pending.setup_type})\n"
                            f"Entry was: ${pending.entry_price:,.2f}"
                        )

            except Exception as e:
                logger.error("Error checking pending order %s: %s", pending.symbol, e)

    async def _validate_pending_setup(self, pending: PendingOrder) -> bool:
        """Re-scan and check if the original setup is still valid."""
        try:
            candles = await get_recent_candles(pending.symbol, pending.timeframe, limit=200)
            if not candles or len(candles) < 60:
                return False

            setups = scan_elliott_smc_setups(
                candles,
                min_confidence=self._config.min_confidence,
                min_rr=self._config.min_risk_reward,
                enabled_setups=self._config.enabled_setups,
                enabled_indicators=self._config.enabled_indicators,
            )

            if not setups:
                return False

            # Check if a similar setup still exists (same direction + type, entry within 2%)
            for s in setups:
                if (s["direction"] == pending.direction
                        and s["setup_type"] == pending.setup_type
                        and abs(s["entry_price"] - pending.entry_price) / max(0.01, pending.entry_price) < 0.02):
                    return True

            return False
        except Exception as e:
            logger.warning("Setup validation failed for %s: %s", pending.symbol, e)
            return True  # Keep order on error (don't cancel due to transient failures)

    # ------------------------------------------------------------------
    # 7. _promote_pending_to_active
    # ------------------------------------------------------------------

    async def promote_pending_to_active(self, pending: PendingOrder, fill_order: dict) -> None:
        """Convert a filled pending order to an ActiveTrade with SL + TP orders."""
        fill_price = float(fill_order.get("avgPrice") or fill_order.get("price") or pending.entry_price)

        self._trade_counter += 1
        pos_side = pending.position_side or None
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

        # SL/TP placement delegated to _verify_sl_tp_loop
        logger.info("Promoted pending → active: %s — SL/TP will be placed by verify loop", pending.symbol)

        # Always add to active trades (position exists on Binance)
        self._state.active_trades.append(trade)

        # SL/TP is placed by _verify_sl_tp_loop — always alert that no orders placed yet
        await send_alert(
            f"\U0001f6a8 <b>WARNING: No SL/TP for {pending.symbol}!</b>\n"
            f"Position is OPEN — SL/TP will be placed by verify loop.\n"
            f"Entry: ${fill_price:,.2f} | Direction: {pending.direction}"
        )

        # Send Telegram alert
        direction_emoji = "\U0001f7e2" if pending.direction == "LONG" else "\U0001f534"
        await send_alert(
            f"{direction_emoji} <b>Order Filled: {pending.symbol}</b>\n"
            f"Type: {pending.setup_type}\n"
            f"Direction: {pending.direction}\n"
            f"Fill Price: ${fill_price:,.2f}\n"
            f"SL: ${pending.stop_loss:,.2f} | TP1: ${pending.take_profit_1:,.2f}\n"
            f"Size: ${pending.position_size_usdt:,.2f}"
        )
