"""Interactive Telegram bot for u2ALGO — command handler via long polling.

Commands:
  /start      — Welcome message with available commands
  /help       — List all commands
  /status     — Bot status (running, mode, portfolio, P&L, win rate, drawdown)
  /positions  — All active positions with entry price, P&L, SL/TP levels
  /orders     — Open SL/TP orders per position
  /wallet     — Binance wallet balances
  /stop       — Stop the trading bot (with confirmation)
  /start_bot  — Start the trading bot with default config
  /pnl        — Today's P&L summary
  /config     — Current bot configuration

Security: only responds to the configured telegram_chat_id.
Transport: asyncio long-polling via raw httpx calls (no library dependency).
"""

import asyncio
import logging
from datetime import datetime, timezone
from typing import Optional

import httpx

from src.config import settings

logger = logging.getLogger(__name__)

# ── Module-level state ────────────────────────────────────────────────────

_polling_task: Optional[asyncio.Task] = None
_last_update_id: int = 0
_stop_flag: bool = False

# Pending /stop confirmation — maps chat_id -> timestamp
_pending_stop_confirm: dict[str, float] = {}
CONFIRM_TTL_SECONDS = 30


# ── Low-level Telegram helpers ────────────────────────────────────────────

def _api_url(method: str) -> str:
    return f"https://api.telegram.org/bot{settings.telegram_bot_token}/{method}"


async def _tg_post(method: str, payload: dict) -> dict:
    """POST to Telegram Bot API, return decoded JSON."""
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(_api_url(method), json=payload)
            resp.raise_for_status()
            return resp.json()
    except Exception as exc:
        logger.warning("Telegram API call %s failed: %s", method, exc)
        return {}


async def _send(chat_id: str, text: str, parse_mode: str = "HTML") -> None:
    """Send a message to a specific chat."""
    await _tg_post("sendMessage", {
        "chat_id": chat_id,
        "text": text,
        "parse_mode": parse_mode,
        "disable_web_page_preview": True,
    })


async def _get_updates(offset: int, timeout: int = 30) -> list[dict]:
    """Long-poll for new updates from Telegram."""
    result = await _tg_post("getUpdates", {
        "offset": offset,
        "timeout": timeout,
        "allowed_updates": ["message"],
    })
    return result.get("result", []) if result else []


# ── Command handlers ──────────────────────────────────────────────────────

async def _cmd_start(chat_id: str) -> None:
    await _send(chat_id, (
        "<b>u2ALGO Trading Bot</b>\n\n"
        "I'm your live trading assistant. Here's what I can do:\n\n"
        "/status — Bot status, portfolio &amp; P&amp;L\n"
        "/positions — Active positions with SL/TP\n"
        "/orders — Open SL/TP orders\n"
        "/wallet — Binance balances\n"
        "/pnl — Today's P&amp;L summary\n"
        "/config — Current configuration\n"
        "/start_bot — Start the trading bot\n"
        "/stop — Stop the trading bot\n"
        "/help — This message"
    ))


async def _cmd_help(chat_id: str) -> None:
    await _cmd_start(chat_id)


async def _cmd_status(chat_id: str) -> None:
    try:
        from src.services.ew_smc_bot import _bot_instance
        if _bot_instance is None:
            await _send(chat_id, "⚠️ <b>Bot not initialised.</b> Use /start_bot to launch it.")
            return

        s = _bot_instance.get_status()
        running = s.get("is_running", False)
        mode = s.get("mode", "unknown").upper()
        portfolio = s.get("portfolio_usdt", 0.0)
        total_pnl = s.get("total_pnl", 0.0)
        total_pnl_pct = s.get("total_pnl_pct", 0.0)
        daily_pnl = s.get("daily_pnl", 0.0)
        win_rate = s.get("win_rate", 0.0)
        win_count = s.get("win_count", 0)
        loss_count = s.get("loss_count", 0)
        active = s.get("active_trades", 0)
        drawdown = s.get("current_drawdown_pct", 0.0)
        kill_switch = s.get("kill_switch_triggered", False)
        daily_trades = s.get("daily_trades", 0)
        signals = s.get("signals_generated", 0)
        profit_factor = s.get("profit_factor", 0.0)

        status_icon = "🟢" if running else "🔴"
        pnl_icon = "📈" if total_pnl >= 0 else "📉"
        dd_icon = "🔥" if drawdown > 10 else ("⚠️" if drawdown > 5 else "✅")

        lines = [
            f"{status_icon} <b>Bot Status</b>",
            f"State: {'RUNNING' if running else 'STOPPED'} | Mode: {mode}",
            "",
            f"💼 Portfolio: <b>${portfolio:,.2f}</b>",
            f"{pnl_icon} Total P&L: <b>${total_pnl:+,.2f} ({total_pnl_pct:+.2f}%)</b>",
            f"📅 Today's P&L: <b>${daily_pnl:+,.2f}</b>",
            "",
            f"📊 Win Rate: <b>{win_rate:.1f}%</b> ({win_count}W / {loss_count}L)",
            f"⚖️ Profit Factor: {profit_factor:.2f}x",
            f"{dd_icon} Drawdown: {drawdown:.2f}%",
            "",
            f"📋 Active Positions: {active}",
            f"🔄 Daily Trades: {daily_trades} | Signals: {signals}",
        ]
        if kill_switch:
            lines.append("\n🚨 <b>KILL SWITCH IS ACTIVE</b>")

        await _send(chat_id, "\n".join(lines))
    except Exception as exc:
        logger.exception("Error in /status handler")
        await _send(chat_id, f"❌ Error fetching status: <code>{exc}</code>")


