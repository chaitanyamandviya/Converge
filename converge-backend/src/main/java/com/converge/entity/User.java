package com.converge.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "v2_users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false, unique = true)
    private String email;

    private String passwordHash;

    @Column(nullable = false)
    private String role = "BRAND_MANAGER"; // SYSTEM_ADMIN, BRAND_MANAGER, AGENCY_MANAGER, CREATOR

    private String googleId;
    private String avatarUrl;
    private boolean verified = true;

    @Column(nullable = false)
    private int tokenVersion = 0;

    @Column(length = 64)
    private String pendingPartnerInviteHash;

    @Column(length = 16)
    private String pendingAccountType;

    @Column(length = 120)
    private String pendingWorkspaceName;

    @Column(length = 16)
    private String pendingActivationType;

    @Column(length = 64)
    private String pendingActivationTokenHash;

    @Column(columnDefinition = "TEXT")
    private String adminMfaSecretEnc;

    @Column(nullable = false)
    private boolean adminMfaEnabled = false;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public String getGoogleId() { return googleId; }
    public void setGoogleId(String googleId) { this.googleId = googleId; }
    public String getAvatarUrl() { return avatarUrl; }
    public void setAvatarUrl(String avatarUrl) { this.avatarUrl = avatarUrl; }
    public boolean isVerified() { return verified; }
    public void setVerified(boolean verified) { this.verified = verified; }
    public int getTokenVersion() { return tokenVersion; }
    public void setTokenVersion(int tokenVersion) { this.tokenVersion = tokenVersion; }
    public String getPendingPartnerInviteHash() { return pendingPartnerInviteHash; }
    public void setPendingPartnerInviteHash(String pendingPartnerInviteHash) { this.pendingPartnerInviteHash = pendingPartnerInviteHash; }
    public String getPendingAccountType() { return pendingAccountType; }
    public void setPendingAccountType(String pendingAccountType) { this.pendingAccountType = pendingAccountType; }
    public String getPendingWorkspaceName() { return pendingWorkspaceName; }
    public void setPendingWorkspaceName(String pendingWorkspaceName) { this.pendingWorkspaceName = pendingWorkspaceName; }
    public String getPendingActivationType() { return pendingActivationType; }
    public void setPendingActivationType(String pendingActivationType) { this.pendingActivationType = pendingActivationType; }
    public String getPendingActivationTokenHash() { return pendingActivationTokenHash; }
    public void setPendingActivationTokenHash(String pendingActivationTokenHash) { this.pendingActivationTokenHash = pendingActivationTokenHash; }
    public String getAdminMfaSecretEnc() { return adminMfaSecretEnc; }
    public void setAdminMfaSecretEnc(String adminMfaSecretEnc) { this.adminMfaSecretEnc = adminMfaSecretEnc; }
    public boolean isAdminMfaEnabled() { return adminMfaEnabled; }
    public void setAdminMfaEnabled(boolean adminMfaEnabled) { this.adminMfaEnabled = adminMfaEnabled; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
