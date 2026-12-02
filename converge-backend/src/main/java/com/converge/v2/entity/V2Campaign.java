package com.converge.v2.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "v3_campaigns", indexes = {
        @Index(name = "idx_v3_camp_ws_cat", columnList = "workspaceId, owningCategoryId")
})
public class V2Campaign {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private UUID workspaceId;

    @Column(nullable = false)
    private UUID owningCategoryId;

    @Column(nullable = false, length = 160)
    private String name;

    @Column(nullable = false, length = 24)
    private String status = "ACTIVE"; // DRAFT | ACTIVE | PAUSED | COMPLETED | ARCHIVED

    private LocalDate startDate;
    private LocalDate endDate;
    private Long targetViews;
    private Double budget;

    @Column(columnDefinition = "TEXT")
    private String requiredHashtagsCsv;

    @Column(columnDefinition = "TEXT")
    private String requiredMentionsCsv;

    private boolean requireDisclosure = false;

    private UUID createdBy;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getWorkspaceId() { return workspaceId; }
    public void setWorkspaceId(UUID workspaceId) { this.workspaceId = workspaceId; }
    public UUID getOwningCategoryId() { return owningCategoryId; }
    public void setOwningCategoryId(UUID owningCategoryId) { this.owningCategoryId = owningCategoryId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public LocalDate getStartDate() { return startDate; }
    public void setStartDate(LocalDate startDate) { this.startDate = startDate; }
    public LocalDate getEndDate() { return endDate; }
    public void setEndDate(LocalDate endDate) { this.endDate = endDate; }
    public Long getTargetViews() { return targetViews; }
    public void setTargetViews(Long targetViews) { this.targetViews = targetViews; }
    public Double getBudget() { return budget; }
    public void setBudget(Double budget) { this.budget = budget; }
    public String getRequiredHashtagsCsv() { return requiredHashtagsCsv; }
    public void setRequiredHashtagsCsv(String requiredHashtagsCsv) { this.requiredHashtagsCsv = requiredHashtagsCsv; }
    public String getRequiredMentionsCsv() { return requiredMentionsCsv; }
    public void setRequiredMentionsCsv(String requiredMentionsCsv) { this.requiredMentionsCsv = requiredMentionsCsv; }
    public boolean isRequireDisclosure() { return requireDisclosure; }
    public void setRequireDisclosure(boolean requireDisclosure) { this.requireDisclosure = requireDisclosure; }
    public UUID getCreatedBy() { return createdBy; }
    public void setCreatedBy(UUID createdBy) { this.createdBy = createdBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
