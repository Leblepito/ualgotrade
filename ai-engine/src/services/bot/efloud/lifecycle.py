"""efloud position lifecycle.

Two layers coexist:

  - Simple skeleton: `Position` dataclass + on_tp1_fill / on_tp2_fill /
    on_sl_fill helpers. Used by the orchestrator skeleton path; preserves
    invariant #7 (TP1 → SL breakeven) at minimum.
  - Rich port: `LivePosition`, `Entry`, `Exit`, `PositionLifecycle` ported
    from efloud-bot/engine/lifecycle.py. Tracks pyramid entries, partial
    exits, hedge linking, scenario IDs, and ticks.

The two share the file but are independent — the simple path doesn't
depend on the rich path. Orchestrator code chooses which to use based
on whether multi-entry / pyramid / hedge features are needed.
"""

from __future__ import annotations

import logging
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import List, Literal, Optional

log = logging.getLogger(__name__)

# ─────────────────────────── Simple skeleton path ───────────────────────────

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


# ─────────────────────────── Rich efloud port ───────────────────────────

Direction = Literal["LONG", "SHORT"]
ExitReason = Literal["TP1", "TP2", "SL", "MANUAL", "WEAKNESS", "HEDGE_CLOSE"]


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _short_uuid() -> str:
    return str(uuid.uuid4())[:8]


@dataclass
class Entry:
    """One entry into a position (initial fill or pyramid add)."""

    id: str
    price: float
    size: float
    timestamp: str
    reason: str = "initial"  # "initial" | "add_on_dip" | "re_entry"


@dataclass
class Exit:
    """One partial or full exit from a position."""

    id: str
    price: float
    size: float
    timestamp: str
    reason: ExitReason
    pnl: float = 0.0


@dataclass
class LivePosition:
    """The rich, adaptive position used by PositionLifecycle.

    Multiple `entries` (pyramid) and `exits` (partial closes) are tracked.
    `is_open`, `remaining_size`, `avg_entry_price`, etc. are derived.
    """

    id: str
    symbol: str
    direction: Direction
    entries: List[Entry] = field(default_factory=list)
    exits: List[Exit] = field(default_factory=list)

    sl: float = 0.0
    tp1: float = 0.0
    tp2: float = 0.0

    tp1_hit: bool = False
    tp2_hit: bool = False
    sl_moved_to_be: bool = False

    hedge_id: Optional[str] = None
    scenario_id: Optional[str] = None

    opened_at: str = ""
    closed_at: Optional[str] = None

    @property
    def is_open(self) -> bool:
        return self.remaining_size > 0.0001

    @property
    def total_size_entered(self) -> float:
        return sum(e.size for e in self.entries)

    @property
    def total_size_exited(self) -> float:
        return sum(e.size for e in self.exits)

    @property
    def remaining_size(self) -> float:
        return self.total_size_entered - self.total_size_exited

    @property
    def avg_entry_price(self) -> float:
        if not self.entries:
            return 0.0
        total_cost = sum(e.price * e.size for e in self.entries)
        total_size = self.total_size_entered
        return total_cost / total_size if total_size > 0 else 0.0

    @property
    def realized_pnl(self) -> float:
        return sum(e.pnl for e in self.exits)

    def unrealized_pnl(self, current_price: float) -> float:
        if not self.is_open:
            return 0.0
        avg = self.avg_entry_price
        diff = (current_price - avg) if self.direction == "LONG" else (avg - current_price)
        return diff * self.remaining_size


