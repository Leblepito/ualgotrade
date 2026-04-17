"""Bot orchestrator — backward-compatible shim.

All logic has moved to the following modules:
- orchestrator_core.py  BotOrchestrator class
- lifecycle.py          LifecycleMixin
- position_mgmt.py      PositionMgmtMixin
- hedge_coord.py        HedgeCoordMixin
- utils.py              UtilsMixin + module-level API functions
"""
from __future__ import annotations

from src.services.bot.orchestrator_core import BotOrchestrator, EWSMCBot  # noqa: F401
from src.services.bot.utils import (  # noqa: F401
    get_bot,
    start_bot,
    stop_bot,
    bot_status,
    bot_trades,
    bot_config,
    update_bot_config,
    bot_close_all,
    _bot_instance,
)

# Alias used by some importers
bot_instance = _bot_instance

__all__ = [
    "BotOrchestrator",
    "EWSMCBot",
    "get_bot",
    "start_bot",
    "stop_bot",
    "bot_status",
    "bot_trades",
    "bot_config",
    "update_bot_config",
    "bot_close_all",
    "_bot_instance",
    "bot_instance",
]
