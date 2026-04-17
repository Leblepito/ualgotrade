-- Referral system: invite friends, earn u2coin (sanal para / virtual currency)

CREATE TABLE IF NOT EXISTS referral_codes (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    bonus_u2coin INT NOT NULL DEFAULT 500,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_referral_code UNIQUE (code),
    CONSTRAINT uq_referral_user UNIQUE (user_id)
);

CREATE TABLE IF NOT EXISTS referral_claims (
    id BIGSERIAL PRIMARY KEY,
    referrer_id UUID NOT NULL REFERENCES app_user(id),
    referred_id UUID NOT NULL REFERENCES app_user(id),
    code TEXT NOT NULL,
    referrer_bonus INT NOT NULL DEFAULT 500,
    referred_bonus INT NOT NULL DEFAULT 200,
    claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_referral_referred UNIQUE (referred_id)
);

CREATE INDEX IF NOT EXISTS idx_referral_codes_user ON referral_codes(user_id);
CREATE INDEX IF NOT EXISTS idx_referral_claims_referrer ON referral_claims(referrer_id);
