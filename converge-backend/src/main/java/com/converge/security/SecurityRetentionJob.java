package com.converge.security;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.sql.Timestamp;

/** Removes expired one-time tokens and stale rate-limit buckets without retaining identifiers indefinitely. */
@Component
public class SecurityRetentionJob {
    private final JdbcTemplate jdbc;

    public SecurityRetentionJob(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Scheduled(cron = "0 23 3 * * *", zone = "UTC")
    @Transactional
    public void cleanupExpiredSecurityRecords() {
        Instant cutoff = Instant.now().minus(1, ChronoUnit.DAYS);
        jdbc.update("DELETE FROM rate_limit_buckets WHERE window_started_ms < ?", cutoff.toEpochMilli());
        jdbc.update("DELETE FROM auth_action_tokens WHERE expires_at < ? OR consumed_at < ?",
                Timestamp.from(cutoff), Timestamp.from(cutoff));
    }
}
