package com.converge.v2.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "v3_metric_snapshots", indexes = {
        @Index(name = "idx_v3_snap_deliv_time", columnList = "deliverableId, capturedAt")
})
public class V2MetricSnapshot {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private UUID deliverableId;

    @Column(nullable = false)
    private Instant capturedAt = Instant.now();

    @Column(nullable = false, length = 32)
    private String dataTier;

    private Long viewsCount;
    private Long reachCount;
    private Long likesCount;
    private Long commentsCount;
    private Long savesCount;
    private Long sharesCount;
    private Double hookRatePct;
    private Long deltaViews;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getDeliverableId() { return deliverableId; }
    public void setDeliverableId(UUID deliverableId) { this.deliverableId = deliverableId; }
    public Instant getCapturedAt() { return capturedAt; }
    public void setCapturedAt(Instant capturedAt) { this.capturedAt = capturedAt; }
    public String getDataTier() { return dataTier; }
    public void setDataTier(String dataTier) { this.dataTier = dataTier; }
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
    public Double getHookRatePct() { return hookRatePct; }
    public void setHookRatePct(Double hookRatePct) { this.hookRatePct = hookRatePct; }
    public Long getDeltaViews() { return deltaViews; }
    public void setDeltaViews(Long deltaViews) { this.deltaViews = deltaViews; }
}
