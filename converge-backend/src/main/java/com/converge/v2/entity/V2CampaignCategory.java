package com.converge.v2.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "v3_campaign_categories", uniqueConstraints = {
        @UniqueConstraint(name = "uq_v3_cc_camp_cat", columnNames = {"campaignId", "categoryId"})
}, indexes = {
        @Index(name = "idx_v3_cc_cat", columnList = "categoryId")
})
public class V2CampaignCategory {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private UUID campaignId;

    @Column(nullable = false)
    private UUID categoryId;

    // Optional explicit attribution weight (0-100); if null, splits evenly 100 / N
    private Double attributionWeightPct;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getCampaignId() { return campaignId; }
    public void setCampaignId(UUID campaignId) { this.campaignId = campaignId; }
    public UUID getCategoryId() { return categoryId; }
    public void setCategoryId(UUID categoryId) { this.categoryId = categoryId; }
    public Double getAttributionWeightPct() { return attributionWeightPct; }
    public void setAttributionWeightPct(Double attributionWeightPct) { this.attributionWeightPct = attributionWeightPct; }
}
