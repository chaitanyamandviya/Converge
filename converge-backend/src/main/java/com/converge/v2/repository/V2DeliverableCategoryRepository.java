package com.converge.v2.repository;

import com.converge.v2.entity.V2DeliverableCategory;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface V2DeliverableCategoryRepository extends JpaRepository<V2DeliverableCategory, UUID> {
    List<V2DeliverableCategory> findByDeliverableId(UUID deliverableId);
    List<V2DeliverableCategory> findByDeliverableIdIn(Collection<UUID> deliverableIds);
    long countByCategoryId(UUID categoryId);
    void deleteByCategoryId(UUID categoryId);
    void deleteByDeliverableId(UUID deliverableId);
    void deleteByDeliverableIdIn(Collection<UUID> deliverableIds);
}
