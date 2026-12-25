package com.converge.v2.repository;

import com.converge.v2.entity.V2SyncJob;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.util.List;
import java.util.Collection;
import java.util.UUID;

public interface V2SyncJobRepository extends JpaRepository<V2SyncJob, UUID> {

    @Query(value = """
            SELECT * FROM v3_sync_jobs
            WHERE provider = :provider
              AND status IN ('PENDING', 'RETRY_WAIT')
              AND priority >= :minPriority
              AND next_run_at <= :now
            ORDER BY priority DESC, next_run_at ASC
            LIMIT :limit
            FOR UPDATE SKIP LOCKED
            """, nativeQuery = true)
    List<V2SyncJob> claimBatchSkipLocked(
            @Param("provider") String provider,
            @Param("now") Instant now,
            @Param("minPriority") int minPriority,
            @Param("limit") int limit);

    List<V2SyncJob> findTop50ByProviderAndStatusInAndNextRunAtLessThanEqualOrderByPriorityDescNextRunAtAsc(
            String provider, List<String> statuses, Instant now);

    long countByWorkspaceIdAndStatusIn(UUID workspaceId, List<String> statuses);

    boolean existsByTargetIdAndJobTypeAndStatusIn(UUID targetId, String jobType, List<String> statuses);
    List<V2SyncJob> findByTargetIdAndJobType(UUID targetId, String jobType);
    void deleteByTargetIdAndJobType(UUID targetId, String jobType);
    void deleteByTargetIdInAndJobType(Collection<UUID> targetIds, String jobType);
}
