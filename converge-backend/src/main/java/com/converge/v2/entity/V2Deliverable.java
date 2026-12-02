package com.converge.v2.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "v3_deliverables", indexes = {
        @Index(name = "idx_v3_deliv_ws_cat", columnList = "workspaceId, owningCategoryId"),
        @Index(name = "idx_v3_deliv_camp", columnList = "campaignId"),
        @Index(name = "idx_v3_deliv_creator", columnList = "creatorId"),
        @Index(name = "idx_v3_deliv_next_sync", columnList = "nextSyncAt")
})
public class V2Deliverable {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private UUID workspaceId;

    @Column(nullable = false)
    private UUID owningCategoryId;

    // Nullable so Category Managers can track standalone deliverables directly on a Creator outside any Campaign
    private UUID campaignId;

    @Column(nullable = false)
    private UUID creatorId;

    private UUID socialAccountId;

    @Column(nullable = false, length = 24)
    private String platform; // INSTAGRAM | YOUTUBE

    @Column(nullable = false, length = 24)
    private String contentType = "IG_REEL"; // IG_REEL | IG_POST | IG_STORY | YT_SHORT | YT_VIDEO

    @Column(length = 128)
    private String externalMediaId;

    @Column(length = 128)
    private String shortcodeOrVideoId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String canonicalUrl;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String title;

    @Column(columnDefinition = "TEXT")
    private String caption;

    @Column(columnDefinition = "TEXT")
    private String thumbnailUrl;

    @Column(length = 255)
    private String r2ThumbnailKey;

    private Integer durationSec;
    private Instant publishedAt;

    // Strictly nullable official metrics: NULL = unavailable on this API tier (never misleadingly 0)
    private Long viewsCount;
    private Long reachCount;
    private Long likesCount;
    private Long commentsCount;
    private Long savesCount;
    private Long sharesCount;
    private Long avgWatchTimeMs;
    private Double hookRatePct;
    private Double engagementRatePct;

    @Column(nullable = false, length = 32)
    private String dataTier = "PENDING"; // YT_PUBLIC_API | IG_OAUTH_INSIGHTS | IG_BUSINESS_DISCOVERY | PENDING

    @Column(nullable = false, length = 32)
    private String syncState = "QUEUED"; // QUEUED | SYNCING | SYNCED_FULL | SYNCED_PUBLIC | RATE_LIMITED | TOKEN_EXPIRED | ACCOUNT_INELIGIBLE | NOT_FOUND

    @Column(length = 64)
    private String syncErrorCode;

    @Column(columnDefinition = "TEXT")
    private String syncErrorDetail;

    @Column(nullable = false, length = 24)
    private String complianceStatus = "PENDING"; // PASS | MISSING_TAGS | PENDING | REVIEW_LANGUAGE

    @Column(columnDefinition = "TEXT")
    private String complianceMissingCsv;

    private Instant lastSyncedAt;
    private Instant nextSyncAt;

