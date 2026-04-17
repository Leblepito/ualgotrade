"""Bot trading engine — modular architecture.

Public API:
    from src.services.bot import start_bot, stop_bot, bot_status, get_bot

Modules:
    state.py          — Dataclasses, config, persistence
    notifier.py       — Telegram alert builders
    order_placer.py   — SL/TP placement, TP plan, cleanup
    position_mgmt.py   — Close, partial close, PnL (mixin)
    executor.py       — Trade opening, manual trades, DCA
    reconciler.py     — Positions vs orders reconciliation
    scanner.py        — EW+SMC setup scanning, signals
    orchestrator.py   — Start/stop, loop coordination, config
"""
from src.services.bot.state import (
    BotMode, BotConfig, BotState, ActiveTrade, TradeEntry, PendingOrder,
)
from src.services.bot.orchestrator import (
    BotOrchestrator, EWSMCBot, start_bot, stop_bot, bot_status, bot_trades,
    bot_config, update_bot_config, bot_close_all, bot_instance, get_bot,
)

__all__ = [
    "BotOrchestrator", "EWSMCBot",
    "BotMode", "BotConfig", "BotState",
    "ActiveTrade", "TradeEntry", "PendingOrder",
    "start_bot", "stop_bot", "bot_status", "bot_trades",
    "bot_config", "update_bot_config", "bot_close_all",
    "bot_instance", "get_bot",
]
