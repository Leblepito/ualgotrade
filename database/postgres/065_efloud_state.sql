-- Migration 065: efloud strategy state + bot runtime config singleton
-- Faz 3 of efloud integration plan. Idempotent — safe to re-run.
--
-- Adapted to Supabase schema (uses public.users, not the legacy app_user
-- referenced by historical migrations 001-064). Tables created:
--   1. bot_runtime_config — singleton runtime config (active strategy +
--      efloud risk knobs). No FK; admin-managed.
--   2. efloud_state — per-user persisted breaker + positions snapshot.
--      FK → public.users(id). RLS enabled per Supabase convention.

-- ── 1. Bot runtime singleton config ────────────────────────────────────────

CREATE TABLE IF NOT EXISTS bot_runtime_config (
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
    CONSTRAINT bot_runtime_config_singleton CHECK (id = 1)
);

-- Seed the singleton row if missing.
INSERT INTO bot_runtime_config (id, strategy)
VALUES (1, 'ew_smc')
ON CONFLICT (id) DO NOTHING;

-- ── 2. efloud per-user runtime state ───────────────────────────────────────

CREATE TABLE IF NOT EXISTS efloud_state (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL,
    -- 5-layer breaker (BreakerState shape from src/services/bot/efloud/safety.py)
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

CREATE INDEX IF NOT EXISTS idx_efloud_state_user
    ON efloud_state (user_id);

-- Conditional FK: only add if a `users` table exists (Supabase-style schema).
-- On a legacy schema using `app_user`, the FK is skipped and user_id stays
-- unconstrained — the admin layer enforces it.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'users'
    ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'efloud_state' AND constraint_name = 'efloud_state_user_id_fkey'
    ) THEN
        EXECUTE 'ALTER TABLE efloud_state '
                'ADD CONSTRAINT efloud_state_user_id_fkey '
                'FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE';
    END IF;
END $$;

-- ── 3. Trigger: keep updated_at fresh ──────────────────────────────────────

CREATE OR REPLACE FUNCTION efloud_touch_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS bot_runtime_config_updated_at_trg ON bot_runtime_config;
CREATE TRIGGER bot_runtime_config_updated_at_trg
    BEFORE UPDATE ON bot_runtime_config
    FOR EACH ROW EXECUTE FUNCTION efloud_touch_updated_at();

DROP TRIGGER IF EXISTS efloud_state_updated_at_trg ON efloud_state;
CREATE TRIGGER efloud_state_updated_at_trg
    BEFORE UPDATE ON efloud_state
    FOR EACH ROW EXECUTE FUNCTION efloud_touch_updated_at();

-- ── 4. RLS — Supabase-only (guarded by auth schema check) ─────────────────
-- bot_runtime_config: server-side only (no anon access). Service role bypasses
-- RLS so the AI engine can read/write via SUPABASE_SERVICE_ROLE_KEY.
-- efloud_state: each user only sees their own row (when accessed with user JWT).
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
        EXECUTE 'ALTER TABLE bot_runtime_config ENABLE ROW LEVEL SECURITY';
        EXECUTE 'ALTER TABLE efloud_state ENABLE ROW LEVEL SECURITY';
        EXECUTE 'DROP POLICY IF EXISTS efloud_state_owner_select ON efloud_state';
        EXECUTE 'CREATE POLICY efloud_state_owner_select ON efloud_state '
                'FOR SELECT USING (user_id = auth.uid())';
    END IF;
END $$;

-- ── 5. Documentation ───────────────────────────────────────────────────────

COMMENT ON TABLE bot_runtime_config IS
    'Singleton runtime config for the active trading strategy. id=1 enforced by CHECK.';
COMMENT ON COLUMN bot_runtime_config.strategy IS
    'Active strategy name: ew_smc | efloud. Matches _STRATEGIES registry in bot/utils.py.';
COMMENT ON TABLE efloud_state IS
    'Per-user persisted efloud runtime state — breaker, positions, scenarios. CLAUDE.md invariant #1: kill-switch DB-persisted, survives restart.';
