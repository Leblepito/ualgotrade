"""Bot utility mixin and module-level API functions.

UtilsMixin provides shared helpers used across the BotOrchestrator:
- Symbol locking (_get_symbol_lock)
- Quote-currency resolution (_resolve_best_pair)
- Volume filter (_refresh_top_volume_coins, _is_top_volume_coin)
- TP plan builder (_build_tp_plan)

Module-level functions (get_bot, start_bot, stop_bot, …) are the public API
consumed by api/endpoints/bot.py and main.py.
"""

from __future__ import annotations

import asyncio
import logging
import time

logger = logging.getLogger(__name__)


class UtilsMixin:
    """Shared utility helpers for BotOrchestrator."""

    # ── Symbol Locking ──────────────────────────────────────────────────

    def _get_symbol_lock(self, symbol: str) -> asyncio.Lock:
        """Get or create a per-symbol asyncio.Lock for order operations."""
        if symbol not in self._symbol_locks:
            self._symbol_locks[symbol] = asyncio.Lock()
        return self._symbol_locks[symbol]

    # ── TP Plan Builder ─────────────────────────────────────────────────

    def _build_tp_plan(self, trade, total_qty: float, info: dict) -> list[tuple[str, float, float]]:
        """Build TP order plan: exactly 2 TPs where TP1 qty + TP2 qty = total_qty.

        Rule: 1 position = 1 SL (full qty) + 2 TP (split qty).
        TP1 = 60% of qty, TP2 = 40% of qty. Sum = 100%.
        """
        tp1 = trade.take_profit_1
        tp2 = trade.take_profit_2

        if tp1 > 0 and tp2 > 0:
            q1 = self._trading_client.round_quantity(total_qty * 0.60, info)
            q2 = self._trading_client.round_quantity(total_qty - q1, info)
            return [
                ("TP1", self._trading_client.round_price(tp1, info), q1),
                ("TP2", self._trading_client.round_price(tp2, info), q2),
            ]
        elif tp1 > 0:
            # Only TP1 set — use full qty
            return [("TP1", self._trading_client.round_price(tp1, info), total_qty)]
        return []

    # ── Quote-Currency Resolution ───────────────────────────────────────

    async def _resolve_best_pair(self, symbol: str) -> str:
        """Pick USDT or USDC pair based on 24h volume.

        If auto_quote_select is off, appends USDT if needed and returns.
        """
        from src.services.binance_ws import get_24h_volume

        base = symbol
        for quote in ("USDT", "USDC", "BUSD", "FDUSD"):
            if symbol.upper().endswith(quote):
                base = symbol[:-len(quote)]
                break

        if base == symbol:
            if not self.config.auto_quote_select:
                return f"{base}USDT"
        elif not self.config.auto_quote_select:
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
        except (ConnectionError, TimeoutError, OSError, ValueError) as e:
            logger.warning("Auto-quote resolve failed for %s: %s — defaulting to USDT", symbol, e)
            return usdt_sym

    # ── Volume Filter ───────────────────────────────────────────────────

    async def _refresh_top_volume_coins(self):
        """Fetch 24h ticker from Binance and pick top N USDT coins by volume."""
        now = time.time()
        if now - self._top_volume_last_fetch < 300:  # Cache 5 min
            return

        try:
            import httpx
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
                        usdt_tickers = [
                            t for t in tickers
                            if t["symbol"].endswith("USDT")
                            and t["symbol"] in self.config.symbols
                        ]
                        usdt_tickers.sort(key=lambda t: float(t.get("quoteVolume", 0)), reverse=True)
                        self._top_volume_coins = [t["symbol"] for t in usdt_tickers[:self._top_volume_count]]
                        self._top_volume_last_fetch = now
                        logger.info("Top %d volume coins: %s", self._top_volume_count,
                                    ", ".join(self._top_volume_coins))
                        return
                except (httpx.HTTPError, httpx.ConnectError, httpx.TimeoutException, OSError):
                    continue
        except (ConnectionError, OSError, ValueError) as e:
            logger.warning("Failed to fetch volume data: %s", e)

    async def _is_top_volume_coin(self, symbol: str) -> bool:
        """Check if symbol is in the top N coins by 24h volume."""
        await self._refresh_top_volume_coins()
        if not self._top_volume_coins:
            return True  # If fetch failed, don't block trades
        return symbol in self._top_volume_coins


