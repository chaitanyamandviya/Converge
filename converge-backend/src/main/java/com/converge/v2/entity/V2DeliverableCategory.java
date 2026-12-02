package com.converge.v2.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "v3_deliverable_categories", uniqueConstraints = {
        @UniqueConstraint(name = "uq_v3_dc_deliv_cat", columnNames = {"deliverableId", "categoryId"})
})
public class V2DeliverableCategory {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private UUID deliverableId;

    @Column(nullable = false)
    private UUID categoryId;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getDeliverableId() { return deliverableId; }
    public void setDeliverableId(UUID deliverableId) { this.deliverableId = deliverableId; }
    public UUID getCategoryId() { return categoryId; }
    public void setCategoryId(UUID categoryId) { this.categoryId = categoryId; }
}
