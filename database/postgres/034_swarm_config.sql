-- 034: Hot-reload swarm configuration
CREATE TABLE IF NOT EXISTS ualgo_swarm_config (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    updated_by TEXT DEFAULT 'system',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
INSERT INTO ualgo_swarm_config (key, value) VALUES
    ('min_consensus_confidence', '0.45'),
    ('pipeline_mode', '"legacy"'),
    ('agent_weights', '{"alpha_scout": 0.25, "technical_analyst": 0.40, "risk_sentinel": 0.35}')
ON CONFLICT (key) DO NOTHING;
