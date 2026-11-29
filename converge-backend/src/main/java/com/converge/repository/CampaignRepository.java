package com.converge.repository;

import com.converge.entity.Campaign;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CampaignRepository extends JpaRepository<Campaign, UUID> {
    List<Campaign> findByBrandIdOrderByCreatedAtDesc(UUID brandId);
    List<Campaign> findByAgencyIdOrderByCreatedAtDesc(UUID agencyId);
    List<Campaign> findByOwnerTypeAndOwnerIdOrderByCreatedAtDesc(String ownerType, UUID ownerId);
    Optional<Campaign> findByBrandIdAndNameIgnoreCase(UUID brandId, String name);
    Optional<Campaign> findByAgencyIdAndNameIgnoreCase(UUID agencyId, String name);
    void deleteByBrandId(UUID brandId);
    void deleteByAgencyId(UUID agencyId);
}
