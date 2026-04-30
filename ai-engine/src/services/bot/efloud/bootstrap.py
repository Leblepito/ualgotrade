"""Self-healing schema bootstrap for the efloud tables.

The .NET backend's MigrationRunner records a SQL file as "applied" in
`schema_migrations` even when it crashed mid-transaction. That means a
broken first run of `065_efloud_state.sql` permanently blocks the next
attempt — the runner skips it because it's recorded as applied.

This module runs at ai-engine startup and re-asserts the two efloud
tables exist with the expected shape. Each statement is idempotent
(`CREATE TABLE IF NOT EXISTS`, `INSERT … ON CONFLICT DO NOTHING`), so
running it on a healthy DB is a no-op.

Keeps things narrow: only the two tables this codebase actually reads
from. RLS / FK / triggers are NOT recreated here — those are nice-to-have
admin policies, not load-bearing for the bot loop. Run the official
SQL migration via psql for the full setup when needed.
"""

from __future__ import annotations

import logging
from typing import Protocol

log = logging.getLogger(__name__)

_BOT_RUNTIME_CONFIG_DDL = """
CREATE TABLE IF NOT EXISTS bot_runtime_config (
    id INT PRIMARY KEY DEFAULT 1,
    strategy VARCHAR(32) NOT NULL DEFAULT 'ew_smc',
    min_confluence INT NOT NULL DEFAULT 55,
    min_rr DOUBLE PRECISION NOT NULL DEFAULT 1.8,
    risk_per_trade_pct DOUBLE PRECISION NOT NULL DEFAULT 0.75,
    daily_loss_limit_pct DOUBLE PRECISION NOT NULL DEFAULT 3.0,
    weekly_drawdown_limit_pct DOUBLE PRECISION NOT NULL DEFAULT 8.0,
    max_position_notional_pct DOUBLE PRECISION NOT NULL DEFAULT 3.0,
    testnet BOOLEAN NOT NULL DEFAULT TRUE,
    extra JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT bot_runtime_config_singleton CHECK (id = 1)
)
"""

_BOT_RUNTIME_CONFIG_SEED = """
INSERT INTO bot_runtime_config (id, strategy)
VALUES (1, 'ew_smc')
ON CONFLICT (id) DO NOTHING
"""

_EFLOUD_STATE_DDL = """
CREATE TABLE IF NOT EXISTS efloud_state (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL,
    breaker_state JSONB NOT NULL DEFAULT '{}'::jsonb,
    positions JSONB NOT NULL DEFAULT '[]'::jsonb,
    scenarios JSONB NOT NULL DEFAULT '{}'::jsonb,
    trades_today JSONB NOT NULL DEFAULT '[]'::jsonb,
    telemetry JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id)
)
"""

_EFLOUD_STATE_INDEX = """
CREATE INDEX IF NOT EXISTS idx_efloud_state_user
    ON efloud_state (user_id)
"""


class _Pool(Protocol):
    async def execute(self, query: str, *args) -> str: ...


async def ensure_efloud_tables(pool: _Pool) -> None:
    """Idempotently ensure bot_runtime_config + efloud_state exist.

    Each statement runs separately so a failure on one doesn't block the
    others. Errors are logged but never raised — the caller's startup
    must not fail just because schema bootstrap couldn't run (e.g. read-
    only DB during disaster recovery).
    """
    statements = (
        ("bot_runtime_config table", _BOT_RUNTIME_CONFIG_DDL),
        ("bot_runtime_config seed", _BOT_RUNTIME_CONFIG_SEED),
        ("efloud_state table", _EFLOUD_STATE_DDL),
        ("efloud_state index", _EFLOUD_STATE_INDEX),
    )
    for label, sql in statements:
        try:
            await pool.execute(sql)
            log.debug("efloud bootstrap: %s ok", label)
        except Exception as exc:
            log.warning("efloud bootstrap: %s failed: %s", label, exc)
