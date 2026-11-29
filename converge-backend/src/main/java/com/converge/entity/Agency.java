package com.converge.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "v2_agencies")
public class Agency {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = true)
    private UUID brandId;

    @Column(unique = true)
    private String code; // e.g., AGY-48210

    @Column(nullable = false)
    private String name;

    private String slug;

    @Column(nullable = false)
    private String handle;

    private String domain;
    private String currency = "INR";
    private String locale = "en-IN";
    private String instagramHandle;

    @Column(columnDefinition = "TEXT")
    private String description;

    private String monogram;
    private String roleBadge = "Partner Agency";

    @Column(columnDefinition = "TEXT")
    private String scopeDescription;

    private String region = "North America";
    private UUID managerId;
    private String contactName;
    private String contactEmail;
    private String contactNumber;

    @JsonIgnore
    private String activationToken;

    private Long targetViewsGoal;

    private int creatorsCount = 0;
    private int auditedReelsCount = 0;

    @Column(nullable = false)
    private String status = "ACTIVE"; // ACTIVE, CONNECTED, PENDING, DRAFT

    @Column(nullable = false, updatable = false)
    private Instant connectedAt = Instant.now();

    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getBrandId() { return brandId; }
    public void setBrandId(UUID brandId) { this.brandId = brandId; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }
    public String getHandle() { return handle; }
    public void setHandle(String handle) { this.handle = handle; }
    public String getDomain() { return domain; }
    public void setDomain(String domain) { this.domain = domain; }
    public String getCurrency() { return currency != null && !currency.isBlank() ? currency : "INR"; }
    public void setCurrency(String currency) { this.currency = currency; }
    public String getLocale() { return locale != null && !locale.isBlank() ? locale : "en-IN"; }
    public void setLocale(String locale) { this.locale = locale; }
    public String getInstagramHandle() { return instagramHandle; }
    public void setInstagramHandle(String instagramHandle) { this.instagramHandle = instagramHandle; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getMonogram() { return monogram; }
    public void setMonogram(String monogram) { this.monogram = monogram; }
    public String getRoleBadge() { return roleBadge; }
    public void setRoleBadge(String roleBadge) { this.roleBadge = roleBadge; }
    public String getScopeDescription() { return scopeDescription; }
    public void setScopeDescription(String scopeDescription) { this.scopeDescription = scopeDescription; }
    public String getRegion() { return region; }
    public void setRegion(String region) { this.region = region; }
    public UUID getManagerId() { return managerId; }
    public void setManagerId(UUID managerId) { this.managerId = managerId; }
    public String getContactName() { return contactName; }
    public void setContactName(String contactName) { this.contactName = contactName; }
    public String getContactEmail() { return contactEmail; }
    public void setContactEmail(String contactEmail) { this.contactEmail = contactEmail; }
    public String getContactNumber() { return contactNumber; }
    public void setContactNumber(String contactNumber) { this.contactNumber = contactNumber; }
    public String getActivationToken() { return activationToken; }
    public void setActivationToken(String activationToken) { this.activationToken = activationToken; }
    public Long getTargetViewsGoal() { return targetViewsGoal; }
    public void setTargetViewsGoal(Long targetViewsGoal) { this.targetViewsGoal = targetViewsGoal; }
    public int getCreatorsCount() { return creatorsCount; }
    public void setCreatorsCount(int creatorsCount) { this.creatorsCount = creatorsCount; }
    public int getAuditedReelsCount() { return auditedReelsCount; }
    public void setAuditedReelsCount(int auditedReelsCount) { this.auditedReelsCount = auditedReelsCount; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Instant getConnectedAt() { return connectedAt; }
    public void setConnectedAt(Instant connectedAt) { this.connectedAt = connectedAt; }
    public Instant getCreatedAt() { return createdAt != null ? createdAt : connectedAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt != null ? updatedAt : connectedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
