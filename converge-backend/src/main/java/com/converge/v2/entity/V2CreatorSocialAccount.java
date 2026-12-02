package com.converge.v2.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "v3_creator_social_accounts", uniqueConstraints = {
        @UniqueConstraint(name = "uq_v3_csa_cat_plat_handle", columnNames = {"workspaceId", "owningCategoryId", "platform", "handle"})
}, indexes = {
        @Index(name = "idx_v3_csa_creator", columnList = "creatorId")
})
public class V2CreatorSocialAccount {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private UUID creatorId;

    @Column(nullable = false)
    private UUID workspaceId;

    @Column(nullable = false)
    private UUID owningCategoryId;

    @Column(nullable = false, length = 24)
    private String platform; // INSTAGRAM | YOUTUBE

    @Column(nullable = false, length = 120)
    private String handle;

    @Column(length = 120)
    private String externalAccountId;

    @Column(length = 32)
    private String accountType; // BUSINESS | CREATOR | CHANNEL

    private Long followersCount;
    private Long mediaCount;

    @Column(columnDefinition = "TEXT")
    private String avatarUrl;

    @Column(length = 255)
    private String r2AvatarKey;

    private boolean oauthConnected = false;

    @JsonIgnore
    @Column(columnDefinition = "BYTEA")
    private byte[] oauthTokenEnc;

    @JsonIgnore
    @Column(columnDefinition = "BYTEA")
    private byte[] oauthTokenIv;

    private Instant oauthExpiresAt;
    private Instant lastSyncedAt;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getCreatorId() { return creatorId; }
    public void setCreatorId(UUID creatorId) { this.creatorId = creatorId; }
    public UUID getWorkspaceId() { return workspaceId; }
    public void setWorkspaceId(UUID workspaceId) { this.workspaceId = workspaceId; }
    public UUID getOwningCategoryId() { return owningCategoryId; }
    public void setOwningCategoryId(UUID owningCategoryId) { this.owningCategoryId = owningCategoryId; }
    public String getPlatform() { return platform; }
    public void setPlatform(String platform) { this.platform = platform; }
    public String getHandle() { return handle; }
    public void setHandle(String handle) { this.handle = handle; }
    public String getExternalAccountId() { return externalAccountId; }
    public void setExternalAccountId(String externalAccountId) { this.externalAccountId = externalAccountId; }
    public String getAccountType() { return accountType; }
    public void setAccountType(String accountType) { this.accountType = accountType; }
    public Long getFollowersCount() { return followersCount; }
    public void setFollowersCount(Long followersCount) { this.followersCount = followersCount; }
    public Long getMediaCount() { return mediaCount; }
    public void setMediaCount(Long mediaCount) { this.mediaCount = mediaCount; }
    public String getAvatarUrl() { return avatarUrl; }
    public void setAvatarUrl(String avatarUrl) { this.avatarUrl = avatarUrl; }
    public String getR2AvatarKey() { return r2AvatarKey; }
    public void setR2AvatarKey(String r2AvatarKey) { this.r2AvatarKey = r2AvatarKey; }
    public boolean isOauthConnected() { return oauthConnected; }
    public void setOauthConnected(boolean oauthConnected) { this.oauthConnected = oauthConnected; }
    public byte[] getOauthTokenEnc() { return oauthTokenEnc; }
    public void setOauthTokenEnc(byte[] oauthTokenEnc) { this.oauthTokenEnc = oauthTokenEnc; }
    public byte[] getOauthTokenIv() { return oauthTokenIv; }
    public void setOauthTokenIv(byte[] oauthTokenIv) { this.oauthTokenIv = oauthTokenIv; }
    public Instant getOauthExpiresAt() { return oauthExpiresAt; }
    public void setOauthExpiresAt(Instant oauthExpiresAt) { this.oauthExpiresAt = oauthExpiresAt; }
    public Instant getLastSyncedAt() { return lastSyncedAt; }
    public void setLastSyncedAt(Instant lastSyncedAt) { this.lastSyncedAt = lastSyncedAt; }
}
