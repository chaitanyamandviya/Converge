CREATE INDEX IF NOT EXISTS idx_rate_limit_buckets_window_started
    ON rate_limit_buckets (window_started_ms);

CREATE INDEX IF NOT EXISTS idx_auth_action_tokens_expires_at
    ON auth_action_tokens (expires_at);

CREATE INDEX IF NOT EXISTS idx_auth_action_tokens_consumed_at
    ON auth_action_tokens (consumed_at);
