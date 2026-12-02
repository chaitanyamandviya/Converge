package com.converge.v2.repository;

import com.converge.v2.entity.V2Creator;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface V2CreatorRepository extends JpaRepository<V2Creator, UUID> {
    List<V2Creator> findByWorkspaceIdOrderByCreatedAtDesc(UUID workspaceId);
    List<V2Creator> findByWorkspaceIdAndOwningCategoryIdInOrderByCreatedAtDesc(UUID workspaceId, Collection<UUID> categoryIds);
    List<V2Creator> findByIdIn(Collection<UUID> ids);
    long countByWorkspaceIdAndOwningCategoryId(UUID workspaceId, UUID categoryId);
}
