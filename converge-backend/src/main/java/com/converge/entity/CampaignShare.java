package com.converge.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "v2_campaign_shares")
public class CampaignShare {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private UUID campaignId;

    @Column(nullable = false, length = 16)
    private String ownerType; // BRAND, AGENCY

    @Column(nullable = false)
    private UUID ownerId;

    @Column(nullable = false, length = 16)
    private String partnerType; // AGENCY, BRAND

    @Column(nullable = false)
    private UUID partnerId;

    private Boolean canContribute = false;
    private Boolean includeSpend = false;

    @Column(nullable = false, length = 24)
    private String status = "ACTIVE"; // ACTIVE, REVOKED

    private String sharedBy;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    private Instant revokedAt;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getCampaignId() { return campaignId; }
    public void setCampaignId(UUID campaignId) { this.campaignId = campaignId; }
    public String getOwnerType() { return ownerType; }
    public void setOwnerType(String ownerType) { this.ownerType = ownerType; }
    public UUID getOwnerId() { return ownerId; }
    public void setOwnerId(UUID ownerId) { this.ownerId = ownerId; }
    public String getPartnerType() { return partnerType; }
    public void setPartnerType(String partnerType) { this.partnerType = partnerType; }
    public UUID getPartnerId() { return partnerId; }
    public void setPartnerId(UUID partnerId) { this.partnerId = partnerId; }
    public boolean isCanContribute() { return Boolean.TRUE.equals(canContribute); }
    public void setCanContribute(Boolean canContribute) { this.canContribute = Boolean.TRUE.equals(canContribute); }
    public boolean isIncludeSpend() { return Boolean.TRUE.equals(includeSpend); }
    public void setIncludeSpend(Boolean includeSpend) { this.includeSpend = Boolean.TRUE.equals(includeSpend); }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getSharedBy() { return sharedBy; }
    public void setSharedBy(String sharedBy) { this.sharedBy = sharedBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getRevokedAt() { return revokedAt; }
    public void setRevokedAt(Instant revokedAt) { this.revokedAt = revokedAt; }
}
