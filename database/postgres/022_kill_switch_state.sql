-- Kill switch state persistence — survives AI engine restarts
-- Each row is an audit record; latest row = current state

CREATE TABLE IF NOT EXISTS ualgo_kill_switch_state (
    id SERIAL PRIMARY KEY,
    active BOOLEAN NOT NULL DEFAULT false,
    activated_at TIMESTAMPTZ,
    deactivated_at TIMESTAMPTZ,
    reason TEXT,
    activated_by TEXT DEFAULT 'system',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert initial inactive state if table is empty
INSERT INTO ualgo_kill_switch_state (active, reason, activated_by)
SELECT false, 'initial state', 'system'
WHERE NOT EXISTS (SELECT 1 FROM ualgo_kill_switch_state);