async def _cmd_positions(chat_id: str) -> None:
    try:
        from src.services.ew_smc_bot import _bot_instance
        if _bot_instance is None:
            await _send(chat_id, "⚠️ Bot not initialised.")
            return

        trades = _bot_instance.state.active_trades
        if not trades:
            await _send(chat_id, "📭 <b>No active positions.</b>")
            return

        lines = [f"<b>Active Positions ({len(trades)})</b>\n"]
        for t in trades:
            direction_icon = "📈" if t.direction == "LONG" else "📉"
            duration_secs = datetime.now(timezone.utc).timestamp() - t.entry_time
            hours, remainder = divmod(int(duration_secs), 3600)
            mins = remainder // 60

            # Estimate current P&L (paper mode — no live price)
            lines.append(
                f"{direction_icon} <b>{t.symbol}</b> {t.direction} [{t.status.upper()}]\n"
                f"  Entry: <b>${t.entry_price:,.4f}</b> | Size: ${t.position_size_usdt:,.2f}\n"
                f"  SL: ${t.stop_loss:,.4f} | TP1: ${t.take_profit_1:,.4f}\n"
                f"  TP2: ${t.take_profit_2:,.4f} | TP3: ${t.take_profit_3:,.4f}\n"
                f"  Setup: {t.setup_type} | Conf: {t.confidence:.0%}\n"
                f"  Open: {hours}h {mins}m | TF: {t.timeframe}"
            )

        await _send(chat_id, "\n\n".join(lines))
    except Exception as exc:
        logger.exception("Error in /positions handler")
        await _send(chat_id, f"❌ Error fetching positions: <code>{exc}</code>")


async def _cmd_orders(chat_id: str) -> None:
    try:
        from src.services.ew_smc_bot import _bot_instance
        if _bot_instance is None:
            await _send(chat_id, "⚠️ Bot not initialised.")
            return

        trades = _bot_instance.state.active_trades
        pending = _bot_instance.state.pending_orders

        if not trades and not pending:
            await _send(chat_id, "📭 <b>No open orders.</b>")
            return

        lines = ["<b>Open Orders (SL/TP)</b>\n"]

        for t in trades:
            has_orders = any([t.sl_order_id, t.tp1_order_id, t.tp2_order_id, t.tp3_order_id])
            if not has_orders:
                continue
            lines.append(f"<b>{t.symbol}</b> {t.direction}")
            if t.sl_order_id:
                lines.append(f"  🛡️ SL #{t.sl_order_id} @ ${t.stop_loss:,.4f}")
            if t.tp1_order_id:
                lines.append(f"  🎯 TP1 #{t.tp1_order_id} @ ${t.take_profit_1:,.4f}")
            if t.tp2_order_id:
                lines.append(f"  🎯 TP2 #{t.tp2_order_id} @ ${t.take_profit_2:,.4f}")
            if t.tp3_order_id:
                lines.append(f"  🎯 TP3 #{t.tp3_order_id} @ ${t.take_profit_3:,.4f}")

        if pending:
            lines.append(f"\n<b>Pending Entry Orders ({len(pending)})</b>")
            for p in pending:
                lines.append(
                    f"  ⏳ {p.symbol} {p.direction} #{p.order_id}\n"
                    f"     Entry: ${p.entry_price:,.4f} | Size: ${p.position_size_usdt:,.2f}"
                )

        if len(lines) <= 1:
            await _send(chat_id, "📭 <b>No tracked order IDs found.</b>\n(Paper mode or orders not yet placed)")
            return

        await _send(chat_id, "\n".join(lines))
    except Exception as exc:
        logger.exception("Error in /orders handler")
        await _send(chat_id, f"❌ Error fetching orders: <code>{exc}</code>")


