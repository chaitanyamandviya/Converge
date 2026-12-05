package com.converge.repository;

import com.converge.entity.Creator;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CreatorRepository extends JpaRepository<Creator, UUID> {
    List<Creator> findByBrandIdOrderByLinkedAtDesc(UUID brandId);
    List<Creator> findByAgencyIdOrderByLinkedAtDesc(UUID agencyId);
    List<Creator> findByOwnerTypeAndOwnerIdOrderByLinkedAtDesc(String ownerType, UUID ownerId);
    Optional<Creator> findByBrandIdAndHandleIgnoreCase(UUID brandId, String handle);
    Optional<Creator> findByAgencyIdAndHandleIgnoreCase(UUID agencyId, String handle);
    List<Creator> findByHandleIgnoreCase(String handle);
    List<Creator> findByIgAccessTokenIsNotNullAndIgAccessTokenNotLike(String pattern);
    List<Creator> findByAgencyId(UUID agencyId);
    long countByBrandId(UUID brandId);
    long countByAgencyId(UUID agencyId);
    void deleteByBrandId(UUID brandId);
    void deleteByAgencyId(UUID agencyId);
}
