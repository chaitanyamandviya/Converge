package com.converge.v2.repository;

import com.converge.v2.entity.V2Deliverable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface V2DeliverableRepository extends JpaRepository<V2Deliverable, UUID> {
    List<V2Deliverable> findByWorkspaceIdOrderByCreatedAtDesc(UUID workspaceId);
    List<V2Deliverable> findByWorkspaceIdAndOwningCategoryIdInOrderByCreatedAtDesc(UUID workspaceId, Collection<UUID> categoryIds);
    List<V2Deliverable> findByCampaignIdOrderByCreatedAtDesc(UUID campaignId);
    List<V2Deliverable> findByCampaignIdInOrderByCreatedAtDesc(Collection<UUID> campaignIds);
    List<V2Deliverable> findByCreatorIdOrderByCreatedAtDesc(UUID creatorId);
    List<V2Deliverable> findByCreatorIdInOrderByCreatedAtDesc(Collection<UUID> creatorIds);
    List<V2Deliverable> findByNextSyncAtBefore(Instant cutoff);
    long countByWorkspaceIdAndOwningCategoryId(UUID workspaceId, UUID categoryId);
}
