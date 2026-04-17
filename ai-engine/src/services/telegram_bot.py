"""Interactive Telegram bot for u2ALGO — command handler via long polling.

Commands:
  /start      — Welcome message with available commands
  /help       — List all commands
  /status     — Bot status (running, mode, portfolio, P&L, win rate, drawdown)
  /positions  — All active positions with LIVE Binance price & P&L
  /orders     — Open SL/TP orders per position (verified against Binance)
  /wallet     — Binance wallet balances + open positions + unrealized P&L
  /stop       — Stop the trading bot (with confirmation)
  /start_bot  — Start the trading bot with full 48-symbol config
  /pnl        — Today's P&L summary
  /config     — Current bot configuration
  /close_all  — Emergency: close all positions + cancel all orders

Security: only responds to the configured telegram_chat_id.
Transport: asyncio long-polling via raw httpx calls (no library dependency).
"""

import asyncio
import logging
import time as _time
from datetime import datetime, timezone

import httpx

from src.config import settings

logger = logging.getLogger(__name__)

# ── Module-level state ────────────────────────────────────────────────────

_polling_task = None
_last_update_id: int = 0
_stop_flag: bool = False

# Pending /stop confirmation — maps chat_id -> timestamp
_pending_stop_confirm: dict[str, float] = {}
_pending_close_all_confirm: dict[str, float] = {}
CONFIRM_TTL_SECONDS = 30


# ── Low-level Telegram helpers ────────────────────────────────────────────

def _api_url(method: str) -> str:
    return f"https://api.telegram.org/bot{settings.telegram_bot_token}/{method}"


async def _tg_post(method: str, payload: dict) -> dict:
    """POST to Telegram Bot API, return decoded JSON."""
    try:
        async with httpx.AsyncClient(timeout=35.0) as client:
            resp = await client.post(_api_url(method), json=payload)
            resp.raise_for_status()
            return resp.json()
    except Exception as exc:
        logger.warning("Telegram API call %s failed: %s", method, exc)
        return {}


