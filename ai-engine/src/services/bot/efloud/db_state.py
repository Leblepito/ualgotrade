"""Serialization layer between efloud runtime types and DB JSONB columns.

Pure conversion functions — no asyncpg, no SQLAlchemy. The actual SQL
I/O lives in the bot/state.py persistence layer (or its DB-backed
successor); this module just turns dataclasses into dicts that round-trip
cleanly through `json.dumps` / Postgres JSONB.

Schemas mirror migration `065_efloud_state.sql`:
  - ualgo_bot_config.{strategy, min_confluence, min_rr, ...}
  - ualgo_efloud_state.breaker_state  ↔ BreakerState
  - ualgo_efloud_state.positions      ↔ list[LivePosition]
"""

from __future__ import annotations

from dataclasses import asdict
from typing import Any

from .config import EfloudConfig
from .lifecycle import Entry, Exit, LivePosition
from .safety import BreakerState


# ─────────────────────────── BreakerState ↔ JSONB ───────────────────────────


def breaker_state_to_dict(state: BreakerState) -> dict[str, Any]:
    """BreakerState → JSON-serializable dict (matches ualgo_efloud_state.breaker_state)."""
    return asdict(state)


def breaker_state_from_dict(data: dict[str, Any]) -> BreakerState:
    """Reverse of `breaker_state_to_dict`. Unknown keys are dropped."""
    fields = {
        "tripped", "reason", "consecutive_losses",
        "peak_balance", "current_balance",
        "daily_loss_pct", "weekly_drawdown_pct",
        "detail", "history",
    }
    kwargs = {k: v for k, v in data.items() if k in fields}
    return BreakerState(**kwargs)


# ─────────────────────────── LivePosition ↔ JSONB ───────────────────────────


def _entry_to_dict(e: Entry) -> dict[str, Any]:
    return asdict(e)


def _exit_to_dict(x: Exit) -> dict[str, Any]:
    return asdict(x)


def position_to_dict(pos: LivePosition) -> dict[str, Any]:
    """LivePosition → JSONB-friendly dict.

    Properties (`is_open`, `remaining_size`, etc.) are NOT persisted —
    they're recomputed from `entries` / `exits` on load.
    """
    return {
        "id": pos.id,
        "symbol": pos.symbol,
        "direction": pos.direction,
        "entries": [_entry_to_dict(e) for e in pos.entries],
        "exits": [_exit_to_dict(x) for x in pos.exits],
        "sl": pos.sl,
        "tp1": pos.tp1,
        "tp2": pos.tp2,
        "tp1_hit": pos.tp1_hit,
        "tp2_hit": pos.tp2_hit,
        "sl_moved_to_be": pos.sl_moved_to_be,
        "hedge_id": pos.hedge_id,
        "scenario_id": pos.scenario_id,
        "opened_at": pos.opened_at,
        "closed_at": pos.closed_at,
    }


def position_from_dict(data: dict[str, Any]) -> LivePosition:
    """Reverse of `position_to_dict`."""
    entries = [Entry(**e) for e in data.get("entries", [])]
    exits = [Exit(**x) for x in data.get("exits", [])]
    return LivePosition(
        id=data["id"],
        symbol=data["symbol"],
        direction=data["direction"],
        entries=entries,
        exits=exits,
        sl=data.get("sl", 0.0),
        tp1=data.get("tp1", 0.0),
        tp2=data.get("tp2", 0.0),
        tp1_hit=data.get("tp1_hit", False),
        tp2_hit=data.get("tp2_hit", False),
        sl_moved_to_be=data.get("sl_moved_to_be", False),
        hedge_id=data.get("hedge_id"),
        scenario_id=data.get("scenario_id"),
        opened_at=data.get("opened_at", ""),
        closed_at=data.get("closed_at"),
    )


def positions_to_list(positions: list[LivePosition]) -> list[dict[str, Any]]:
    return [position_to_dict(p) for p in positions]


def positions_from_list(data: list[dict[str, Any]]) -> list[LivePosition]:
    return [position_from_dict(d) for d in data]


# ─────────────────────────── EfloudConfig ↔ row dict ───────────────────────────


_CONFIG_ROW_FIELDS = (
    "min_confluence",
    "min_rr",
    "risk_per_trade_pct",
    "daily_loss_limit_pct",
    "weekly_drawdown_limit_pct",
    "max_position_notional_pct",
    "testnet",
)


def efloud_config_to_dict(cfg: EfloudConfig) -> dict[str, Any]:
    """EfloudConfig → ualgo_bot_config row column dict.

    Only the columns that exist in the table are emitted. Other fields
    (timeframes, symbols, recency_bars, daily_filter_strict) live in the
    `extra` JSONB blob — see `efloud_config_extra` for that path.
    """
    return {f: getattr(cfg, f) for f in _CONFIG_ROW_FIELDS}


def efloud_config_extra(cfg: EfloudConfig) -> dict[str, Any]:
    """Return the non-row fields suitable for the bot_config.extra JSONB."""
    return {
        "daily": cfg.daily,
        "htf": cfg.htf,
        "mtf": cfg.mtf,
        "entry": cfg.entry,
        "recency_bars": cfg.recency_bars,
        "daily_filter_strict": cfg.daily_filter_strict,
        "symbols": list(cfg.symbols),
    }


def efloud_config_from_dict(
    row: dict[str, Any], extra: dict[str, Any] | None = None
) -> EfloudConfig:
    """Reverse: row + extra → EfloudConfig. Unknown row keys ignored."""
    extra = extra or {}
    payload = {f: row[f] for f in _CONFIG_ROW_FIELDS if f in row}
    for k in ("daily", "htf", "mtf", "entry", "recency_bars",
              "daily_filter_strict", "symbols"):
        if k in extra:
            payload[k] = extra[k]
    return EfloudConfig(**payload)
