package com.converge.v2.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/**
 * Universal Follow-Request style invitation & collaboration entity.
 * Supports:
 *  - CATEGORY_MANAGER_ASSIGN (ORG_MANAGER invites a distinct email to manage a Category)
 *  - COLLAB_INTERNAL         (CATEGORY_MANAGER invites another Category inside the same Brand/Agency)
 *  - COLLAB_EXTERNAL         (Brand Category Manager <-> Agency Category Manager by email)
 * Nothing activates until the recipient explicitly accepts.
 */
@Entity
@Table(name = "v3_collaboration_requests", indexes = {
        @Index(name = "idx_v3_req_target_email", columnList = "targetEmail, status"),
        @Index(name = "idx_v3_req_inviting_ws", columnList = "invitingWorkspaceId, status"),
        @Index(name = "idx_v3_req_invited_cat", columnList = "invitedCategoryId, status"),
        @Index(name = "idx_v3_req_resource", columnList = "resourceType, resourceId, status")
})
public class V2CollaborationRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 32)
    private String requestType; // CATEGORY_MANAGER_ASSIGN | COLLAB_INTERNAL | COLLAB_EXTERNAL

    @Column(nullable = false, length = 24)
    private String resourceType; // CATEGORY | CAMPAIGN | CREATOR

    @Column(nullable = false)
    private UUID resourceId;

    @Column(length = 180)
    private String resourceLabel;

    @Column(nullable = false)
    private UUID invitingWorkspaceId;

    @Column(length = 160)
    private String invitingWorkspaceName;

    private UUID invitingCategoryId;

    @Column(length = 120)
    private String invitingCategoryName;

    @Column(nullable = false)
    private UUID invitedByUserId;

    @Column(nullable = false, length = 255)
    private String invitedByEmail;

    @Column(nullable = false, length = 255)
    private String targetEmail;

    private UUID invitedWorkspaceId;
    private UUID invitedCategoryId;

    @Column(nullable = false, length = 24)
    private String permissionLevel = "COLLABORATE"; // COLLABORATE | VIEW_ONLY

    @Column(nullable = false, length = 24)
    private String status = "PENDING"; // PENDING | ACCEPTED | DECLINED | CANCELLED | REVOKED

    private UUID respondedByUserId;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    private Instant respondedAt;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getRequestType() { return requestType; }
    public void setRequestType(String requestType) { this.requestType = requestType; }
    public String getResourceType() { return resourceType; }
    public void setResourceType(String resourceType) { this.resourceType = resourceType; }
    public UUID getResourceId() { return resourceId; }
    public void setResourceId(UUID resourceId) { this.resourceId = resourceId; }
    public String getResourceLabel() { return resourceLabel; }
    public void setResourceLabel(String resourceLabel) { this.resourceLabel = resourceLabel; }
    public UUID getInvitingWorkspaceId() { return invitingWorkspaceId; }
    public void setInvitingWorkspaceId(UUID invitingWorkspaceId) { this.invitingWorkspaceId = invitingWorkspaceId; }
    public String getInvitingWorkspaceName() { return invitingWorkspaceName; }
    public void setInvitingWorkspaceName(String invitingWorkspaceName) { this.invitingWorkspaceName = invitingWorkspaceName; }
    public UUID getInvitingCategoryId() { return invitingCategoryId; }
    public void setInvitingCategoryId(UUID invitingCategoryId) { this.invitingCategoryId = invitingCategoryId; }
    public String getInvitingCategoryName() { return invitingCategoryName; }
    public void setInvitingCategoryName(String invitingCategoryName) { this.invitingCategoryName = invitingCategoryName; }
    public UUID getInvitedByUserId() { return invitedByUserId; }
    public void setInvitedByUserId(UUID invitedByUserId) { this.invitedByUserId = invitedByUserId; }
    public String getInvitedByEmail() { return invitedByEmail; }
    public void setInvitedByEmail(String invitedByEmail) { this.invitedByEmail = invitedByEmail != null ? invitedByEmail.trim().toLowerCase() : null; }
    public String getTargetEmail() { return targetEmail; }
    public void setTargetEmail(String targetEmail) { this.targetEmail = targetEmail != null ? targetEmail.trim().toLowerCase() : null; }
    public UUID getInvitedWorkspaceId() { return invitedWorkspaceId; }
    public void setInvitedWorkspaceId(UUID invitedWorkspaceId) { this.invitedWorkspaceId = invitedWorkspaceId; }
    public UUID getInvitedCategoryId() { return invitedCategoryId; }
    public void setInvitedCategoryId(UUID invitedCategoryId) { this.invitedCategoryId = invitedCategoryId; }
    public String getPermissionLevel() { return permissionLevel; }
    public void setPermissionLevel(String permissionLevel) { this.permissionLevel = permissionLevel; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public UUID getRespondedByUserId() { return respondedByUserId; }
    public void setRespondedByUserId(UUID respondedByUserId) { this.respondedByUserId = respondedByUserId; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getRespondedAt() { return respondedAt; }
    public void setRespondedAt(Instant respondedAt) { this.respondedAt = respondedAt; }
}
