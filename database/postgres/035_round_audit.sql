-- 035: Round pipeline audit trail
CREATE TABLE IF NOT EXISTS ualgo_round_audit (
    id BIGSERIAL PRIMARY KEY,
    signal_id BIGINT,
    round_number INT NOT NULL,
    agent_name TEXT NOT NULL,
    input_context JSONB,
    output_result JSONB,
    duration_ms INT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_round_audit_signal ON ualgo_round_audit(signal_id, round_number);