class PositionLifecycle:
    """Orchestrator for live positions — open / pyramid / partial close /
    hedge / close / on_tick. Ported from efloud-bot/engine/lifecycle.py.
    """

    def __init__(self):
        self.positions: List[LivePosition] = []

    def open_position(
        self,
        symbol: str,
        direction: Direction,
        entry_price: float,
        size: float,
        sl: float,
        tp1: float,
        tp2: float,
        scenario_id: Optional[str] = None,
    ) -> LivePosition:
        now = _now()
        pos = LivePosition(
            id=_short_uuid(),
            symbol=symbol,
            direction=direction,
            entries=[Entry(_short_uuid(), entry_price, size, now, "initial")],
            sl=sl,
            tp1=tp1,
            tp2=tp2,
            scenario_id=scenario_id,
            opened_at=now,
        )
        self.positions.append(pos)
        return pos

    def add_to_position(
        self,
        pos: LivePosition,
        price: float,
        size: float,
        reason: str = "add_on_dip",
    ) -> bool:
        if not pos.is_open:
            return False
        pos.entries.append(Entry(_short_uuid(), price, size, _now(), reason))
        return True

    def partial_close(
        self,
        pos: LivePosition,
        price: float,
        size_pct: float,
        reason: ExitReason = "TP1",
    ) -> bool:
        if not pos.is_open:
            return False

        size = pos.remaining_size * size_pct
        avg = pos.avg_entry_price
        diff = (price - avg) if pos.direction == "LONG" else (avg - price)
        pnl = diff * size

        pos.exits.append(Exit(_short_uuid(), price, size, _now(), reason, pnl))

        if reason == "TP1":
            # Invariant #7: SL → breakeven
            pos.tp1_hit = True
            pos.sl = avg
            pos.sl_moved_to_be = True
        return True

    def close_position(
        self,
        pos: LivePosition,
        price: float,
        reason: ExitReason = "TP2",
    ) -> bool:
        if not pos.is_open:
            return False

        size = pos.remaining_size
        avg = pos.avg_entry_price
        diff = (price - avg) if pos.direction == "LONG" else (avg - price)
        pnl = diff * size

        now = _now()
        pos.exits.append(Exit(_short_uuid(), price, size, now, reason, pnl))
        pos.closed_at = now
        if reason == "TP2":
            pos.tp2_hit = True
        return True

    def open_hedge(
        self,
        main_pos: LivePosition,
        hedge_price: float,
        hedge_size: float,
        sl: float,
        tp1: float,
        tp2: float,
    ) -> Optional[LivePosition]:
        """Open a counter-direction hedge linked to `main_pos`.

        Refuses if `main_pos` already has a hedge attached (no double-hedge).
        """
        if main_pos.hedge_id is not None:
            return None

        hedge_dir: Direction = "SHORT" if main_pos.direction == "LONG" else "LONG"
        hedge = self.open_position(
            main_pos.symbol, hedge_dir, hedge_price, hedge_size, sl, tp1, tp2,
            scenario_id=f"hedge_of_{main_pos.id}",
        )
        main_pos.hedge_id = hedge.id
        return hedge

    def close_hedge_breakeven(
        self, hedge: LivePosition, current_price: float, tolerance_pct: float = 0.002
    ) -> bool:
        """Close a hedge at break-even when price returns to entry (±tolerance)."""
        avg = hedge.avg_entry_price
        if avg <= 0:
            return False
        if abs(current_price - avg) / avg > tolerance_pct:
            return False
        return self.close_position(hedge, current_price, "HEDGE_CLOSE")

    def on_tick(self, price_map: dict, intent_checker=None) -> None:
        """Per-bar/tick evaluation: SL → TP2 → TP1 → hedge BE → weakness."""
        for pos in list(self.positions):
            if not pos.is_open:
                continue
            price = price_map.get(pos.symbol)
            if price is None:
                continue

            is_long = pos.direction == "LONG"

            if (is_long and price <= pos.sl) or (not is_long and price >= pos.sl):
                self.close_position(pos, price, "SL")
                continue

            if (is_long and price >= pos.tp2) or (not is_long and price <= pos.tp2):
                self.close_position(pos, price, "TP2")
                continue

            if not pos.tp1_hit:
                if (is_long and price >= pos.tp1) or (not is_long and price <= pos.tp1):
                    self.partial_close(pos, price, 0.5, "TP1")
                    continue

            if pos.scenario_id and "hedge_of_" in pos.scenario_id:
                if self.close_hedge_breakeven(pos, price):
                    continue

            if intent_checker and pos.tp1_hit:
                if intent_checker(pos):
                    self.partial_close(pos, price, 0.25, "WEAKNESS")

    def open_positions(self, symbol: Optional[str] = None) -> List[LivePosition]:
        return [
            p for p in self.positions
            if p.is_open and (symbol is None or p.symbol == symbol)
        ]

    def same_direction_open(
        self, symbol: str, direction: Direction
    ) -> Optional[LivePosition]:
        for p in self.positions:
            if (
                p.is_open
                and p.symbol == symbol
                and p.direction == direction
                and p.scenario_id is None  # exclude hedges
            ):
                return p
        return None

    def get_hedge_of(self, pos: LivePosition) -> Optional[LivePosition]:
        if pos.hedge_id is None:
            return None
        for p in self.positions:
            if p.id == pos.hedge_id:
                return p
        return None

    @property
    def total_realized_pnl(self) -> float:
        return sum(p.realized_pnl for p in self.positions)
