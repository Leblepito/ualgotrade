"""Unified notification dispatcher — routes platform events to all enabled channels."""

import os
from enum import Enum
from typing import Any

import httpx
import structlog

from src.services.db import db_pool

logger = structlog.get_logger()

# Base URL for the C# backend (used to send emails via ResendEmailService)
_BACKEND_BASE = os.getenv("BACKEND_URL", "http://localhost:5000")


class NotificationEvent(str, Enum):
    """All platform events that can trigger a notification."""

    TRADE_EXECUTED = "trade_executed"
    PREDICTION_RESOLVED = "prediction_resolved"
    BOT_STARTED = "bot_started"
    BOT_STOPPED = "bot_stopped"
    DAILY_SUMMARY = "daily_summary"
    STRATEGY_GENERATED = "strategy_generated"
    EMERGENCY_STOP = "emergency_stop"


# Map each event to the preference column that gates it
_EVENT_PREF_COLUMN: dict[NotificationEvent, str] = {
    NotificationEvent.TRADE_EXECUTED: "notify_trade_executed",
    NotificationEvent.PREDICTION_RESOLVED: "notify_prediction_resolved",
    NotificationEvent.BOT_STARTED: "notify_bot_status",
    NotificationEvent.BOT_STOPPED: "notify_bot_status",
    NotificationEvent.DAILY_SUMMARY: "notify_daily_summary",
    NotificationEvent.STRATEGY_GENERATED: "notify_strategy_generated",
    NotificationEvent.EMERGENCY_STOP: "notify_emergency_stop",
}


