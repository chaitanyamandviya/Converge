package com.converge.v2.repository;

import com.converge.v2.entity.V2MetricSnapshot;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface V2MetricSnapshotRepository extends JpaRepository<V2MetricSnapshot, UUID> {
    List<V2MetricSnapshot> findByDeliverableIdOrderByCapturedAtAsc(UUID deliverableId);
    Optional<V2MetricSnapshot> findTopByDeliverableIdOrderByCapturedAtDesc(UUID deliverableId);
    List<V2MetricSnapshot> findByDeliverableIdInOrderByCapturedAtAsc(Collection<UUID> deliverableIds);
    void deleteByDeliverableId(UUID deliverableId);
    void deleteByDeliverableIdIn(Collection<UUID> deliverableIds);
}
