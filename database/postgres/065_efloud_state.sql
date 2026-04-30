-- Migration 065: efloud strategy state + bot-level config singleton
-- Faz 3 of efloud integration plan. Idempotent — safe to re-run.
--
-- Adds:
--   1. ualgo_bot_config — singleton runtime config (active strategy + efloud risk knobs)
--   2. ualgo_efloud_state — per-user persisted breaker state + positions snapshot
--
-- Naming: prefixed with `ualgo_` to match this project's table convention
-- (ualgo_kill_switch_state, ualgo_signal, etc.). The plan referenced
-- bare `bot_config` / `efloud_state`, but no such tables exist in the
-- 64-migration history, so we create them under the project namespace.

-- ── 1. Bot-level singleton config ──────────────────────────────────────────

CREATE TABLE IF NOT EXISTS ualgo_bot_config (
    id INT PRIMARY KEY DEFAULT 1,
    strategy VARCHAR(32) NOT NULL DEFAULT 'ew_smc',
    -- efloud risk knobs (mirror EfloudConfig fields)
    min_confluence INT NOT NULL DEFAULT 55,
    min_rr DOUBLE PRECISION NOT NULL DEFAULT 1.8,
    risk_per_trade_pct DOUBLE PRECISION NOT NULL DEFAULT 0.75,
    daily_loss_limit_pct DOUBLE PRECISION NOT NULL DEFAULT 3.0,
    weekly_drawdown_limit_pct DOUBLE PRECISION NOT NULL DEFAULT 8.0,
    max_position_notional_pct DOUBLE PRECISION NOT NULL DEFAULT 3.0,
    testnet BOOLEAN NOT NULL DEFAULT TRUE,
    extra JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Singleton guard — only one row allowed (id MUST be 1)
    CONSTRAINT ualgo_bot_config_singleton CHECK (id = 1)
);

-- Seed the singleton row if missing.
INSERT INTO ualgo_bot_config (id, strategy)
VALUES (1, 'ew_smc')
ON CONFLICT (id) DO NOTHING;

-- ── 2. efloud per-user runtime state ───────────────────────────────────────

CREATE TABLE IF NOT EXISTS ualgo_efloud_state (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    -- 5-layer breaker (CircuitBreaker.BreakerState shape)
    breaker_state JSONB NOT NULL DEFAULT '{}'::jsonb,
    -- LivePosition list (PositionLifecycle.positions)
    positions JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Active scenarios / hedge linking metadata
    scenarios JSONB NOT NULL DEFAULT '{}'::jsonb,
    -- Trades-today rolling window (for daily loss layer)
    trades_today JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Last scan / cycle telemetry (cycle_count, last_signal_at, etc.)
    telemetry JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id)
);

CREATE INDEX IF NOT EXISTS idx_ualgo_efloud_state_user
    ON ualgo_efloud_state (user_id);

-- ── 3. Trigger: keep updated_at fresh ──────────────────────────────────────

CREATE OR REPLACE FUNCTION ualgo_efloud_touch_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS ualgo_bot_config_updated_at_trg ON ualgo_bot_config;
CREATE TRIGGER ualgo_bot_config_updated_at_trg
    BEFORE UPDATE ON ualgo_bot_config
    FOR EACH ROW EXECUTE FUNCTION ualgo_efloud_touch_updated_at();

DROP TRIGGER IF EXISTS ualgo_efloud_state_updated_at_trg ON ualgo_efloud_state;
CREATE TRIGGER ualgo_efloud_state_updated_at_trg
    BEFORE UPDATE ON ualgo_efloud_state
    FOR EACH ROW EXECUTE FUNCTION ualgo_efloud_touch_updated_at();

-- ── 4. Documentation ───────────────────────────────────────────────────────

COMMENT ON TABLE ualgo_bot_config IS
    'Singleton runtime config for the active trading strategy. id=1 enforced by CHECK.';
COMMENT ON COLUMN ualgo_bot_config.strategy IS
    'Active strategy name: ew_smc | efloud. Matches _STRATEGIES registry in bot/utils.py.';
COMMENT ON TABLE ualgo_efloud_state IS
    'Per-user persisted efloud runtime state — breaker, positions, scenarios. CLAUDE.md invariant #1: kill-switch DB-persisted, survives restart.';
