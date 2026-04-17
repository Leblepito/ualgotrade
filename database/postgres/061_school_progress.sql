-- 061: School progress tracking + certificate persistence
-- Moves XP, quiz completion, lesson progress, and certificates from localStorage to DB

-- Module progress per user
CREATE TABLE IF NOT EXISTS school_progress (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    module_id       VARCHAR(64) NOT NULL,
    module_name     VARCHAR(128) NOT NULL,
    lessons_completed INT NOT NULL DEFAULT 0,
    total_lessons     INT NOT NULL DEFAULT 0,
    quiz_score      INT NOT NULL DEFAULT 0,       -- percentage 0-100
    quiz_total      INT NOT NULL DEFAULT 0,       -- total questions
    certificate_earned BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, module_id)
);

CREATE INDEX IF NOT EXISTS idx_school_progress_user ON school_progress(user_id);

-- XP events log
CREATE TABLE IF NOT EXISTS school_xp_events (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_type      VARCHAR(32) NOT NULL,         -- lesson, quiz, daily_login, streak_bonus
    amount          INT NOT NULL,
    description     VARCHAR(256) NOT NULL DEFAULT '',
    module_id       VARCHAR(64),                  -- nullable — daily_login has no module
    idempotency_key VARCHAR(128),                 -- prevents duplicate XP grants
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_school_xp_user ON school_xp_events(user_id);
CREATE INDEX IF NOT EXISTS idx_school_xp_created ON school_xp_events(created_at);

-- Gamification stats per user (server-side source of truth)
CREATE TABLE IF NOT EXISTS school_player_stats (
    user_id         UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    total_xp        INT NOT NULL DEFAULT 0,
    level           VARCHAR(32) NOT NULL DEFAULT 'Student',
    current_streak  INT NOT NULL DEFAULT 0,
    longest_streak  INT NOT NULL DEFAULT 0,
    last_login_date DATE,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Certificates (server-issued, verifiable)
CREATE TABLE IF NOT EXISTS school_certificates (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    module_id       VARCHAR(64) NOT NULL,
    module_name     VARCHAR(128) NOT NULL,
    student_name    VARCHAR(128) NOT NULL,
    score           INT NOT NULL,                 -- quiz percentage
    level           VARCHAR(32) NOT NULL DEFAULT 'intermediate',
    earned_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, module_id)
);

CREATE INDEX IF NOT EXISTS idx_school_certs_user ON school_certificates(user_id);
