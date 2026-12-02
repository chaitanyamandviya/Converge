package com.converge.v2.repository;

import com.converge.v2.entity.V2Category;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface V2CategoryRepository extends JpaRepository<V2Category, UUID> {
    List<V2Category> findByWorkspaceIdOrderByNameAsc(UUID workspaceId);
    List<V2Category> findByWorkspaceIdAndStatusOrderByNameAsc(UUID workspaceId, String status);
    List<V2Category> findByIdIn(Collection<UUID> ids);
    Optional<V2Category> findByWorkspaceIdAndSlugIgnoreCase(UUID workspaceId, String slug);
    List<V2Category> findByParentCategoryId(UUID parentCategoryId);
}
