package com.converge.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.time.LocalDate;
import java.time.ZoneOffset;

/** Shared PostgreSQL fixed-window limiter; local/test databases use a bounded in-process fallback. */
@Service
public class SharedRateLimitService {
    private final JdbcTemplate jdbc;
    private final boolean postgres;
    private final TransactionTemplate transactions;
    private final Map<String, Counter> localCounters = new ConcurrentHashMap<>();
    private long calls;

    public SharedRateLimitService(JdbcTemplate jdbc,
                                  @Value("${spring.datasource.url:}") String datasourceUrl) {
        this(jdbc, datasourceUrl, null);
    }

    @Autowired
    public SharedRateLimitService(JdbcTemplate jdbc,
                                  @Value("${spring.datasource.url:}") String datasourceUrl,
                                  PlatformTransactionManager transactionManager) {
        this.jdbc = jdbc;
        this.postgres = datasourceUrl != null && datasourceUrl.toLowerCase().contains("postgresql:");
        this.transactions = transactionManager != null ? new TransactionTemplate(transactionManager) : null;
    }

    public boolean allow(String key, int limit, long windowMs) {
        long now = System.currentTimeMillis();
        if (postgres) {
            Integer count = jdbc.queryForObject("""
                    INSERT INTO rate_limit_buckets (bucket_key, window_started_ms, request_count)
                    VALUES (?, ?, 1)
                    ON CONFLICT (bucket_key) DO UPDATE SET
                      request_count = CASE WHEN rate_limit_buckets.window_started_ms <= ? THEN 1 ELSE rate_limit_buckets.request_count + 1 END,
                      window_started_ms = CASE WHEN rate_limit_buckets.window_started_ms <= ? THEN EXCLUDED.window_started_ms ELSE rate_limit_buckets.window_started_ms END
                    RETURNING request_count
                    """, Integer.class, key, now, now - windowMs, now - windowMs);
            if ((++calls % 2048) == 0) jdbc.update("DELETE FROM rate_limit_buckets WHERE window_started_ms < ?", now - 86_400_000L);
            return count != null && count <= limit;
        }

        if (localCounters.size() > 10_000) {
            localCounters.entrySet().removeIf(entry -> now - entry.getValue().startedAt >= windowMs);
        }
        if (!localCounters.containsKey(key) && localCounters.size() >= 10_000) return false;
        Counter counter = localCounters.compute(key, (ignored, current) ->
                current == null || now - current.startedAt >= windowMs ? new Counter(now) : current);
        return counter.count.incrementAndGet() <= limit;
    }

    /** Atomically reserves provider units against both an app-wide and workspace/day cap. */
    public boolean reserveProviderDaily(String workspaceId, String provider, int units,
                                        int globalBudget, int workspaceBudget) {
        if (units <= 0 || globalBudget <= 0 || workspaceBudget <= 0) return false;
        LocalDate date = LocalDate.now(ZoneOffset.UTC);
        long dayStart = date.atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli();
        String suffix = "|" + date;
        String globalKey = "provider|" + provider + suffix;
        String workspaceKey = "provider|" + provider + "|workspace|" + workspaceId + suffix;
        if (postgres) {
            if (transactions == null) throw new IllegalStateException("Daily provider budget transaction manager is unavailable.");
            try {
                return Boolean.TRUE.equals(transactions.execute(status -> {
                    if (!consumePostgresDaily(globalKey, dayStart, units, globalBudget)
                            || !consumePostgresDaily(workspaceKey, dayStart, units, workspaceBudget)) {
                        throw new DailyBudgetExceeded();
                    }
                    return true;
                }));
            } catch (DailyBudgetExceeded denied) {
                return false;
            }
        }
        synchronized (this) {
            Counter global = dailyCounter(globalKey, dayStart);
            Counter workspace = dailyCounter(workspaceKey, dayStart);
            if (global.count.get() + units > globalBudget || workspace.count.get() + units > workspaceBudget) return false;
            global.count.addAndGet(units);
            workspace.count.addAndGet(units);
            return true;
        }
    }

    private boolean consumePostgresDaily(String key, long dayStart, int units, int budget) {
        List<Integer> updated = jdbc.query("""
                INSERT INTO rate_limit_buckets (bucket_key, window_started_ms, request_count)
                VALUES (?, ?, ?)
                ON CONFLICT (bucket_key) DO UPDATE SET
                  request_count = rate_limit_buckets.request_count + EXCLUDED.request_count
                WHERE rate_limit_buckets.request_count + EXCLUDED.request_count <= ?
                RETURNING request_count
                """, (rs, rowNum) -> rs.getInt(1), key, dayStart, units, budget);
        return !updated.isEmpty();
    }

    private Counter dailyCounter(String key, long dayStart) {
        if (localCounters.size() > 10_000) {
            localCounters.entrySet().removeIf(entry -> entry.getValue().startedAt < dayStart - 86_400_000L);
        }
        if (!localCounters.containsKey(key) && localCounters.size() >= 10_000) {
            throw new IllegalStateException("Local daily budget store is full.");
        }
        return localCounters.compute(key, (ignored, current) ->
                current == null || current.startedAt != dayStart ? new Counter(dayStart) : current);
    }

    private static final class DailyBudgetExceeded extends RuntimeException {}

    private static final class Counter {
        private final long startedAt;
        private final AtomicInteger count = new AtomicInteger();
        private Counter(long startedAt) { this.startedAt = startedAt; }
    }
}