# ── Singleton Bot Instance ──────────────────────────────────────────────────

_bot_instance = None


def get_bot():
    """Get or create the global bot instance."""
    global _bot_instance
    if _bot_instance is None:
        from src.services.bot.orchestrator_core import BotOrchestrator
        _bot_instance = BotOrchestrator()
    return _bot_instance


# Strategy registry — maps a strategy name to a starter coroutine. The
# starter returns the constructed/started orchestrator. The default is
# "ew_smc" until cutover; flip via DB config (Faz 3) and env override.
DEFAULT_STRATEGY = "ew_smc"


async def _start_ew_smc(**kwargs):
    """Construct and start the legacy EW+SMC BotOrchestrator."""
    from src.config import settings
    from src.services.bot.orchestrator_core import BotOrchestrator
    from src.services.bot.state import BotConfig, BotMode

    portfolio_usdt = kwargs.pop("portfolio_usdt", 10000.0)
    mode = kwargs.pop("mode", "live")
    config = BotConfig(
        mode=BotMode(mode),
        symbols=kwargs.pop("symbols", None) or settings.default_symbols,
        timeframes=kwargs.pop("timeframes", None) or settings.default_timeframes,
        leverage=max(1, min(125, kwargs.pop("leverage", 1))),
        market_type=(
            kwargs.pop("market_type", "futures")
            if kwargs.get("market_type", "futures") in ("spot", "futures")
            else "futures"
        ),
        hedge_mode=kwargs.pop("hedge_mode", False),
        auto_quote_select=kwargs.pop("auto_quote_select", True),
        min_confidence=kwargs.pop("min_confidence", 0.55),
        min_risk_reward=kwargs.pop("min_risk_reward", 1.0),
        max_risk_per_trade_pct=max(0.1, min(2.0, kwargs.pop("max_risk_per_trade_pct", 2.0))),
        max_position_pct=max(1.0, min(25.0, kwargs.pop("max_position_pct", 10.0))),
        reserved_balance_pct=max(0.0, min(90.0, kwargs.pop("reserved_balance_pct", 50.0))),
        max_open_positions=max(1, min(50, kwargs.pop("max_open_positions", 20))),
        max_daily_trades=max(1, min(10, kwargs.pop("max_daily_trades", 999))),
        scan_interval_seconds=kwargs.pop("scan_interval_seconds", 60),
        confluence_mode=(
            kwargs.pop("confluence_mode", "OR")
            if kwargs.get("confluence_mode", "OR") in ("AND", "OR", "THRESHOLD")
            else "OR"
        ),
        min_confluence=max(1, min(10, kwargs.pop("min_confluence", 1))),
        max_drawdown_pct=kwargs.pop("max_drawdown_pct", 100.0),
        cooldown_after_loss_seconds=kwargs.pop("cooldown_after_loss_seconds", 0),
        monthly_target_pct=kwargs.pop("monthly_target_pct", 0.0),
    )
    bot = BotOrchestrator(config)
    await bot.start(portfolio_usdt)
    return bot


