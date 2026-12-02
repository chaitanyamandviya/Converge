package com.converge.v2.repository;

import com.converge.v2.entity.V2WorkspaceMember;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface V2WorkspaceMemberRepository extends JpaRepository<V2WorkspaceMember, UUID> {
    Optional<V2WorkspaceMember> findByUserId(UUID userId);
    Optional<V2WorkspaceMember> findByEmailIgnoreCase(String email);
    List<V2WorkspaceMember> findByWorkspaceIdOrderByJoinedAtAsc(UUID workspaceId);
    Optional<V2WorkspaceMember> findByWorkspaceIdAndUserId(UUID workspaceId, UUID userId);
}
