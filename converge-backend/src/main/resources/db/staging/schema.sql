CREATE TABLE IF NOT EXISTS rate_limit_buckets (
    bucket_key VARCHAR(512) PRIMARY KEY,
    window_started_ms BIGINT NOT NULL,
    request_count INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_buckets_window_started
    ON rate_limit_buckets (window_started_ms);
