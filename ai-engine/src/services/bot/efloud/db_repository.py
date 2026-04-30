"""Async SQL repository for efloud DB tables (migration 065).

Wraps the two persistence concerns:
  - ualgo_bot_config singleton (active strategy + EfloudConfig knobs)
  - ualgo_efloud_state per-user snapshot (breaker, positions, telemetry)

Uses the project's `db_pool` surface (fetchrow / fetchval / execute).
JSONB columns are bound as JSON strings so any asyncpg version accepts
them — the migration's `JSONB` columns auto-cast text on insert.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Any, Protocol

from .config import EfloudConfig
from .db_state import (
    breaker_state_from_dict,
    breaker_state_to_dict,
    efloud_config_extra,
    efloud_config_from_dict,
    efloud_config_to_dict,
    positions_from_list,
    positions_to_list,
)
from .lifecycle import LivePosition
from .safety import BreakerState

KNOWN_STRATEGIES = ("ew_smc", "efloud")
DEFAULT_STRATEGY = "ew_smc"


class _Pool(Protocol):
    """Subset of src.services.db.db_pool that this module uses."""

    async def fetchrow(self, query: str, *args) -> dict | None: ...
    async def fetchval(self, query: str, *args) -> Any: ...
    async def execute(self, query: str, *args) -> str: ...


# ─────────────────────────── ualgo_bot_config ───────────────────────────


_BOT_CONFIG_COLS = (
    "strategy",
    "min_confluence",
    "min_rr",
    "risk_per_trade_pct",
    "daily_loss_limit_pct",
    "weekly_drawdown_limit_pct",
    "max_position_notional_pct",
    "testnet",
    "extra",
)


async def load_bot_config(pool: _Pool) -> EfloudConfig:
    """Load the singleton row and return it as an EfloudConfig.

    Returns `EfloudConfig()` defaults when the row is missing (e.g.
    fresh database before the migration's seed insert ran).
    """
    row = await pool.fetchrow(
        f"SELECT {', '.join(_BOT_CONFIG_COLS)} "
        f"FROM ualgo_bot_config WHERE id = 1"
    )
    if not row:
        return EfloudConfig()

    extra = row.get("extra") or {}
    if isinstance(extra, str):
        try:
            extra = json.loads(extra)
        except json.JSONDecodeError:
            extra = {}
    row_dict = {k: row[k] for k in _BOT_CONFIG_COLS if k in row and k != "extra"}
    return efloud_config_from_dict(row_dict, extra=extra)


async def save_bot_config(
    pool: _Pool, *, strategy: str, config: EfloudConfig
) -> None:
    """Upsert the singleton row with a new strategy + config snapshot."""
    if strategy not in KNOWN_STRATEGIES:
        raise ValueError(
            f"Unknown strategy: {strategy!r}. Known: {KNOWN_STRATEGIES}"
        )

    cols = efloud_config_to_dict(config)
    extra_json = json.dumps(efloud_config_extra(config))

    sql = """
        INSERT INTO ualgo_bot_config (
            id, strategy, min_confluence, min_rr, risk_per_trade_pct,
            daily_loss_limit_pct, weekly_drawdown_limit_pct,
            max_position_notional_pct, testnet, extra
        )
        VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)
        ON CONFLICT (id) DO UPDATE SET
            strategy = EXCLUDED.strategy,
            min_confluence = EXCLUDED.min_confluence,
            min_rr = EXCLUDED.min_rr,
            risk_per_trade_pct = EXCLUDED.risk_per_trade_pct,
            daily_loss_limit_pct = EXCLUDED.daily_loss_limit_pct,
            weekly_drawdown_limit_pct = EXCLUDED.weekly_drawdown_limit_pct,
            max_position_notional_pct = EXCLUDED.max_position_notional_pct,
            testnet = EXCLUDED.testnet,
            extra = EXCLUDED.extra
    """
    await pool.execute(
        sql,
        strategy,
        cols["min_confluence"],
        cols["min_rr"],
        cols["risk_per_trade_pct"],
        cols["daily_loss_limit_pct"],
        cols["weekly_drawdown_limit_pct"],
        cols["max_position_notional_pct"],
        cols["testnet"],
        extra_json,
    )


async def load_active_strategy(pool: _Pool) -> str:
    """Return the current strategy name, or DEFAULT_STRATEGY when absent."""
    val = await pool.fetchval("SELECT strategy FROM ualgo_bot_config WHERE id = 1")
    if not val:
        return DEFAULT_STRATEGY
    return str(val)


async def set_active_strategy(pool: _Pool, strategy: str) -> None:
    """Update only the strategy column on the singleton row."""
    if strategy not in KNOWN_STRATEGIES:
        raise ValueError(
            f"Unknown strategy: {strategy!r}. Known: {KNOWN_STRATEGIES}"
        )
    await pool.execute(
        """
        INSERT INTO ualgo_bot_config (id, strategy)
        VALUES (1, $1)
        ON CONFLICT (id) DO UPDATE SET strategy = EXCLUDED.strategy
        """,
        strategy,
    )


# ─────────────────────────── ualgo_efloud_state ───────────────────────────


@dataclass
class EfloudStateSnapshot:
    """In-process projection of a ualgo_efloud_state row."""

    breaker_state: BreakerState = field(default_factory=BreakerState)
    positions: list[LivePosition] = field(default_factory=list)
    scenarios: dict[str, Any] = field(default_factory=dict)
    trades_today: list[dict[str, Any]] = field(default_factory=list)
    telemetry: dict[str, Any] = field(default_factory=dict)


def _maybe_load_json(val: Any, default: Any) -> Any:
    if val is None:
        return default
    if isinstance(val, str):
        try:
            return json.loads(val)
        except json.JSONDecodeError:
            return default
    return val


async def load_efloud_state(pool: _Pool, *, user_id: str) -> EfloudStateSnapshot:
    """Load the per-user snapshot. Missing row → empty defaults."""
    row = await pool.fetchrow(
        """
        SELECT breaker_state, positions, scenarios, trades_today, telemetry
        FROM ualgo_efloud_state WHERE user_id = $1
        """,
        user_id,
    )
    if not row:
        return EfloudStateSnapshot()

    breaker = _maybe_load_json(row.get("breaker_state"), {})
    positions = _maybe_load_json(row.get("positions"), [])
    scenarios = _maybe_load_json(row.get("scenarios"), {})
    trades_today = _maybe_load_json(row.get("trades_today"), [])
    telemetry = _maybe_load_json(row.get("telemetry"), {})

    return EfloudStateSnapshot(
        breaker_state=breaker_state_from_dict(breaker) if breaker else BreakerState(),
        positions=positions_from_list(positions) if positions else [],
        scenarios=scenarios or {},
        trades_today=trades_today or [],
        telemetry=telemetry or {},
    )


async def save_efloud_state(
    pool: _Pool, *, user_id: str, snapshot: EfloudStateSnapshot
) -> None:
    """Upsert the per-user snapshot. JSONB columns serialized via json.dumps."""
    breaker_json = json.dumps(breaker_state_to_dict(snapshot.breaker_state))
    positions_json = json.dumps(positions_to_list(snapshot.positions))
    scenarios_json = json.dumps(snapshot.scenarios)
    trades_json = json.dumps(snapshot.trades_today)
    telemetry_json = json.dumps(snapshot.telemetry)

    sql = """
        INSERT INTO ualgo_efloud_state (
            user_id, breaker_state, positions, scenarios, trades_today, telemetry
        )
        VALUES ($1, $2::jsonb, $3::jsonb, $4::jsonb, $5::jsonb, $6::jsonb)
        ON CONFLICT (user_id) DO UPDATE SET
            breaker_state = EXCLUDED.breaker_state,
            positions = EXCLUDED.positions,
            scenarios = EXCLUDED.scenarios,
            trades_today = EXCLUDED.trades_today,
            telemetry = EXCLUDED.telemetry
    """
    await pool.execute(
        sql, user_id,
        breaker_json, positions_json, scenarios_json,
        trades_json, telemetry_json,
    )