    private UUID createdBy;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getWorkspaceId() { return workspaceId; }
    public void setWorkspaceId(UUID workspaceId) { this.workspaceId = workspaceId; }
    public UUID getOwningCategoryId() { return owningCategoryId; }
    public void setOwningCategoryId(UUID owningCategoryId) { this.owningCategoryId = owningCategoryId; }
    public UUID getCampaignId() { return campaignId; }
    public void setCampaignId(UUID campaignId) { this.campaignId = campaignId; }
    public UUID getCreatorId() { return creatorId; }
    public void setCreatorId(UUID creatorId) { this.creatorId = creatorId; }
    public UUID getSocialAccountId() { return socialAccountId; }
    public void setSocialAccountId(UUID socialAccountId) { this.socialAccountId = socialAccountId; }
    public String getPlatform() { return platform; }
    public void setPlatform(String platform) { this.platform = platform; }
    public String getContentType() { return contentType; }
    public void setContentType(String contentType) { this.contentType = contentType; }
    public String getExternalMediaId() { return externalMediaId; }
    public void setExternalMediaId(String externalMediaId) { this.externalMediaId = externalMediaId; }
    public String getShortcodeOrVideoId() { return shortcodeOrVideoId; }
    public void setShortcodeOrVideoId(String shortcodeOrVideoId) { this.shortcodeOrVideoId = shortcodeOrVideoId; }
    public String getCanonicalUrl() { return canonicalUrl; }
    public void setCanonicalUrl(String canonicalUrl) { this.canonicalUrl = canonicalUrl; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getCaption() { return caption; }
    public void setCaption(String caption) { this.caption = caption; }
    public String getThumbnailUrl() { return thumbnailUrl; }
    public void setThumbnailUrl(String thumbnailUrl) { this.thumbnailUrl = thumbnailUrl; }
    public String getR2ThumbnailKey() { return r2ThumbnailKey; }
    public void setR2ThumbnailKey(String r2ThumbnailKey) { this.r2ThumbnailKey = r2ThumbnailKey; }
    public Integer getDurationSec() { return durationSec; }
    public void setDurationSec(Integer durationSec) { this.durationSec = durationSec; }
    public Instant getPublishedAt() { return publishedAt; }
    public void setPublishedAt(Instant publishedAt) { this.publishedAt = publishedAt; }
    public Long getViewsCount() { return viewsCount; }
    public void setViewsCount(Long viewsCount) { this.viewsCount = viewsCount; }
    public Long getReachCount() { return reachCount; }
    public void setReachCount(Long reachCount) { this.reachCount = reachCount; }
    public Long getLikesCount() { return likesCount; }
    public void setLikesCount(Long likesCount) { this.likesCount = likesCount; }
    public Long getCommentsCount() { return commentsCount; }
    public void setCommentsCount(Long commentsCount) { this.commentsCount = commentsCount; }
    public Long getSavesCount() { return savesCount; }
    public void setSavesCount(Long savesCount) { this.savesCount = savesCount; }
    public Long getSharesCount() { return sharesCount; }
    public void setSharesCount(Long sharesCount) { this.sharesCount = sharesCount; }
    public Long getAvgWatchTimeMs() { return avgWatchTimeMs; }
    public void setAvgWatchTimeMs(Long avgWatchTimeMs) { this.avgWatchTimeMs = avgWatchTimeMs; }
    public Double getHookRatePct() { return hookRatePct; }
    public void setHookRatePct(Double hookRatePct) { this.hookRatePct = hookRatePct; }
    public Double getEngagementRatePct() { return engagementRatePct; }
    public void setEngagementRatePct(Double engagementRatePct) { this.engagementRatePct = engagementRatePct; }
    public String getDataTier() { return dataTier; }
    public void setDataTier(String dataTier) { this.dataTier = dataTier; }
    public String getSyncState() { return syncState; }
    public void setSyncState(String syncState) { this.syncState = syncState; }
    public String getSyncErrorCode() { return syncErrorCode; }
    public void setSyncErrorCode(String syncErrorCode) { this.syncErrorCode = syncErrorCode; }
    public String getSyncErrorDetail() { return syncErrorDetail; }
    public void setSyncErrorDetail(String syncErrorDetail) { this.syncErrorDetail = syncErrorDetail; }
    public String getComplianceStatus() { return complianceStatus; }
    public void setComplianceStatus(String complianceStatus) { this.complianceStatus = complianceStatus; }
    public String getComplianceMissingCsv() { return complianceMissingCsv; }
    public void setComplianceMissingCsv(String complianceMissingCsv) { this.complianceMissingCsv = complianceMissingCsv; }
    public Instant getLastSyncedAt() { return lastSyncedAt; }
    public void setLastSyncedAt(Instant lastSyncedAt) { this.lastSyncedAt = lastSyncedAt; }
    public Instant getNextSyncAt() { return nextSyncAt; }
    public void setNextSyncAt(Instant nextSyncAt) { this.nextSyncAt = nextSyncAt; }
    public UUID getCreatedBy() { return createdBy; }
    public void setCreatedBy(UUID createdBy) { this.createdBy = createdBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
