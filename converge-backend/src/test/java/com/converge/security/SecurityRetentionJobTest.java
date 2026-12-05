package com.converge.security;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.core.JdbcTemplate;

import java.sql.Connection;
import java.sql.Statement;
import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;

class SecurityRetentionJobTest {
    @Test
    void prunesExpiredRateLimitsAndConsumedOrExpiredActionTokens() throws Exception {
        DriverManagerDataSource dataSource = new DriverManagerDataSource(
                "jdbc:h2:mem:security_retention_test;MODE=PostgreSQL;DB_CLOSE_DELAY=-1", "sa", "");
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        try (Connection connection = dataSource.getConnection(); Statement statement = connection.createStatement()) {
            statement.execute("CREATE TABLE rate_limit_buckets (bucket_key VARCHAR(512) PRIMARY KEY, window_started_ms BIGINT NOT NULL, request_count INTEGER NOT NULL)");
            statement.execute("CREATE TABLE auth_action_tokens (id UUID PRIMARY KEY, token_hash VARCHAR(64) NOT NULL, email VARCHAR(254) NOT NULL, purpose VARCHAR(32) NOT NULL, expires_at TIMESTAMP WITH TIME ZONE NOT NULL, consumed_at TIMESTAMP WITH TIME ZONE, created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP)");
        }

        Instant now = Instant.now();
        long oldWindow = now.minusSeconds(3 * 86_400L).toEpochMilli();
        long freshWindow = now.toEpochMilli();
        jdbc.update("INSERT INTO rate_limit_buckets (bucket_key, window_started_ms, request_count) VALUES (?, ?, ?)", "old", oldWindow, 1);
        jdbc.update("INSERT INTO rate_limit_buckets (bucket_key, window_started_ms, request_count) VALUES (?, ?, ?)", "fresh", freshWindow, 1);
        insertToken(jdbc, now.minusSeconds(3 * 86_400L), null);
        insertToken(jdbc, now.plusSeconds(3 * 86_400L), now.minusSeconds(3 * 86_400L));
        insertToken(jdbc, now.plusSeconds(3 * 86_400L), null);

        new SecurityRetentionJob(jdbc).cleanupExpiredSecurityRecords();

        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM rate_limit_buckets", Integer.class));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM auth_action_tokens", Integer.class));
    }

    private static void insertToken(JdbcTemplate jdbc, Instant expiresAt, Instant consumedAt) {
        jdbc.update("INSERT INTO auth_action_tokens (id, token_hash, email, purpose, expires_at, consumed_at) VALUES (?, ?, ?, ?, ?, ?)",
                UUID.randomUUID(), UUID.randomUUID().toString().replace("-", ""), "user@example.test", "PASSWORD_RESET",
                java.sql.Timestamp.from(expiresAt), consumedAt == null ? null : java.sql.Timestamp.from(consumedAt));
    }
}
