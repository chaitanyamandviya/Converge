package com.converge.v2.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "v3_category_managers", uniqueConstraints = {
        @UniqueConstraint(name = "uq_v3_cm_cat_member", columnNames = {"categoryId", "memberId"})
}, indexes = {
        @Index(name = "idx_v3_cm_ws", columnList = "workspaceId"),
        @Index(name = "idx_v3_cm_member", columnList = "memberId")
})
public class V2CategoryManager {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private UUID workspaceId;

    @Column(nullable = false)
    private UUID categoryId;

    @Column(nullable = false)
    private UUID memberId;

    private UUID assignedBy;

    @Column(nullable = false, updatable = false)
    private Instant assignedAt = Instant.now();

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getWorkspaceId() { return workspaceId; }
    public void setWorkspaceId(UUID workspaceId) { this.workspaceId = workspaceId; }
    public UUID getCategoryId() { return categoryId; }
    public void setCategoryId(UUID categoryId) { this.categoryId = categoryId; }
    public UUID getMemberId() { return memberId; }
    public void setMemberId(UUID memberId) { this.memberId = memberId; }
    public UUID getAssignedBy() { return assignedBy; }
    public void setAssignedBy(UUID assignedBy) { this.assignedBy = assignedBy; }
    public Instant getAssignedAt() { return assignedAt; }
    public void setAssignedAt(Instant assignedAt) { this.assignedAt = assignedAt; }
}
