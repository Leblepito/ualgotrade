"""Discord webhook notification service."""

from typing import Any

import httpx
import structlog

logger = structlog.get_logger()


class DiscordNotifier:
    """Send notifications to a Discord channel via an incoming webhook URL.

    Usage::

        notifier = DiscordNotifier()
        await notifier.send(webhook_url, "Hello from u2Algo!")
    """

    async def send(
        self,
        webhook_url: str,
        message: str,
        username: str = "U2Algo Bot",
        embeds: list[dict[str, Any]] | None = None,
    ) -> bool:
        """POST a message to a Discord webhook.

        Args:
            webhook_url: Full Discord webhook URL.
            message:     Plain-text content to send (max 2000 chars).
            username:    Display name shown in Discord.
            embeds:      Optional list of Discord embed dicts for richer formatting.

        Returns:
            True if the message was accepted (HTTP 200/204), False otherwise.
        """
        if not webhook_url or not webhook_url.startswith("https://discord.com/api/webhooks/"):
            logger.warning("discord_invalid_webhook_url")
            return False

        # Discord content field has a 2000-character limit
        truncated = message[:1990] + "..." if len(message) > 2000 else message

        payload: dict[str, Any] = {
            "username": username,
            "content": truncated,
        }
        if embeds:
            payload["embeds"] = embeds

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(webhook_url, json=payload)
                if resp.status_code not in (200, 204):
                    logger.warning(
                        "discord_send_failed",
                        status=resp.status_code,
                        body=resp.text[:200],
                    )
                    return False
                logger.debug("discord_send_ok", status=resp.status_code)
                return True
        except Exception as exc:
            logger.warning("discord_send_error", error=str(exc))
            return False

    async def send_trade_alert(
        self,
        webhook_url: str,
        symbol: str,
        side: str,
        price: float,
        stop_loss: float,
        take_profit: float,
        bot_name: str = "Unknown",
    ) -> bool:
        """Send a richly formatted trade-executed Discord embed.

        Args:
            webhook_url: Destination webhook URL.
            symbol:      Trading pair e.g. "BTCUSDT".
            side:        "BUY" or "SELL".
            price:       Execution price.
            stop_loss:   Stop-loss level.
            take_profit: Take-profit level.
            bot_name:    Name of the bot that placed the trade.

        Returns:
            True if successfully delivered.
        """
        colour = 0x00FF88 if side == "BUY" else 0xFF3366  # green / red
        embed = {
            "title": f"{'🟢' if side == 'BUY' else '🔴'} {side} {symbol}",
            "color": colour,
            "fields": [
                {"name": "Price", "value": f"${price:,.2f}", "inline": True},
                {"name": "Stop Loss", "value": f"${stop_loss:,.2f}", "inline": True},
                {"name": "Take Profit", "value": f"${take_profit:,.2f}", "inline": True},
                {"name": "Bot", "value": bot_name, "inline": True},
            ],
            "footer": {"text": "u2Algo Trading Platform"},
        }
        return await self.send(webhook_url, "", embeds=[embed])

    async def send_daily_summary(
        self,
        webhook_url: str,
        bot_pnl: float,
        bets_won: int,
        bets_total: int,
        u2coin_balance: float,
        xp_earned: int,
    ) -> bool:
        """Send an embedded daily summary to Discord.

        Args:
            webhook_url:    Destination webhook URL.
            bot_pnl:        Net bot P&L in USD for the day.
            bets_won:       Number of Arena predictions won.
            bets_total:     Total Arena predictions placed.
            u2coin_balance: Current u2coin virtual balance.
            xp_earned:      XP gained today.

        Returns:
            True if successfully delivered.
        """
        colour = 0x00FF88 if bot_pnl >= 0 else 0xFF3366
        embed = {
            "title": "📊 Daily Summary",
            "color": colour,
            "fields": [
                {"name": "Bot P&L", "value": f"${bot_pnl:+,.2f}", "inline": True},
                {
                    "name": "Arena",
                    "value": f"{bets_won}/{bets_total} won",
                    "inline": True,
                },
                {
                    "name": "u2coin (sanal para)",
                    "value": f"{u2coin_balance:,.0f}",
                    "inline": True,
                },
                {"name": "XP Earned", "value": f"+{xp_earned}", "inline": True},
            ],
            "footer": {"text": "u2Algo — u2coin is virtual currency, not real money"},
        }
        return await self.send(webhook_url, "", embeds=[embed])
