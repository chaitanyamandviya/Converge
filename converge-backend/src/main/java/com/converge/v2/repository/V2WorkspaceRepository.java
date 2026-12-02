package com.converge.v2.repository;

import com.converge.v2.entity.V2Workspace;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface V2WorkspaceRepository extends JpaRepository<V2Workspace, UUID> {
    Optional<V2Workspace> findBySlugIgnoreCase(String slug);
    boolean existsBySlugIgnoreCase(String slug);
}
