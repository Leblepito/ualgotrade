"""efloud position lifecycle.

Manages a position from open through TP1 (move SL to breakeven) and
final exit. Honors CLAUDE.md invariant #3 (max 1 SL + 2 TP per position)
and #7 (TP1 fill -> SL to breakeven).

Skeleton interface; the full state machine is ported from
efloud-bot/lifecycle.py in a follow-up commit.
"""

from dataclasses import dataclass
from typing import Literal

PositionState = Literal["open", "tp1_hit", "closed"]


@dataclass
class Position:
    symbol: str
    direction: Literal["long", "short"]
    entry_price: float
    stop_loss: float
    take_profit_1: float
    take_profit_2: float
    state: PositionState = "open"


def on_tp1_fill(position: Position) -> Position:
    """Move SL to entry (breakeven) per invariant #7."""
    position.stop_loss = position.entry_price
    position.state = "tp1_hit"
    return position


def on_tp2_fill(position: Position) -> Position:
    position.state = "closed"
    return position


def on_sl_fill(position: Position) -> Position:
    position.state = "closed"
    return position
