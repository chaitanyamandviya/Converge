package com.converge.repository;

import com.converge.entity.DeliverableShare;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Collection;
import java.util.Optional;
import java.util.UUID;

public interface DeliverableShareRepository extends JpaRepository<DeliverableShare, UUID> {
    List<DeliverableShare> findByTargetTypeAndTargetIdAndStatusOrderByCreatedAtDesc(String targetType, UUID targetId, String status);
    List<DeliverableShare> findBySourceOwnerTypeAndSourceOwnerIdAndStatusOrderByCreatedAtDesc(String sourceOwnerType, UUID sourceOwnerId, String status);
    List<DeliverableShare> findByTargetCampaignIdAndStatusOrderByCreatedAtDesc(UUID targetCampaignId, String status);
    List<DeliverableShare> findByCreatorIdAndStatus(UUID creatorId, String status);
    List<DeliverableShare> findByDeliverableIdAndStatus(UUID deliverableId, String status);
    Optional<DeliverableShare> findFirstByShareScopeAndCreatorIdAndDeliverableIdAndTargetTypeAndTargetIdAndStatus(
            String shareScope, UUID creatorId, UUID deliverableId, String targetType, UUID targetId, String status);
    void deleteByCreatorId(UUID creatorId);
    void deleteByCreatorIdIn(Collection<UUID> creatorIds);
    void deleteByDeliverableId(UUID deliverableId);
    void deleteByDeliverableIdIn(Collection<UUID> deliverableIds);
    void deleteByTargetCampaignIdIn(Collection<UUID> campaignIds);
}
