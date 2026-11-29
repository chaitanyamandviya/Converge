package com.converge.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "v2_deliverable_shares")
public class DeliverableShare {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 24)
    private String shareScope = "DELIVERABLE"; // DELIVERABLE, CREATOR

    @Column(nullable = false)
    private UUID creatorId;

    private UUID deliverableId; // null when shareScope == CREATOR

    @Column(nullable = false, length = 16)
    private String sourceOwnerType; // AGENCY, BRAND

    @Column(nullable = false)
    private UUID sourceOwnerId;

    @Column(nullable = false, length = 16)
    private String targetType; // BRAND, AGENCY

    @Column(nullable = false)
    private UUID targetId;

    private UUID targetCampaignId; // optional campaign tag on recipient's side

    private Boolean includeSpend = false;
    private Double quotedCost; // optional custom quoted fee overriding internal cost

    @Column(nullable = false, length = 24)
    private String status = "ACTIVE"; // ACTIVE, REVOKED

    private String sharedBy;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    private Instant revokedAt;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getShareScope() { return shareScope != null ? shareScope : "DELIVERABLE"; }
    public void setShareScope(String shareScope) { this.shareScope = shareScope; }
    public UUID getCreatorId() { return creatorId; }
    public void setCreatorId(UUID creatorId) { this.creatorId = creatorId; }
    public UUID getDeliverableId() { return deliverableId; }
    public void setDeliverableId(UUID deliverableId) { this.deliverableId = deliverableId; }
    public String getSourceOwnerType() { return sourceOwnerType; }
    public void setSourceOwnerType(String sourceOwnerType) { this.sourceOwnerType = sourceOwnerType; }
    public UUID getSourceOwnerId() { return sourceOwnerId; }
    public void setSourceOwnerId(UUID sourceOwnerId) { this.sourceOwnerId = sourceOwnerId; }
    public String getTargetType() { return targetType; }
    public void setTargetType(String targetType) { this.targetType = targetType; }
    public UUID getTargetId() { return targetId; }
    public void setTargetId(UUID targetId) { this.targetId = targetId; }
    public UUID getTargetCampaignId() { return targetCampaignId; }
    public void setTargetCampaignId(UUID targetCampaignId) { this.targetCampaignId = targetCampaignId; }
    public boolean isIncludeSpend() { return Boolean.TRUE.equals(includeSpend); }
    public void setIncludeSpend(Boolean includeSpend) { this.includeSpend = Boolean.TRUE.equals(includeSpend); }
    public Double getQuotedCost() { return quotedCost; }
    public void setQuotedCost(Double quotedCost) { this.quotedCost = quotedCost; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getSharedBy() { return sharedBy; }
    public void setSharedBy(String sharedBy) { this.sharedBy = sharedBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getRevokedAt() { return revokedAt; }
    public void setRevokedAt(Instant revokedAt) { this.revokedAt = revokedAt; }
}
