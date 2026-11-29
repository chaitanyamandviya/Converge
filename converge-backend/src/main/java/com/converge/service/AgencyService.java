package com.converge.service;

import com.converge.entity.*;
import com.converge.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.ThreadLocalRandom;
import java.util.regex.Pattern;

@Service
public class AgencyService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final Set<String> VALID_AGENCY_STATUSES = Set.of("ACTIVE", "DRAFT", "PENDING", "CONNECTED");
    private static final Set<String> VALID_CAMPAIGN_STATUSES = Set.of("ACTIVE", "PLANNING", "COMPLETED", "DRAFT");
    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");

    private final AgencyRepository agencyRepository;
    private final BrandRepository brandRepository;
    private final CreatorRepository creatorRepository;
    private final ReelDeliverableRepository reelRepository;
    private final CampaignRepository campaignRepository;
    private final CampaignCreatorRepository campaignCreatorRepository;
    private final SharedReportRepository sharedReportRepository;
    private final AuditLogRepository auditLogRepository;
    private final ReelSnapshotRepository reelSnapshotRepository;
    private final UserRepository userRepository;
    private final BrandAgencyLinkRepository linkRepository;
    private final CampaignShareRepository campaignShareRepository;
    private final DeliverableShareRepository deliverableShareRepository;
    private final EmailService emailService;
    private final InstagramGraphService instagramGraphService;
    private final BrandService brandService;
    private final String adminEmail;

    @Autowired
    public AgencyService(
            AgencyRepository agencyRepository,
            BrandRepository brandRepository,
            CreatorRepository creatorRepository,
            ReelDeliverableRepository reelRepository,
            CampaignRepository campaignRepository,
            CampaignCreatorRepository campaignCreatorRepository,
            SharedReportRepository sharedReportRepository,
            AuditLogRepository auditLogRepository,
            ReelSnapshotRepository reelSnapshotRepository,
            UserRepository userRepository,
            BrandAgencyLinkRepository linkRepository,
            CampaignShareRepository campaignShareRepository,
            DeliverableShareRepository deliverableShareRepository,
            EmailService emailService,
            InstagramGraphService instagramGraphService,
            BrandService brandService,
            @Value("${app.admin.email:}") String adminEmail) {
        this.agencyRepository = agencyRepository;
        this.brandRepository = brandRepository;
        this.creatorRepository = creatorRepository;
        this.reelRepository = reelRepository;
        this.campaignRepository = campaignRepository;
        this.campaignCreatorRepository = campaignCreatorRepository;
        this.sharedReportRepository = sharedReportRepository;
        this.auditLogRepository = auditLogRepository;
        this.reelSnapshotRepository = reelSnapshotRepository;
        this.userRepository = userRepository;
        this.linkRepository = linkRepository;
        this.campaignShareRepository = campaignShareRepository;
        this.deliverableShareRepository = deliverableShareRepository;
        this.emailService = emailService;
        this.instagramGraphService = instagramGraphService;
        this.brandService = brandService;
        this.adminEmail = adminEmail != null ? adminEmail.trim().toLowerCase(Locale.ROOT) : "";
    }

    public List<Agency> listAgenciesForCaller(String status, String search, Authentication auth) {
        if (auth == null || !auth.isAuthenticated() || auth.getName() == null) {
            throw new AccessDeniedException("Authentication required.");
        }
        List<Agency> base;
        if (brandService.isAdmin(auth)) {
            base = agencyRepository.findAllByOrderByCreatedAtDesc();
        } else {
            base = brandService.findCallerOwnedAgencies(auth);
        }
        return base.stream()
                .filter(a -> status == null || status.isBlank() || "ALL".equalsIgnoreCase(status)
                        || normalizeDisplayStatus(a.getStatus()).equalsIgnoreCase(status))
                .filter(a -> {
                    if (search == null || search.isBlank()) return true;
                    String q = search.toLowerCase(Locale.ROOT);
                    return (a.getName() != null && a.getName().toLowerCase(Locale.ROOT).contains(q))
                            || (a.getContactName() != null && a.getContactName().toLowerCase(Locale.ROOT).contains(q))
                            || (a.getContactEmail() != null && a.getContactEmail().toLowerCase(Locale.ROOT).contains(q))
                            || (a.getCode() != null && a.getCode().toLowerCase(Locale.ROOT).contains(q));
                })
                .toList();
    }

    @Transactional
    public Agency provisionAgency(Map<String, String> payload, Authentication auth) {
        if (payload == null) {
            throw new IllegalArgumentException("Agency details are required.");
        }
        boolean admin = brandService.isAdmin(auth);
        User callerUser = null;
        if (!admin) {
            if (auth == null || !auth.isAuthenticated() || auth.getName() == null) {
                throw new AccessDeniedException("Authentication required.");
            }
            callerUser = userRepository.findByEmailIgnoreCase(auth.getName().trim())
                    .orElseThrow(() -> new IllegalArgumentException("User account not found."));
            if (!"AGENCY_MANAGER".equalsIgnoreCase(callerUser.getRole())) {
                throw new AccessDeniedException("Only System Admin or Agency accounts can create an agency workspace.");
            }
        }

        String name = strVal(payload.get("name"));
        if (name.length() < 2 || name.length() > 120) {
            throw new IllegalArgumentException("Agency organization name must be between 2 and 120 characters.");
        }
        if (!agencyRepository.findAllByNameIgnoreCase(name).isEmpty()) {
            throw new IllegalArgumentException("An agency named \"" + name + "\" already exists.");
        }

        String contactName = admin
                ? strVal(payload.containsKey("contactName") ? payload.get("contactName") : payload.get("managerName"))
                : (!strVal(payload.get("contactName")).isEmpty() ? strVal(payload.get("contactName")) : callerUser.getName());
        if (contactName.length() < 2) {
            throw new IllegalArgumentException("Agency manager name must be at least 2 characters.");
        }

        String contactEmail = admin
                ? strVal(payload.containsKey("contactEmail") ? payload.get("contactEmail") : payload.get("managerEmail")).toLowerCase(Locale.ROOT)
                : callerUser.getEmail().trim().toLowerCase(Locale.ROOT);
        validateAgencyEmail(contactEmail);

        String contactNumber = validateContactNumber(strVal(payload.get("contactNumber")));
        String igHandle = strVal(payload.get("instagramHandle"));
        if (!igHandle.isEmpty() && !igHandle.matches("^@?[A-Za-z0-9._]{1,30}$")) {
            throw new IllegalArgumentException("Instagram handle can only contain letters, numbers, dots, or underscores.");
        }

        String rawStatus = admin ? strVal(payload.get("status")).toUpperCase(Locale.ROOT) : "ACTIVE";
        String status = "DRAFT".equals(rawStatus) ? "DRAFT" : "ACTIVE";

        Agency agency = new Agency();
        agency.setBrandId(null);
        agency.setCode(generateUniqueAgencyCode());
        agency.setName(name);
        String slugBase = name.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
        String safeSlug = slugBase.isEmpty() ? "agency" : slugBase;
        agency.setSlug("@" + safeSlug);
        agency.setHandle("@" + safeSlug);
        agency.setDomain(strVal(payload.get("domain")).isEmpty() ? safeSlug + ".com" : strVal(payload.get("domain")));
        agency.setRegion(strVal(payload.get("region")).isEmpty() ? "India" : strVal(payload.get("region")));
        agency.setCurrency(strVal(payload.get("currency")).isEmpty() ? "INR" : strVal(payload.get("currency")).toUpperCase(Locale.ROOT));
        agency.setLocale("en-IN");
        agency.setMonogram(buildMonogram(name));
        agency.setRoleBadge(strVal(payload.get("roleBadge")).isEmpty() ? "Talent & Creator Agency" : strVal(payload.get("roleBadge")));
        agency.setScopeDescription(strVal(payload.get("scopeDescription")).isEmpty()
                ? "Independent Creator Roster, Standalone Campaigns & Partner Brand Collaborations"
                : strVal(payload.get("scopeDescription")));
        agency.setDescription(strVal(payload.get("description")).isEmpty()
                ? "Standalone agency workspace on Converge for managing creators, Reel deliverables, and brand collaborations."
                : strVal(payload.get("description")));
        agency.setInstagramHandle(igHandle);
        agency.setContactName(contactName);
        agency.setContactEmail(contactEmail);
        agency.setContactNumber(contactNumber);
        agency.setStatus(status);
        agency.setConnectedAt(Instant.now());
        agency.setCreatedAt(Instant.now());
        agency.setUpdatedAt(Instant.now());

        String rawActivationToken = null;
        if (!admin && callerUser != null) {
            agency.setManagerId(callerUser.getId());
            if (!callerUser.isVerified()) {
                callerUser.setVerified(true);
                userRepository.save(callerUser);
            }
        } else {
            Optional<User> existingMgr = userRepository.findByEmailIgnoreCase(contactEmail);
            if (existingMgr.isPresent()) {
                agency.setManagerId(existingMgr.get().getId());
            } else {
                rawActivationToken = generateRawToken();
                agency.setActivationToken(AuthService.sha256Hex(rawActivationToken));
            }
        }

        Agency saved = agencyRepository.save(agency);

        // Attach any pending Brand->Agency invites targeting this email
        for (BrandAgencyLink link : linkRepository.findByInvitedEmailIgnoreCaseAndStatus(contactEmail, "PENDING")) {
            if ("BRAND".equalsIgnoreCase(link.getInitiatedByType()) && link.getAgencyId() == null) {
                link.setAgencyId(saved.getId());
                linkRepository.save(link);
            }
        }

        String actor = brandService.resolveActor(auth, admin ? "Admin" : contactEmail);
        brandService.recordAudit(null, saved.getId(), "SYSTEM",
                "DRAFT".equals(status) ? "Agency Saved as Draft" : "Agency Workspace Created",
                "DRAFT".equals(status) ? "Draft" : "Active",
                "Standalone agency workspace created for " + saved.getName() + " (" + contactEmail + ").",
                actor, "Agency Setup");

        if (admin && !"DRAFT".equals(status)) {
            final String tokenForEmail = rawActivationToken;
            dispatchAfterCommit(() -> emailService.sendAgencyWelcomeEmail(contactEmail, contactName, name, tokenForEmail));
        }

        return saved;
    }

    @Transactional
    public Agency updateAgency(UUID agencyId, Map<String, String> payload, Authentication auth) {
        brandService.requireAdmin(auth);
        Agency agency = brandService.getAgency(agencyId);
        if (payload == null) throw new IllegalArgumentException("Agency update payload is required.");

        if (payload.get("name") != null) {
            String nextName = payload.get("name").trim();
            if (nextName.length() < 2) throw new IllegalArgumentException("Agency name must be at least 2 characters.");
            boolean dup = agencyRepository.findAllByNameIgnoreCase(nextName).stream()
                    .anyMatch(other -> !other.getId().equals(agencyId));
            if (dup) throw new IllegalArgumentException("An agency named \"" + nextName + "\" already exists.");
            agency.setName(nextName);
            agency.setMonogram(buildMonogram(nextName));
            String slug = nextName.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
            agency.setSlug("@" + (slug.isEmpty() ? "agency" : slug));
            agency.setHandle("@" + (slug.isEmpty() ? "agency" : slug));
            for (Creator c : creatorRepository.findByAgencyId(agencyId)) {
                c.setAgencyName(nextName);
                creatorRepository.save(c);
            }
        }
        String mgrName = payload.containsKey("contactName") ? payload.get("contactName") : payload.get("managerName");
        if (mgrName != null) {
            String clean = mgrName.trim();
            if (clean.length() < 2) throw new IllegalArgumentException("Agency manager name must be at least 2 characters.");
            agency.setContactName(clean);
        }
        String mgrEmail = payload.containsKey("contactEmail") ? payload.get("contactEmail") : payload.get("managerEmail");
        if (mgrEmail != null) {
            String cleanEmail = mgrEmail.trim().toLowerCase(Locale.ROOT);
            validateAgencyEmail(cleanEmail);
            boolean changed = agency.getContactEmail() == null || !agency.getContactEmail().equalsIgnoreCase(cleanEmail);
            agency.setContactEmail(cleanEmail);
            Optional<User> existing = userRepository.findByEmailIgnoreCase(cleanEmail);
            if (existing.isPresent()) {
                agency.setManagerId(existing.get().getId());
                agency.setActivationToken(null);
            } else if (changed || agency.getActivationToken() == null) {
                agency.setManagerId(null);
                agency.setActivationToken(AuthService.sha256Hex(generateRawToken()));
            }
        }
        if (payload.get("contactNumber") != null) agency.setContactNumber(validateContactNumber(payload.get("contactNumber")));
        if (payload.get("region") != null) agency.setRegion(payload.get("region").trim());
        if (payload.get("domain") != null) agency.setDomain(payload.get("domain").trim());
        if (payload.get("roleBadge") != null) agency.setRoleBadge(payload.get("roleBadge").trim());
        if (payload.get("scopeDescription") != null) agency.setScopeDescription(payload.get("scopeDescription").trim());
        if (payload.get("description") != null) agency.setDescription(payload.get("description").trim());
        if (payload.get("instagramHandle") != null) agency.setInstagramHandle(payload.get("instagramHandle").trim());
        if (payload.get("status") != null) {
            String nextStatus = payload.get("status").trim().toUpperCase(Locale.ROOT);
            if ("CONNECTED".equals(nextStatus)) nextStatus = "ACTIVE";
            if (!VALID_AGENCY_STATUSES.contains(nextStatus)) {
                throw new IllegalArgumentException("Invalid agency status.");
            }
            agency.setStatus(nextStatus);
        }
        agency.setUpdatedAt(Instant.now());
        Agency saved = agencyRepository.save(agency);
        brandService.recordAudit(null, agencyId, "SYSTEM", "Agency Details Updated", "Updated",
                "Updated standalone agency profile for " + saved.getName() + ".",
                brandService.resolveActor(auth, "Admin"), "Agency Details");
        return saved;
    }

    @Transactional
    public Agency updateAgencySettings(UUID agencyId, Map<String, Object> payload, Authentication auth) {
        Agency agency = brandService.requireAgencyOwnerAccess(agencyId, auth);
        if (payload != null) {
            if (payload.containsKey("targetViewsGoal")) {
                String raw = strVal(payload.get("targetViewsGoal")).replaceAll("[,\\s]", "");
                if (raw.isEmpty()) {
                    agency.setTargetViewsGoal(null);
                } else {
                    try {
                        long v = Long.parseLong(raw);
                        if (v <= 0) throw new IllegalArgumentException("Target views goal must be positive.");
                        agency.setTargetViewsGoal(v);
                    } catch (NumberFormatException ex) {
                        throw new IllegalArgumentException("Target views goal must be a valid number.");
                    }
                }
            }
            if (payload.containsKey("currency")) {
                String curr = strVal(payload.get("currency")).toUpperCase(Locale.ROOT);
                if (!curr.isEmpty()) agency.setCurrency(curr);
            }
            if (payload.containsKey("region")) agency.setRegion(strVal(payload.get("region")));
            if (payload.containsKey("roleBadge")) agency.setRoleBadge(strVal(payload.get("roleBadge")));
            if (payload.containsKey("description")) agency.setDescription(strVal(payload.get("description")));
            if (payload.containsKey("instagramHandle")) agency.setInstagramHandle(strVal(payload.get("instagramHandle")));
        }
        agency.setUpdatedAt(Instant.now());
        return agencyRepository.save(agency);
    }

    @Transactional
    public void deleteAgencyWorkspace(UUID agencyId, Authentication auth) {
        brandService.requireAdmin(auth);
        Agency agency = brandService.getAgency(agencyId);
        // Revoke shares & remove partner links
        for (DeliverableShare ds : deliverableShareRepository.findBySourceOwnerTypeAndSourceOwnerIdAndStatusOrderByCreatedAtDesc("AGENCY", agencyId, "ACTIVE")) {
            ds.setStatus("REVOKED");
            ds.setRevokedAt(Instant.now());
            deliverableShareRepository.save(ds);
        }
        for (CampaignShare cs : campaignShareRepository.findByOwnerTypeAndOwnerIdAndStatusOrderByCreatedAtDesc("AGENCY", agencyId, "ACTIVE")) {
            cs.setStatus("REVOKED");
            cs.setRevokedAt(Instant.now());
            campaignShareRepository.save(cs);
        }
        for (CampaignShare cs : campaignShareRepository.findByPartnerTypeAndPartnerIdAndStatusOrderByCreatedAtDesc("AGENCY", agencyId, "ACTIVE")) {
            cs.setStatus("REVOKED");
            cs.setRevokedAt(Instant.now());
            campaignShareRepository.save(cs);
        }
        linkRepository.deleteByAgencyId(agencyId);
        campaignCreatorRepository.deleteByAgencyId(agencyId);
        campaignRepository.deleteByAgencyId(agencyId);
        sharedReportRepository.deleteByAgencyId(agencyId);
        if (reelSnapshotRepository != null) {
            reelSnapshotRepository.deleteByAgencyId(agencyId);
        }
        reelRepository.deleteByAgencyId(agencyId);
        creatorRepository.deleteByAgencyId(agencyId);
        auditLogRepository.deleteByAgencyId(agencyId);
        agencyRepository.delete(agency);
    }

    @Transactional
    public Map<String, Object> getAgencyOverview(UUID agencyId, Authentication auth) {
        Agency agency = brandService.requireAgencyOwnerAccess(agencyId, auth);

        // Agency's own roster & own deliverables
        Map<UUID, Creator> creatorMap = new LinkedHashMap<>();
        for (Creator c : creatorRepository.findByAgencyIdOrderByLinkedAtDesc(agencyId)) {
            if (c.getId() != null) creatorMap.put(c.getId(), c);
        }
        Map<UUID, ReelDeliverable> reelMap = new LinkedHashMap<>();
        for (ReelDeliverable r : reelRepository.findByAgencyIdOrderBySyncedAtDesc(agencyId)) {
            if (r.getId() != null) reelMap.put(r.getId(), r);
        }
        // Also ensure reels of agency creators are included even if legacy agencyId on reel was null
        for (UUID cid : creatorMap.keySet()) {
            for (ReelDeliverable r : reelRepository.findByCreatorIdOrderBySyncedAtDesc(cid)) {
                if (r.getId() != null) reelMap.putIfAbsent(r.getId(), r);
            }
        }

        // Incoming Brand->Agency DeliverableShares (symmetric sharing!)
        Map<String, Map<String, Object>> sharedDeliverableMeta = new LinkedHashMap<>();
        Map<String, Map<String, Object>> sharedCreatorMeta = new LinkedHashMap<>();
        Map<UUID, Campaign> agencyCampaignsById = new HashMap<>();
        for (Campaign ac : campaignRepository.findByAgencyIdOrderByCreatedAtDesc(agencyId)) {
            if (ac.getId() != null) agencyCampaignsById.put(ac.getId(), ac);
        }
        for (DeliverableShare share : deliverableShareRepository.findByTargetTypeAndTargetIdAndStatusOrderByCreatedAtDesc("AGENCY", agencyId, "ACTIVE")) {
            if (share.getCreatorId() == null) continue;
            Optional<Creator> srcCreatorOpt = creatorRepository.findById(share.getCreatorId());
            if (srcCreatorOpt.isEmpty()) continue;
            Creator srcCreator = srcCreatorOpt.get();
            String sourceName = brandService.resolveWorkspaceDisplayName(share.getSourceOwnerType(), share.getSourceOwnerId());
            if (!creatorMap.containsKey(srcCreator.getId())) {
                creatorMap.put(srcCreator.getId(), brandService.cloneCreatorForPartner(srcCreator, sourceName, share));
            }
            sharedCreatorMeta.put(srcCreator.getId().toString(), brandService.buildShareMeta(share, sourceName));
            if ("CREATOR".equalsIgnoreCase(share.getShareScope())) {
                for (ReelDeliverable srcReel : reelRepository.findByCreatorIdOrderBySyncedAtDesc(srcCreator.getId())) {
                    if (srcReel.getId() == null) continue;
                    Campaign tagged = share.getTargetCampaignId() != null ? agencyCampaignsById.get(share.getTargetCampaignId()) : null;
                    reelMap.put(srcReel.getId(), brandService.cloneReelForPartner(srcReel, share, tagged));
                    sharedDeliverableMeta.put(srcReel.getId().toString(), brandService.buildShareMeta(share, sourceName));
                }
            } else if (share.getDeliverableId() != null) {
                reelRepository.findById(share.getDeliverableId()).ifPresent(srcReel -> {
                    Campaign tagged = share.getTargetCampaignId() != null ? agencyCampaignsById.get(share.getTargetCampaignId()) : null;
                    reelMap.put(srcReel.getId(), brandService.cloneReelForPartner(srcReel, share, tagged));
                    sharedDeliverableMeta.put(srcReel.getId().toString(), brandService.buildShareMeta(share, sourceName));
                });
            }
        }

        List<Creator> creators = List.copyOf(creatorMap.values());
        List<ReelDeliverable> reels = List.copyOf(reelMap.values());

        // Own campaigns + Brand-shared campaigns
        List<Map<String, Object>> campaigns = new ArrayList<>(buildAgencyCampaignSummaries(agencyId, creators, reels));
        for (CampaignShare cs : campaignShareRepository.findByPartnerTypeAndPartnerIdAndStatusOrderByCreatedAtDesc("AGENCY", agencyId, "ACTIVE")) {
            campaignRepository.findById(cs.getCampaignId()).ifPresent(sharedCamp -> {
                if ("DRAFT".equalsIgnoreCase(sharedCamp.getStatus())) return;
                String ownerName = brandService.resolveWorkspaceDisplayName(cs.getOwnerType(), cs.getOwnerId());
                campaigns.add(brandService.buildSharedCampaignSummaryForPartner(sharedCamp, cs, ownerName));
            });
        }

        // Connected partner brands
        List<BrandAgencyLink> acceptedLinks = linkRepository.findByAgencyIdAndStatusOrderByCreatedAtDesc(agencyId, "ACCEPTED");
        List<Brand> connectedBrands = acceptedLinks.stream()
                .map(BrandAgencyLink::getBrandId)
                .filter(Objects::nonNull)
                .distinct()
                .map(bid -> brandRepository.findById(bid).orElse(null))
                .filter(Objects::nonNull)
                .toList();

        long totalReach = creators.stream().mapToLong(Creator::getReachCount).sum();
        double avgEngagement = creators.isEmpty() ? 0.0 :
                creators.stream().mapToDouble(Creator::getEngagementRate).average().orElse(0.0);
        InstagramGraphService.HookRateRollup hookRollup = InstagramGraphService.computeViewWeightedHookRate(reels);

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalReels", reels.size());
        stats.put("totalReach", totalReach);
        stats.put("avgEngagement", Math.round(avgEngagement * 100.0) / 100.0);
        stats.put("avgHookRatePct", hookRollup.avgHookRatePct());
        stats.put("hookMeasuredReelsCount", hookRollup.measuredReelsCount());
        stats.put("connectedBrands", connectedBrands.size());
        stats.put("activeAgencies", connectedBrands.size());
        stats.put("totalCreators", creators.size());

        // Build a Brand-compatible workspace header descriptor so shared UI panels work smoothly
        Map<String, Object> workspaceProfile = new LinkedHashMap<>();
        workspaceProfile.put("id", agency.getId());
        workspaceProfile.put("code", agency.getCode());
        workspaceProfile.put("name", agency.getName());
        workspaceProfile.put("slug", agency.getSlug() != null ? agency.getSlug() : agency.getHandle());
        workspaceProfile.put("domain", agency.getDomain());
        workspaceProfile.put("region", agency.getRegion());
        workspaceProfile.put("tier", agency.getRoleBadge());
        workspaceProfile.put("currency", agency.getCurrency());
        workspaceProfile.put("locale", agency.getLocale());
        workspaceProfile.put("description", agency.getDescription());
        workspaceProfile.put("instagramHandle", agency.getInstagramHandle());
        workspaceProfile.put("contactNumber", agency.getContactNumber());
        workspaceProfile.put("status", normalizeDisplayStatus(agency.getStatus()));
        workspaceProfile.put("managerName", agency.getContactName());
        workspaceProfile.put("managerEmail", agency.getContactEmail());
        workspaceProfile.put("targetViewsGoal", agency.getTargetViewsGoal());
        workspaceProfile.put("createdAt", agency.getCreatedAt());
        workspaceProfile.put("updatedAt", agency.getUpdatedAt());

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("workspaceType", "AGENCY");
        result.put("agency", agency);
        result.put("brand", workspaceProfile);
        result.put("connectedBrands", connectedBrands);
        result.put("agencies", List.of());
        result.put("creators", creators);
        result.put("recentReels", reels.stream().limit(6).toList());
        result.put("deliverables", reels);
        result.put("campaigns", campaigns);
        result.put("sharedDeliverableMeta", sharedDeliverableMeta);
        result.put("sharedCreatorMeta", sharedCreatorMeta);
        result.put("hashtagAnalytics", InstagramGraphService.buildHashtagAnalytics(reels));
        result.put("creatorHashtags", InstagramGraphService.buildCreatorHashtagMap(reels));
        result.put("reelDeltas", brandService.buildAgencyReelDeltasMap(agencyId, reels));
        result.put("stats", stats);
        return result;
    }

    @Transactional
    public Creator addAgencyCreator(UUID agencyId, Map<String, String> payload, Authentication auth) {
        Agency agency = brandService.requireAgencyOwnerAccess(agencyId, auth);
        if (payload == null) throw new IllegalArgumentException("Creator details payload is required.");

        String name = strVal(payload.get("name"));
        String handle = InstagramGraphService.normalizeHandle(strVal(payload.get("handle")));
        if (handle.isEmpty() || !InstagramGraphService.isValidHandle(handle)) {
            throw new IllegalArgumentException("Valid Instagram creator handle is required.");
        }
        if (creatorRepository.findByAgencyIdAndHandleIgnoreCase(agencyId, handle).isPresent()) {
            throw new IllegalArgumentException("Creator " + handle + " is already in your agency roster.");
        }

        Creator creator = new Creator();
        creator.setBrandId(null);
        creator.setOwnerType("AGENCY");
        creator.setOwnerId(agencyId);
        creator.setAgencyId(agencyId);
        creator.setAgencyName(agency.getName());
        creator.setAgencyBadge(agency.getRoleBadge());
        creator.setSourceType("AGENCY");
        creator.setName(name.isEmpty() ? InstagramGraphService.stripAt(handle) : name);
        creator.setHandle(handle);
        creator.setProfileUrl("https://www.instagram.com/" + InstagramGraphService.stripAt(handle) + "/");
        creator.setEmail(strVal(payload.get("email")));
        creator.setBio(strVal(payload.get("bio")));
        String niche = strVal(payload.get("niche"));
        creator.setNiche(niche.isEmpty() ? "Creator Talent" : niche);
        creator.setCampaignName(strVal(payload.get("campaignName")));
        creator.setCurrency(agency.getCurrency());
        if (payload.get("costMode") != null) creator.setCostMode(payload.get("costMode"));
        if (payload.get("costQuoted") != null && !payload.get("costQuoted").isBlank()) {
            creator.setCostQuoted(brandService.parseNullablePositiveDouble(payload.get("costQuoted")));
        }

        boolean igSynced = instagramGraphService.applyProfileIfAvailable(creator);
        Creator saved = creatorRepository.save(creator);

        agency.setCreatorsCount(creatorRepository.findByAgencyId(agencyId).size());
        agency.setUpdatedAt(Instant.now());
        agencyRepository.save(agency);

        brandService.recordAudit(null, agencyId, "CREATOR_LINK", "Creator Added", "Completed",
                saved.getName() + " (" + saved.getHandle() + ") added to " + agency.getName()
                        + (igSynced ? " (" + saved.getFollowersDisplay() + " followers)." : "."),
                brandService.resolveActor(auth, agency.getContactEmail()), "Agency Roster");
        return saved;
    }

    @Transactional
    public Map<String, Object> syncAgencyDeliverables(UUID agencyId, Authentication auth) {
        Agency agency = brandService.requireAgencyOwnerAccess(agencyId, auth);
        List<Creator> creators = creatorRepository.findByAgencyIdOrderByLinkedAtDesc(agencyId);
        Map<UUID, Creator> creatorMap = new LinkedHashMap<>();
        for (Creator c : creators) {
            if (!c.isDemoData()) {
                instagramGraphService.evictCreatorCache(c.getHandle());
                instagramGraphService.applyProfileIfAvailable(c);
            }
            creatorMap.put(c.getId(), c);
        }

        List<ReelDeliverable> reels = reelRepository.findByAgencyIdOrderBySyncedAtDesc(agencyId);
        Map<UUID, List<ReelDeliverable>> reelsByCreator = new LinkedHashMap<>();
        int verifiedCount = 0;
        int pendingCount = 0;
        for (ReelDeliverable r : reels) {
            Creator c = creatorMap.get(r.getCreatorId());
            if (!r.isDemoData() && (c == null || !c.isDemoData())) {
                brandService.ensureBaselineSnapshotBeforeSync(r);
                instagramGraphService.evictMediaCache(r.getIgMediaId());
                instagramGraphService.syncReelDeliverable(r, c);
            }
            if ("VERIFIED".equals(r.getStatus())) verifiedCount++;
            else pendingCount++;
            reelsByCreator.computeIfAbsent(r.getCreatorId(), k -> new ArrayList<>()).add(r);
        }
        List<ReelDeliverable> savedReels = reelRepository.saveAll(reels);
        for (ReelDeliverable r : (savedReels != null && !savedReels.isEmpty() ? savedReels : reels)) {
            if (!r.isDemoData()) {
                brandService.recordDeliverableSnapshotIfChanged(r, true);
            }
        }
        for (Creator c : creators) {
            brandService.rollUpCreatorMetrics(c, reelsByCreator.getOrDefault(c.getId(), List.of()));
        }
        agency.setAuditedReelsCount(reels.size());
        agency.setUpdatedAt(Instant.now());
        agencyRepository.save(agency);

        boolean configured = instagramGraphService.isBusinessDiscoveryConfigured()
                || creators.stream().anyMatch(Creator::isIgConnected);
        brandService.recordAudit(null, agencyId, "REEL_AUDIT", "Reels Refreshed", "Refreshed",
                "Updated " + verifiedCount + " verified reel(s) across " + creators.size() + " creator(s).",
                brandService.resolveActor(auth, "Agency Manager"), "Reels");

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("syncedCount", reels.size());
        out.put("verifiedCount", verifiedCount);
        out.put("pendingCount", pendingCount);
        out.put("metaConfigured", configured);
        out.put("status", configured ? "SYNCED" : "PENDING_META_CREDENTIALS");
        out.put("syncedAt", Instant.now().toString());
        return out;
    }

    @SuppressWarnings("unchecked")
    @Transactional
    public Map<String, Object> bulkImportAgencyDeliverables(UUID agencyId, Map<String, Object> payload, Authentication auth) {
        Agency agency = brandService.requireAgencyOwnerAccess(agencyId, auth);
        if (payload == null) throw new IllegalArgumentException("Import payload is required.");

        String actor = brandService.resolveActor(auth, agency.getContactEmail());
        String defaultCreatorIdStr = strVal(payload.get("defaultCreatorId"));
        String defaultCampaignIdStr = strVal(payload.containsKey("defaultCampaignId") ? payload.get("defaultCampaignId") : payload.get("campaignId"));
        String defaultCampaignTag = BrandService.trimToMax(strVal(payload.containsKey("defaultCampaignTag") ? payload.get("defaultCampaignTag") : payload.get("campaignTag")), 80);
        String defaultCostStr = strVal(payload.get("defaultCostQuoted"));
        String defaultHandle = InstagramGraphService.normalizeHandle(strVal(payload.get("creatorHandle")));

        Creator defaultCreator = null;
        if (!defaultCreatorIdStr.isEmpty()) {
            defaultCreator = creatorRepository.findById(UUID.fromString(defaultCreatorIdStr))
                    .filter(c -> agencyId.equals(c.getAgencyId()))
                    .orElse(null);
        }

        List<Map<String, Object>> normalizedItems = new ArrayList<>();
        if (payload.get("items") instanceof Collection<?> rawItems) {
            for (Object o : rawItems) {
                if (o instanceof Map<?, ?> m) {
                    normalizedItems.add((Map<String, Object>) m);
                }
            }
        } else {
            String rawUrls = strVal(payload.get("urls"));
            for (String line : Arrays.stream(rawUrls.split("[\\r\\n,]+")).map(String::trim).filter(s -> !s.isEmpty()).distinct().limit(30).toList()) {
                normalizedItems.add(Map.of("reelUrl", line));
            }
        }
        if (normalizedItems.isEmpty()) {
            throw new IllegalArgumentException("Paste at least one public Instagram Reel URL.");
        }

        int addedCount = 0;
        int skippedDuplicatesCount = 0;
        int failedCount = 0;
        int createdCreatorsCount = 0;
        List<ReelDeliverable> addedDeliverables = new ArrayList<>();
        List<Map<String, Object>> errors = new ArrayList<>();

        int rowIdx = 0;
        for (Map<String, Object> item : normalizedItems) {
            rowIdx++;
            String url = strVal(item.get("reelUrl"));
            String sc = InstagramGraphService.extractShortcode(url);
            if (sc == null) {
                failedCount++;
                errors.add(Map.of("row", rowIdx, "reelUrl", url, "reason", "Invalid Instagram Reel/Post URL."));
                continue;
            }
            Creator targetCreator = defaultCreator;
            String itemHandle = InstagramGraphService.normalizeHandle(strVal(item.get("creatorHandle")));
            if (itemHandle.isEmpty()) itemHandle = defaultHandle;
            if (itemHandle.isEmpty()) {
                java.util.regex.Matcher m = Pattern.compile("instagram\\.com/([A-Za-z0-9._]{1,30})/(?:reel|reels|p)/", Pattern.CASE_INSENSITIVE).matcher(url);
                if (m.find()) itemHandle = InstagramGraphService.normalizeHandle(m.group(1));
            }
            if (!itemHandle.isEmpty() && InstagramGraphService.isValidHandle(itemHandle)) {
                final String resolvedHandle = itemHandle;
                Optional<Creator> existing = creatorRepository.findByAgencyIdAndHandleIgnoreCase(agencyId, resolvedHandle);
                if (existing.isPresent()) {
                    targetCreator = existing.get();
                } else {
                    targetCreator = addAgencyCreator(agencyId, Map.of("handle", resolvedHandle, "campaignName", defaultCampaignTag), auth);
                    createdCreatorsCount++;
                }
            }
            if (targetCreator == null) {
                failedCount++;
                errors.add(Map.of("row", rowIdx, "reelUrl", url, "reason", "Select a default creator or provide a creator @handle."));
                continue;
            }
            try {
                Map<String, String> reelPayload = new LinkedHashMap<>();
                reelPayload.put("reelUrl", url);
                String title = strVal(item.get("title"));
                reelPayload.put("title", title.isEmpty() ? ("Reel " + sc) : title);
                String cid = strVal(item.get("campaignId"));
                if (cid.isEmpty()) cid = defaultCampaignIdStr;
                if (!cid.isEmpty()) reelPayload.put("campaignId", cid);
                String tag = strVal(item.get("campaignTag"));
                if (tag.isEmpty()) tag = defaultCampaignTag;
                if (!tag.isEmpty()) reelPayload.put("campaignTag", tag);
                String cost = strVal(item.get("costQuoted"));
                if (cost.isEmpty()) cost = defaultCostStr;
                if (!cost.isEmpty()) reelPayload.put("costQuoted", cost);
                String hook = strVal(item.get("hookRatePct"));
                if (!hook.isEmpty()) reelPayload.put("hookRatePct", hook);

                ReelDeliverable added = brandService.addReelDeliverable(targetCreator.getId(), reelPayload, actor);
                addedDeliverables.add(added);
                addedCount++;
            } catch (Exception ex) {
                String msg = ex.getMessage() != null ? ex.getMessage() : "Unable to import Reel.";
                if (msg.toLowerCase(Locale.ROOT).contains("already added")) {
                    skippedDuplicatesCount++;
                } else {
                    failedCount++;
                    errors.add(Map.of("row", rowIdx, "reelUrl", url, "reason", msg));
                }
            }
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("addedCount", addedCount);
        out.put("skippedDuplicatesCount", skippedDuplicatesCount);
        out.put("failedCount", failedCount);
        out.put("createdCreatorsCount", createdCreatorsCount);
        out.put("deliverables", addedDeliverables);
        out.put("errors", errors);
        return out;
    }

    // ---- Standalone Agency Campaigns ----

    public List<Map<String, Object>> listAgencyCampaigns(UUID agencyId, Authentication auth) {
        brandService.requireAgencyOwnerAccess(agencyId, auth);
        List<Creator> creators = creatorRepository.findByAgencyIdOrderByLinkedAtDesc(agencyId);
        List<ReelDeliverable> reels = reelRepository.findByAgencyIdOrderBySyncedAtDesc(agencyId);
        List<Map<String, Object>> all = new ArrayList<>(buildAgencyCampaignSummaries(agencyId, creators, reels));
        for (CampaignShare cs : campaignShareRepository.findByPartnerTypeAndPartnerIdAndStatusOrderByCreatedAtDesc("AGENCY", agencyId, "ACTIVE")) {
            campaignRepository.findById(cs.getCampaignId()).ifPresent(sharedCamp -> {
                if (!"DRAFT".equalsIgnoreCase(sharedCamp.getStatus())) {
                    String ownerName = brandService.resolveWorkspaceDisplayName(cs.getOwnerType(), cs.getOwnerId());
                    all.add(brandService.buildSharedCampaignSummaryForPartner(sharedCamp, cs, ownerName));
                }
            });
        }
        return all;
    }

    @Transactional
    public Map<String, Object> createAgencyCampaign(UUID agencyId, Map<String, Object> payload, Authentication auth) {
        brandService.requireAgencyOwnerAccess(agencyId, auth);
        if (payload == null) throw new IllegalArgumentException("Campaign details are required.");

        String name = BrandService.trimToMax(strVal(payload.get("name")), 120);
        if (name.length() < 2) throw new IllegalArgumentException("Campaign name must be at least 2 characters.");
        if (campaignRepository.findByAgencyIdAndNameIgnoreCase(agencyId, name).isPresent()) {
            throw new IllegalArgumentException("A campaign named \"" + name + "\" already exists in this agency workspace.");
        }

        Campaign camp = new Campaign();
        camp.setBrandId(null);
        camp.setAgencyId(agencyId);
        camp.setOwnerType("AGENCY");
        camp.setOwnerId(agencyId);
        camp.setName(name);
        camp.setExternalClientName(BrandService.trimToMax(strVal(payload.get("externalClientName")), 120));
        camp.setStatus(normalizeCampaignStatus(strVal(payload.get("status"))));
        String rawBudget = strVal(payload.get("budgetAmount"));
        if (!rawBudget.isEmpty()) camp.setBudgetAmount(brandService.parseNullablePositiveDouble(payload.get("budgetAmount")));
        camp.setTargetViewsGoal(parseOptionalTargetGoal(payload.get("targetViewsGoal")));
        camp.setStartDate(parseOptionalDate(payload.get("startDate"), "Start date"));
        camp.setEndDate(parseOptionalDate(payload.get("endDate"), "End date"));
        if (camp.getStartDate() != null && camp.getEndDate() != null && camp.getEndDate().isBefore(camp.getStartDate())) {
            throw new IllegalArgumentException("End date cannot be earlier than start date.");
        }
        camp.setBriefNotes(BrandService.trimToMax(strVal(payload.get("briefNotes")), 2000));
        camp.setRequiredHashtags(InstagramGraphService.normalizeRequiredHashtagsString(strVal(payload.get("requiredHashtags"))));
        boolean reqDisc = Boolean.TRUE.equals(payload.get("requireDisclosure"))
                || "true".equalsIgnoreCase(strVal(payload.get("requireDisclosure")));
        camp.setRequireDisclosure(reqDisc ? Boolean.TRUE : null);
        camp.setCreatedAt(Instant.now());
        camp.setUpdatedAt(Instant.now());

        Campaign saved = campaignRepository.save(camp);
        brandService.recordAudit(null, agencyId, "SYSTEM", "Campaign Created", saved.getStatus(),
                "Created standalone agency campaign \"" + saved.getName() + "\".",
                brandService.resolveActor(auth, "Agency Manager"), "Campaigns");
        return buildAgencyCampaignSummaries(agencyId,
                creatorRepository.findByAgencyIdOrderByLinkedAtDesc(agencyId),
                reelRepository.findByAgencyIdOrderBySyncedAtDesc(agencyId))
                .stream()
                .filter(m -> saved.getId().equals(m.get("id")))
                .findFirst()
                .orElseGet(() -> Map.of("id", saved.getId(), "name", saved.getName()));
    }

    @Transactional
    public Map<String, Object> updateAgencyCampaign(UUID agencyId, UUID campaignId, Map<String, Object> payload, Authentication auth) {
        brandService.requireAgencyOwnerAccess(agencyId, auth);
        Campaign camp = campaignRepository.findById(campaignId)
                .orElseThrow(() -> new IllegalArgumentException("Campaign not found."));
        if (!agencyId.equals(camp.getAgencyId()) || !"AGENCY".equalsIgnoreCase(camp.getOwnerType())) {
            throw new AccessDeniedException("Only the agency that owns this campaign can edit it.");
        }
        if (payload == null) throw new IllegalArgumentException("Campaign update payload is required.");

        if (payload.containsKey("name")) {
            String nextName = BrandService.trimToMax(strVal(payload.get("name")), 120);
            if (nextName.length() < 2) throw new IllegalArgumentException("Campaign name must be at least 2 characters.");
            Optional<Campaign> dup = campaignRepository.findByAgencyIdAndNameIgnoreCase(agencyId, nextName);
            if (dup.isPresent() && !dup.get().getId().equals(campaignId)) {
                throw new IllegalArgumentException("A campaign named \"" + nextName + "\" already exists.");
            }
            camp.setName(nextName);
        }
        if (payload.containsKey("externalClientName")) {
            camp.setExternalClientName(BrandService.trimToMax(strVal(payload.get("externalClientName")), 120));
        }
        if (payload.containsKey("status")) camp.setStatus(normalizeCampaignStatus(strVal(payload.get("status"))));
        if (payload.containsKey("budgetAmount")) {
            String raw = strVal(payload.get("budgetAmount"));
            camp.setBudgetAmount(raw.isEmpty() ? null : brandService.parseNullablePositiveDouble(payload.get("budgetAmount")));
        }
        if (payload.containsKey("targetViewsGoal")) camp.setTargetViewsGoal(parseOptionalTargetGoal(payload.get("targetViewsGoal")));
        if (payload.containsKey("startDate")) camp.setStartDate(parseOptionalDate(payload.get("startDate"), "Start date"));
        if (payload.containsKey("endDate")) camp.setEndDate(parseOptionalDate(payload.get("endDate"), "End date"));
        if (camp.getStartDate() != null && camp.getEndDate() != null && camp.getEndDate().isBefore(camp.getStartDate())) {
            throw new IllegalArgumentException("End date cannot be earlier than start date.");
        }
        if (payload.containsKey("briefNotes")) camp.setBriefNotes(BrandService.trimToMax(strVal(payload.get("briefNotes")), 2000));
        if (payload.containsKey("requiredHashtags")) {
            camp.setRequiredHashtags(InstagramGraphService.normalizeRequiredHashtagsString(strVal(payload.get("requiredHashtags"))));
        }
        if (payload.containsKey("requireDisclosure")) {
            boolean req = Boolean.TRUE.equals(payload.get("requireDisclosure"))
                    || "true".equalsIgnoreCase(strVal(payload.get("requireDisclosure")));
            camp.setRequireDisclosure(req ? Boolean.TRUE : Boolean.FALSE);
        }
        camp.setUpdatedAt(Instant.now());
        Campaign saved = campaignRepository.save(camp);
        return buildAgencyCampaignSummaries(agencyId,
                creatorRepository.findByAgencyIdOrderByLinkedAtDesc(agencyId),
                reelRepository.findByAgencyIdOrderBySyncedAtDesc(agencyId))
                .stream()
                .filter(m -> saved.getId().equals(m.get("id")))
                .findFirst()
                .orElseGet(() -> Map.of("id", saved.getId(), "name", saved.getName()));
    }

    @Transactional
    public void deleteAgencyCampaign(UUID agencyId, UUID campaignId, Authentication auth) {
        brandService.requireAgencyOwnerAccess(agencyId, auth);
        Campaign camp = campaignRepository.findById(campaignId)
                .orElseThrow(() -> new IllegalArgumentException("Campaign not found."));
        if (!agencyId.equals(camp.getAgencyId()) || !"AGENCY".equalsIgnoreCase(camp.getOwnerType())) {
            throw new AccessDeniedException("Only the agency that owns this campaign can delete it.");
        }
        for (ReelDeliverable r : reelRepository.findByAgencyIdOrderBySyncedAtDesc(agencyId)) {
            if (campaignId.equals(r.getCampaignId())) {
                r.setCampaignId(null);
                r.setCampaignTag("");
                reelRepository.save(r);
            }
        }
        campaignShareRepository.deleteByCampaignId(campaignId);
        campaignCreatorRepository.deleteByCampaignId(campaignId);
        campaignRepository.delete(camp);
        brandService.recordAudit(null, agencyId, "SYSTEM", "Campaign Deleted", "Removed",
                "Removed standalone agency campaign \"" + camp.getName() + "\".",
                brandService.resolveActor(auth, "Agency Manager"), "Campaigns");
    }

    @Transactional
    public CampaignCreator assignCreatorToAgencyCampaign(UUID agencyId, UUID campaignId, Map<String, Object> payload, Authentication auth) {
        brandService.requireAgencyOwnerAccess(agencyId, auth);
        Campaign camp = campaignRepository.findById(campaignId)
                .orElseThrow(() -> new IllegalArgumentException("Campaign not found."));
        if (!agencyId.equals(camp.getAgencyId())) {
            throw new AccessDeniedException("Campaign does not belong to this agency workspace.");
        }
        UUID creatorId = UUID.fromString(strVal(payload.get("creatorId")));
        Creator creator = creatorRepository.findById(creatorId)
                .orElseThrow(() -> new IllegalArgumentException("Creator not found."));
        if (!agencyId.equals(creator.getAgencyId())) {
            throw new AccessDeniedException("Creator does not belong to this agency roster.");
        }
        int expectedReels = 1;
        if (payload.get("expectedReels") != null && !strVal(payload.get("expectedReels")).isEmpty()) {
            expectedReels = Math.max(1, Integer.parseInt(strVal(payload.get("expectedReels"))));
        }
        Double agreedCost = payload.get("agreedCost") != null && !strVal(payload.get("agreedCost")).isEmpty()
                ? brandService.parseNullablePositiveDouble(payload.get("agreedCost"))
                : null;
        CampaignCreator cc = campaignCreatorRepository.findByCampaignIdAndCreatorId(campaignId, creatorId)
                .orElseGet(CampaignCreator::new);
        cc.setCampaignId(campaignId);
        cc.setBrandId(null);
        cc.setAgencyId(agencyId);
        cc.setCreatorId(creatorId);
        cc.setExpectedReels(expectedReels);
        cc.setAgreedCost(agreedCost);
        if (payload.get("notes") != null) cc.setNotes(BrandService.trimToMax(strVal(payload.get("notes")), 300));
        return campaignCreatorRepository.save(cc);
    }

    @Transactional
    public void removeCreatorFromAgencyCampaign(UUID agencyId, UUID campaignId, UUID creatorId, Authentication auth) {
        brandService.requireAgencyOwnerAccess(agencyId, auth);
        campaignCreatorRepository.findByCampaignIdAndCreatorId(campaignId, creatorId)
                .ifPresent(campaignCreatorRepository::delete);
    }

    // ---- Standalone Agency Shared Reports, Audit Logs & Export ----

    @Transactional
    public SharedReport createAgencySharedReport(UUID agencyId, Map<String, Object> payload, Authentication auth) {
        Agency agency = brandService.requireAgencyOwnerAccess(agencyId, auth);
        String rawTitle = payload != null ? BrandService.trimToMax(strVal(payload.get("title")), 140) : "";
        String rawCampaignId = payload != null ? strVal(payload.get("campaignId")) : "";
        Campaign linkedCamp = !rawCampaignId.isEmpty()
                ? brandService.resolveCampaignForAgencyDeliverable(agencyId, rawCampaignId, "", "")
                : null;
        String campaignFilter = linkedCamp != null
                ? linkedCamp.getName()
                : (payload != null ? BrandService.trimToMax(strVal(payload.get("campaignFilter")), 80) : "ALL");
        if (campaignFilter.isEmpty()) campaignFilter = "ALL";
        boolean includeSpend = payload == null || payload.get("includeSpend") == null
                || Boolean.parseBoolean(String.valueOf(payload.get("includeSpend")));
        Instant expiresAt = null;
        if (payload != null && payload.get("expiryDays") != null && !strVal(payload.get("expiryDays")).isEmpty()) {
            int days = Integer.parseInt(strVal(payload.get("expiryDays")));
            if (days > 0) expiresAt = Instant.now().plusSeconds(Math.min(days, 365) * 86400L);
        }

        SharedReport report = new SharedReport();
        report.setBrandId(null);
        report.setAgencyId(agencyId);
        report.setOwnerType("AGENCY");
        report.setOwnerId(agencyId);
        report.setShareToken(generateRawToken());
        report.setTitle(rawTitle.isEmpty() ? agency.getName() + " Performance Report" : rawTitle);
        report.setCampaignId(linkedCamp != null ? linkedCamp.getId() : null);
        report.setCampaignFilter(campaignFilter);
        report.setIncludeSpend(includeSpend);
        report.setCreatedBy(brandService.resolveActor(auth, agency.getContactEmail()));
        report.setActive(true);
        report.setExpiresAt(expiresAt);

        SharedReport saved = sharedReportRepository.save(report);
        brandService.recordAudit(null, agencyId, "SYSTEM", "Client Report Link Created", "Shared",
                "Generated shareable agency report link: " + saved.getTitle() + ".",
                saved.getCreatedBy(), "Client Share");
        return saved;
    }

    public List<SharedReport> listAgencySharedReports(UUID agencyId, Authentication auth) {
        brandService.requireAgencyOwnerAccess(agencyId, auth);
        return sharedReportRepository.findByAgencyIdAndActiveTrueOrderByCreatedAtDesc(agencyId).stream()
                .filter(r -> r.getBrandId() == null)
                .filter(r -> r.getExpiresAt() == null || r.getExpiresAt().isAfter(Instant.now()))
                .toList();
    }

    @Transactional
    public void revokeAgencySharedReport(UUID agencyId, UUID reportId, Authentication auth) {
        brandService.requireAgencyOwnerAccess(agencyId, auth);
        SharedReport report = sharedReportRepository.findById(reportId)
                .orElseThrow(() -> new IllegalArgumentException("Shared report not found."));
        if (!agencyId.equals(report.getAgencyId())) {
            throw new AccessDeniedException("Report does not belong to this agency workspace.");
        }
        report.setActive(false);
        sharedReportRepository.save(report);
    }

    public Map<String, Object> listAgencyAuditLogs(UUID agencyId, String category, String search, int page, int size, Authentication auth) {
        brandService.requireAgencyOwnerAccess(agencyId, auth);
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 100));
        List<AuditLog> filtered = auditLogRepository.findByAgencyIdOrderByCreatedAtDesc(agencyId).stream()
                .filter(l -> category == null || category.isBlank() || "ALL".equalsIgnoreCase(category)
                        || (l.getCategory() != null && l.getCategory().equalsIgnoreCase(category)))
                .filter(l -> {
                    if (search == null || search.isBlank()) return true;
                    String q = search.toLowerCase(Locale.ROOT);
                    return (l.getTitle() != null && l.getTitle().toLowerCase(Locale.ROOT).contains(q))
                            || (l.getDescription() != null && l.getDescription().toLowerCase(Locale.ROOT).contains(q))
                            || (l.getActor() != null && l.getActor().toLowerCase(Locale.ROOT).contains(q));
                })
                .toList();
        int from = Math.min(safePage * safeSize, filtered.size());
        int to = Math.min(from + safeSize, filtered.size());
        return Map.of(
                "items", filtered.subList(from, to),
                "total", filtered.size(),
                "page", safePage,
                "size", safeSize
        );
    }

    public String exportAgencyCsv(UUID agencyId, Authentication auth, String campaignFilter) {
        Agency agency = brandService.requireAgencyOwnerAccess(agencyId, auth);
        List<Creator> creators = creatorRepository.findByAgencyIdOrderByLinkedAtDesc(agencyId);
        List<ReelDeliverable> reels = reelRepository.findByAgencyIdOrderBySyncedAtDesc(agencyId);
        Map<UUID, List<ReelDeliverable>> reelsByCreator = new HashMap<>();
        for (ReelDeliverable r : reels) {
            reelsByCreator.computeIfAbsent(r.getCreatorId(), k -> new ArrayList<>()).add(r);
        }
        StringBuilder sb = new StringBuilder();
        sb.append("Agency,Code,Creator,Handle,Tier,Followers,Views,CostMode,CostQuoted,Campaign,AuditedReels,EngagementRate,HookRate,Status\n");
        for (Creator c : creators) {
            if (campaignFilter != null && !campaignFilter.isBlank() && !"ALL".equalsIgnoreCase(campaignFilter)) {
                boolean matches = campaignFilter.equalsIgnoreCase(c.getCampaignName())
                        || reelsByCreator.getOrDefault(c.getId(), List.of()).stream()
                                .anyMatch(r -> campaignFilter.equalsIgnoreCase(r.getCampaignTag()));
                if (!matches) continue;
            }
            sb.append(csv(agency.getName())).append(',')
              .append(csv(agency.getCode())).append(',')
              .append(csv(c.getName())).append(',')
              .append(csv(c.getHandle())).append(',')
              .append(csv(InstagramGraphService.computeFollowerTier(c.getFollowersCount()))).append(',')
              .append(c.getFollowersCount()).append(',')
              .append(c.getTotalViews30d()).append(',')
              .append(csv(c.getCostMode())).append(',')
              .append(c.getCostQuoted() != null ? c.getCostQuoted() : "").append(',')
              .append(csv(c.getCampaignName())).append(',')
              .append(c.getAuditedReelsCount()).append(',')
              .append(c.getEngagementRate()).append("%,")
              .append(c.getHookRate90d() > 0 ? c.getHookRate90d() + "%" : "").append(',')
              .append(csv(c.getStatus())).append('\n');
        }
        return sb.toString();
    }

    private List<Map<String, Object>> buildAgencyCampaignSummaries(UUID agencyId, List<Creator> creators, List<ReelDeliverable> reels) {
        List<Campaign> own = campaignRepository.findByAgencyIdOrderByCreatedAtDesc(agencyId);
        if (own.isEmpty()) return List.of();
        Map<UUID, Creator> creatorMap = new LinkedHashMap<>();
        for (Creator c : creators) if (c.getId() != null) creatorMap.put(c.getId(), c);

        Map<UUID, List<CampaignCreator>> assignByCamp = new HashMap<>();
        for (CampaignCreator cc : campaignCreatorRepository.findByAgencyId(agencyId)) {
            assignByCamp.computeIfAbsent(cc.getCampaignId(), k -> new ArrayList<>()).add(cc);
        }
        Map<UUID, List<ReelDeliverable>> reelsByCamp = new HashMap<>();
        Map<UUID, Integer> totalReelsByCreator = new HashMap<>();
        for (ReelDeliverable r : reels) {
            totalReelsByCreator.merge(r.getCreatorId(), 1, Integer::sum);
            if (r.getCampaignId() != null) {
                reelsByCamp.computeIfAbsent(r.getCampaignId(), k -> new ArrayList<>()).add(r);
            }
        }

        List<Map<String, Object>> out = new ArrayList<>();
        for (Campaign camp : own) {
            List<ReelDeliverable> campReels = reelsByCamp.getOrDefault(camp.getId(), List.of());
            List<CampaignCreator> campAssign = assignByCamp.getOrDefault(camp.getId(), List.of());
            Map<UUID, CampaignCreator> assignByCreator = new HashMap<>();
            Set<UUID> cids = new LinkedHashSet<>();
            for (CampaignCreator cc : campAssign) {
                cids.add(cc.getCreatorId());
                assignByCreator.put(cc.getCreatorId(), cc);
            }
            for (ReelDeliverable r : campReels) {
                if (r.getCreatorId() != null) cids.add(r.getCreatorId());
            }
            long views = campReels.stream().mapToLong(ReelDeliverable::getViewsCount).sum();
            long interactions = campReels.stream().mapToLong(r -> r.getLikesCount() + r.getCommentsCount()).sum();
            double spend = brandService.computeCampaignSpend(cids, assignByCreator, creatorMap, campReels, totalReelsByCreator);
            double cpv = (spend > 0 && views > 0) ? Math.round((spend / views) * 100.0) / 100.0 : 0.0;
            double engRate = (views > 0 && interactions > 0) ? Math.round((interactions * 100.0 / views) * 100.0) / 100.0 : 0.0;
            InstagramGraphService.HookRateRollup hook = InstagramGraphService.computeViewWeightedHookRate(campReels);

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", camp.getId());
            row.put("brandId", camp.getBrandId());
            row.put("agencyId", camp.getAgencyId());
            row.put("ownerType", "AGENCY");
            row.put("ownerId", agencyId);
            row.put("externalClientName", camp.getExternalClientName());
            row.put("name", camp.getName());
            row.put("status", camp.getStatus());
            row.put("budgetAmount", camp.getBudgetAmount());
            row.put("targetViewsGoal", camp.getTargetViewsGoal());
            row.put("startDate", camp.getStartDate());
            row.put("endDate", camp.getEndDate());
            row.put("briefNotes", camp.getBriefNotes());
            row.put("requiredHashtags", camp.getRequiredHashtags());
            row.put("requireDisclosure", camp.isRequireDisclosure());
            row.put("complianceSummary", InstagramGraphService.buildCampaignCompliance(camp, campReels).summary());
            row.put("demoData", camp.isDemoData());
            row.put("createdAt", camp.getCreatedAt());
            row.put("creatorsCount", cids.size());
            row.put("reelsCount", campReels.size());
            row.put("viewsCount", views);
            row.put("interactionsCount", interactions);
            row.put("spendAmount", Math.round(spend));
            row.put("blendedCpv", cpv > 0 ? cpv : null);
            row.put("engagementRate", engRate);
            row.put("avgHookRatePct", hook.avgHookRatePct());
            row.put("hookMeasuredReelsCount", hook.measuredReelsCount());
            row.put("sharedWithMe", false);
            row.put("readOnly", false);
            out.add(row);
        }
        return out;
    }

    private void validateAgencyEmail(String email) {
        if (!EMAIL_PATTERN.matcher(email).matches()) {
            throw new IllegalArgumentException("Please enter a valid Agency Manager email address.");
        }
        if (!adminEmail.isEmpty() && email.equalsIgnoreCase(adminEmail)) {
            throw new IllegalArgumentException("System Admin email cannot be assigned as an Agency Manager.");
        }
        userRepository.findByEmailIgnoreCase(email).ifPresent(user -> {
            if ("SYSTEM_ADMIN".equalsIgnoreCase(user.getRole())) {
                throw new IllegalArgumentException("System Admin accounts cannot be assigned as Agency Managers.");
            }
        });
    }

    private static String normalizeDisplayStatus(String status) {
        if (status == null || status.isBlank() || "CONNECTED".equalsIgnoreCase(status)) return "ACTIVE";
        return status.toUpperCase(Locale.ROOT);
    }

    private static String normalizeCampaignStatus(String raw) {
        if (raw == null || raw.isBlank()) return "ACTIVE";
        String up = raw.trim().toUpperCase(Locale.ROOT);
        return VALID_CAMPAIGN_STATUSES.contains(up) ? up : "ACTIVE";
    }

    private Long parseOptionalTargetGoal(Object raw) {
        String s = strVal(raw).replaceAll("[,\\s]", "");
        if (s.isEmpty()) return null;
        try {
            long v = Long.parseLong(s);
            if (v <= 0) throw new IllegalArgumentException("Target views goal must be a positive number.");
            return v;
        } catch (NumberFormatException ex) {
            throw new IllegalArgumentException("Target views goal must be a valid number.");
        }
    }

    private LocalDate parseOptionalDate(Object raw, String label) {
        String s = strVal(raw);
        if (s.isEmpty()) return null;
        try {
            return LocalDate.parse(s);
        } catch (Exception ex) {
            throw new IllegalArgumentException(label + " must be a valid YYYY-MM-DD date.");
        }
    }

    private static String validateContactNumber(String contactNumber) {
        if (contactNumber == null || contactNumber.isBlank()) return "";
        String trimmed = contactNumber.trim();
        String compact = trimmed.replaceAll("[\\s\\-()]", "");
        if (!compact.matches("^\\+?[0-9]{7,15}$")) {
            throw new IllegalArgumentException("Please enter a valid phone number (7 to 15 digits).");
        }
        return trimmed;
    }

    private String generateUniqueAgencyCode() {
        for (int i = 0; i < 20; i++) {
            String code = "AGY-" + (10000 + ThreadLocalRandom.current().nextInt(90000));
            if (agencyRepository.findByCodeIgnoreCase(code).isEmpty()) return code;
        }
        return "AGY-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase(Locale.ROOT);
    }

    private static String generateRawToken() {
        byte[] bytes = new byte[24];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String buildMonogram(String name) {
        String[] parts = name.trim().split("\\s+");
        if (parts.length >= 2) {
            return ("" + parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase(Locale.ROOT);
        }
        return name.substring(0, Math.min(2, name.length())).toUpperCase(Locale.ROOT);
    }

    private static String strVal(Object v) {
        return v != null ? String.valueOf(v).trim() : "";
    }

    private static String csv(String v) {
        if (v == null) return "";
        String s = v.replace("\u0000", "");
        String lead = s.stripLeading();
        if (!s.isEmpty() && (s.charAt(0) == '\t' || s.charAt(0) == '\r' || s.charAt(0) == '\n'
                || (!lead.isEmpty() && "=+-@\t\r".indexOf(lead.charAt(0)) >= 0))) {
            s = "'" + s;
        }
        return "\"" + s.replace("\"", "\"\"") + "\"";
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
