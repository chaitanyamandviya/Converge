CREATE TABLE IF NOT EXISTS auth_action_tokens (
    id UUID PRIMARY KEY,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    email VARCHAR(254) NOT NULL,
    purpose VARCHAR(32) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    consumed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_auth_action_email_purpose
    ON auth_action_tokens (email, purpose);

ALTER TABLE v2_users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE v2_users ADD COLUMN IF NOT EXISTS pending_partner_invite_hash VARCHAR(64);
ALTER TABLE v2_users ADD COLUMN IF NOT EXISTS pending_account_type VARCHAR(16);
ALTER TABLE v2_users ADD COLUMN IF NOT EXISTS pending_workspace_name VARCHAR(120);
ALTER TABLE v2_users ADD COLUMN IF NOT EXISTS pending_activation_type VARCHAR(16);
ALTER TABLE v2_users ADD COLUMN IF NOT EXISTS pending_activation_token_hash VARCHAR(64);
ALTER TABLE v2_users ADD COLUMN IF NOT EXISTS admin_mfa_secret_enc TEXT;
ALTER TABLE v2_users ADD COLUMN IF NOT EXISTS admin_mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE v2_brand_agency_links ADD COLUMN IF NOT EXISTS invite_expires_at TIMESTAMP WITH TIME ZONE;

UPDATE v2_brand_agency_links
SET invite_expires_at = COALESCE(created_at, CURRENT_TIMESTAMP) + INTERVAL '7 days'
WHERE status = 'PENDING' AND invite_expires_at IS NULL;

CREATE TABLE IF NOT EXISTS rate_limit_buckets (
    bucket_key VARCHAR(512) PRIMARY KEY,
    window_started_ms BIGINT NOT NULL,
    request_count INTEGER NOT NULL
);
