package com.converge.service;

import com.converge.entity.*;
import com.converge.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ThreadLocalRandom;

/**
 * Idempotent zero-data-loss migration runner that transitions legacy brand-owned
 * agency rows and entities into independent standalone Brand and Agency workspaces
 * connected via BrandAgencyLink and DeliverableShare.
 */
@Component
@Order(1)
public class TenantDecouplingMigrationRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(TenantDecouplingMigrationRunner.class);

    private static final List<String> TABLES_WITH_NULLABLE_BRAND_ID = List.of(
            "v2_agencies",
            "v2_creators",
            "v2_campaigns",
            "v2_reel_deliverables",
            "v2_campaign_creators",
            "v2_shared_reports",
            "v2_audit_logs",
            "v2_reel_snapshots"
    );

    private final JdbcTemplate jdbcTemplate;
    private final BrandRepository brandRepository;
    private final AgencyRepository agencyRepository;
    private final CreatorRepository creatorRepository;
    private final CampaignRepository campaignRepository;
    private final ReelDeliverableRepository reelRepository;
    private final SharedReportRepository sharedReportRepository;
    private final AuditLogRepository auditLogRepository;
    private final UserRepository userRepository;
    private final BrandAgencyLinkRepository linkRepository;
    private final DeliverableShareRepository deliverableShareRepository;

    @Autowired
    public TenantDecouplingMigrationRunner(
            JdbcTemplate jdbcTemplate,
            BrandRepository brandRepository,
            AgencyRepository agencyRepository,
            CreatorRepository creatorRepository,
            CampaignRepository campaignRepository,
            ReelDeliverableRepository reelRepository,
            SharedReportRepository sharedReportRepository,
            AuditLogRepository auditLogRepository,
            UserRepository userRepository,
            BrandAgencyLinkRepository linkRepository,
            DeliverableShareRepository deliverableShareRepository) {
        this.jdbcTemplate = jdbcTemplate;
        this.brandRepository = brandRepository;
        this.agencyRepository = agencyRepository;
        this.creatorRepository = creatorRepository;
        this.campaignRepository = campaignRepository;
        this.reelRepository = reelRepository;
        this.sharedReportRepository = sharedReportRepository;
        this.auditLogRepository = auditLogRepository;
        this.userRepository = userRepository;
        this.linkRepository = linkRepository;
        this.deliverableShareRepository = deliverableShareRepository;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        relaxLegacyNotNullConstraints();
        migrateLegacyAgenciesAndLinks();
        backfillOwnershipMetadata();
        alignAgencyUserRoles();
    }

    private void relaxLegacyNotNullConstraints() {
        if (jdbcTemplate == null) return;
        for (String table : TABLES_WITH_NULLABLE_BRAND_ID) {
            try {
                jdbcTemplate.execute("ALTER TABLE " + table + " ALTER COLUMN brand_id DROP NOT NULL");
            } catch (Exception ex) {
                // Safe to ignore when already nullable or on H2 dialect differences
                try {
                    jdbcTemplate.execute("ALTER TABLE " + table + " ALTER COLUMN brand_id SET NULL");
                } catch (Exception ignored) {
                    log.debug("brand_id nullability already relaxed for {}", table);
                }
            }
        }
    }

    private void migrateLegacyAgenciesAndLinks() {
        List<Agency> allAgencies = agencyRepository.findAll();
        int updatedAgencies = 0;
        int createdLinks = 0;

        for (Agency agency : allAgencies) {
            boolean dirty = false;
            if (agency.getCode() == null || agency.getCode().isBlank()) {
                agency.setCode(generateUniqueAgencyCode());
                dirty = true;
            }
            if (agency.getSlug() == null || agency.getSlug().isBlank()) {
                String clean = (agency.getName() != null ? agency.getName() : "agency")
                        .toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
                agency.setSlug("@" + (clean.isEmpty() ? "agency" : clean));
                dirty = true;
            }
            if (agency.getCreatedAt() == null) {
                agency.setCreatedAt(agency.getConnectedAt() != null ? agency.getConnectedAt() : Instant.now());
                dirty = true;
            }
            if (agency.getUpdatedAt() == null) {
                agency.setUpdatedAt(Instant.now());
                dirty = true;
            }
            if ("CONNECTED".equalsIgnoreCase(agency.getStatus())) {
                agency.setStatus("ACTIVE");
                dirty = true;
            }
            if (dirty) {
                agencyRepository.save(agency);
                updatedAgencies++;
            }

            // Convert legacy brandId parent pointer into a first-class ACCEPTED BrandAgencyLink
            if (agency.getBrandId() != null && !"DRAFT".equalsIgnoreCase(agency.getStatus())) {
                List<BrandAgencyLink> existing = linkRepository.findByBrandIdAndAgencyId(agency.getBrandId(), agency.getId());
                if (existing.isEmpty()) {
                    BrandAgencyLink link = new BrandAgencyLink();
                    link.setBrandId(agency.getBrandId());
                    link.setAgencyId(agency.getId());
                    link.setInvitedEmail(agency.getContactEmail());
                    link.setInvitedName(agency.getName());
                    link.setInitiatedByType("BRAND");
                    link.setStatus("ACCEPTED");
                    link.setRoleBadge(agency.getRoleBadge());
                    link.setScopeDescription(agency.getScopeDescription());
                    link.setCreatedAt(agency.getConnectedAt() != null ? agency.getConnectedAt() : Instant.now());
                    link.setRespondedAt(link.getCreatedAt());
                    linkRepository.save(link);
                    createdLinks++;
                }
            }
        }
        if (updatedAgencies > 0 || createdLinks > 0) {
            log.info("Tenant decoupling migration: normalized {} agencies and created {} partner links.", updatedAgencies, createdLinks);
        }
    }

    private void backfillOwnershipMetadata() {
        int createdShares = 0;

        // Creators
        List<Creator> creators = creatorRepository.findAll();
        Map<UUID, Creator> creatorById = new HashMap<>();
        for (Creator c : creators) {
            creatorById.put(c.getId(), c);
            boolean dirty = false;
            boolean isAgencyOwned = c.getAgencyId() != null;
            String expectedType = isAgencyOwned ? "AGENCY" : "BRAND";
            UUID expectedOwner = isAgencyOwned ? c.getAgencyId() : c.getBrandId();
            if (expectedOwner != null && (!expectedType.equalsIgnoreCase(c.getOwnerType()) || !expectedOwner.equals(c.getOwnerId()))) {
                c.setOwnerType(expectedType);
                c.setOwnerId(expectedOwner);
                dirty = true;
            }
            if (dirty) {
                creatorRepository.save(c);
            }
            // If legacy creator was owned by an agency AND scoped to a brand, ensure a live CREATOR share exists
            if (isAgencyOwned && c.getBrandId() != null) {
                Optional<DeliverableShare> existingShare = deliverableShareRepository
                        .findFirstByShareScopeAndCreatorIdAndDeliverableIdAndTargetTypeAndTargetIdAndStatus(
                                "CREATOR", c.getId(), null, "BRAND", c.getBrandId(), "ACTIVE");
                if (existingShare.isEmpty()) {
                    DeliverableShare share = new DeliverableShare();
                    share.setShareScope("CREATOR");
                    share.setCreatorId(c.getId());
                    share.setDeliverableId(null);
                    share.setSourceOwnerType("AGENCY");
                    share.setSourceOwnerId(c.getAgencyId());
                    share.setTargetType("BRAND");
                    share.setTargetId(c.getBrandId());
                    share.setIncludeSpend(true);
                    share.setStatus("ACTIVE");
                    share.setSharedBy("system-migration");
                    deliverableShareRepository.save(share);
                    createdShares++;
                }
            }
        }

        // Campaigns
        for (Campaign camp : campaignRepository.findAll()) {
            boolean isAgencyOwned = camp.getAgencyId() != null && camp.getBrandId() == null;
            String expectedType = isAgencyOwned ? "AGENCY" : "BRAND";
            UUID expectedOwner = isAgencyOwned ? camp.getAgencyId() : camp.getBrandId();
            if (expectedOwner != null && (!expectedType.equalsIgnoreCase(camp.getOwnerType()) || !expectedOwner.equals(camp.getOwnerId()))) {
                camp.setOwnerType(expectedType);
                camp.setOwnerId(expectedOwner);
                campaignRepository.save(camp);
            }
        }

        // Deliverables
        for (ReelDeliverable reel : reelRepository.findAll()) {
            Creator creator = reel.getCreatorId() != null ? creatorById.get(reel.getCreatorId()) : null;
            boolean dirty = false;
            if (creator != null && "AGENCY".equalsIgnoreCase(creator.getOwnerType()) && creator.getAgencyId() != null) {
                if (!creator.getAgencyId().equals(reel.getAgencyId())) {
                    reel.setAgencyId(creator.getAgencyId());
                    dirty = true;
                }
                if (!"AGENCY".equalsIgnoreCase(reel.getOwnerType()) || !creator.getAgencyId().equals(reel.getOwnerId())) {
                    reel.setOwnerType("AGENCY");
                    reel.setOwnerId(creator.getAgencyId());
                    dirty = true;
                }
            } else if (reel.getBrandId() != null) {
                if (!"BRAND".equalsIgnoreCase(reel.getOwnerType()) || !reel.getBrandId().equals(reel.getOwnerId())) {
                    reel.setOwnerType("BRAND");
                    reel.setOwnerId(reel.getBrandId());
                    dirty = true;
                }
            }
            if (dirty) {
                reelRepository.save(reel);
            }
        }

        // Shared Reports
        for (SharedReport sr : sharedReportRepository.findAll()) {
            boolean isAgencyOwned = sr.getAgencyId() != null && sr.getBrandId() == null;
            String expectedType = isAgencyOwned ? "AGENCY" : "BRAND";
            UUID expectedOwner = isAgencyOwned ? sr.getAgencyId() : sr.getBrandId();
            if (expectedOwner != null && (!expectedType.equalsIgnoreCase(sr.getOwnerType()) || !expectedOwner.equals(sr.getOwnerId()))) {
                sr.setOwnerType(expectedType);
                sr.setOwnerId(expectedOwner);
                sharedReportRepository.save(sr);
            }
        }

        // Audit Logs
        for (AuditLog al : auditLogRepository.findAll()) {
            boolean isAgencyOwned = al.getAgencyId() != null && al.getBrandId() == null;
            String expectedType = isAgencyOwned ? "AGENCY" : "BRAND";
            UUID expectedOwner = isAgencyOwned ? al.getAgencyId() : al.getBrandId();
            if (expectedOwner != null && (!expectedType.equalsIgnoreCase(al.getOwnerType()) || !expectedOwner.equals(al.getOwnerId()))) {
                al.setOwnerType(expectedType);
                al.setOwnerId(expectedOwner);
                auditLogRepository.save(al);
            }
        }

        if (createdShares > 0) {
            log.info("Tenant decoupling migration: preserved {} legacy agency-creator shares.", createdShares);
        }
    }

    private void alignAgencyUserRoles() {
        int alignedUsers = 0;
        List<Agency> agencies = agencyRepository.findAll();
        Set<String> brandManagerEmails = new HashSet<>();
        for (Brand b : brandRepository.findAll()) {
            if (b.getManagerEmail() != null && !b.getManagerEmail().isBlank()) {
                brandManagerEmails.add(b.getManagerEmail().trim().toLowerCase(Locale.ROOT));
            }
        }

        for (Agency ag : agencies) {
            if (ag.getContactEmail() == null || ag.getContactEmail().isBlank()) continue;
            String email = ag.getContactEmail().trim().toLowerCase(Locale.ROOT);
            Optional<User> userOpt = userRepository.findByEmailIgnoreCase(email);
            if (userOpt.isEmpty()) continue;
            User user = userOpt.get();
            if ("SYSTEM_ADMIN".equalsIgnoreCase(user.getRole())) continue;

            if (!brandManagerEmails.contains(email) && !"AGENCY_MANAGER".equalsIgnoreCase(user.getRole())) {
                user.setRole("AGENCY_MANAGER");
                user.setVerified(true);
                userRepository.save(user);
                alignedUsers++;
            }
            if (ag.getManagerId() == null && "AGENCY_MANAGER".equalsIgnoreCase(user.getRole())) {
                ag.setManagerId(user.getId());
                agencyRepository.save(ag);
            }
        }
        if (alignedUsers > 0) {
            log.info("Tenant decoupling migration: aligned {} existing agency accounts to AGENCY_MANAGER.", alignedUsers);
        }
    }

    private String generateUniqueAgencyCode() {
        for (int i = 0; i < 20; i++) {
            String candidate = "AGY-" + (10000 + ThreadLocalRandom.current().nextInt(90000));
            if (agencyRepository.findByCodeIgnoreCase(candidate).isEmpty()) {
                return candidate;
            }
        }
        return "AGY-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase(Locale.ROOT);
    }
}
