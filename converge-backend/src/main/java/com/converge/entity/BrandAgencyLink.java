package com.converge.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "v2_brand_agency_links")
public class BrandAgencyLink {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private UUID brandId;
    private UUID agencyId;

    private String invitedEmail;
    private String invitedName;

    @Column(nullable = false, length = 16)
    private String initiatedByType; // BRAND, AGENCY

    private UUID initiatedByUserId;

    @Column(nullable = false, length = 24)
    private String status = "PENDING"; // PENDING, ACCEPTED, DECLINED, DISCONNECTED

    private String roleBadge = "Partner Agency";

    @Column(columnDefinition = "TEXT")
    private String scopeDescription = "";

    private String inviteToken;

    private Instant inviteExpiresAt;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    private Instant respondedAt;
    private Instant disconnectedAt;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getBrandId() { return brandId; }
    public void setBrandId(UUID brandId) { this.brandId = brandId; }
    public UUID getAgencyId() { return agencyId; }
    public void setAgencyId(UUID agencyId) { this.agencyId = agencyId; }
    public String getInvitedEmail() { return invitedEmail; }
    public void setInvitedEmail(String invitedEmail) { this.invitedEmail = invitedEmail; }
    public String getInvitedName() { return invitedName; }
    public void setInvitedName(String invitedName) { this.invitedName = invitedName; }
    public String getInitiatedByType() { return initiatedByType; }
    public void setInitiatedByType(String initiatedByType) { this.initiatedByType = initiatedByType; }
    public UUID getInitiatedByUserId() { return initiatedByUserId; }
    public void setInitiatedByUserId(UUID initiatedByUserId) { this.initiatedByUserId = initiatedByUserId; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getRoleBadge() { return roleBadge != null ? roleBadge : "Partner Agency"; }
    public void setRoleBadge(String roleBadge) { this.roleBadge = roleBadge; }
    public String getScopeDescription() { return scopeDescription != null ? scopeDescription : ""; }
    public void setScopeDescription(String scopeDescription) { this.scopeDescription = scopeDescription; }
    public String getInviteToken() { return inviteToken; }
    public void setInviteToken(String inviteToken) { this.inviteToken = inviteToken; }
    public Instant getInviteExpiresAt() { return inviteExpiresAt; }
    public void setInviteExpiresAt(Instant inviteExpiresAt) { this.inviteExpiresAt = inviteExpiresAt; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getRespondedAt() { return respondedAt; }
    public void setRespondedAt(Instant respondedAt) { this.respondedAt = respondedAt; }
    public Instant getDisconnectedAt() { return disconnectedAt; }
    public void setDisconnectedAt(Instant disconnectedAt) { this.disconnectedAt = disconnectedAt; }
}
