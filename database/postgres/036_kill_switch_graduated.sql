-- 036: Graduated kill switch levels
ALTER TABLE ualgo_kill_switch_state ADD COLUMN IF NOT EXISTS level TEXT DEFAULT 'green';
UPDATE ualgo_kill_switch_state SET level = CASE WHEN active THEN 'red' ELSE 'green' END WHERE level IS NULL;
