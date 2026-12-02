package com.converge.v2.repository;

import com.converge.v2.entity.V2Campaign;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface V2CampaignRepository extends JpaRepository<V2Campaign, UUID> {
    List<V2Campaign> findByWorkspaceIdOrderByCreatedAtDesc(UUID workspaceId);
    List<V2Campaign> findByWorkspaceIdAndOwningCategoryIdInOrderByCreatedAtDesc(UUID workspaceId, Collection<UUID> categoryIds);
    List<V2Campaign> findByIdIn(Collection<UUID> ids);
    long countByWorkspaceIdAndOwningCategoryId(UUID workspaceId, UUID categoryId);
}
