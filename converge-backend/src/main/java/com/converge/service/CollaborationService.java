package com.converge.service;

import com.converge.entity.*;
import com.converge.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;
import java.util.regex.Pattern;

@Service
public class CollaborationService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");

    private final BrandRepository brandRepository;
    private final AgencyRepository agencyRepository;
    private final CreatorRepository creatorRepository;
    private final ReelDeliverableRepository reelRepository;
    private final CampaignRepository campaignRepository;
    private final CampaignCreatorRepository campaignCreatorRepository;
    private final BrandAgencyLinkRepository linkRepository;
    private final CampaignShareRepository campaignShareRepository;
    private final DeliverableShareRepository deliverableShareRepository;
    private final UserRepository userRepository;
    private final EmailService emailService;
    private final BrandService brandService;

    @Autowired
    public CollaborationService(
            BrandRepository brandRepository,
            AgencyRepository agencyRepository,
            CreatorRepository creatorRepository,
            ReelDeliverableRepository reelRepository,
            CampaignRepository campaignRepository,
            CampaignCreatorRepository campaignCreatorRepository,
            BrandAgencyLinkRepository linkRepository,
            CampaignShareRepository campaignShareRepository,
            DeliverableShareRepository deliverableShareRepository,
            UserRepository userRepository,
            EmailService emailService,
            BrandService brandService) {
        this.brandRepository = brandRepository;
        this.agencyRepository = agencyRepository;
        this.creatorRepository = creatorRepository;
        this.reelRepository = reelRepository;
        this.campaignRepository = campaignRepository;
        this.campaignCreatorRepository = campaignCreatorRepository;
        this.linkRepository = linkRepository;
        this.campaignShareRepository = campaignShareRepository;
        this.deliverableShareRepository = deliverableShareRepository;
        this.userRepository = userRepository;
        this.emailService = emailService;
        this.brandService = brandService;
    }

    // ==================== 1. TWO-WAY PARTNER HANDSHAKE ====================

    public Map<String, Object> listLinks(String workspaceTypeRaw, UUID workspaceId, Authentication auth) {
        String wsType = normalizeWorkspaceType(workspaceTypeRaw);
        requireWorkspaceOwner(wsType, workspaceId, auth);

        List<BrandAgencyLink> all = "BRAND".equals(wsType)
                ? linkRepository.findByBrandIdOrderByCreatedAtDesc(workspaceId)
                : linkRepository.findByAgencyIdOrderByCreatedAtDesc(workspaceId);

        List<Map<String, Object>> connected = new ArrayList<>();
        List<Map<String, Object>> incoming = new ArrayList<>();
        List<Map<String, Object>> outgoing = new ArrayList<>();

        for (BrandAgencyLink link : all) {
            Map<String, Object> dto = toLinkDto(link, wsType);
            if ("ACCEPTED".equalsIgnoreCase(link.getStatus())) {
                connected.add(dto);
            } else if ("PENDING".equalsIgnoreCase(link.getStatus())) {
                if (wsType.equalsIgnoreCase(link.getInitiatedByType())) {
                    outgoing.add(dto);
                } else {
                    incoming.add(dto);
                }
            }
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("connected", connected);
        out.put("incomingRequests", incoming);
        out.put("outgoingRequests", outgoing);
        return out;
    }

    @Transactional
    public Map<String, Object> invitePartner(Map<String, String> payload, Authentication auth) {
        if (payload == null) throw new IllegalArgumentException("Invitation details are required.");
        String wsType = normalizeWorkspaceType(payload.get("workspaceType"));
        UUID wsId = parseUuid(payload.get("workspaceId"), "Workspace ID");
        requireWorkspaceOwner(wsType, wsId, auth);

        String identifier = strVal(payload.containsKey("partnerIdentifier")
                ? payload.get("partnerIdentifier")
                : payload.get("email"));
        if (identifier.isEmpty()) {
            throw new IllegalArgumentException("Enter the partner's email address or workspace code (e.g. AGY-12345 / BRD-12345).");
        }

        String roleBadge = strVal(payload.get("roleBadge"));
        String scopeDesc = strVal(payload.get("scopeDescription"));
        String providedPartnerName = strVal(payload.get("partnerName"));
        String callerEmail = brandService.resolveActor(auth, "Workspace Manager");
        UUID callerUserId = userRepository.findByEmailIgnoreCase(callerEmail).map(User::getId).orElse(null);

        if ("BRAND".equals(wsType)) {
            Brand brand = brandService.getBrand(wsId);
            Agency targetAgency = resolveTargetAgency(identifier);
            String targetEmail = targetAgency != null
                    ? (targetAgency.getContactEmail() != null ? targetAgency.getContactEmail().trim().toLowerCase(Locale.ROOT) : "")
                    : identifier.trim().toLowerCase(Locale.ROOT);
            if (targetAgency == null && !EMAIL_PATTERN.matcher(targetEmail).matches()) {
                throw new IllegalArgumentException("No Agency workspace found for code \"" + identifier + "\". Enter a valid email or AGY-XXXXX code.");
            }
            if (brand.getManagerEmail() != null && brand.getManagerEmail().equalsIgnoreCase(targetEmail)) {
                throw new IllegalArgumentException("You cannot invite your own email address.");
            }
            if (targetAgency != null) {
                checkNoActiveOrPendingLink(wsId, targetAgency.getId());
            } else {
                boolean dupPending = linkRepository.findByBrandIdOrderByCreatedAtDesc(wsId).stream()
                        .anyMatch(l -> "PENDING".equalsIgnoreCase(l.getStatus())
                                && targetEmail.equalsIgnoreCase(l.getInvitedEmail()));
                if (dupPending) {
                    throw new IllegalArgumentException("A pending invitation has already been sent to " + targetEmail + ".");
                }
            }

            String rawToken = generateRawToken();
            BrandAgencyLink link = new BrandAgencyLink();
            link.setBrandId(wsId);
            link.setAgencyId(targetAgency != null ? targetAgency.getId() : null);
            link.setInvitedEmail(targetEmail);
            link.setInvitedName(targetAgency != null ? targetAgency.getName() : (!providedPartnerName.isEmpty() ? providedPartnerName : targetEmail));
            link.setInitiatedByType("BRAND");
            link.setInitiatedByUserId(callerUserId);
            link.setStatus("PENDING");
            link.setRoleBadge(roleBadge.isEmpty() ? "Partner Agency" : roleBadge);
            link.setScopeDescription(scopeDesc);
            link.setInviteToken(AuthService.sha256Hex(rawToken));
            link.setInviteExpiresAt(Instant.now().plusSeconds(7L * 24 * 60 * 60));
            BrandAgencyLink saved = linkRepository.save(link);

            brandService.recordAudit(wsId, targetAgency != null ? targetAgency.getId() : null,
                    "AGENCY_PERMISSION", "Partner Invite Sent", "Pending",
                    brand.getName() + " invited " + saved.getInvitedName() + " (" + targetEmail + ") to collaborate.",
                    callerEmail, "Collaboration");

            if (!targetEmail.isEmpty()) {
                final String recipName = targetAgency != null ? targetAgency.getContactName() : providedPartnerName;
                dispatchAfterCommit(() -> emailService.sendPartnerInviteEmail(
                        targetEmail, recipName, brand.getName(), "BRAND", "AGENCY", rawToken));
            }
            return toLinkDto(saved, "BRAND");
        } else {
            Agency agency = brandService.getAgency(wsId);
            Brand targetBrand = resolveTargetBrand(identifier);
            String targetEmail = targetBrand != null
                    ? (targetBrand.getManagerEmail() != null ? targetBrand.getManagerEmail().trim().toLowerCase(Locale.ROOT) : "")
                    : identifier.trim().toLowerCase(Locale.ROOT);
            if (targetBrand == null && !EMAIL_PATTERN.matcher(targetEmail).matches()) {
                throw new IllegalArgumentException("No Brand workspace found for code \"" + identifier + "\". Enter a valid email or BRD-XXXXX code.");
            }
            if (agency.getContactEmail() != null && agency.getContactEmail().equalsIgnoreCase(targetEmail)) {
                throw new IllegalArgumentException("You cannot invite your own email address.");
            }
            if (targetBrand != null) {
                checkNoActiveOrPendingLink(targetBrand.getId(), wsId);
            } else {
                boolean dupPending = linkRepository.findByAgencyIdOrderByCreatedAtDesc(wsId).stream()
                        .anyMatch(l -> "PENDING".equalsIgnoreCase(l.getStatus())
                                && targetEmail.equalsIgnoreCase(l.getInvitedEmail()));
                if (dupPending) {
                    throw new IllegalArgumentException("A pending invitation has already been sent to " + targetEmail + ".");
                }
            }

            String rawToken = generateRawToken();
            BrandAgencyLink link = new BrandAgencyLink();
            link.setBrandId(targetBrand != null ? targetBrand.getId() : null);
            link.setAgencyId(wsId);
            link.setInvitedEmail(targetEmail);
            link.setInvitedName(targetBrand != null ? targetBrand.getName() : (!providedPartnerName.isEmpty() ? providedPartnerName : targetEmail));
            link.setInitiatedByType("AGENCY");
            link.setInitiatedByUserId(callerUserId);
            link.setStatus("PENDING");
            link.setRoleBadge(roleBadge.isEmpty() ? agency.getRoleBadge() : roleBadge);
            link.setScopeDescription(scopeDesc);
            link.setInviteToken(AuthService.sha256Hex(rawToken));
            link.setInviteExpiresAt(Instant.now().plusSeconds(7L * 24 * 60 * 60));
            BrandAgencyLink saved = linkRepository.save(link);

            brandService.recordAudit(targetBrand != null ? targetBrand.getId() : null, wsId,
                    "AGENCY_PERMISSION", "Partner Invite Sent", "Pending",
                    agency.getName() + " invited " + saved.getInvitedName() + " (" + targetEmail + ") to collaborate.",
                    callerEmail, "Collaboration");

            if (!targetEmail.isEmpty()) {
                final String recipName = targetBrand != null ? targetBrand.getManagerName() : providedPartnerName;
                dispatchAfterCommit(() -> emailService.sendPartnerInviteEmail(
                        targetEmail, recipName, agency.getName(), "AGENCY", "BRAND", rawToken));
            }
            return toLinkDto(saved, "AGENCY");
        }
    }

    @Transactional
    public Map<String, Object> acceptLink(UUID linkId, Authentication auth) {
        BrandAgencyLink link = linkRepository.findById(linkId)
                .orElseThrow(() -> new IllegalArgumentException("Partner invitation not found."));
        if (!"PENDING".equalsIgnoreCase(link.getStatus())) {
            throw new IllegalArgumentException("This invitation is no longer pending.");
        }
        if (link.getInviteExpiresAt() != null && !link.getInviteExpiresAt().isAfter(Instant.now())) {
            throw new IllegalArgumentException("This invitation has expired. Ask the workspace owner to send a new one.");
        }

        // Only the recipient side can accept
        String recipientType = "BRAND".equalsIgnoreCase(link.getInitiatedByType()) ? "AGENCY" : "BRAND";
        UUID recipientId = "AGENCY".equals(recipientType) ? link.getAgencyId() : link.getBrandId();
        if (recipientId == null) {
            // Try resolving caller's workspace if they just created one
            if ("AGENCY".equals(recipientType)) {
                List<Agency> owned = brandService.findCallerOwnedAgencies(auth);
                if (!owned.isEmpty()) {
                    recipientId = owned.get(0).getId();
                    link.setAgencyId(recipientId);
                }
            } else {
                List<Brand> owned = brandService.findCallerOwnedBrands(auth);
                if (!owned.isEmpty()) {
                    recipientId = owned.get(0).getId();
                    link.setBrandId(recipientId);
                }
            }
        }
        if (recipientId == null) {
            throw new AccessDeniedException("Create or activate your workspace before accepting this invitation.");
        }
        requireWorkspaceOwner(recipientType, recipientId, auth);

        link.setStatus("ACCEPTED");
        link.setRespondedAt(Instant.now());
        BrandAgencyLink saved = linkRepository.save(link);

        String brandName = brandService.resolveWorkspaceDisplayName("BRAND", saved.getBrandId());
        String agencyName = brandService.resolveWorkspaceDisplayName("AGENCY", saved.getAgencyId());
        String actor = brandService.resolveActor(auth, "Workspace Manager");
        brandService.recordAudit(saved.getBrandId(), saved.getAgencyId(), "AGENCY_PERMISSION",
                "Partnership Connected", "Connected",
                brandName + " and " + agencyName + " connected for collaboration.",
                actor, "Collaboration");
        return toLinkDto(saved, recipientType);
    }

    @Transactional
    public Map<String, Object> declineLink(UUID linkId, Authentication auth) {
        BrandAgencyLink link = linkRepository.findById(linkId)
                .orElseThrow(() -> new IllegalArgumentException("Partner invitation not found."));
        if (!"PENDING".equalsIgnoreCase(link.getStatus())) {
            throw new IllegalArgumentException("This invitation is no longer pending.");
        }
        requireEitherLinkParticipant(link, auth);
        link.setStatus("DECLINED");
        link.setRespondedAt(Instant.now());
        BrandAgencyLink saved = linkRepository.save(link);
        return toLinkDto(saved, "BRAND".equalsIgnoreCase(link.getInitiatedByType()) ? "BRAND" : "AGENCY");
    }

    @Transactional
    public Map<String, Object> disconnectLink(UUID linkId, Authentication auth) {
        BrandAgencyLink link = linkRepository.findById(linkId)
                .orElseThrow(() -> new IllegalArgumentException("Partner connection not found."));
        requireEitherLinkParticipant(link, auth);

        link.setStatus("DISCONNECTED");
        link.setDisconnectedAt(Instant.now());
        linkRepository.save(link);

        int revokedCampaignShares = 0;
        int revokedDeliverableShares = 0;
        Instant now = Instant.now();

        if (link.getBrandId() != null && link.getAgencyId() != null) {
            UUID brandId = link.getBrandId();
            UUID agencyId = link.getAgencyId();

            // Revoke Brand -> Agency & Agency -> Brand campaign shares
            for (CampaignShare cs : campaignShareRepository.findByOwnerTypeAndOwnerIdAndStatusOrderByCreatedAtDesc("BRAND", brandId, "ACTIVE")) {
                if ("AGENCY".equalsIgnoreCase(cs.getPartnerType()) && agencyId.equals(cs.getPartnerId())) {
                    cs.setStatus("REVOKED");
                    cs.setRevokedAt(now);
                    campaignShareRepository.save(cs);
                    revokedCampaignShares++;
                }
            }
            for (CampaignShare cs : campaignShareRepository.findByOwnerTypeAndOwnerIdAndStatusOrderByCreatedAtDesc("AGENCY", agencyId, "ACTIVE")) {
                if ("BRAND".equalsIgnoreCase(cs.getPartnerType()) && brandId.equals(cs.getPartnerId())) {
                    cs.setStatus("REVOKED");
                    cs.setRevokedAt(now);
                    campaignShareRepository.save(cs);
                    revokedCampaignShares++;
                }
            }

            // Revoke Agency -> Brand & Brand -> Agency live deliverable shares
            for (DeliverableShare ds : deliverableShareRepository.findBySourceOwnerTypeAndSourceOwnerIdAndStatusOrderByCreatedAtDesc("AGENCY", agencyId, "ACTIVE")) {
                if ("BRAND".equalsIgnoreCase(ds.getTargetType()) && brandId.equals(ds.getTargetId())) {
                    ds.setStatus("REVOKED");
                    ds.setRevokedAt(now);
                    deliverableShareRepository.save(ds);
                    revokedDeliverableShares++;
                }
            }
            for (DeliverableShare ds : deliverableShareRepository.findBySourceOwnerTypeAndSourceOwnerIdAndStatusOrderByCreatedAtDesc("BRAND", brandId, "ACTIVE")) {
                if ("AGENCY".equalsIgnoreCase(ds.getTargetType()) && agencyId.equals(ds.getTargetId())) {
                    ds.setStatus("REVOKED");
                    ds.setRevokedAt(now);
                    deliverableShareRepository.save(ds);
                    revokedDeliverableShares++;
                }
            }

            String brandName = brandService.resolveWorkspaceDisplayName("BRAND", brandId);
            String agencyName = brandService.resolveWorkspaceDisplayName("AGENCY", agencyId);
            String actor = brandService.resolveActor(auth, "Workspace Manager");
            brandService.recordAudit(brandId, agencyId, "AGENCY_PERMISSION",
                    "Partnership Disconnected", "Disconnected",
                    brandName + " and " + agencyName + " disconnected (" + revokedCampaignShares + " campaign share(s) and " + revokedDeliverableShares + " deliverable share(s) revoked).",
                    actor, "Collaboration");
        }

        return Map.of(
                "disconnected", true,
                "revokedCampaignShares", revokedCampaignShares,
                "revokedDeliverableShares", revokedDeliverableShares
        );
    }

    // ==================== 2. BIDIRECTIONAL SHARED CAMPAIGNS ====================

    public List<Map<String, Object>> listCampaignShares(UUID campaignId, Authentication auth) {
        Campaign camp = getCampaign(campaignId);
        requireCampaignOwner(camp, auth);
        return campaignShareRepository.findByCampaignIdAndStatusOrderByCreatedAtDesc(campaignId, "ACTIVE").stream()
                .map(cs -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", cs.getId());
                    m.put("campaignId", cs.getCampaignId());
                    m.put("partnerType", cs.getPartnerType());
                    m.put("partnerId", cs.getPartnerId());
                    m.put("partnerName", brandService.resolveWorkspaceDisplayName(cs.getPartnerType(), cs.getPartnerId()));
                    m.put("canContribute", cs.isCanContribute());
                    m.put("includeSpend", cs.isIncludeSpend());
                    m.put("createdAt", cs.getCreatedAt());
                    return m;
                })
                .toList();
    }

    @Transactional
    public Map<String, Object> shareCampaign(UUID campaignId, Map<String, Object> payload, Authentication auth) {
        Campaign camp = getCampaign(campaignId);
        requireCampaignOwner(camp, auth);
        if (payload == null) throw new IllegalArgumentException("Share details are required.");

        UUID partnerId = parseUuid(strVal(payload.get("partnerId")), "Partner workspace ID");
        String ownerType = camp.getOwnerType();
        UUID ownerId = camp.getOwnerId();
        String partnerType = "BRAND".equalsIgnoreCase(ownerType) ? "AGENCY" : "BRAND";

        UUID brandId = "BRAND".equalsIgnoreCase(ownerType) ? ownerId : partnerId;
        UUID agencyId = "AGENCY".equalsIgnoreCase(ownerType) ? ownerId : partnerId;
        requireAcceptedPartnerLink(brandId, agencyId);

        boolean includeSpend = Boolean.TRUE.equals(payload.get("includeSpend"))
                || "true".equalsIgnoreCase(strVal(payload.get("includeSpend")));
        // Brand-owned shared campaigns allow connected Agencies to contribute their own creators & Reels;
        // Agency-owned shared campaigns give the connected Brand live read-only visibility.
        boolean canContribute = "BRAND".equalsIgnoreCase(ownerType);

        CampaignShare share = campaignShareRepository
                .findFirstByCampaignIdAndPartnerTypeAndPartnerIdAndStatus(campaignId, partnerType, partnerId, "ACTIVE")
                .orElseGet(CampaignShare::new);
        share.setCampaignId(campaignId);
        share.setOwnerType(ownerType);
        share.setOwnerId(ownerId);
        share.setPartnerType(partnerType);
        share.setPartnerId(partnerId);
        share.setCanContribute(canContribute);
        share.setIncludeSpend(includeSpend);
        share.setStatus("ACTIVE");
        share.setSharedBy(brandService.resolveActor(auth, "Workspace Manager"));
        CampaignShare saved = campaignShareRepository.save(share);

        String partnerName = brandService.resolveWorkspaceDisplayName(partnerType, partnerId);
        brandService.recordAudit(brandId, agencyId, "SYSTEM", "Campaign Shared", "Shared",
                "Shared campaign \"" + camp.getName() + "\" with " + partnerName + ".",
                saved.getSharedBy(), "Campaign Share");

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", saved.getId());
        out.put("campaignId", saved.getCampaignId());
        out.put("partnerType", saved.getPartnerType());
        out.put("partnerId", saved.getPartnerId());
        out.put("partnerName", partnerName);
        out.put("canContribute", saved.isCanContribute());
        out.put("includeSpend", saved.isIncludeSpend());
        out.put("createdAt", saved.getCreatedAt());
        return out;
    }

    @Transactional
    public void revokeCampaignShare(UUID campaignId, UUID shareId, Authentication auth) {
        Campaign camp = getCampaign(campaignId);
        requireCampaignOwner(camp, auth);
        CampaignShare share = campaignShareRepository.findById(shareId)
                .orElseThrow(() -> new IllegalArgumentException("Campaign share not found."));
        if (!campaignId.equals(share.getCampaignId())) {
            throw new AccessDeniedException("Share does not belong to this campaign.");
        }
        share.setStatus("REVOKED");
        share.setRevokedAt(Instant.now());
        campaignShareRepository.save(share);

        // Also revoke deliverables contributed specifically to this campaign by that partner
        if ("AGENCY".equalsIgnoreCase(share.getPartnerType())) {
            for (DeliverableShare ds : deliverableShareRepository.findByTargetCampaignIdAndStatusOrderByCreatedAtDesc(campaignId, "ACTIVE")) {
                if ("AGENCY".equalsIgnoreCase(ds.getSourceOwnerType()) && share.getPartnerId().equals(ds.getSourceOwnerId())) {
                    ds.setStatus("REVOKED");
                    ds.setRevokedAt(Instant.now());
                    deliverableShareRepository.save(ds);
                }
            }
        }
    }

    @Transactional
    public Map<String, Object> contributeToSharedCampaign(UUID campaignId, Map<String, Object> payload, Authentication auth) {
        Campaign camp = getCampaign(campaignId);
        if (!"BRAND".equalsIgnoreCase(camp.getOwnerType()) || camp.getBrandId() == null) {
            throw new IllegalArgumentException("Contributions are only supported on Brand-owned shared campaigns.");
        }
        if (payload == null) throw new IllegalArgumentException("Contribution details are required.");

        UUID agencyId = parseUuid(strVal(payload.get("agencyId")), "Agency ID");
        brandService.requireAgencyOwnerAccess(agencyId, auth);
        requireAcceptedPartnerLink(camp.getBrandId(), agencyId);

        CampaignShare activeCampShare = campaignShareRepository
                .findFirstByCampaignIdAndPartnerTypeAndPartnerIdAndStatus(campaignId, "AGENCY", agencyId, "ACTIVE")
                .orElseThrow(() -> new AccessDeniedException("This campaign is not actively shared with your agency."));
        if (!activeCampShare.isCanContribute()) {
            throw new AccessDeniedException("Your agency does not have contribution permissions for this campaign.");
        }

        UUID creatorId = parseUuid(strVal(payload.get("creatorId")), "Creator ID");
        Creator creator = creatorRepository.findById(creatorId)
                .orElseThrow(() -> new IllegalArgumentException("Creator not found."));
        if (!agencyId.equals(creator.getAgencyId())) {
            throw new AccessDeniedException("You can only contribute creators from your own agency roster.");
        }

        boolean includeSpend = Boolean.TRUE.equals(payload.get("includeSpend"))
                || "true".equalsIgnoreCase(strVal(payload.get("includeSpend")));
        Double quotedCost = payload.get("quotedCost") != null && !strVal(payload.get("quotedCost")).isEmpty()
                ? brandService.parseNullablePositiveDouble(payload.get("quotedCost"))
                : null;
        int expectedReels = 1;
        if (payload.get("expectedReels") != null && !strVal(payload.get("expectedReels")).isEmpty()) {
            expectedReels = Math.max(1, Integer.parseInt(strVal(payload.get("expectedReels"))));
        }

        // Link creator assignment on CampaignCreator
        CampaignCreator cc = campaignCreatorRepository.findByCampaignIdAndCreatorId(campaignId, creatorId)
                .orElseGet(CampaignCreator::new);
        cc.setCampaignId(campaignId);
        cc.setBrandId(camp.getBrandId());
        cc.setAgencyId(agencyId);
        cc.setContributingAgencyId(agencyId);
        cc.setCreatorId(creatorId);
        cc.setExpectedReels(expectedReels);
        cc.setIncludeSpend(includeSpend);
        cc.setQuotedCost(quotedCost);
        if (includeSpend && quotedCost != null) {
            cc.setAgreedCost(quotedCost);
        }
        campaignCreatorRepository.save(cc);

        // Share specific deliverableIds OR entire creator live into the brand's campaign
        List<UUID> deliverableIds = extractUuidList(payload.get("deliverableIds"));
        String actor = brandService.resolveActor(auth, "Agency Manager");
        List<DeliverableShare> createdShares = new ArrayList<>();

        if (deliverableIds.isEmpty()) {
            DeliverableShare share = upsertDeliverableShare(
                    "CREATOR", creatorId, null, "AGENCY", agencyId, "BRAND", camp.getBrandId(),
                    campaignId, includeSpend, quotedCost, actor);
            createdShares.add(share);
        } else {
            for (UUID delId : deliverableIds) {
                ReelDeliverable reel = reelRepository.findById(delId)
                        .orElseThrow(() -> new IllegalArgumentException("Deliverable not found."));
                if (!creatorId.equals(reel.getCreatorId()) || !agencyId.equals(reel.getAgencyId())) {
                    throw new AccessDeniedException("Selected deliverable does not belong to this agency creator.");
                }
                DeliverableShare share = upsertDeliverableShare(
                        "DELIVERABLE", creatorId, delId, "AGENCY", agencyId, "BRAND", camp.getBrandId(),
                        campaignId, includeSpend, quotedCost, actor);
                createdShares.add(share);
            }
        }

        brandService.recordAudit(camp.getBrandId(), agencyId, "CREATOR_LINK",
                "Agency Contributed to Campaign", "Contributed",
                brandService.resolveWorkspaceDisplayName("AGENCY", agencyId) + " contributed " + creator.getHandle()
                        + " to campaign \"" + camp.getName() + "\".",
                actor, "Campaign Share");

        return Map.of(
                "contributed", true,
                "campaignId", campaignId,
                "creatorId", creatorId,
                "sharesCreated", createdShares.size()
        );
    }

    @Transactional
    public Map<String, Object> getUnifiedCampaignDetail(UUID campaignId, Authentication auth) {
        Campaign camp = getCampaign(campaignId);
        boolean admin = brandService.isAdmin(auth);
        boolean isBrandOwned = !"AGENCY".equalsIgnoreCase(camp.getOwnerType());

        boolean isOwner = admin || (isBrandOwned
                ? (camp.getBrandId() != null && brandService.findCallerOwnedBrands(auth).stream().anyMatch(b -> b.getId().equals(camp.getBrandId())))
                : (camp.getAgencyId() != null && brandService.findCallerOwnedAgencies(auth).stream().anyMatch(a -> a.getId().equals(camp.getAgencyId()))));

        CampaignShare callerPartnerShare = null;
        if (!isOwner) {
            List<CampaignShare> activeShares = campaignShareRepository.findByCampaignIdAndStatusOrderByCreatedAtDesc(campaignId, "ACTIVE");
            Set<UUID> callerBrands = new HashSet<>();
            for (Brand b : brandService.findCallerOwnedBrands(auth)) callerBrands.add(b.getId());
            Set<UUID> callerAgencies = new HashSet<>();
            for (Agency a : brandService.findCallerOwnedAgencies(auth)) callerAgencies.add(a.getId());
            for (CampaignShare cs : activeShares) {
                if ("BRAND".equalsIgnoreCase(cs.getPartnerType()) && callerBrands.contains(cs.getPartnerId())) {
                    callerPartnerShare = cs;
                    break;
                }
                if ("AGENCY".equalsIgnoreCase(cs.getPartnerType()) && callerAgencies.contains(cs.getPartnerId())) {
                    callerPartnerShare = cs;
                    break;
                }
            }
            if (callerPartnerShare == null) {
                throw new AccessDeniedException("You do not have access to this campaign.");
            }
            if ("DRAFT".equalsIgnoreCase(camp.getStatus())) {
                throw new AccessDeniedException("This campaign is currently in draft status.");
            }
        }

        // Gather creators & reels visible to this caller
        Map<UUID, Creator> creatorMap = new LinkedHashMap<>();
        Map<UUID, ReelDeliverable> reelMap = new LinkedHashMap<>();

        if (isBrandOwned) {
            if (isOwner) {
                for (Creator c : creatorRepository.findByBrandIdOrderByLinkedAtDesc(camp.getBrandId())) {
                    if (c.getId() != null) creatorMap.put(c.getId(), c);
                }
                for (ReelDeliverable r : reelRepository.findByBrandIdOrderBySyncedAtDesc(camp.getBrandId())) {
                    if (campaignId.equals(r.getCampaignId())) reelMap.put(r.getId(), r);
                }
                // Merge Agency-contributed / tagged DeliverableShares for this Brand campaign
                for (DeliverableShare ds : deliverableShareRepository.findByTargetCampaignIdAndStatusOrderByCreatedAtDesc(campaignId, "ACTIVE")) {
                    if (!"BRAND".equalsIgnoreCase(ds.getTargetType()) || !camp.getBrandId().equals(ds.getTargetId())) continue;
                    String srcName = brandService.resolveWorkspaceDisplayName(ds.getSourceOwnerType(), ds.getSourceOwnerId());
                    creatorRepository.findById(ds.getCreatorId()).ifPresent(sc ->
                            creatorMap.put(sc.getId(), brandService.cloneCreatorForPartner(sc, srcName, ds)));
                    if ("CREATOR".equalsIgnoreCase(ds.getShareScope())) {
                        for (ReelDeliverable sr : reelRepository.findByCreatorIdOrderBySyncedAtDesc(ds.getCreatorId())) {
                            reelMap.put(sr.getId(), brandService.cloneReelForPartner(sr, ds, camp));
                        }
                    } else if (ds.getDeliverableId() != null) {
                        reelRepository.findById(ds.getDeliverableId()).ifPresent(sr ->
                                reelMap.put(sr.getId(), brandService.cloneReelForPartner(sr, ds, camp)));
                    }
                }
            } else if (callerPartnerShare != null && "AGENCY".equalsIgnoreCase(callerPartnerShare.getPartnerType())) {
                // STRICT ISOLATION: Agency viewing Brand-shared campaign sees ONLY its own roster & contributions!
                UUID agId = callerPartnerShare.getPartnerId();
                for (Creator c : creatorRepository.findByAgencyIdOrderByLinkedAtDesc(agId)) {
                    if (c.getId() != null) creatorMap.put(c.getId(), c);
                }
                for (DeliverableShare ds : deliverableShareRepository.findByTargetCampaignIdAndStatusOrderByCreatedAtDesc(campaignId, "ACTIVE")) {
                    if (!"AGENCY".equalsIgnoreCase(ds.getSourceOwnerType()) || !agId.equals(ds.getSourceOwnerId())) continue;
                    if ("CREATOR".equalsIgnoreCase(ds.getShareScope())) {
                        for (ReelDeliverable sr : reelRepository.findByCreatorIdOrderBySyncedAtDesc(ds.getCreatorId())) {
                            reelMap.put(sr.getId(), sr);
                        }
                    } else if (ds.getDeliverableId() != null) {
                        reelRepository.findById(ds.getDeliverableId()).ifPresent(sr -> reelMap.put(sr.getId(), sr));
                    }
                }
            }
        } else {
            // Agency-owned campaign
            UUID agId = camp.getAgencyId();
            boolean hideSpend = !isOwner && callerPartnerShare != null && !callerPartnerShare.isIncludeSpend();
            String agName = brandService.resolveWorkspaceDisplayName("AGENCY", agId);
            for (Creator c : creatorRepository.findByAgencyIdOrderByLinkedAtDesc(agId)) {
                if (c.getId() != null) {
                    creatorMap.put(c.getId(), hideSpend ? brandService.cloneCreatorForPartner(c, agName, null) : c);
                }
            }
            for (ReelDeliverable r : reelRepository.findByAgencyIdOrderBySyncedAtDesc(agId)) {
                if (campaignId.equals(r.getCampaignId())) {
                    reelMap.put(r.getId(), hideSpend ? brandService.cloneReelForPartner(r, null, camp) : r);
                }
            }
        }

        List<ReelDeliverable> campReels = List.copyOf(reelMap.values());
        Map<UUID, List<ReelDeliverable>> reelsByCreator = new HashMap<>();
        for (ReelDeliverable r : campReels) {
            reelsByCreator.computeIfAbsent(r.getCreatorId(), k -> new ArrayList<>()).add(r);
        }

        List<CampaignCreator> assignments = campaignCreatorRepository.findByCampaignIdOrderByAssignedAtDesc(campaignId);
        List<Map<String, Object>> rosterRows = new ArrayList<>();
        Set<UUID> seenCreatorIds = new LinkedHashSet<>();

        for (CampaignCreator cc : assignments) {
            Creator c = creatorMap.get(cc.getCreatorId());
            if (c == null) continue;
            seenCreatorIds.add(c.getId());
            rosterRows.add(buildRosterRow(c, cc, reelsByCreator.getOrDefault(c.getId(), List.of()), isOwner, callerPartnerShare));
        }
        for (ReelDeliverable r : campReels) {
            if (r.getCreatorId() == null || seenCreatorIds.contains(r.getCreatorId())) continue;
            Creator c = creatorMap.get(r.getCreatorId());
            if (c == null) continue;
            seenCreatorIds.add(c.getId());
            rosterRows.add(buildRosterRow(c, null, reelsByCreator.getOrDefault(c.getId(), List.of()), isOwner, callerPartnerShare));
        }

        long totalViews = campReels.stream().mapToLong(ReelDeliverable::getViewsCount).sum();
        long totalLikes = campReels.stream().mapToLong(ReelDeliverable::getLikesCount).sum();
        long totalComments = campReels.stream().mapToLong(ReelDeliverable::getCommentsCount).sum();
        long totalInteractions = totalLikes + totalComments;
        double totalSpend = rosterRows.stream().mapToDouble(m -> ((Number) m.getOrDefault("spend", 0)).doubleValue()).sum();
        double engRate = (totalViews > 0 && totalInteractions > 0) ? Math.round((totalInteractions * 100.0 / totalViews) * 100.0) / 100.0 : 0.0;
        Double blendedCpv = (totalSpend > 0 && totalViews > 0) ? Math.round((totalSpend / totalViews) * 100.0) / 100.0 : null;
        Double blendedCpe = (totalSpend > 0 && totalInteractions > 0) ? Math.round((totalSpend / totalInteractions) * 100.0) / 100.0 : null;
        InstagramGraphService.HookRateRollup campHook = InstagramGraphService.computeViewWeightedHookRate(campReels);
        InstagramGraphService.CampaignComplianceResult compliance = InstagramGraphService.buildCampaignCompliance(camp, campReels);

        List<Map<String, Object>> sharedPartners = isOwner ? listCampaignShares(campaignId, auth) : List.of();
        List<Creator> availableToAssign = creatorMap.values().stream()
                .filter(c -> !seenCreatorIds.contains(c.getId()))
                .toList();

        int postedCreatorsCount = (int) rosterRows.stream().filter(m -> ((Number) m.getOrDefault("deliveredReels", 0)).intValue() > 0).count();
        int expectedReelsTotal = rosterRows.stream().mapToInt(m -> ((Number) m.getOrDefault("expectedReels", 1)).intValue()).sum();
        Double budgetRemaining = (camp.getBudgetAmount() != null && camp.getBudgetAmount() > 0)
                ? Math.round((camp.getBudgetAmount() - totalSpend) * 100.0) / 100.0
                : null;
        Double budgetUtilPct = (camp.getBudgetAmount() != null && camp.getBudgetAmount() > 0)
                ? Math.round((totalSpend * 1000.0 / camp.getBudgetAmount())) / 10.0
                : null;
        Double goalPct = (camp.getTargetViewsGoal() != null && camp.getTargetViewsGoal() > 0)
                ? Math.round((totalViews * 1000.0 / camp.getTargetViewsGoal())) / 10.0
                : null;

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("viewsDelivered", totalViews);
        stats.put("totalInteractions", totalInteractions);
        stats.put("totalSpend", Math.round(totalSpend));
        stats.put("budgetRemaining", budgetRemaining);
        stats.put("budgetUtilizationPct", budgetUtilPct);
        stats.put("goalProgressPct", goalPct);
        stats.put("blendedCpv", blendedCpv);
        stats.put("blendedCpe", blendedCpe);
        stats.put("engagementRate", engRate);
        stats.put("avgHookRatePct", campHook.avgHookRatePct());
        stats.put("hookMeasuredReelsCount", campHook.measuredReelsCount());
        stats.put("assignedCreatorsCount", rosterRows.size());
        stats.put("postedCreatorsCount", postedCreatorsCount);
        stats.put("expectedReelsCount", expectedReelsTotal);
        stats.put("deliverablesCount", campReels.size());

        String ownerCurrency = isBrandOwned
                ? (camp.getBrandId() != null ? brandRepository.findById(camp.getBrandId()).map(Brand::getCurrency).orElse("INR") : "INR")
                : (camp.getAgencyId() != null ? agencyRepository.findById(camp.getAgencyId()).map(Agency::getCurrency).orElse("INR") : "INR");
        String ownerDisplayName = brandService.resolveWorkspaceDisplayName(camp.getOwnerType(), camp.getOwnerId());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("campaign", camp);
        out.put("brand", Map.of(
                "id", camp.getOwnerId() != null ? camp.getOwnerId() : camp.getId(),
                "name", ownerDisplayName,
                "currency", ownerCurrency
        ));
        out.put("stats", stats);
        out.put("assignedCreators", rosterRows);
        out.put("deliverables", campReels);
        out.put("reelDeltas", isBrandOwned
                ? brandService.buildBrandReelDeltasMap(camp.getBrandId(), campReels)
                : brandService.buildAgencyReelDeltasMap(camp.getAgencyId(), campReels));
        out.put("availableCreators", availableToAssign);
        out.put("complianceSummary", compliance.summary());
        out.put("deliverableCompliance", compliance.deliverableCompliance());
        out.put("hashtagAnalytics", InstagramGraphService.buildHashtagAnalytics(campReels));
        out.put("sharedPartners", sharedPartners);
        out.put("canManage", isOwner);
        out.put("canContribute", !isOwner && callerPartnerShare != null && callerPartnerShare.isCanContribute());
        out.put("sharedWithMe", !isOwner);
        out.put("sharedByName", !isOwner ? ownerDisplayName : "");
        return out;
    }

    private Map<String, Object> buildRosterRow(
            Creator c,
            CampaignCreator cc,
            List<ReelDeliverable> creatorReels,
            boolean isOwner,
            CampaignShare callerShare) {
        long views = creatorReels.stream().mapToLong(ReelDeliverable::getViewsCount).sum();
        long likes = creatorReels.stream().mapToLong(ReelDeliverable::getLikesCount).sum();
        long comments = creatorReels.stream().mapToLong(ReelDeliverable::getCommentsCount).sum();
        long interactions = likes + comments;
        boolean hideSpend = !isOwner && callerShare != null && !callerShare.isIncludeSpend();
        double spend = 0.0;
        if (!hideSpend) {
            if (cc != null && cc.getAgreedCost() != null && cc.getAgreedCost() > 0) {
                spend = cc.getAgreedCost();
            } else if ("PER_DELIVERABLE".equals(c.getCostMode())) {
                for (ReelDeliverable r : creatorReels) {
                    Double rc = r.getCostQuoted() != null ? r.getCostQuoted() : c.getCostQuoted();
                    if (rc != null && rc > 0) spend += rc;
                }
            } else if (c.getCostQuoted() != null && c.getCostQuoted() > 0) {
                spend = c.getCostQuoted();
            }
        }
        InstagramGraphService.HookRateRollup creatorHook = InstagramGraphService.computeViewWeightedHookRate(creatorReels);
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("assignment", cc);
        row.put("creator", c);
        row.put("assignmentId", cc != null ? cc.getId() : null);
        row.put("reelsCount", creatorReels.size());
        row.put("expectedReels", cc != null ? cc.getExpectedReels() : Math.max(1, creatorReels.size()));
        row.put("deliveredReels", creatorReels.size());
        row.put("agreedCost", hideSpend ? null : (cc != null ? cc.getAgreedCost() : null));
        row.put("notes", cc != null ? cc.getNotes() : "");
        row.put("viewsCount", views);
        row.put("likesCount", likes);
        row.put("commentsCount", comments);
        row.put("interactionsCount", interactions);
        row.put("hookRatePct", creatorHook.avgHookRatePct());
        row.put("calculatedSpend", hideSpend ? null : (spend > 0 ? Math.round(spend) : null));
        row.put("spend", Math.round(spend));
        row.put("cpv", (spend > 0 && views > 0) ? Math.round((spend / views) * 100.0) / 100.0 : null);
        row.put("status", creatorReels.isEmpty() ? "PENDING_POST" : "POSTED");
        return row;
    }

    // ==================== 3. DIRECT LIVE DELIVERABLE / CREATOR SHARING ====================

    public Map<String, Object> listDeliverableShares(String workspaceTypeRaw, UUID workspaceId, Authentication auth) {
        String wsType = normalizeWorkspaceType(workspaceTypeRaw);
        requireWorkspaceOwner(wsType, workspaceId, auth);

        List<Map<String, Object>> outgoing = deliverableShareRepository
                .findBySourceOwnerTypeAndSourceOwnerIdAndStatusOrderByCreatedAtDesc(wsType, workspaceId, "ACTIVE")
                .stream()
                .map(s -> toShareDto(s, "OUTGOING"))
                .toList();
        List<Map<String, Object>> incoming = deliverableShareRepository
                .findByTargetTypeAndTargetIdAndStatusOrderByCreatedAtDesc(wsType, workspaceId, "ACTIVE")
                .stream()
                .map(s -> toShareDto(s, "INCOMING"))
                .toList();

        return Map.of("outgoing", outgoing, "incoming", incoming);
    }

    @Transactional
    public List<Map<String, Object>> createDeliverableShares(Map<String, Object> payload, Authentication auth) {
        if (payload == null) throw new IllegalArgumentException("Share details are required.");

        String sourceType = normalizeWorkspaceType(strVal(payload.get("sourceOwnerType")));
        UUID sourceId = parseUuid(strVal(payload.get("sourceOwnerId")), "Source workspace ID");
        requireWorkspaceOwner(sourceType, sourceId, auth);

        String targetType = "BRAND".equals(sourceType) ? "AGENCY" : "BRAND";
        UUID targetId = parseUuid(strVal(payload.get("targetId")), "Partner workspace ID");
        UUID brandId = "BRAND".equals(sourceType) ? sourceId : targetId;
        UUID agencyId = "AGENCY".equals(sourceType) ? sourceId : targetId;
        requireAcceptedPartnerLink(brandId, agencyId);

        String shareScope = strVal(payload.get("shareScope")).toUpperCase(Locale.ROOT);
        if (!"CREATOR".equals(shareScope)) shareScope = "DELIVERABLE";

        UUID creatorId = parseUuid(strVal(payload.get("creatorId")), "Creator ID");
        Creator creator = creatorRepository.findById(creatorId)
                .orElseThrow(() -> new IllegalArgumentException("Creator not found."));
        verifyCreatorOwnedBy(creator, sourceType, sourceId);

        boolean includeSpend = Boolean.TRUE.equals(payload.get("includeSpend"))
                || "true".equalsIgnoreCase(strVal(payload.get("includeSpend")));
        Double quotedCost = payload.get("quotedCost") != null && !strVal(payload.get("quotedCost")).isEmpty()
                ? brandService.parseNullablePositiveDouble(payload.get("quotedCost"))
                : null;
        String actor = brandService.resolveActor(auth, "Workspace Manager");

        List<DeliverableShare> saved = new ArrayList<>();
        if ("CREATOR".equals(shareScope)) {
            saved.add(upsertDeliverableShare("CREATOR", creatorId, null, sourceType, sourceId,
                    targetType, targetId, null, includeSpend, quotedCost, actor));
        } else {
            List<UUID> delIds = extractUuidList(payload.get("deliverableIds"));
            if (delIds.isEmpty() && payload.get("deliverableId") != null) {
                delIds = List.of(parseUuid(strVal(payload.get("deliverableId")), "Deliverable ID"));
            }
            if (delIds.isEmpty()) {
                throw new IllegalArgumentException("Select at least one Reel deliverable to share, or choose 'Share entire creator'.");
            }
            for (UUID delId : delIds) {
                ReelDeliverable reel = reelRepository.findById(delId)
                        .orElseThrow(() -> new IllegalArgumentException("Deliverable not found."));
                if (!creatorId.equals(reel.getCreatorId())) {
                    throw new IllegalArgumentException("Selected deliverable does not belong to the chosen creator.");
                }
                saved.add(upsertDeliverableShare("DELIVERABLE", creatorId, delId, sourceType, sourceId,
                        targetType, targetId, null, includeSpend, quotedCost, actor));
            }
        }

        String partnerName = brandService.resolveWorkspaceDisplayName(targetType, targetId);
        brandService.recordAudit(brandId, agencyId, "REEL_AUDIT",
                "Deliverables Shared", "Shared",
                "Shared " + ("CREATOR".equals(shareScope) ? ("all live Reels of " + creator.getHandle()) : (saved.size() + " Reel deliverable(s) of " + creator.getHandle()))
                        + " with " + partnerName + ".",
                actor, "Deliverable Share");

        return saved.stream().map(s -> toShareDto(s, "OUTGOING")).toList();
    }

    @Transactional
    public Map<String, Object> updateDeliverableShare(UUID shareId, Map<String, Object> payload, Authentication auth) {
        DeliverableShare share = deliverableShareRepository.findById(shareId)
                .orElseThrow(() -> new IllegalArgumentException("Share record not found."));
        if (!"ACTIVE".equalsIgnoreCase(share.getStatus())) {
            throw new IllegalArgumentException("This share is no longer active.");
        }
        if (payload == null) throw new IllegalArgumentException("Update payload is required.");

        boolean isSourceOwner = isWorkspaceOwner(share.getSourceOwnerType(), share.getSourceOwnerId(), auth);
        boolean isTargetOwner = isWorkspaceOwner(share.getTargetType(), share.getTargetId(), auth);
        if (!isSourceOwner && !isTargetOwner) {
            throw new AccessDeniedException("You do not have permission to update this share.");
        }

        if (isSourceOwner) {
            if (payload.containsKey("includeSpend")) {
                share.setIncludeSpend(Boolean.TRUE.equals(payload.get("includeSpend"))
                        || "true".equalsIgnoreCase(strVal(payload.get("includeSpend"))));
            }
            if (payload.containsKey("quotedCost")) {
                String raw = strVal(payload.get("quotedCost"));
                share.setQuotedCost(raw.isEmpty() ? null : brandService.parseNullablePositiveDouble(payload.get("quotedCost")));
            }
        }
        if (isTargetOwner && payload.containsKey("targetCampaignId")) {
            String rawCid = strVal(payload.get("targetCampaignId"));
            if (rawCid.isEmpty()) {
                share.setTargetCampaignId(null);
            } else {
                UUID cid = parseUuid(rawCid, "Target campaign ID");
                Campaign camp = getCampaign(cid);
                if (!share.getTargetType().equalsIgnoreCase(camp.getOwnerType())
                        || !share.getTargetId().equals(camp.getOwnerId())) {
                    throw new AccessDeniedException("You can only tag shared deliverables into your own workspace's campaigns.");
                }
                share.setTargetCampaignId(cid);
            }
        }

        DeliverableShare saved = deliverableShareRepository.save(share);
        return toShareDto(saved, isSourceOwner ? "OUTGOING" : "INCOMING");
    }

    @Transactional
    public void revokeDeliverableShare(UUID shareId, Authentication auth) {
        DeliverableShare share = deliverableShareRepository.findById(shareId)
                .orElseThrow(() -> new IllegalArgumentException("Share record not found."));
        requireWorkspaceOwner(share.getSourceOwnerType(), share.getSourceOwnerId(), auth);
        share.setStatus("REVOKED");
        share.setRevokedAt(Instant.now());
        deliverableShareRepository.save(share);
    }

    // ==================== HELPERS ====================

    private DeliverableShare upsertDeliverableShare(
            String scope,
            UUID creatorId,
            UUID deliverableId,
            String sourceType,
            UUID sourceId,
            String targetType,
            UUID targetId,
            UUID targetCampaignId,
            boolean includeSpend,
            Double quotedCost,
            String actor) {
        DeliverableShare share = deliverableShareRepository
                .findFirstByShareScopeAndCreatorIdAndDeliverableIdAndTargetTypeAndTargetIdAndStatus(
                        scope, creatorId, deliverableId, targetType, targetId, "ACTIVE")
                .orElseGet(DeliverableShare::new);
        share.setShareScope(scope);
        share.setCreatorId(creatorId);
        share.setDeliverableId(deliverableId);
        share.setSourceOwnerType(sourceType);
        share.setSourceOwnerId(sourceId);
        share.setTargetType(targetType);
        share.setTargetId(targetId);
        if (targetCampaignId != null) {
            share.setTargetCampaignId(targetCampaignId);
        }
        share.setIncludeSpend(includeSpend);
        share.setQuotedCost(quotedCost);
        share.setStatus("ACTIVE");
        share.setSharedBy(actor);
        return deliverableShareRepository.save(share);
    }

    private void verifyCreatorOwnedBy(Creator creator, String ownerType, UUID ownerId) {
        if ("AGENCY".equalsIgnoreCase(ownerType)) {
            if (!ownerId.equals(creator.getAgencyId())) {
                throw new AccessDeniedException("This creator does not belong to your agency workspace.");
            }
        } else {
            if (!ownerId.equals(creator.getBrandId()) || "AGENCY".equalsIgnoreCase(creator.getOwnerType())) {
                throw new AccessDeniedException("You can only share creators directly owned by your brand workspace.");
            }
        }
    }

    private Map<String, Object> toLinkDto(BrandAgencyLink link, String viewerType) {
        Brand brand = link.getBrandId() != null ? brandRepository.findById(link.getBrandId()).orElse(null) : null;
        Agency agency = link.getAgencyId() != null ? agencyRepository.findById(link.getAgencyId()).orElse(null) : null;

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", link.getId());
        m.put("brandId", link.getBrandId());
        m.put("agencyId", link.getAgencyId());
        m.put("status", link.getStatus());
        m.put("initiatedByType", link.getInitiatedByType());
        m.put("roleBadge", link.getRoleBadge());
        m.put("scopeDescription", link.getScopeDescription());
        m.put("createdAt", link.getCreatedAt());
        m.put("respondedAt", link.getRespondedAt());
        m.put("invitedEmail", link.getInvitedEmail());
        m.put("invitedName", link.getInvitedName());

        if ("BRAND".equalsIgnoreCase(viewerType)) {
            m.put("partnerType", "AGENCY");
            m.put("partnerId", link.getAgencyId());
            m.put("partnerName", agency != null ? agency.getName() : link.getInvitedName());
            m.put("partnerCode", agency != null ? agency.getCode() : "");
            m.put("partnerEmail", agency != null ? agency.getContactEmail() : link.getInvitedEmail());
            m.put("partnerContactName", agency != null ? agency.getContactName() : "");
            m.put("partnerRegion", agency != null ? agency.getRegion() : "");
            m.put("partnerRegistered", agency != null);
        } else {
            m.put("partnerType", "BRAND");
            m.put("partnerId", link.getBrandId());
            m.put("partnerName", brand != null ? brand.getName() : link.getInvitedName());
            m.put("partnerCode", brand != null ? brand.getCode() : "");
            m.put("partnerEmail", brand != null ? brand.getManagerEmail() : link.getInvitedEmail());
            m.put("partnerContactName", brand != null ? brand.getManagerName() : "");
            m.put("partnerRegion", brand != null ? brand.getRegion() : "");
            m.put("partnerRegistered", brand != null);
        }
        return m;
    }

    private Map<String, Object> toShareDto(DeliverableShare s, String direction) {
        Creator creator = creatorRepository.findById(s.getCreatorId()).orElse(null);
        ReelDeliverable reel = s.getDeliverableId() != null ? reelRepository.findById(s.getDeliverableId()).orElse(null) : null;
        Campaign targetCamp = s.getTargetCampaignId() != null ? campaignRepository.findById(s.getTargetCampaignId()).orElse(null) : null;

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId());
        m.put("direction", direction);
        m.put("shareScope", s.getShareScope());
        m.put("creatorId", s.getCreatorId());
        m.put("creatorName", creator != null ? creator.getName() : "");
        m.put("creatorHandle", creator != null ? creator.getHandle() : "");
        m.put("deliverableId", s.getDeliverableId());
        m.put("deliverableTitle", reel != null ? reel.getTitle() : "");
        m.put("deliverableViews", reel != null ? reel.getViewsCount() : null);
        m.put("deliverableThumbnail", reel != null ? reel.getThumbnailUrl() : null);
        m.put("sourceOwnerType", s.getSourceOwnerType());
        m.put("sourceOwnerId", s.getSourceOwnerId());
        m.put("sourceOwnerName", brandService.resolveWorkspaceDisplayName(s.getSourceOwnerType(), s.getSourceOwnerId()));
        m.put("targetType", s.getTargetType());
        m.put("targetId", s.getTargetId());
        m.put("targetName", brandService.resolveWorkspaceDisplayName(s.getTargetType(), s.getTargetId()));
        m.put("targetCampaignId", s.getTargetCampaignId());
        m.put("targetCampaignName", targetCamp != null ? targetCamp.getName() : "");
        m.put("includeSpend", s.isIncludeSpend());
        m.put("quotedCost", ("OUTGOING".equals(direction) || s.isIncludeSpend()) ? s.getQuotedCost() : null);
        m.put("status", s.getStatus());
        m.put("createdAt", s.getCreatedAt());
        return m;
    }

    private Agency resolveTargetAgency(String identifier) {
        String trimmed = identifier.trim();
        Optional<Agency> byCode = agencyRepository.findByCodeIgnoreCase(trimmed);
        if (byCode.isPresent()) return byCode.get();
        List<Agency> byEmail = agencyRepository.findByContactEmailIgnoreCase(trimmed.toLowerCase(Locale.ROOT));
        return byEmail.stream().filter(a -> !"DRAFT".equalsIgnoreCase(a.getStatus())).findFirst().orElse(null);
    }

    private Brand resolveTargetBrand(String identifier) {
        String trimmed = identifier.trim();
        Optional<Brand> byCode = brandRepository.findByCodeIgnoreCase(trimmed);
        if (byCode.isPresent()) return byCode.get();
        List<Brand> byEmail = brandRepository.findByManagerEmailIgnoreCase(trimmed.toLowerCase(Locale.ROOT));
        return byEmail.stream().filter(b -> !"DRAFT".equalsIgnoreCase(b.getStatus())).findFirst().orElse(null);
    }

    private void checkNoActiveOrPendingLink(UUID brandId, UUID agencyId) {
        for (BrandAgencyLink existing : linkRepository.findByBrandIdAndAgencyId(brandId, agencyId)) {
            if ("ACCEPTED".equalsIgnoreCase(existing.getStatus())) {
                throw new IllegalArgumentException("You are already connected with this partner.");
            }
            if ("PENDING".equalsIgnoreCase(existing.getStatus())) {
                throw new IllegalArgumentException("A collaboration invitation is already pending between your workspaces.");
            }
        }
    }

    private void requireAcceptedPartnerLink(UUID brandId, UUID agencyId) {
        if (brandId == null || agencyId == null) {
            throw new IllegalArgumentException("Both Brand and Agency workspaces must be active to collaborate.");
        }
        Optional<BrandAgencyLink> link = linkRepository
                .findFirstByBrandIdAndAgencyIdAndStatusOrderByCreatedAtDesc(brandId, agencyId, "ACCEPTED");
        if (link.isEmpty()) {
            throw new AccessDeniedException("An accepted Brand-Agency partnership is required before sharing campaigns or deliverables.");
        }
    }

    private void requireWorkspaceOwner(String wsType, UUID wsId, Authentication auth) {
        if ("BRAND".equalsIgnoreCase(wsType)) {
            brandService.requireBrandOwnerAccess(wsId, auth);
        } else {
            brandService.requireAgencyOwnerAccess(wsId, auth);
        }
    }

    private boolean isWorkspaceOwner(String wsType, UUID wsId, Authentication auth) {
        if (wsId == null || auth == null) return false;
        if (brandService.isAdmin(auth)) return true;
        try {
            requireWorkspaceOwner(wsType, wsId, auth);
            return true;
        } catch (Exception ex) {
            return false;
        }
    }

    private void requireEitherLinkParticipant(BrandAgencyLink link, Authentication auth) {
        if (brandService.isAdmin(auth)) return;
        boolean okBrand = link.getBrandId() != null && isWorkspaceOwner("BRAND", link.getBrandId(), auth);
        boolean okAgency = link.getAgencyId() != null && isWorkspaceOwner("AGENCY", link.getAgencyId(), auth);
        if (!okBrand && !okAgency) {
            throw new AccessDeniedException("You are not authorized to manage this partner connection.");
        }
    }

    private Campaign getCampaign(UUID campaignId) {
        return campaignRepository.findById(campaignId)
                .orElseThrow(() -> new IllegalArgumentException("Campaign not found."));
    }

    private void requireCampaignOwner(Campaign camp, Authentication auth) {
        if ("AGENCY".equalsIgnoreCase(camp.getOwnerType())) {
            brandService.requireAgencyOwnerAccess(camp.getAgencyId(), auth);
        } else {
            brandService.requireBrandOwnerAccess(camp.getBrandId(), auth);
        }
    }

    private static String normalizeWorkspaceType(String raw) {
        if (raw == null || raw.isBlank()) throw new IllegalArgumentException("Workspace type (BRAND or AGENCY) is required.");
        String up = raw.trim().toUpperCase(Locale.ROOT);
        if ("BRAND".equals(up) || "AGENCY".equals(up)) return up;
        throw new IllegalArgumentException("Workspace type must be BRAND or AGENCY.");
    }

    private static UUID parseUuid(String raw, String label) {
        if (raw == null || raw.isBlank()) throw new IllegalArgumentException(label + " is required.");
        try {
            return UUID.fromString(raw.trim());
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Invalid " + label + ".");
        }
    }

    private static List<UUID> extractUuidList(Object raw) {
        if (!(raw instanceof Collection<?> col)) return List.of();
        List<UUID> ids = new ArrayList<>();
        for (Object o : col) {
            if (o != null && !String.valueOf(o).isBlank()) {
                ids.add(UUID.fromString(String.valueOf(o).trim()));
            }
        }
        return ids;
    }

    private static String strVal(Object v) {
        return v != null ? String.valueOf(v).trim() : "";
    }

    private static String generateRawToken() {
        byte[] bytes = new byte[24];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static void dispatchAfterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
        } else {
            action.run();
        }
    }
}
