package com.converge.v2.repository;

import com.converge.v2.entity.V2CollaborationRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface V2CollaborationRequestRepository extends JpaRepository<V2CollaborationRequest, UUID> {
    List<V2CollaborationRequest> findByTargetEmailIgnoreCaseOrderByCreatedAtDesc(String targetEmail);
    List<V2CollaborationRequest> findByTargetEmailIgnoreCaseAndStatusOrderByCreatedAtDesc(String targetEmail, String status);
    List<V2CollaborationRequest> findByInvitingWorkspaceIdOrderByCreatedAtDesc(UUID workspaceId);
    List<V2CollaborationRequest> findByInvitedByUserIdOrderByCreatedAtDesc(UUID userId);
    List<V2CollaborationRequest> findByInvitedCategoryIdInAndStatus(Collection<UUID> categoryIds, String status);
    List<V2CollaborationRequest> findByResourceTypeAndResourceIdAndStatus(String resourceType, UUID resourceId, String status);
    Optional<V2CollaborationRequest> findByRequestTypeAndResourceTypeAndResourceIdAndTargetEmailIgnoreCaseAndStatus(
            String requestType, String resourceType, UUID resourceId, String targetEmail, String status);
}