class NotificationService:
    """Unified notification dispatcher — routes events to enabled channels.

    Supported channels per user:
    - Telegram (when telegram_chat_id is set in notification_preferences)
    - Discord  (when discord_webhook_url is set in notification_preferences)
    - Email    (when email_notifications=true; forwarded to C# backend)
    """

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    async def dispatch(
        self, user_id: str, event: NotificationEvent, data: dict[str, Any]
    ) -> None:
        """Dispatch *event* to all channels the user has enabled.

        Steps:
        1. Load notification_preferences for user_id.
        2. Check whether the user wants this event type.
        3. Format the message appropriate for the event.
        4. Send to every enabled channel.
        5. Emit a structured log entry.

        Args:
            user_id: UUID string of the target user.
            event:   The platform event that occurred.
            data:    Payload dict — keys vary per event type.
        """
        prefs = await self._load_prefs(user_id)
        if prefs is None:
            logger.debug(
                "notification_skipped_no_prefs", user_id=user_id, event=event
            )
            return

        pref_col = _EVENT_PREF_COLUMN.get(event)
        if pref_col and not prefs.get(pref_col, True):
            logger.debug(
                "notification_skipped_disabled",
                user_id=user_id,
                event=event,
                pref=pref_col,
            )
            return

        message = self._format_message(event, data)
        channels_sent: list[str] = []

        # --- Telegram ---
        telegram_chat_id: str | None = prefs.get("telegram_chat_id")
        if telegram_chat_id:
            await self._send_telegram(telegram_chat_id, message)
            channels_sent.append("telegram")

        # --- Discord ---
        discord_webhook_url: str | None = prefs.get("discord_webhook_url")
        if discord_webhook_url:
            await self._send_discord(discord_webhook_url, message)
            channels_sent.append("discord")

        # --- Email ---
        if prefs.get("email_notifications", True):
            user_email: str | None = prefs.get("email")
            if user_email:
                await self._send_email(user_email, event, message)
                channels_sent.append("email")

        logger.info(
            "notification_dispatched",
            user_id=user_id,
            event=event,
            channels=channels_sent,
        )

    # ------------------------------------------------------------------
    # Message formatters
    # ------------------------------------------------------------------

    def format_trade_alert(self, data: dict[str, Any]) -> str:
        """Format a trade execution alert.

        Expected keys: side, symbol, price, stop_loss, take_profit, bot_name
        """
        emoji = "🟢" if data.get("side") == "BUY" else "🔴"
        return (
            f"{emoji} *{data.get('side', 'TRADE')}* {data.get('symbol', '')}\n"
            f"Price: ${data.get('price', 0):,.2f}\n"
            f"SL: ${data.get('stop_loss', 0):,.2f} | TP: ${data.get('take_profit', 0):,.2f}\n"
            f"Bot: {data.get('bot_name', 'Unknown')}"
        )

    def format_prediction_result(self, data: dict[str, Any]) -> str:
        """Format a prediction arena resolution message.

        Expected keys: won (bool), question, result ('yes'/'no'), amount
        """
        emoji = "🎉" if data.get("won") else "😕"
        direction = "Won: +" if data.get("won") else "Lost: -"
        return (
            f"{emoji} Prediction resolved!\n"
            f"{data.get('question', '')}\n"
            f"Result: {'YES' if data.get('result') == 'yes' else 'NO'}\n"
            f"{direction}{data.get('amount', 0)} u2coin (sanal para)"
        )

    def format_daily_summary(self, data: dict[str, Any]) -> str:
        """Format the nightly daily-summary notification.

        Expected keys: bot_pnl, bets_won, bets_total, u2coin_balance, xp_earned
        """
        return (
            f"📊 *Daily Summary*\n"
            f"Bot P&L: ${data.get('bot_pnl', 0):+,.2f}\n"
            f"Arena: {data.get('bets_won', 0)}/{data.get('bets_total', 0)} won\n"
            f"u2coin: {data.get('u2coin_balance', 0):,.0f} (sanal para)\n"
            f"XP: +{data.get('xp_earned', 0)}"
        )

    def format_bot_status(self, data: dict[str, Any]) -> str:
        """Format a bot start/stop status change message.

        Expected keys: bot_name, status ('started'/'stopped'), reason
        """
        emoji = "🟢" if data.get("status") == "started" else "🔴"
        reason = data.get("reason", "")
        reason_line = f"\nReason: {reason}" if reason else ""
        return (
            f"{emoji} Bot *{data.get('bot_name', 'Unknown')}* "
            f"{data.get('status', 'changed').upper()}{reason_line}"
        )

    def format_emergency_stop(self, data: dict[str, Any]) -> str:
        """Format an emergency stop alert.

        Expected keys: bot_id, reason
        """
        return (
            f"🚨 *EMERGENCY STOP*\n"
            f"Bot: {data.get('bot_id', 'Unknown')}\n"
            f"Reason: {data.get('reason', 'unknown')}"
        )

    def format_strategy_generated(self, data: dict[str, Any]) -> str:
        """Format a strategy-generated notification.

        Expected keys: strategy_name, model, tokens
        """
        return (
            f"🤖 Strategy generated!\n"
            f"Name: {data.get('strategy_name', 'Unnamed')}\n"
            f"Model: {data.get('model', 'N/A')} ({data.get('tokens', 0)} tokens)"
        )

    # ------------------------------------------------------------------
    # Private helpers
    # ------------------------------------------------------------------

    def _format_message(self, event: NotificationEvent, data: dict[str, Any]) -> str:
        """Dispatch formatting to the appropriate method."""
        formatters = {
            NotificationEvent.TRADE_EXECUTED: self.format_trade_alert,
            NotificationEvent.PREDICTION_RESOLVED: self.format_prediction_result,
            NotificationEvent.BOT_STARTED: self.format_bot_status,
            NotificationEvent.BOT_STOPPED: self.format_bot_status,
            NotificationEvent.DAILY_SUMMARY: self.format_daily_summary,
            NotificationEvent.STRATEGY_GENERATED: self.format_strategy_generated,
            NotificationEvent.EMERGENCY_STOP: self.format_emergency_stop,
        }
        formatter = formatters.get(event)
        if formatter:
            return formatter(data)
        return f"Event: {event}\n{data}"

    async def _load_prefs(self, user_id: str) -> dict[str, Any] | None:
        """Fetch notification preferences + user email from DB.

        Returns None when the DB is unavailable or the user has no prefs row.
        """
        if db_pool.is_in_memory:
            return None
        try:
            row = await db_pool.fetchrow(
                """
                SELECT
                    np.telegram_chat_id,
                    np.discord_webhook_url,
                    np.email_notifications,
                    np.notify_trade_executed,
                    np.notify_prediction_resolved,
                    np.notify_bot_status,
                    np.notify_daily_summary,
                    np.notify_strategy_generated,
                    np.notify_emergency_stop,
                    u.email
                FROM notification_preferences np
                LEFT JOIN app_user u ON u.id = np.user_id
                WHERE np.user_id = $1::uuid
                """,
                user_id,
            )
            return dict(row) if row else None
        except Exception as exc:
            logger.warning("notification_prefs_load_failed", user_id=user_id, error=str(exc))
            return None

    async def _send_telegram(self, chat_id: str, message: str) -> None:
        """Send *message* to a specific Telegram chat via the bot token."""
        from src.config import settings

        bot_token = settings.telegram_bot_token
        if not bot_token:
            logger.debug("telegram_bot_token_not_configured")
            return

        url = f"https://api.telegram.org/bot{bot_token}/sendMessage"
        payload = {"chat_id": chat_id, "text": message, "parse_mode": "Markdown"}
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(url, json=payload)
                if resp.status_code == 400:
                    # Markdown parse error — retry as plain text
                    payload["parse_mode"] = "HTML"
                    payload["text"] = message.replace("*", "").replace("_", "")
                    resp = await client.post(url, json=payload)
                if resp.status_code not in (200, 204):
                    logger.warning(
                        "telegram_send_failed",
                        chat_id=chat_id,
                        status=resp.status_code,
                    )
        except Exception as exc:
            logger.warning("telegram_send_error", chat_id=chat_id, error=str(exc))

    async def _send_discord(self, webhook_url: str, message: str) -> None:
        """Discord notifier removed — log and skip."""
        logger.debug("discord_send_skipped", webhook_url=webhook_url[:30])

    async def _send_email(
        self, email: str, event: NotificationEvent, message: str
    ) -> None:
        """Forward an email notification request to the C# backend."""
        subject_map: dict[NotificationEvent, str] = {
            NotificationEvent.TRADE_EXECUTED: "Trade Executed — u2Algo",
            NotificationEvent.PREDICTION_RESOLVED: "Prediction Resolved — u2Algo",
            NotificationEvent.BOT_STARTED: "Bot Status Changed — u2Algo",
            NotificationEvent.BOT_STOPPED: "Bot Status Changed — u2Algo",
            NotificationEvent.DAILY_SUMMARY: "Your Daily Summary — u2Algo",
            NotificationEvent.STRATEGY_GENERATED: "Strategy Generated — u2Algo",
            NotificationEvent.EMERGENCY_STOP: "EMERGENCY STOP — u2Algo",
        }
        subject = subject_map.get(event, "u2Algo Notification")

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(
                    f"{_BACKEND_BASE}/api/email/send",
                    json={"to": email, "subject": subject, "body": message},
                )
                if resp.status_code not in (200, 204):
                    logger.warning(
                        "email_send_failed",
                        email=email,
                        status=resp.status_code,
                    )
        except Exception as exc:
            logger.warning("email_send_error", email=email, error=str(exc))


# Module-level singleton
notification_service = NotificationService()