async def _cmd_wallet(chat_id: str) -> None:
    try:
        from src.services.ew_smc_bot import _bot_instance
        if _bot_instance is None:
            await _send(chat_id, "⚠️ Bot not initialised.")
            return

        # Try live wallet cache first
        wallet = _bot_instance._wallet_cache

        if wallet is None and _bot_instance._trading_client:
            # Fetch fresh
            try:
                wallet = await _bot_instance._trading_client.get_wallet_summary()
                _bot_instance._wallet_cache = wallet
            except Exception as fetch_err:
                await _send(chat_id, f"❌ Wallet fetch failed: <code>{fetch_err}</code>")
                return

        if wallet is None:
            # Paper mode — show portfolio balance
            portfolio = _bot_instance.state.portfolio_usdt
            await _send(
                chat_id,
                f"💼 <b>Paper Wallet</b>\n\nSimulated USDT: <b>${portfolio:,.2f}</b>\n\n"
                "<i>(Live mode not enabled — no real Binance balances)</i>"
            )
            return

        lines = ["<b>Binance Wallet</b>\n"]

        balances = wallet.get("balances", [])
        total_usdt = wallet.get("total_usdt", 0.0)
        avail = wallet.get("available_balance", 0.0)

        for b in balances:
            asset = b.get("asset", "")
            free = b.get("free", 0.0)
            locked = b.get("locked", 0.0)
            total = b.get("total", free + locked)
            lines.append(f"  {asset}: <b>{total:.6g}</b> (free: {free:.6g}, locked: {locked:.6g})")

        lines.append(f"\n💵 Total USDT eq: <b>${total_usdt:,.2f}</b>")
        if avail:
            lines.append(f"💰 Available: <b>${avail:,.2f}</b>")

        positions = wallet.get("positions", [])
        if positions:
            lines.append(f"\n<b>Open Positions ({len(positions)})</b>")
            for p in positions:
                upnl = p.get("unrealized_pnl", 0.0)
                upnl_icon = "📈" if upnl >= 0 else "📉"
                lines.append(
                    f"  {upnl_icon} {p.get('symbol')} {p.get('side')} "
                    f"× {p.get('leverage', 1)}x  "
                    f"uPnL: {upnl:+.2f} USDT"
                )

        await _send(chat_id, "\n".join(lines))
    except Exception as exc:
        logger.exception("Error in /wallet handler")
        await _send(chat_id, f"❌ Error fetching wallet: <code>{exc}</code>")


async def _cmd_pnl(chat_id: str) -> None:
    try:
        from src.services.ew_smc_bot import _bot_instance
        if _bot_instance is None:
            await _send(chat_id, "⚠️ Bot not initialised.")
            return

        s = _bot_instance.get_status()
        daily_pnl = s.get("daily_pnl", 0.0)
        total_pnl = s.get("total_pnl", 0.0)
        monthly_pnl = s.get("monthly_pnl", 0.0)
        win_count = s.get("win_count", 0)
        loss_count = s.get("loss_count", 0)
        win_rate = s.get("win_rate", 0.0)
        avg_win = s.get("avg_win", 0.0)
        avg_loss = s.get("avg_loss", 0.0)
        profit_factor = s.get("profit_factor", 0.0)
        daily_trades = s.get("daily_trades", 0)
        portfolio = s.get("portfolio_usdt", 0.0)

        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        daily_icon = "📈" if daily_pnl >= 0 else "📉"
        total_icon = "📈" if total_pnl >= 0 else "📉"

        lines = [
            f"<b>P&amp;L Summary — {today}</b>",
            "",
            f"{daily_icon} Today: <b>${daily_pnl:+,.2f}</b>",
            f"📅 This Month: <b>${monthly_pnl:+,.2f}</b>",
            f"{total_icon} All-time: <b>${total_pnl:+,.2f}</b>",
            "",
            f"📊 Win Rate: {win_rate:.1f}% ({win_count}W / {loss_count}L)",
            f"⚖️ Profit Factor: {profit_factor:.2f}x",
            f"✅ Avg Win: ${avg_win:,.2f}",
            f"❌ Avg Loss: ${avg_loss:,.2f}",
            f"🔄 Trades Today: {daily_trades}",
            "",
            f"💼 Portfolio: <b>${portfolio:,.2f}</b>",
        ]

        # Show setup breakdown
        breakdown = s.get("setup_breakdown", {})
        if breakdown:
            lines.append("\n<b>Setup Breakdown</b>")
            for setup, stats in list(breakdown.items())[:6]:
                wr = stats.get("win_rate", 0.0)
                cnt = stats.get("total", 0)
                pnl = stats.get("pnl", 0.0)
                lines.append(f"  {setup}: {cnt} trades, {wr:.0f}% WR, ${pnl:+.2f}")

        await _send(chat_id, "\n".join(lines))
    except Exception as exc:
        logger.exception("Error in /pnl handler")
        await _send(chat_id, f"❌ Error fetching P&L: <code>{exc}</code>")


