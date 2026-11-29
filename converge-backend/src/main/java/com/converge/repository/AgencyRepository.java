package com.converge.repository;

import com.converge.entity.Agency;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AgencyRepository extends JpaRepository<Agency, UUID> {
    Optional<Agency> findByCode(String code);
    Optional<Agency> findByCodeIgnoreCase(String code);
    List<Agency> findAllByOrderByCreatedAtDesc();
    List<Agency> findAllByNameIgnoreCase(String name);
    List<Agency> findByManagerId(UUID managerId);
    List<Agency> findByBrandIdOrderByConnectedAtDesc(UUID brandId);
    List<Agency> findByBrandIdAndNameIgnoreCase(UUID brandId, String name);
    List<Agency> findByContactEmailIgnoreCase(String contactEmail);
    long countByBrandId(UUID brandId);
    void deleteByBrandId(UUID brandId);
}
