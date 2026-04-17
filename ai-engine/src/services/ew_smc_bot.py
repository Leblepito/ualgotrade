"""Backward compatibility — re-exports from bot/ package.

78 existing imports across 7 files continue to work unchanged.
Original monolith moved to bot/orchestrator.py.
"""

from src.services.bot.state import (
    BotMode, BotConfig, DEFAULT_CONFIG, BotState,
    ActiveTrade, TradeEntry, PendingOrder, STATE_FILE,
)
from src.services.bot.orchestrator import (
    EWSMCBot, BotOrchestrator,
    _bot_instance, get_bot, bot_instance,
    start_bot, stop_bot, bot_status, bot_trades, bot_config,
    update_bot_config, bot_close_all,
)

# Tests patch send_alert on this module — re-export so attribute exists
from src.services.telegram_notifier import send_alert

# Re-export for backward compatibility
__all__ = [
    "EWSMCBot", "BotOrchestrator",
    "BotMode", "BotConfig", "DEFAULT_CONFIG", "BotState",
    "ActiveTrade", "TradeEntry", "PendingOrder", "STATE_FILE",
    "_bot_instance", "get_bot", "bot_instance",
    "start_bot", "stop_bot", "bot_status", "bot_trades", "bot_config",
    "update_bot_config", "bot_close_all",
]
