package com.converge.repository;

import com.converge.entity.BrandAgencyLink;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BrandAgencyLinkRepository extends JpaRepository<BrandAgencyLink, UUID> {
    List<BrandAgencyLink> findByBrandIdOrderByCreatedAtDesc(UUID brandId);
    List<BrandAgencyLink> findByAgencyIdOrderByCreatedAtDesc(UUID agencyId);
    List<BrandAgencyLink> findByBrandIdAndStatusOrderByCreatedAtDesc(UUID brandId, String status);
    List<BrandAgencyLink> findByAgencyIdAndStatusOrderByCreatedAtDesc(UUID agencyId, String status);
    Optional<BrandAgencyLink> findFirstByBrandIdAndAgencyIdAndStatusOrderByCreatedAtDesc(UUID brandId, UUID agencyId, String status);
    List<BrandAgencyLink> findByBrandIdAndAgencyId(UUID brandId, UUID agencyId);
    List<BrandAgencyLink> findByInvitedEmailIgnoreCaseAndStatus(String invitedEmail, String status);
    Optional<BrandAgencyLink> findByInviteToken(String inviteToken);
    void deleteByBrandId(UUID brandId);
    void deleteByAgencyId(UUID agencyId);
}