async def _cmd_config(chat_id: str) -> None:
    try:
        from src.services.ew_smc_bot import _bot_instance
        if _bot_instance is None:
            await _send(chat_id, "⚠️ Bot not initialised.")
            return

        cfg = _bot_instance.get_config()
        mode = cfg.get("mode", "unknown").upper()
        symbols = cfg.get("symbols", [])
        timeframes = cfg.get("timeframes", [])
        leverage = cfg.get("leverage", 1)
        market_type = cfg.get("market_type", "futures")
        hedge_mode = cfg.get("hedge_mode", False)
        min_conf = cfg.get("min_confidence", 0.0)
        min_rr = cfg.get("min_risk_reward", 0.0)
        max_risk = cfg.get("max_risk_per_trade_pct", 0.0)
        max_daily = cfg.get("max_daily_trades", 0)
        max_pos = cfg.get("max_open_positions", 0)
        max_dd = cfg.get("max_drawdown_pct", 0.0)
        cooldown = cfg.get("cooldown_after_loss_seconds", 0)
        scan_interval = cfg.get("scan_interval_seconds", 60)
        confluence_mode = cfg.get("confluence_mode", "THRESHOLD")
        min_confluence = cfg.get("min_confluence", 2)
        monthly_target = cfg.get("monthly_target_pct", 0.0)

        sym_display = ", ".join(symbols[:8])
        if len(symbols) > 8:
            sym_display += f" +{len(symbols) - 8} more"

        lines = [
            "<b>Bot Configuration</b>",
            "",
            f"Mode: <b>{mode}</b> | Market: {market_type.upper()}",
            f"Leverage: {leverage}x | Hedge: {'Yes' if hedge_mode else 'No'}",
            f"Symbols ({len(symbols)}): {sym_display}",
            f"Timeframes: {', '.join(timeframes)}",
            "",
            f"Min Confidence: {min_conf:.0%}",
            f"Min R:R: {min_rr:.1f}x",
            f"Max Risk/Trade: {max_risk:.1f}%",
            f"Max Drawdown: {max_dd:.1f}%",
            "",
            f"Confluence: {confluence_mode} (min {min_confluence})",
            f"Max Daily Trades: {max_daily}",
            f"Max Open Positions: {max_pos}",
            f"Scan Interval: {scan_interval}s",
            f"Cooldown After Loss: {cooldown}s",
        ]
        if monthly_target > 0:
            lines.append(f"Monthly Target: {monthly_target:.1f}%")

        await _send(chat_id, "\n".join(lines))
    except Exception as exc:
        logger.exception("Error in /config handler")
        await _send(chat_id, f"❌ Error fetching config: <code>{exc}</code>")


async def _cmd_stop(chat_id: str) -> None:
    """First call: ask confirmation. Second call within TTL: execute."""
    import time
    now = time.time()
    last = _pending_stop_confirm.get(chat_id, 0.0)

    if now - last < CONFIRM_TTL_SECONDS:
        # Confirmed — proceed
        del _pending_stop_confirm[chat_id]
        try:
            from src.services.ew_smc_bot import stop_bot
            result = await stop_bot()
            is_running = result.get("is_running", False)
            if not is_running:
                await _send(chat_id, "🛑 <b>Bot stopped successfully.</b>")
            else:
                await _send(chat_id, f"⚠️ Stop result: <code>{result}</code>")
        except Exception as exc:
            logger.exception("Error stopping bot via Telegram")
            await _send(chat_id, f"❌ Stop failed: <code>{exc}</code>")
    else:
        # First time — set confirmation pending
        _pending_stop_confirm[chat_id] = now
        await _send(
            chat_id,
            "⚠️ <b>Are you sure you want to stop the bot?</b>\n\n"
            f"Send /stop again within {CONFIRM_TTL_SECONDS}s to confirm."
        )


