package com.converge.repository;

import com.converge.entity.Brand;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BrandRepository extends JpaRepository<Brand, UUID> {
    Optional<Brand> findByCode(String code);
    Optional<Brand> findByCodeIgnoreCase(String code);
    List<Brand> findAllByOrderByCreatedAtDesc();
    List<Brand> findByManagerId(UUID managerId);
    List<Brand> findByManagerEmailIgnoreCase(String managerEmail);
    List<Brand> findAllByNameIgnoreCase(String name);
}