async def _start_efloud(**kwargs):
    """Construct and start the efloud SMC orchestrator with live deps when
    API keys are configured.

    Risk kwargs (min_confluence, min_rr, risk_per_trade_pct, etc.) flow
    into EfloudConfig — anything unknown is ignored so callers reusing
    EW+SMC-shaped kwargs (e.g. /api/bot?action=start) don't break.

    Live deps (client / gateway / seal_service) are constructed only
    when `binance_trade_api_key` is set. Any construction failure falls
    back to paper mode + warning log; we don't refuse to start the bot
    when the network is briefly unreachable.
    """
    from src.services.bot.efloud import EfloudConfig
    from src.services.bot.efloud.orchestrator import EfloudOrchestrator

    cfg_fields = set(EfloudConfig.model_fields.keys())
    # Drop unknown keys + None overrides (None means "use default").
    cfg_kwargs = {
        k: v for k, v in kwargs.items() if k in cfg_fields and v is not None
    }
    config = EfloudConfig(**cfg_kwargs)

    client = gateway = seal_service = None
    try:
        from src.config import settings
        if settings.binance_trade_api_key and settings.binance_trade_api_secret:
            from src.services.binance_trading import BinanceTradingClient
            from src.services.order_gateway import OrderGateway
            from src.services.order_seal import OrderSealService
            from src.services.db import db_pool
            from src.core.message_bus import message_bus
            client = BinanceTradingClient(
                api_key=settings.binance_trade_api_key,
                api_secret=settings.binance_trade_api_secret,
                testnet=settings.binance_testnet,
                market_type="futures",
            )
            gateway = OrderGateway(client)  # positional; param name is trading_client
            seal_service = OrderSealService(db_pool, message_bus)
            logger.info(
                "efloud live deps wired (testnet=%s)", settings.binance_testnet,
            )
        else:
            logger.info("efloud: no API keys configured — running in PAPER mode")
    except Exception as exc:
        logger.warning(
            "efloud live deps unavailable (%s) — falling back to PAPER mode", exc,
        )
        client = gateway = seal_service = None

    bot = EfloudOrchestrator(
        config=config, client=client, gateway=gateway, seal_service=seal_service,
    )
    await bot.start()
    return bot


_STRATEGIES = {
    "ew_smc": _start_ew_smc,
    "efloud": _start_efloud,
}


async def start_bot(
    portfolio_usdt: float = 10000.0,
    mode: str = "live",
    symbols: list[str] | None = None,
    timeframes: list[str] | None = None,
    leverage: int = 1,
    market_type: str = "futures",
    hedge_mode: bool = False,
    auto_quote_select: bool = True,
    min_confidence: float = 0.55,
    min_risk_reward: float = 1.0,
    max_open_positions: int = 20,
    max_daily_trades: int = 999,
    scan_interval_seconds: int = 60,
    confluence_mode: str = "OR",
    min_confluence: int = 1,
    max_risk_per_trade_pct: float = 2.0,
    max_position_pct: float = 10.0,
    reserved_balance_pct: float = 50.0,
    max_drawdown_pct: float = 100.0,
    cooldown_after_loss_seconds: int = 0,
    monthly_target_pct: float = 0.0,
    strategy: str | None = None,
    **extra,
):
    """Start the trading bot under the chosen strategy.

    `strategy` selects the orchestrator: "ew_smc" (legacy) or "efloud"
    (new SMC). Default is `DEFAULT_STRATEGY`. Returns the orchestrator's
    status dict (callable on every orchestrator) so legacy callers like
    `setups.py:/bot/start` and `telegram_bot.py` keep working unchanged.
    The orchestrator instance is still accessible via `_bot_instance` /
    `get_bot()` for code paths that need it.
    """
    global _bot_instance

    strategy_name = strategy or DEFAULT_STRATEGY
    if strategy_name not in _STRATEGIES:
        raise ValueError(
            f"Unknown strategy: {strategy_name!r}. Known: {sorted(_STRATEGIES)}"
        )

    starter = _STRATEGIES[strategy_name]
    bot = await starter(
        portfolio_usdt=portfolio_usdt,
        mode=mode,
        symbols=symbols,
        timeframes=timeframes,
        leverage=leverage,
        market_type=market_type,
        hedge_mode=hedge_mode,
        auto_quote_select=auto_quote_select,
        min_confidence=min_confidence,
        min_risk_reward=min_risk_reward,
        max_open_positions=max_open_positions,
        max_daily_trades=max_daily_trades,
        scan_interval_seconds=scan_interval_seconds,
        confluence_mode=confluence_mode,
        min_confluence=min_confluence,
        max_risk_per_trade_pct=max_risk_per_trade_pct,
        max_position_pct=max_position_pct,
        reserved_balance_pct=reserved_balance_pct,
        max_drawdown_pct=max_drawdown_pct,
        cooldown_after_loss_seconds=cooldown_after_loss_seconds,
        monthly_target_pct=monthly_target_pct,
        **extra,
    )
    _bot_instance = bot
    return bot.get_status()


