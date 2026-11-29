package com.converge.repository;

import com.converge.entity.CampaignShare;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CampaignShareRepository extends JpaRepository<CampaignShare, UUID> {
    List<CampaignShare> findByCampaignIdAndStatusOrderByCreatedAtDesc(UUID campaignId, String status);
    List<CampaignShare> findByPartnerTypeAndPartnerIdAndStatusOrderByCreatedAtDesc(String partnerType, UUID partnerId, String status);
    List<CampaignShare> findByOwnerTypeAndOwnerIdAndStatusOrderByCreatedAtDesc(String ownerType, UUID ownerId, String status);
    Optional<CampaignShare> findFirstByCampaignIdAndPartnerTypeAndPartnerIdAndStatus(UUID campaignId, String partnerType, UUID partnerId, String status);
    List<CampaignShare> findByCampaignId(UUID campaignId);
    void deleteByCampaignId(UUID campaignId);
}
