package com.converge.v2.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "v3_shared_reports", indexes = {
        @Index(name = "idx_v3_rpt_ws", columnList = "workspaceId"),
        @Index(name = "idx_v3_rpt_token", columnList = "publicToken")
})
public class V2SharedReport {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private UUID workspaceId;

    private UUID owningCategoryId;

    @Column(nullable = false, unique = true, length = 96)
    private String publicToken;

    @Column(nullable = false, length = 180)
    private String title;

    private UUID campaignId;

    @Column(columnDefinition = "TEXT")
    private String categoryIdsCsv;

    private boolean includeBudget = false;
    private Instant expiresAt;
    private Instant revokedAt;
    private long viewCount = 0L;
    private UUID createdBy;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getWorkspaceId() { return workspaceId; }
    public void setWorkspaceId(UUID workspaceId) { this.workspaceId = workspaceId; }
    public UUID getOwningCategoryId() { return owningCategoryId; }
    public void setOwningCategoryId(UUID owningCategoryId) { this.owningCategoryId = owningCategoryId; }
    public String getPublicToken() { return publicToken; }
    public void setPublicToken(String publicToken) { this.publicToken = publicToken; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public UUID getCampaignId() { return campaignId; }
    public void setCampaignId(UUID campaignId) { this.campaignId = campaignId; }
    public String getCategoryIdsCsv() { return categoryIdsCsv; }
    public void setCategoryIdsCsv(String categoryIdsCsv) { this.categoryIdsCsv = categoryIdsCsv; }
    public boolean isIncludeBudget() { return includeBudget; }
    public void setIncludeBudget(boolean includeBudget) { this.includeBudget = includeBudget; }
    public Instant getExpiresAt() { return expiresAt; }
    public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }
    public Instant getRevokedAt() { return revokedAt; }
    public void setRevokedAt(Instant revokedAt) { this.revokedAt = revokedAt; }
    public long getViewCount() { return viewCount; }
    public void setViewCount(long viewCount) { this.viewCount = viewCount; }
    public UUID getCreatedBy() { return createdBy; }
    public void setCreatedBy(UUID createdBy) { this.createdBy = createdBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
