"""Telegram notification service for trade alerts."""

import logging
from datetime import datetime, timezone

import httpx

from src.config import settings

logger = logging.getLogger(__name__)


async def send_alert(message: str):
    """Send a message to the configured Telegram chat."""
    if not settings.telegram_bot_token or not settings.telegram_chat_id:
        logger.debug("Telegram not configured, skipping alert")
        return

    url = f"https://api.telegram.org/bot{settings.telegram_bot_token}/sendMessage"
    payload = {
        "chat_id": settings.telegram_chat_id,
        "text": message,
        "parse_mode": "HTML",
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(url, json=payload)
            resp.raise_for_status()
            logger.info("Telegram alert sent successfully")
    except Exception as e:
        logger.error(f"Failed to send Telegram alert: {e}")


async def send_signal_alert(signal: dict):
    """Format and send a trading signal alert."""
    direction_emoji = "🟢" if signal.get("direction") == "LONG" else "🔴"

    message = (
        f"{direction_emoji} <b>New Signal: {signal.get('symbol', 'N/A')}</b>\n"
        f"Direction: {signal.get('direction', 'N/A')}\n"
        f"Confidence: {signal.get('confidence', 0):.1%}\n"
        f"Entry: {signal.get('entry_price', 'N/A')}\n"
        f"Stop Loss: {signal.get('stop_loss', 'N/A')}\n"
        f"Take Profit: {signal.get('take_profit', 'N/A')}\n"
        f"R:R: {signal.get('risk_reward', 'N/A')}\n"
        f"Source: {signal.get('source_agent', 'orchestrator')}"
    )

    await send_alert(message)


async def send_trade_opened(trade: dict):
    """Send a detailed notification when a new trade is opened.

    Expected keys in trade dict:
        symbol, direction, entry_price, quantity, position_size_usdt,
        leverage, stop_loss, take_profit_1, take_profit_2, take_profit_3,
        tp1_pct (size %, 0-100), tp2_pct, tp3_pct,
        confidence, setup_type, timeframe, risk_reward
    """
    direction = trade.get("direction", "LONG")
    symbol = trade.get("symbol", "UNKNOWN")
    entry = trade.get("entry_price", 0.0)
    qty = trade.get("quantity", 0.0)
    size_usdt = trade.get("position_size_usdt", entry * qty)
    leverage = trade.get("leverage", 1)
    sl = trade.get("stop_loss", 0.0)
    tp1 = trade.get("take_profit_1", 0.0)
    tp2 = trade.get("take_profit_2", 0.0)
    tp3 = trade.get("take_profit_3", 0.0)
    tp1_pct = trade.get("tp1_pct", 50)
    tp2_pct = trade.get("tp2_pct", 30)
    tp3_pct = trade.get("tp3_pct", 20)
    confidence = trade.get("confidence", 0.0)
    setup = trade.get("setup_type", "N/A")
    timeframe = trade.get("timeframe", "N/A")
    rr = trade.get("risk_reward", 0.0)

    dir_icon = "📈" if direction == "LONG" else "📉"
    dir_word = "LONG" if direction == "LONG" else "SHORT"

    # Percentage distances from entry
    def _pct(price: float) -> str:
        if entry <= 0:
            return "N/A"
        return f"{(price - entry) / entry * 100:+.1f}%"

    lev_str = f"{leverage}x" if leverage > 1 else "1x (no leverage)"

    lines = [
        f"{dir_icon} <b>NEW {dir_word} {symbol}</b>",
        f"Entry: <b>${entry:,.2f}</b>",
        f"Size: {qty:.4g} {symbol.replace('USDT','').replace('USDC','')} (${size_usdt:,.2f})",
        f"Leverage: {lev_str}",
        f"SL: ${sl:,.2f} ({_pct(sl)})",
        f"TP1: ${tp1:,.2f} ({_pct(tp1)}) — {tp1_pct}%",
    ]
    if tp2 > 0:
        lines.append(f"TP2: ${tp2:,.2f} ({_pct(tp2)}) — {tp2_pct}%")
    if tp3 > 0:
        lines.append(f"TP3: ${tp3:,.2f} ({_pct(tp3)}) — {tp3_pct}%")
    if rr:
        lines.append(f"R:R: {rr:.1f}x")
    lines.append(f"Confidence: {confidence:.0%}")
    lines.append(f"Setup: {setup} ({timeframe})")

    await send_alert("\n".join(lines))


async def send_trade_closed(trade: dict, stats: dict | None = None):
    """Send a detailed notification when a trade is closed.

    Expected keys in trade dict:
        symbol, direction, entry_price, exit_price, pnl_usdt, pnl_pct,
        status (tp1_hit / tp2_hit / stopped / closed), entry_time, exit_time

    Optional stats dict:
        win_rate, win_count, loss_count, portfolio_usdt
    """
    symbol = trade.get("symbol", "UNKNOWN")
    direction = trade.get("direction", "LONG")
    entry = trade.get("entry_price", 0.0)
    exit_price = trade.get("exit_price", 0.0)
    pnl_usdt = trade.get("pnl_usdt", 0.0)
    pnl_pct = trade.get("pnl_pct", 0.0)
    status = trade.get("status", "closed")
    entry_time = trade.get("entry_time", 0.0)
    exit_time = trade.get("exit_time", 0.0)

    # Duration
    duration_str = "N/A"
    if entry_time and exit_time:
        secs = int(exit_time - entry_time)
        hours, remainder = divmod(secs, 3600)
        mins = remainder // 60
        duration_str = f"{hours}h {mins}m"

    # Outcome label
    status_map = {
        "tp1_hit": "TP1 Hit",
        "tp2_hit": "TP2 Hit",
        "closed": "TP3 Hit",
        "stopped": "SL Hit",
    }
    outcome = status_map.get(status, status.replace("_", " ").title())

    pnl_icon = "✅" if pnl_usdt >= 0 else "❌"
    dir_word = "LONG" if direction == "LONG" else "SHORT"

    lines = [
        f"{pnl_icon} <b>CLOSED {dir_word} {symbol} — {outcome}</b>",
        f"Entry: ${entry:,.2f} → Exit: <b>${exit_price:,.2f}</b>",
        f"P&amp;L: <b>${pnl_usdt:+,.2f} ({pnl_pct:+.1f}%)</b>",
        f"Duration: {duration_str}",
    ]

    if stats:
        win_count = stats.get("win_count", 0)
        loss_count = stats.get("loss_count", 0)
        total = win_count + loss_count
        win_rate = win_count / max(1, total) * 100
        portfolio = stats.get("portfolio_usdt", 0.0)
        lines.append(f"Win Rate: {win_rate:.1f}% ({win_count}W/{loss_count}L)")
        if portfolio:
            lines.append(f"Portfolio: <b>${portfolio:,.2f}</b>")

    await send_alert("\n".join(lines))


async def send_position_update(trade: dict):
    """Send a notification when a position's SL/TP levels are re-analysed.

    Expected keys in trade dict:
        symbol, timeframe,
        old_sl, new_sl, old_tp1, new_tp1,
        current_pnl_pct
    """
    symbol = trade.get("symbol", "UNKNOWN")
    timeframe = trade.get("timeframe", "N/A")
    old_sl = trade.get("old_sl", 0.0)
    new_sl = trade.get("new_sl", 0.0)
    old_tp1 = trade.get("old_tp1", 0.0)
    new_tp1 = trade.get("new_tp1", 0.0)
    pnl_pct = trade.get("current_pnl_pct", 0.0)

    def _moved(old: float, new: float) -> str:
        if new > old:
            return "moved up ▲"
        if new < old:
            return "moved down ▼"
        return "unchanged"

    lines = [
        f"🔄 <b>UPDATED {symbol} ({timeframe})</b>",
    ]
    if old_sl != new_sl:
        lines.append(f"SL: ${old_sl:,.2f} → <b>${new_sl:,.2f}</b> ({_moved(old_sl, new_sl)})")
    if old_tp1 != new_tp1:
        lines.append(f"TP1: ${old_tp1:,.2f} → <b>${new_tp1:,.2f}</b> ({_moved(old_tp1, new_tp1)})")
    lines.append(f"Current P&amp;L: {pnl_pct:+.1f}%")

    await send_alert("\n".join(lines))


# ---------------------------------------------------------------------------
#  Per-user notification methods (used by NotificationService)
# ---------------------------------------------------------------------------


async def send_to_chat(chat_id: str, message: str, parse_mode: str = "HTML") -> bool:
    """Send *message* to a specific Telegram chat ID (user-scoped).

    Gracefully falls back to plain text if the server rejects the parse mode.

    Args:
        chat_id:    The target Telegram chat / user ID.
        message:    Text body to send.
        parse_mode: "HTML" (default) or "Markdown".

    Returns:
        True if the message was delivered, False otherwise.
    """
    from src.config import settings  # local import to avoid circular deps at module load

    bot_token = settings.telegram_bot_token
    if not bot_token:
        logger.debug("telegram_bot_token_not_configured")
        return False

    url = f"https://api.telegram.org/bot{bot_token}/sendMessage"
    payload: dict = {"chat_id": chat_id, "text": message, "parse_mode": parse_mode}

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(url, json=payload)
            if resp.status_code == 400:
                # Markdown/HTML parse error — retry without formatting
                payload["parse_mode"] = "HTML"
                payload["text"] = (
                    message.replace("*", "").replace("_", "").replace("`", "")
                )
                resp = await client.post(url, json=payload)
            if resp.status_code not in (200, 204):
                logger.warning(
                    "telegram_chat_send_failed",
                    chat_id=chat_id,
                    status=resp.status_code,
                )
                return False
            return True
    except Exception as exc:
        logger.error("telegram_chat_send_error", chat_id=chat_id, error=str(exc))
        return False


async def send_prediction_result(chat_id: str, data: dict) -> bool:
    """Send a prediction arena result to a specific user chat.

    Expected keys in data:
        won (bool), question (str), result ('yes'/'no'), amount (int)

    Args:
        chat_id: Target Telegram chat ID.
        data:    Prediction result payload.

    Returns:
        True if delivered successfully.
    """
    emoji = "🎉" if data.get("won") else "😕"
    direction = "Won: +" if data.get("won") else "Lost: -"
    result_word = "YES" if data.get("result") == "yes" else "NO"
    message = (
        f"{emoji} <b>Prediction resolved!</b>\n"
        f"{data.get('question', '')}\n"
        f"Result: <b>{result_word}</b>\n"
        f"{direction}{data.get('amount', 0)} u2coin (sanal para)"
    )
    return await send_to_chat(chat_id, message)


async def send_daily_summary(chat_id: str, data: dict) -> bool:
    """Send a daily performance summary to a specific user chat.

    Expected keys in data:
        bot_pnl (float), bets_won (int), bets_total (int),
        u2coin_balance (float), xp_earned (int)

    Args:
        chat_id: Target Telegram chat ID.
        data:    Daily summary payload.

    Returns:
        True if delivered successfully.
    """
    bot_pnl = data.get("bot_pnl", 0.0)
    pnl_icon = "✅" if bot_pnl >= 0 else "❌"
    message = (
        f"📊 <b>Daily Summary</b>\n"
        f"{pnl_icon} Bot P&amp;L: <b>${bot_pnl:+,.2f}</b>\n"
        f"Arena: {data.get('bets_won', 0)}/{data.get('bets_total', 0)} won\n"
        f"u2coin: {data.get('u2coin_balance', 0):,.0f} (sanal para)\n"
        f"XP: +{data.get('xp_earned', 0)}"
    )
    return await send_to_chat(chat_id, message)


async def send_bot_status_change(chat_id: str, data: dict) -> bool:
    """Send a bot started/stopped notification to a specific user chat.

    Expected keys in data:
        bot_name (str), status ('started' | 'stopped'), reason (str, optional)

    Args:
        chat_id: Target Telegram chat ID.
        data:    Bot status change payload.

    Returns:
        True if delivered successfully.
    """
    status = data.get("status", "changed")
    emoji = "🟢" if status == "started" else "🔴"
    reason = data.get("reason", "")
    reason_line = f"\nReason: {reason}" if reason else ""
    message = (
        f"{emoji} Bot <b>{data.get('bot_name', 'Unknown')}</b> "
        f"{status.upper()}{reason_line}"
    )
    return await send_to_chat(chat_id, message)
