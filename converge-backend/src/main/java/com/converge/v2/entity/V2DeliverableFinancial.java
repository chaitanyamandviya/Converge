package com.converge.v2.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/**
 * Strictly isolated financial table keyed by ownerWorkspaceId.
 * External Brand <-> Agency collaborators and Public Reports NEVER query or join this table.
 */
@Entity
@Table(name = "v3_deliverable_financials", indexes = {
        @Index(name = "idx_v3_fin_owner_ws", columnList = "ownerWorkspaceId")
})
public class V2DeliverableFinancial {

    @Id
    private UUID deliverableId;

    @Column(nullable = false)
    private UUID ownerWorkspaceId;

    private Double creatorFee;
    private Double clientBillAmount;

    @Column(nullable = false, length = 8)
    private String currencyCode = "INR";

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(nullable = false)
    private Instant updatedAt = Instant.now();

    public UUID getDeliverableId() { return deliverableId; }
    public void setDeliverableId(UUID deliverableId) { this.deliverableId = deliverableId; }
    public UUID getOwnerWorkspaceId() { return ownerWorkspaceId; }
    public void setOwnerWorkspaceId(UUID ownerWorkspaceId) { this.ownerWorkspaceId = ownerWorkspaceId; }
    public Double getCreatorFee() { return creatorFee; }
    public void setCreatorFee(Double creatorFee) { this.creatorFee = creatorFee; }
    public Double getClientBillAmount() { return clientBillAmount; }
    public void setClientBillAmount(Double clientBillAmount) { this.clientBillAmount = clientBillAmount; }
    public String getCurrencyCode() { return currencyCode; }
    public void setCurrencyCode(String currencyCode) { this.currencyCode = currencyCode; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
