-- 013: Age-grouped education system
-- Adds age group profiles, education progress tracking, and learning paths

-- Age group enum
DO $$ BEGIN
  CREATE TYPE age_group AS ENUM ('kids', 'teens', 'adults');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- User age group profile
CREATE TABLE IF NOT EXISTS user_education_profile (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  age_group   age_group NOT NULL DEFAULT 'adults',
  display_name TEXT,
  avatar_emoji TEXT DEFAULT '🦉',
  xp_total    INTEGER NOT NULL DEFAULT 0,
  level       INTEGER NOT NULL DEFAULT 1,
  streak_days INTEGER NOT NULL DEFAULT 0,
  last_active DATE,
  preferred_language TEXT DEFAULT 'en',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id)
);

-- Learning modules (curriculum)
CREATE TABLE IF NOT EXISTS education_module (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug          TEXT NOT NULL UNIQUE,
  title         TEXT NOT NULL,
  description   TEXT,
  age_group     age_group NOT NULL,
  category      TEXT NOT NULL,  -- 'smc', 'elliott', 'basics', 'risk_management'
  difficulty    TEXT NOT NULL DEFAULT 'beginner',  -- beginner, intermediate, advanced
  order_index   INTEGER NOT NULL DEFAULT 0,
  icon_emoji    TEXT DEFAULT '📚',
  required_plan TEXT DEFAULT 'free',  -- free, pro, premium
  xp_reward     INTEGER NOT NULL DEFAULT 100,
  estimated_minutes INTEGER DEFAULT 30,
  is_published  BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Lessons within modules
CREATE TABLE IF NOT EXISTS education_lesson (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id     UUID NOT NULL REFERENCES education_module(id) ON DELETE CASCADE,
  slug          TEXT NOT NULL,
  title         TEXT NOT NULL,
  content_json  JSONB NOT NULL DEFAULT '{}',  -- {en: "...", tr: "...", my: "..."}
  order_index   INTEGER NOT NULL DEFAULT 0,
  duration_minutes INTEGER DEFAULT 10,
  has_quiz      BOOLEAN NOT NULL DEFAULT false,
  has_interactive BOOLEAN NOT NULL DEFAULT false,
  xp_reward     INTEGER NOT NULL DEFAULT 20,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(module_id, slug)
);

-- Quiz questions for lessons
CREATE TABLE IF NOT EXISTS education_quiz (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id     UUID NOT NULL REFERENCES education_lesson(id) ON DELETE CASCADE,
  question_json JSONB NOT NULL,  -- {en: "What is...?", tr: "Nedir...?"}
  options_json  JSONB NOT NULL,  -- {en: ["A", "B", "C", "D"], tr: [...]}
  correct_index INTEGER NOT NULL,
  explanation_json JSONB,        -- {en: "Because...", tr: "Çünkü..."}
  order_index   INTEGER NOT NULL DEFAULT 0,
  xp_reward     INTEGER NOT NULL DEFAULT 10
);

-- User lesson progress
CREATE TABLE IF NOT EXISTS user_lesson_progress (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  lesson_id     UUID NOT NULL REFERENCES education_lesson(id) ON DELETE CASCADE,
  status        TEXT NOT NULL DEFAULT 'not_started',  -- not_started, in_progress, completed
  quiz_score    INTEGER,
  quiz_attempts INTEGER NOT NULL DEFAULT 0,
  xp_earned     INTEGER NOT NULL DEFAULT 0,
  completed_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, lesson_id)
);

-- Game scores (server-side, replaces localStorage)
CREATE TABLE IF NOT EXISTS user_game_score (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  game_id       TEXT NOT NULL,  -- candle_quiz, entry_sniper, order_block_hunt, wave_counter, risk_roulette
  score         INTEGER NOT NULL DEFAULT 0,
  max_streak    INTEGER NOT NULL DEFAULT 0,
  rounds_today  INTEGER NOT NULL DEFAULT 0,
  last_played   DATE,
  total_plays   INTEGER NOT NULL DEFAULT 0,
  xp_earned     INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, game_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_edu_profile_user ON user_education_profile(user_id);
CREATE INDEX IF NOT EXISTS idx_edu_module_age ON education_module(age_group, category);
CREATE INDEX IF NOT EXISTS idx_edu_lesson_module ON education_lesson(module_id, order_index);
CREATE INDEX IF NOT EXISTS idx_user_lesson_progress ON user_lesson_progress(user_id, lesson_id);
CREATE INDEX IF NOT EXISTS idx_user_game_score ON user_game_score(user_id, game_id);

-- Trigger for updated_at
CREATE OR REPLACE FUNCTION update_education_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_edu_profile_updated ON user_education_profile;
CREATE TRIGGER trg_edu_profile_updated
  BEFORE UPDATE ON user_education_profile
  FOR EACH ROW EXECUTE FUNCTION update_education_timestamp();

DROP TRIGGER IF EXISTS trg_lesson_progress_updated ON user_lesson_progress;
CREATE TRIGGER trg_lesson_progress_updated
  BEFORE UPDATE ON user_lesson_progress
  FOR EACH ROW EXECUTE FUNCTION update_education_timestamp();

DROP TRIGGER IF EXISTS trg_game_score_updated ON user_game_score;
CREATE TRIGGER trg_game_score_updated
  BEFORE UPDATE ON user_game_score
  FOR EACH ROW EXECUTE FUNCTION update_education_timestamp();
