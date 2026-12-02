package com.converge.v2.repository;

import com.converge.v2.entity.V2CampaignCategory;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface V2CampaignCategoryRepository extends JpaRepository<V2CampaignCategory, UUID> {
    List<V2CampaignCategory> findByCampaignId(UUID campaignId);
    List<V2CampaignCategory> findByCampaignIdIn(Collection<UUID> campaignIds);
    List<V2CampaignCategory> findByCategoryIdIn(Collection<UUID> categoryIds);
    long countByCategoryId(UUID categoryId);
    void deleteByCategoryId(UUID categoryId);
    void deleteByCampaignId(UUID campaignId);
    void deleteByCampaignIdIn(Collection<UUID> campaignIds);
}
