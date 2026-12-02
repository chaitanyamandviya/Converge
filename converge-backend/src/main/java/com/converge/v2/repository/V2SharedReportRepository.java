package com.converge.v2.repository;

import com.converge.v2.entity.V2SharedReport;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface V2SharedReportRepository extends JpaRepository<V2SharedReport, UUID> {
    Optional<V2SharedReport> findByPublicToken(String publicToken);
    List<V2SharedReport> findByWorkspaceIdOrderByCreatedAtDesc(UUID workspaceId);
    List<V2SharedReport> findByWorkspaceIdAndOwningCategoryIdInOrderByCreatedAtDesc(UUID workspaceId, List<UUID> categoryIds);
}