async def _cmd_start_bot(chat_id: str) -> None:
    try:
        from src.services.ew_smc_bot import _bot_instance, start_bot
        if _bot_instance and _bot_instance.state.is_running:
            await _send(chat_id, "ℹ️ Bot is already running. Use /status to check.")
            return
        await _send(chat_id, "⏳ Starting bot with default configuration…")
        result = await start_bot()
        mode = result.get("mode", "unknown").upper()
        portfolio = result.get("portfolio_usdt", 0.0)
        symbols_count = len(result.get("symbols", []))
        await _send(
            chat_id,
            f"✅ <b>Bot started!</b>\n\n"
            f"Mode: {mode} | Portfolio: ${portfolio:,.2f}\n"
            f"Scanning {symbols_count} symbols"
        )
    except Exception as exc:
        logger.exception("Error starting bot via Telegram")
        await _send(chat_id, f"❌ Start failed: <code>{exc}</code>")


# ── Dispatch ──────────────────────────────────────────────────────────────

_COMMAND_HANDLERS = {
    "/start": _cmd_start,
    "/help": _cmd_help,
    "/status": _cmd_status,
    "/positions": _cmd_positions,
    "/orders": _cmd_orders,
    "/wallet": _cmd_wallet,
    "/pnl": _cmd_pnl,
    "/config": _cmd_config,
    "/stop": _cmd_stop,
    "/start_bot": _cmd_start_bot,
}


async def _dispatch(update: dict) -> None:
    """Parse a single Telegram update and call the appropriate handler."""
    msg = update.get("message")
    if not msg:
        return

    from_id = str(msg.get("chat", {}).get("id", ""))
    text = (msg.get("text") or "").strip()

    # Security — ignore messages from unknown chat IDs
    if not from_id:
        return
    if settings.telegram_chat_id and from_id != settings.telegram_chat_id:
        logger.warning("Ignoring message from unknown chat_id=%s", from_id)
        return

    # Extract command (strip bot username suffix e.g. /start@mybot)
    if not text.startswith("/"):
        return

    command = text.split()[0].split("@")[0].lower()
    handler = _COMMAND_HANDLERS.get(command)
    if handler is None:
        await _send(from_id, f"❓ Unknown command: <code>{command}</code>\nUse /help for a list.")
        return

    logger.info("Telegram command %s from chat_id=%s", command, from_id)
    await handler(from_id)


# ── Polling loop ──────────────────────────────────────────────────────────

async def _polling_loop() -> None:
    """Background task: long-poll Telegram getUpdates and dispatch commands."""
    global _last_update_id, _stop_flag

    logger.info("Telegram bot polling started")

    while not _stop_flag:
        try:
            updates = await _get_updates(offset=_last_update_id + 1, timeout=25)
            for update in updates:
                uid = update.get("update_id", 0)
                if uid > _last_update_id:
                    _last_update_id = uid
                try:
                    await _dispatch(update)
                except Exception as exc:
                    logger.exception("Error dispatching update %s: %s", uid, exc)
        except asyncio.CancelledError:
            break
        except Exception as exc:
            logger.warning("Polling error (will retry in 5s): %s", exc)
            await asyncio.sleep(5)

    logger.info("Telegram bot polling stopped")


# ── Public API ────────────────────────────────────────────────────────────

async def start_telegram_bot() -> None:
    """Start the background polling task. Call from FastAPI lifespan."""
    global _polling_task, _stop_flag

    if not settings.telegram_bot_token:
        logger.info("Telegram bot token not configured — skipping bot start")
        return

    if _polling_task and not _polling_task.done():
        logger.info("Telegram bot already running")
        return

    _stop_flag = False
    _polling_task = asyncio.create_task(_polling_loop(), name="telegram_bot_polling")
    logger.info("Telegram interactive bot started (chat_id=%s)", settings.telegram_chat_id or "any")


async def stop_telegram_bot() -> None:
    """Gracefully stop the polling task. Call from FastAPI lifespan shutdown."""
    global _polling_task, _stop_flag

    _stop_flag = True
    if _polling_task and not _polling_task.done():
        _polling_task.cancel()
        try:
            await asyncio.wait_for(_polling_task, timeout=5.0)
        except (asyncio.CancelledError, asyncio.TimeoutError):
            pass
    _polling_task = None
    logger.info("Telegram bot stopped")
