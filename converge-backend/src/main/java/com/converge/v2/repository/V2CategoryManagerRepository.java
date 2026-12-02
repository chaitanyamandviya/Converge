package com.converge.v2.repository;

import com.converge.v2.entity.V2CategoryManager;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface V2CategoryManagerRepository extends JpaRepository<V2CategoryManager, UUID> {
    List<V2CategoryManager> findByWorkspaceId(UUID workspaceId);
    List<V2CategoryManager> findByCategoryId(UUID categoryId);
    List<V2CategoryManager> findByMemberId(UUID memberId);
    Optional<V2CategoryManager> findByCategoryIdAndMemberId(UUID categoryId, UUID memberId);
    void deleteByCategoryIdAndMemberId(UUID categoryId, UUID memberId);
    void deleteByCategoryId(UUID categoryId);
}