async def _send(chat_id: str, text: str, parse_mode: str = "HTML") -> None:
    """Send a message to a specific chat. Splits long messages."""
    # Telegram limit: 4096 chars
    if len(text) <= 4096:
        await _tg_post("sendMessage", {
            "chat_id": chat_id,
            "text": text,
            "parse_mode": parse_mode,
            "disable_web_page_preview": True,
        })
    else:
        # Split into chunks
        for i in range(0, len(text), 4000):
            chunk = text[i:i + 4000]
            await _tg_post("sendMessage", {
                "chat_id": chat_id,
                "text": chunk,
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


# ── Binance data helpers ──────────────────────────────────────────────────

def _get_trading_client():
    """Get the active trading client from bot or create a fresh one."""
    try:
        from src.services.ew_smc_bot import _bot_instance
        if _bot_instance and _bot_instance._trading_client:
            return _bot_instance._trading_client
    except Exception:
        pass
    # Create a fresh client if bot not running
    if settings.binance_trade_api_key and settings.binance_trade_api_secret:
        from src.services.binance_trading import BinanceTradingClient
        return BinanceTradingClient(
            api_key=settings.binance_trade_api_key,
            api_secret=settings.binance_trade_api_secret,
            testnet=settings.binance_testnet,
            market_type="futures",
        )
    return None


async def _get_binance_positions() -> list[dict]:
    """Get real positions from Binance Futures."""
    client = _get_trading_client()
    if not client:
        return []
    try:
        return await client.get_positions()
    except Exception as e:
        logger.warning("Failed to get Binance positions: %s", e)
        return []


async def _get_binance_wallet() -> dict:
    """Get real wallet summary from Binance."""
    client = _get_trading_client()
    if not client:
        return {}
    try:
        return await client.get_wallet_summary()
    except Exception as e:
        logger.warning("Failed to get Binance wallet: %s", e)
        return {}


async def _get_live_price(symbol: str) -> float:
    """Get live price from Binance."""
    try:
        from src.services.binance_ws import get_current_price
        price = await get_current_price(symbol)
        return price or 0.0
    except Exception:
        return 0.0


# ── Command handlers ──────────────────────────────────────────────────────

async def _cmd_start(chat_id: str) -> None:
    testnet = "🟡 TESTNET" if settings.binance_testnet else "🟢 LIVE"
    await _send(chat_id, (
        f"<b>🤖 u2ALGO Trading Bot</b> ({testnet})\n\n"
        "I'm your live trading assistant. Here's what I can do:\n\n"
        "/status — Bot status, portfolio &amp; P&amp;L\n"
        "/positions — Active positions with live P&amp;L\n"
        "/orders — Open SL/TP orders\n"
        "/signals — Last 5 trading signals\n"
        "/wallet — Binance wallet balances\n"
        "/pnl — Today's P&amp;L summary\n"
        "/config — Current configuration\n"
        "/start_bot — Start the trading bot\n"
        "/stop — Stop the trading bot\n"
        "/close_all — Emergency close all\n"
        "/uptime — Service health status\n"
        "/help — This message"
    ))


async def _cmd_help(chat_id: str) -> None:
    await _cmd_start(chat_id)


async def _cmd_status(chat_id: str) -> None:
    try:
        from src.services.ew_smc_bot import _bot_instance

        # Always fetch real wallet from Binance
        wallet = await _get_binance_wallet()
        real_balance = wallet.get("total_wallet_balance", 0)
        unrealized_pnl = wallet.get("total_unrealized_pnl", 0)
        position_count = wallet.get("position_count", 0)
        available = wallet.get("available_balance", 0)

        if _bot_instance and _bot_instance.state.is_running:
            s = _bot_instance.get_status()
            mode = s.get("mode", "unknown").upper()
            total_pnl = s.get("total_pnl", 0.0)
            daily_pnl = s.get("daily_pnl", 0.0)
            win_rate = s.get("win_rate", 0.0)
            win_count = s.get("win_count", 0)
            loss_count = s.get("loss_count", 0)
            profit_factor = s.get("profit_factor", 0.0)
            daily_trades = s.get("daily_trades", 0)
            signals = s.get("signals_generated", 0)
            kill_switch = s.get("kill_switch_triggered", False)
            active_trades = len(_bot_instance.state.active_trades)
            symbols_count = len(s.get("symbols", []))

            testnet = "🟡 TESTNET" if s.get("is_testnet") else "🟢 LIVE"
            pnl_icon = "📈" if total_pnl >= 0 else "📉"

            lines = [
                f"🟢 <b>Bot RUNNING</b> — {mode} {testnet}",
                f"━━━━━━━━━━━━━━━━━━━",
                f"💰 Balance: <b>${real_balance:,.2f}</b>",
                f"📊 Available: ${available:,.2f}",
                f"📈 Unrealized P&amp;L: <b>${unrealized_pnl:+,.2f}</b>",
                f"━━━━━━━━━━━━━━━━━━━",
                f"{pnl_icon} Bot P&amp;L: <b>${total_pnl:+,.2f}</b>",
                f"📅 Today: <b>${daily_pnl:+,.2f}</b>",
                f"📊 Win Rate: <b>{win_rate:.1f}%</b> ({win_count}W/{loss_count}L)",
                f"⚖️ Profit Factor: {profit_factor:.2f}x",
                f"━━━━━━━━━━━━━━━━━━━",
                f"📋 Positions: <b>{active_trades}</b> (Binance: {position_count})",
                f"🔄 Trades Today: {daily_trades}",
                f"📡 Signals: {signals}",
                f"🔍 Symbols: {symbols_count}",
            ]
            if kill_switch:
                lines.append("\n🚨 <b>KILL SWITCH ACTIVE</b>")
        else:
            lines = [
                f"🔴 <b>Bot STOPPED</b>",
                f"━━━━━━━━━━━━━━━━━━━",
                f"💰 Binance Balance: <b>${real_balance:,.2f}</b>",
                f"📊 Available: ${available:,.2f}",
                f"📈 Unrealized P&amp;L: ${unrealized_pnl:+,.2f}",
                f"📋 Binance Positions: {position_count}",
                f"━━━━━━━━━━━━━━━━━━━",
                f"Use /start_bot to launch the bot.",
            ]

        await _send(chat_id, "\n".join(lines))
    except Exception as exc:
        logger.exception("Error in /status handler")
        await _send(chat_id, f"❌ Error: <code>{exc}</code>")


async def _cmd_positions(chat_id: str) -> None:
    """Show positions with LIVE Binance data + real-time P&L."""
    try:
        # Fetch real positions from Binance
        positions = await _get_binance_positions()

        if not positions:
            await _send(chat_id, "📭 <b>No active positions on Binance.</b>")
            return

        # Get bot's tracked trades for extra info (setup type, timeframe, etc.)
        trade_map = {}
        try:
            from src.services.ew_smc_bot import _bot_instance
            if _bot_instance:
                for t in _bot_instance.state.active_trades:
                    trade_map[t.symbol] = t
        except Exception:
            pass

        lines = [f"<b>📊 Active Positions ({len(positions)})</b>\n"]
        total_pnl = 0.0

        for pos in positions:
            symbol = pos.get("symbol", "")
            pos_amt = float(pos.get("position_amt", 0))
            entry_price = float(pos.get("entry_price", 0))
            mark_price = float(pos.get("mark_price", 0))
            unrealized_pnl = float(pos.get("unrealized_pnl", 0))
            leverage = pos.get("leverage", 1)
            margin_type = pos.get("margin_type", "cross")

            if pos_amt == 0:
                continue

            direction = "LONG" if pos_amt > 0 else "SHORT"
            qty = abs(pos_amt)
            notional = qty * mark_price if mark_price else qty * entry_price
            total_pnl += unrealized_pnl

            # P&L percentage
            if entry_price > 0 and mark_price > 0:
                if direction == "LONG":
                    pnl_pct = (mark_price - entry_price) / entry_price * 100
                else:
                    pnl_pct = (entry_price - mark_price) / entry_price * 100
            else:
                pnl_pct = 0.0

            pnl_icon = "🟢" if unrealized_pnl >= 0 else "🔴"
            dir_icon = "📈" if direction == "LONG" else "📉"

            # Extra info from bot state
            trade = trade_map.get(symbol)
            tf = trade.timeframe if trade else "?"
            setup = trade.setup_type if trade else "?"
            sl = trade.stop_loss if trade else 0
            tp1 = trade.take_profit_1 if trade else 0

            line = (
                f"{dir_icon} <b>{symbol}</b> {direction} {leverage}x\n"
                f"  Entry: ${entry_price:,.4f} → Mark: ${mark_price:,.4f}\n"
                f"  Qty: {qty:.4g} | Notional: ${notional:,.2f}\n"
                f"  {pnl_icon} P&amp;L: <b>${unrealized_pnl:+,.2f} ({pnl_pct:+.1f}%)</b>\n"
            )
            if sl > 0:
                line += f"  SL: ${sl:,.4f} | TP1: ${tp1:,.4f}\n"
            line += f"  TF: {tf} | Setup: {setup}"
            lines.append(line)

        pnl_icon = "📈" if total_pnl >= 0 else "📉"
        lines.append(f"\n{pnl_icon} <b>Total Unrealized: ${total_pnl:+,.2f}</b>")

        await _send(chat_id, "\n\n".join(lines))
    except Exception as exc:
        logger.exception("Error in /positions handler")
        await _send(chat_id, f"❌ Error: <code>{exc}</code>")


async def _cmd_orders(chat_id: str) -> None:
    """Show open orders — from bot state + Binance exchange verification."""
    try:
        from src.services.ew_smc_bot import _bot_instance

        if not _bot_instance or not _bot_instance.state.active_trades:
            await _send(chat_id, "📭 <b>No tracked orders.</b>")
            return

        lines = ["<b>📋 Open Orders (SL/TP) — Exchange Verified</b>\n"]
        total_bot_orders = 0
        total_exchange_orders = 0

        for t in _bot_instance.state.active_trades:
            if t.status not in ("open", "tp1_hit", "tp2_hit"):
                continue

            # Count bot-side orders
            bot_orders = []
            if t.sl_order_id:
                bot_orders.append(f"  🛡️ SL: ${t.stop_loss:,.4f} — qty {t.quantity:.4g}")
            if t.tp1_order_id:
                q1 = round(t.quantity * 0.50, 8)
                bot_orders.append(f"  🎯 TP1: ${t.take_profit_1:,.4f} — qty {q1:.4g} (50%)")
            if t.tp2_order_id:
                q2 = round(t.quantity * 0.30, 8)
                bot_orders.append(f"  🎯 TP2: ${t.take_profit_2:,.4f} — qty {q2:.4g} (30%)")
            if t.tp3_order_id:
                q3 = round(t.quantity * 0.20, 8)
                bot_orders.append(f"  🎯 TP3: ${t.take_profit_3:,.4f} — qty {q3:.4g} (20%)")

            if not bot_orders:
                continue

            bot_count = len(bot_orders)
            total_bot_orders += bot_count

            # Verify against exchange
            exchange_sl, exchange_tp = [], []
            try:
                pos_side = t.position_side if _bot_instance.config.hedge_mode else None
                exchange_sl, exchange_tp = await _bot_instance._count_exchange_protection_orders(
                    t.symbol, pos_side,
                )
            except Exception:
                logger.debug("Exchange order check failed for %s", t.symbol)

            exchange_count = len(exchange_sl) + len(exchange_tp)
            total_exchange_orders += exchange_count

            # Status icon: checkmark if counts match, warning if mismatch
            if exchange_count == bot_count:
                status = "✅"
            else:
                status = f"⚠️ Bot:{bot_count} Ex:{exchange_count}"

            dir_icon = "📈" if t.direction == "LONG" else "📉"
            lines.append(f"{dir_icon} <b>{t.symbol}</b> {t.direction} {status}")
            lines.extend(bot_orders)

        if total_bot_orders == 0:
            await _send(chat_id, "📭 <b>No SL/TP orders placed yet.</b>")
            return

        lines.append(f"\nBot: <b>{total_bot_orders}</b> | Exchange: <b>{total_exchange_orders}</b>")
        await _send(chat_id, "\n".join(lines))
    except Exception as exc:
        logger.exception("Error in /orders handler")
        await _send(chat_id, f"❌ Error: <code>{exc}</code>")


async def _cmd_wallet(chat_id: str) -> None:
    """Show REAL Binance wallet — balances, positions, margins."""
    try:
        wallet = await _get_binance_wallet()

        if not wallet:
            await _send(chat_id, "❌ <b>Could not fetch Binance wallet.</b>\nCheck API keys.")
            return

        testnet = "🟡 TESTNET" if settings.binance_testnet else "🟢 LIVE"

        total_balance = wallet.get("total_wallet_balance", 0)
        available = wallet.get("available_balance", 0)
        unrealized = wallet.get("total_unrealized_pnl", 0)
        total_margin = wallet.get("total_initial_margin", 0)
        maint_margin = wallet.get("total_maint_margin", 0)
        total_notional = wallet.get("total_notional", 0)
        pos_count = wallet.get("position_count", 0)

        lines = [
            f"<b>💼 Binance Wallet</b> {testnet}",
            f"━━━━━━━━━━━━━━━━━━━",
        ]

        # Balances
        balances = wallet.get("balances", [])
        for b in balances:
            asset = b.get("asset", "")
            total = b.get("total", 0)
            free = b.get("free", 0)
            locked = b.get("locked", 0)
            if total > 0:
                lines.append(f"  {asset}: <b>{total:.4g}</b> (free: {free:.4g})")

        lines.extend([
            f"━━━━━━━━━━━━━━━━━━━",
            f"💰 Total Balance: <b>${total_balance:,.2f}</b>",
            f"📊 Available: <b>${available:,.2f}</b>",
            f"📈 Unrealized P&amp;L: <b>${unrealized:+,.2f}</b>",
        ])

        if total_margin > 0:
            lines.extend([
                f"━━━━━━━━━━━━━━━━━━━",
                f"🔒 Used Margin: ${total_margin:,.2f}",
                f"⚠️ Maintenance: ${maint_margin:,.2f}",
                f"📐 Total Notional: ${total_notional:,.2f}",
            ])

        lines.append(f"\n📋 Open Positions: <b>{pos_count}</b>")

        # Show positions if any
        positions = wallet.get("positions", [])
        if positions:
            lines.append("")
            for p in positions:
                sym = p.get("symbol", "")
                side = p.get("side", "")
                upnl = float(p.get("unrealized_pnl", 0))
                lev = p.get("leverage", 1)
                notional = abs(float(p.get("notional", 0)))
                pnl_icon = "🟢" if upnl >= 0 else "🔴"
                lines.append(
                    f"  {pnl_icon} {sym} {side} {lev}x — "
                    f"${notional:,.0f} | uPnL: ${upnl:+,.2f}"
                )

        await _send(chat_id, "\n".join(lines))
    except Exception as exc:
        logger.exception("Error in /wallet handler")
        await _send(chat_id, f"❌ Error: <code>{exc}</code>")


async def _cmd_signals(chat_id: str) -> None:
    """Show the last 5 trading signals."""
    try:
        from src.services.db import db_pool

        rows = await db_pool.fetch(
            """SELECT symbol, direction, confidence, entry_price, stop_loss,
                      take_profit, timeframe, status, created_at
               FROM ualgo_signal
               ORDER BY created_at DESC
               LIMIT 5"""
        )

        if not rows:
            await _send(chat_id, "📡 <b>Recent Signals</b>\n━━━━━━━━━━━━━━━━━━━\nNo signals generated yet.")
            return

        lines = ["📡 <b>Last 5 Signals</b>", "━━━━━━━━━━━━━━━━━━━"]
        for r in rows:
            sym = r["symbol"]
            direction = r["direction"]
            conf = r["confidence"]
            entry = r["entry_price"]
            sl = r["stop_loss"]
            tp = r["take_profit"]
            tf = r["timeframe"]
            status = r["status"]
            created = r["created_at"]

            arrow = "🟢" if direction == "LONG" else "🔴"
            time_str = created.strftime("%H:%M") if created else "?"
            status_icon = "✅" if status == "approved" else "⏳" if status == "pending" else "❌"

            lines.append(
                f"{arrow} <b>{sym}</b> {direction} {tf}\n"
                f"   Entry: <code>${entry:,.2f}</code> SL: <code>${sl:,.2f}</code> TP: <code>${tp:,.2f}</code>\n"
                f"   Conf: {conf:.0%} | {status_icon} {status} | {time_str}"
            )

        await _send(chat_id, "\n".join(lines))
    except Exception as exc:
        logger.exception("Error in /signals handler")
        await _send(chat_id, f"❌ Error: <code>{exc}</code>")


async def _cmd_pnl(chat_id: str) -> None:
    try:
        from src.services.ew_smc_bot import _bot_instance

        # Always get real wallet
        wallet = await _get_binance_wallet()
        real_balance = wallet.get("total_wallet_balance", 0)
        unrealized = wallet.get("total_unrealized_pnl", 0)

        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

        if _bot_instance and _bot_instance.state.is_running:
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

            lines = [
                f"<b>📊 P&amp;L Summary — {today}</b>",
                f"━━━━━━━━━━━━━━━━━━━",
                f"📅 Today (closed): <b>${daily_pnl:+,.2f}</b>",
                f"📈 Unrealized: <b>${unrealized:+,.2f}</b>",
                f"📅 This Month: <b>${monthly_pnl:+,.2f}</b>",
                f"📊 All-time: <b>${total_pnl:+,.2f}</b>",
                f"━━━━━━━━━━━━━━━━━━━",
                f"🎯 Win Rate: {win_rate:.1f}% ({win_count}W/{loss_count}L)",
                f"⚖️ Profit Factor: {profit_factor:.2f}x",
                f"✅ Avg Win: ${avg_win:,.2f}",
                f"❌ Avg Loss: ${avg_loss:,.2f}",
                f"🔄 Trades Today: {daily_trades}",
                f"━━━━━━━━━━━━━━━━━━━",
                f"💰 Balance: <b>${real_balance:,.2f}</b>",
            ]
        else:
            lines = [
                f"<b>📊 P&amp;L — {today}</b>",
                f"━━━━━━━━━━━━━━━━━━━",
                f"💰 Balance: <b>${real_balance:,.2f}</b>",
                f"📈 Unrealized: <b>${unrealized:+,.2f}</b>",
                f"━━━━━━━━━━━━━━━━━━━",
                "Bot is not running. Use /start_bot to launch.",
            ]

        await _send(chat_id, "\n".join(lines))
    except Exception as exc:
        logger.exception("Error in /pnl handler")
        await _send(chat_id, f"❌ Error: <code>{exc}</code>")


async def _cmd_config(chat_id: str) -> None:
    try:
        from src.services.ew_smc_bot import _bot_instance
        if _bot_instance is None:
            await _send(chat_id, "⚠️ Bot not initialised. Use /start_bot.")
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

        sym_display = ", ".join(symbols[:8])
        if len(symbols) > 8:
            sym_display += f" +{len(symbols) - 8} more"

        testnet = "🟡 TESTNET" if settings.binance_testnet else "🟢 LIVE"

        lines = [
            f"<b>⚙️ Bot Configuration</b> {testnet}",
            f"━━━━━━━━━━━━━━━━━━━",
            f"Mode: <b>{mode}</b> | Market: {market_type.upper()}",
            f"Leverage: {leverage}x | Hedge: {'Yes' if hedge_mode else 'No'}",
            f"Symbols ({len(symbols)}): {sym_display}",
            f"Timeframes: {', '.join(timeframes)}",
            f"━━━━━━━━━━━━━━━━━━━",
            f"Min Confidence: {min_conf:.0%}",
            f"Min R:R: {min_rr:.1f}x",
            f"Max Risk/Trade: {max_risk:.1f}%",
            f"Max Drawdown: {max_dd:.1f}%",
            f"━━━━━━━━━━━━━━━━━━━",
            f"Confluence: {confluence_mode} (min {min_confluence})",
            f"Max Daily Trades: {max_daily}",
            f"Max Open Positions: {max_pos}",
            f"Scan Interval: {scan_interval}s",
            f"Cooldown: {cooldown}s",
        ]

        await _send(chat_id, "\n".join(lines))
    except Exception as exc:
        logger.exception("Error in /config handler")
        await _send(chat_id, f"❌ Error: <code>{exc}</code>")


async def _cmd_stop(chat_id: str) -> None:
    """First call: ask confirmation. Second call within TTL: execute."""
    now = _time.time()
    last = _pending_stop_confirm.get(chat_id, 0.0)

    if now - last < CONFIRM_TTL_SECONDS:
        # Confirmed
        del _pending_stop_confirm[chat_id]
        try:
            from src.services.ew_smc_bot import stop_bot
            summary = await stop_bot()
            total_pnl = summary.get("total_pnl", 0)
            trades = summary.get("total_trades", 0)
            await _send(
                chat_id,
                f"🛑 <b>Bot stopped.</b>\n"
                f"P&amp;L: ${total_pnl:+,.2f} | Trades: {trades}"
            )
        except Exception as exc:
            logger.exception("Error stopping bot")
            await _send(chat_id, f"❌ Stop failed: <code>{exc}</code>")
    else:
        _pending_stop_confirm[chat_id] = now
        await _send(
            chat_id,
            "⚠️ <b>Are you sure you want to STOP the bot?</b>\n\n"
            f"Send /stop again within {CONFIRM_TTL_SECONDS}s to confirm."
        )


async def _cmd_close_all(chat_id: str) -> None:
    """Emergency close all — 2-step confirmation."""
    now = _time.time()
    last = _pending_close_all_confirm.get(chat_id, 0.0)

    if now - last < CONFIRM_TTL_SECONDS:
        del _pending_close_all_confirm[chat_id]
        try:
            from src.services.ew_smc_bot import bot_close_all
            result = await bot_close_all()
            await _send(
                chat_id,
                f"🚨 <b>All positions closed, all orders cancelled.</b>\n"
                f"<code>{result}</code>"
            )
        except Exception as exc:
            logger.exception("Error in close_all")
            await _send(chat_id, f"❌ Close all failed: <code>{exc}</code>")
    else:
        _pending_close_all_confirm[chat_id] = now
        await _send(
            chat_id,
            "🚨 <b>EMERGENCY: Close ALL positions + cancel ALL orders?</b>\n\n"
            f"Send /close_all again within {CONFIRM_TTL_SECONDS}s to confirm."
        )


async def _cmd_start_bot(chat_id: str) -> None:
    try:
        from src.services.ew_smc_bot import _bot_instance, start_bot
        if _bot_instance and _bot_instance.state.is_running:
            s = _bot_instance.get_status()
            symbols = len(s.get("symbols", []))
            active = s.get("active_trades", 0)
            await _send(
                chat_id,
                f"ℹ️ Bot already running.\n"
                f"Symbols: {symbols} | Positions: {active}\n"
                f"Use /status for details."
            )
            return

        await _send(chat_id, "⏳ Starting bot with full configuration...")

        # Get real wallet balance
        wallet = await _get_binance_wallet()
        portfolio = wallet.get("total_wallet_balance", 3960.0)
        if portfolio <= 0:
            portfolio = 3960.0

        result = await start_bot(
            portfolio_usdt=portfolio,
            mode="live",
            symbols=[
                "BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT", "DOGEUSDT",
                "ADAUSDT", "AVAXUSDT", "DOTUSDT", "MATICUSDT", "LINKUSDT", "UNIUSDT",
                "ATOMUSDT", "LTCUSDT", "FILUSDT", "APTUSDT", "ARBUSDT", "OPUSDT",
                "SUIUSDT", "NEARUSDT", "PEPEUSDT", "WIFUSDT", "FETUSDT", "RENDERUSDT",
                "INJUSDT", "SEIUSDT", "TIAUSDT", "JUPUSDT", "STXUSDT", "IMXUSDT",
                "AAVEUSDT", "MKRUSDT", "GRTUSDT", "SANDUSDT", "MANAUSDT", "AXSUSDT",
                "GALAUSDT", "CRVUSDT", "DYDXUSDT", "1INCHUSDT", "COMPUSDT", "SNXUSDT",
                "SUSHIUSDT", "YFIUSDT", "ALGOUSDT", "ENSUSDT", "FLOKIUSDT", "BONKUSDT",
            ],
            timeframes=["4h", "1h", "15m"],
            leverage=5,
            market_type="futures",
            hedge_mode=False,
            auto_quote_select=True,
            min_confidence=0.80,
            min_risk_reward=2.0,
            max_open_positions=200,
            max_daily_trades=999,
            scan_interval_seconds=60,
            confluence_mode="THRESHOLD",
            min_confluence=2,
            max_drawdown_pct=100.0,
            cooldown_after_loss_seconds=300,
            monthly_target_pct=0.0,
        )

        mode = result.get("mode", "live").upper()
        symbols_count = len(result.get("symbols", []))
        testnet = "🟡 TESTNET" if settings.binance_testnet else "🟢 LIVE"

        await _send(
            chat_id,
            f"✅ <b>Bot started!</b> {testnet}\n"
            f"━━━━━━━━━━━━━━━━━━━\n"
            f"Mode: {mode} | 5x Leverage\n"
            f"Portfolio: ${portfolio:,.2f}\n"
            f"Symbols: {symbols_count}\n"
            f"Timeframes: 4h, 1h, 15m\n"
            f"Confluence: THRESHOLD/2\n"
            f"━━━━━━━━━━━━━━━━━━━\n"
            f"Bot is now scanning for setups..."
        )
    except Exception as exc:
        logger.exception("Error starting bot")
        await _send(chat_id, f"❌ Start failed: <code>{exc}</code>")


async def _cmd_uptime(chat_id: str) -> None:
    """Show basic uptime info (uptime monitor removed)."""
    await _send(chat_id, "📊 <b>Uptime</b>\n━━━━━━━━━━━━━━━━━━━\nUse /status for bot health info.")


# ── Message bus alert handlers ────────────────────────────────────────────

async def _on_order_sealed(event) -> None:
    """Alert when orders are sealed after consensus."""
    if not settings.telegram_chat_id:
        return
    data = event.payload if hasattr(event, "payload") else (event if isinstance(event, dict) else {})
    symbol = data.get("symbol", "?")
    sl = data.get("sl", 0)
    tp1 = data.get("tp1", 0)
    tp2 = data.get("tp2", 0)
    text = (
        f"🔒 <b>Position Sealed</b>\n"
        f"Symbol: {symbol}\n"
        f"SL: ${sl:,.2f} | TP1: ${tp1:,.2f} | TP2: ${tp2:,.2f}\n"
        f"Sealed by: consensus"
    )
    try:
        await _send(settings.telegram_chat_id, text)
    except Exception as e:
        logger.warning("Telegram seal alert failed: %s", e)


async def _on_signal_approved(event) -> None:
    """Alert when a signal is approved by consensus — with reasoning."""
    if not settings.telegram_chat_id:
        return
    data = event.payload if hasattr(event, "payload") else (event if isinstance(event, dict) else {})

    # Handle nested signal dict
    sig = data.get("signal", data)
    symbol = sig.get("symbol", data.get("symbol", "?"))
    direction = sig.get("direction", data.get("direction", "?"))
    confidence = sig.get("confidence", data.get("confidence", 0))
    entry = sig.get("entry_price", 0)
    sl = sig.get("stop_loss", 0)
    tp = sig.get("take_profit", 0)
    rr = sig.get("risk_reward", 0)
    timeframe = sig.get("timeframe", "1h")

    # Filter: only send high-quality signals to Telegram
    from src.services.telegram_notifier import should_send_to_telegram
    if not await should_send_to_telegram(symbol, confidence, rr):
        return

    # Extract reasoning
    reasoning = sig.get("reasoning", {})
    tech_reasons = []
    sentiment_info = ""
    if isinstance(reasoning, dict):
        tech = reasoning.get("technical", [])
        if isinstance(tech, list):
            tech_reasons = [str(r) for r in tech[:3]]
        sent = reasoning.get("sentiment", {})
        if isinstance(sent, dict):
            regime = sent.get("regime", "")
            sent_dir = sent.get("direction", "")
            if regime:
                sentiment_info = f"\nSentiment: <code>{sent_dir}</code> | Regime: <code>{regime}</code>"

    _reason_text = "\n".join(f"  \u2022 {r}" for r in tech_reasons) if tech_reasons else ""
    _is_long = "LONG" in str(direction).upper()
    de = "\u2705" if _is_long else "\u2705"

    lines = [
        f"{de} <b>Signal Approved: {symbol} {direction} ({timeframe})</b>",
        f"Confidence: <code>{confidence:.0%}</code>",
    ]
    if entry:
        lines.append(f"Entry: <code>${entry:,.4f}</code>")
    if sl and tp:
        lines.append(f"SL: <code>${sl:,.4f}</code> | TP: <code>${tp:,.4f}</code> | R:R: <code>{rr:.1f}x</code>")
    if sentiment_info:
        lines.append(sentiment_info)
    if _reason_text:
        lines.append(f"<b>Analiz:</b>\n{_reason_text}")

    text = "\n".join(lines)
    try:
        await _send(settings.telegram_chat_id, text)
    except Exception as e:
        logger.warning("Telegram signal alert failed: %s", e)


_reconciliation_buffer: list = []
_reconciliation_flush_task = None


async def _on_reconciliation_fix(event) -> None:
    """Buffer reconciliation fixes and flush as batch after 5 seconds."""
    global _reconciliation_flush_task
    _reconciliation_buffer.append(event)
    if _reconciliation_flush_task is None:
        _reconciliation_flush_task = asyncio.create_task(_flush_reconciliation_buffer())


async def _flush_reconciliation_buffer() -> None:
    """Send batched reconciliation fixes after 5-second window."""
    global _reconciliation_flush_task
    await asyncio.sleep(5)
    if not settings.telegram_chat_id or not _reconciliation_buffer:
        _reconciliation_buffer.clear()
        _reconciliation_flush_task = None
        return
    count = len(_reconciliation_buffer)
    text = f"⚠️ <b>Reconciliation</b>\n{count} fix(es) applied in last cycle"
    try:
        await _send(settings.telegram_chat_id, text)
    except Exception as e:
        logger.warning("Telegram reconciliation alert failed: %s", e)
    _reconciliation_buffer.clear()
    _reconciliation_flush_task = None


async def _on_agents_failed(event) -> None:
    """Alert when all agents fail for a symbol."""
    if not settings.telegram_chat_id:
        return
    data = event.payload if hasattr(event, "payload") else (event if isinstance(event, dict) else {})
    symbol = data.get("symbol", "?")
    failed = data.get("failed_agents", [])
    text = (
        f"🚨 <b>Agent Failure</b>\n"
        f"Symbol: {symbol}\n"
        f"Failed: {', '.join(failed) if failed else 'unknown'}\n"
        f"Check AI Engine logs"
    )
    try:
        await _send(settings.telegram_chat_id, text)
    except Exception as e:
        logger.warning("Telegram agent failure alert failed: %s", e)


# ── Dispatch ──────────────────────────────────────────────────────────────

_COMMAND_HANDLERS = {
    "/start": _cmd_start,
    "/help": _cmd_help,
    "/status": _cmd_status,
    "/positions": _cmd_positions,
    "/orders": _cmd_orders,
    "/wallet": _cmd_wallet,
    "/signals": _cmd_signals,
    "/uptime": _cmd_uptime,
    "/pnl": _cmd_pnl,
    "/config": _cmd_config,
    "/stop": _cmd_stop,
    "/start_bot": _cmd_start_bot,
    "/close_all": _cmd_close_all,
}


async def _dispatch(update: dict) -> None:
    """Parse a single Telegram update and call the appropriate handler."""
    msg = update.get("message")
    if not msg:
        return

    from_id = str(msg.get("chat", {}).get("id", ""))
    text = (msg.get("text") or "").strip()

    if not from_id:
        return
    if settings.telegram_chat_id and from_id != settings.telegram_chat_id:
        logger.warning("Ignoring message from unknown chat_id=%s", from_id)
        return

    if not text.startswith("/"):
        return

    command = text.split()[0].split("@")[0].lower()
    handler = _COMMAND_HANDLERS.get(command)
    if handler is None:
        await _send(from_id, f"❓ Unknown command: <code>{command}</code>\nUse /help for commands.")
        return

    logger.info("Telegram command %s from chat_id=%s", command, from_id)
    await handler(from_id)


# ── Polling loop ──────────────────────────────────────────────────────────

async def _polling_loop() -> None:
    """Background task: long-poll Telegram getUpdates and dispatch commands."""
    global _last_update_id, _stop_flag

    logger.info("Telegram bot polling started")
    _conflict_backoff = 5  # Start at 5s, increase on repeated 409

    while not _stop_flag:
        try:
            updates = await _get_updates(offset=_last_update_id + 1, timeout=25)
            _conflict_backoff = 5  # Reset backoff on success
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
            exc_str = str(exc)
            if "409" in exc_str or "Conflict" in exc_str:
                # Another instance is polling — back off exponentially (max 120s)
                logger.warning(
                    "Telegram 409 Conflict — another instance is polling. Retrying in %ds",
                    _conflict_backoff,
                )
                await asyncio.sleep(_conflict_backoff)
                _conflict_backoff = min(_conflict_backoff * 2, 120)
            else:
                logger.warning("Polling error (will retry in 5s): %s", exc)
                await asyncio.sleep(5)

    logger.info("Telegram bot polling stopped")


# ── Public API ────────────────────────────────────────────────────────────

async def start_telegram_bot(message_bus=None) -> None:
    """Start the background polling task. Call from FastAPI lifespan.

    Set TELEGRAM_DISABLE_POLLING=1 to disable long-polling (avoids 409 Conflict
    when another instance — e.g. Railway — is already polling the same bot token).
    Notifications via send_alert() still work; only interactive commands are disabled.
    """
    global _polling_task, _stop_flag
    import os

    if not settings.telegram_bot_token:
        logger.info("Telegram bot token not configured — skipping")
        return

    if os.environ.get("TELEGRAM_DISABLE_POLLING", "").strip() in ("1", "true", "yes"):
        logger.info("Telegram polling DISABLED (TELEGRAM_DISABLE_POLLING=1) — send-only mode")
        return

    if _polling_task and not _polling_task.done():
        logger.info("Telegram bot already running")
        return

    # Delete any existing webhook before starting long-polling
    # This prevents 409 Conflict with stale webhook configurations
    try:
        import httpx
        async with httpx.AsyncClient(timeout=5.0) as c:
            await c.post(
                f"https://api.telegram.org/bot{settings.telegram_bot_token}/deleteWebhook",
                json={"drop_pending_updates": True},
            )
            logger.info("Telegram webhook cleared before polling start")
    except Exception as e:
        logger.warning("Failed to clear Telegram webhook: %s", e)

    _stop_flag = False
    _polling_task = asyncio.create_task(_polling_loop(), name="telegram_bot_polling")
    logger.info("Telegram bot started (chat_id=%s)", settings.telegram_chat_id or "any")

    # Register alert handlers on the message bus
    if message_bus:
        message_bus.subscribe("order.sealed", _on_order_sealed)
        message_bus.subscribe("reconciliation.fix_applied", _on_reconciliation_fix)
        message_bus.subscribe("signal.all_agents_failed", _on_agents_failed)
        message_bus.subscribe("signal.approved", _on_signal_approved)
        logger.info("Telegram alert handlers registered on message bus")


async def stop_telegram_bot() -> None:
    """Gracefully stop the polling task."""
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
