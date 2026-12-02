package com.converge.v2.repository;

import com.converge.v2.entity.V2DeliverableFinancial;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface V2DeliverableFinancialRepository extends JpaRepository<V2DeliverableFinancial, UUID> {
    Optional<V2DeliverableFinancial> findByDeliverableIdAndOwnerWorkspaceId(UUID deliverableId, UUID ownerWorkspaceId);
    List<V2DeliverableFinancial> findByDeliverableIdInAndOwnerWorkspaceId(Collection<UUID> deliverableIds, UUID ownerWorkspaceId);
    void deleteByDeliverableId(UUID deliverableId);
    void deleteByDeliverableIdIn(Collection<UUID> deliverableIds);
}
