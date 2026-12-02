package com.converge.v2.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "v3_creators", indexes = {
        @Index(name = "idx_v3_creator_ws_cat", columnList = "workspaceId, owningCategoryId")
})
public class V2Creator {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private UUID workspaceId;

    @Column(nullable = false)
    private UUID owningCategoryId;

    @Column(nullable = false, length = 160)
    private String displayName;

    @Column(length = 80)
    private String country;

    @Column(length = 100)
    private String niche;

    @Column(length = 160)
    private String managementContact;

    @Column(columnDefinition = "TEXT")
    private String notes;

    private UUID createdBy;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getWorkspaceId() { return workspaceId; }
    public void setWorkspaceId(UUID workspaceId) { this.workspaceId = workspaceId; }
    public UUID getOwningCategoryId() { return owningCategoryId; }
    public void setOwningCategoryId(UUID owningCategoryId) { this.owningCategoryId = owningCategoryId; }
    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }
    public String getCountry() { return country; }
    public void setCountry(String country) { this.country = country; }
    public String getNiche() { return niche; }
    public void setNiche(String niche) { this.niche = niche; }
    public String getManagementContact() { return managementContact; }
    public void setManagementContact(String managementContact) { this.managementContact = managementContact; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public UUID getCreatedBy() { return createdBy; }
    public void setCreatedBy(UUID createdBy) { this.createdBy = createdBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