async def stop_bot() -> dict:
    """Stop the trading bot."""
    bot = get_bot()
    return await bot.stop()


async def bot_status() -> dict:
    """Get bot status."""
    bot = get_bot()
    return bot.get_status()


async def bot_trades() -> list[dict]:
    """Get bot trade history."""
    bot = get_bot()
    return bot.get_trades_history()


def bot_config() -> dict:
    """Get current bot configuration."""
    bot = get_bot()
    return bot.get_config()


def update_bot_config(updates: dict) -> dict:
    """Update bot configuration at runtime."""
    bot = get_bot()
    return bot.update_config(updates)


async def bot_close_all() -> dict:
    """Close ALL positions and cancel all orders. Emergency stop."""
    global _bot_instance

    logger = logging.getLogger(__name__)
    from src.services.telegram_notifier import send_alert

    results = []
    client = None

    try:
        from src.config import settings
        from src.services.binance_trading import BinanceTradingClient

        if _bot_instance and _bot_instance._trading_client:
            client = _bot_instance._trading_client
        elif settings.binance_trade_api_key:
            client = BinanceTradingClient(
                api_key=settings.binance_trade_api_key,
                api_secret=settings.binance_trade_api_secret,
                testnet=settings.binance_testnet,
                market_type="futures",
            )
    except ImportError as e:
        logger.error("Failed to import trading client: %s", e)

    if client:
        try:
            results = await client.close_all_positions()
        except (ConnectionError, TimeoutError, OSError) as e:
            logger.error("close_all_positions network error: %s", e)
            results = [{"status": "error", "error": str(e)}]
        except ValueError as e:
            logger.error("close_all_positions value error: %s", e)
            results = [{"status": "error", "error": str(e)}]
    else:
        logger.error("No trading client available for close-all")
        results = [{"status": "error", "error": "No API keys configured"}]

    if _bot_instance:
        _bot_instance.state.active_trades.clear()
        _bot_instance.state.pending_orders.clear()
        _bot_instance.save_state()
        if _bot_instance.state.is_running:
            await _bot_instance.stop()

    try:
        from src.agents.risk_sentinel import risk_sentinel
        risk_sentinel.reset()
    except ImportError:
        pass

    try:
        from src.services.db import db_pool
        await db_pool.execute(
            "UPDATE bot_trade SET status = 'closed', closed_at = NOW() WHERE status = 'open'"
        )
        logger.info("Marked all open trades as closed in DB")
    except Exception as e:
        logger.warning("Failed to update DB trades: %s", e)

    closed_count = len([r for r in results if r.get("status") == "closed"])
    error_count = len([r for r in results if r.get("status") == "error"])
    await send_alert(
        f"🔴 <b>EMERGENCY: Close All</b>\n"
        f"Closed: {closed_count} | Errors: {error_count}"
    )
    return {"closed": results, "bot_stopped": True, "closed_count": closed_count}


# ── Exchange API Retry with Exponential Backoff ────────────────────────


async def async_retry(
    fn,
    max_retries: int = 5,
    base_delay: float = 0.5,
    retryable: tuple = (ConnectionError, TimeoutError, OSError),
):
    """Execute an async callable with exponential backoff on transient failures.

    Args:
        fn: Async callable (no args) to execute.
        max_retries: Maximum number of attempts.
        base_delay: Initial delay in seconds (doubles each retry).
        retryable: Exception types that trigger a retry.

    Returns:
        The result of fn() on success.

    Raises:
        The last exception if all retries are exhausted.
    """
    import random as _rng

    last_exc: Exception | None = None
    for attempt in range(max_retries):
        try:
            return await fn()
        except retryable as e:
            last_exc = e
            if attempt == max_retries - 1:
                raise
            delay = base_delay * (2 ** attempt) + _rng.uniform(0, 0.1)
            logger.warning(
                "async_retry attempt %d/%d failed (%s), retrying in %.1fs",
                attempt + 1, max_retries, e, delay,
            )
            await asyncio.sleep(delay)
    raise last_exc  # type: ignore[misc]
