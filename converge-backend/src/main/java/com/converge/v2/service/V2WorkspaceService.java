package com.converge.v2.service;

import com.converge.entity.User;
import com.converge.repository.DeliverableShareRepository;
import com.converge.service.EmailService;
import com.converge.service.InstagramGraphService;
import com.converge.v2.entity.*;
import com.converge.v2.ingestion.InstagramIngestionAdapter;
import com.converge.v2.ingestion.PlatformIngestionAdapter;
import com.converge.v2.ingestion.YouTubeIngestionAdapter;
import com.converge.v2.repository.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.CompletableFuture;
import java.util.stream.Collectors;

@Service
public class V2WorkspaceService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final V2AccessService access;
    private final V2AnalyticsService analytics;
    private final V2SyncWorkerService syncWorker;
    private final YouTubeIngestionAdapter ytAdapter;
    private final InstagramIngestionAdapter igAdapter;
    private final InstagramGraphService instagramGraphService;
    private final EmailService emailService;

    private final V2WorkspaceRepository workspaceRepo;
    private final V2WorkspaceMemberRepository memberRepo;
    private final V2CategoryRepository categoryRepo;
    private final V2CategoryManagerRepository catManagerRepo;
    private final V2CreatorRepository creatorRepo;
    private final V2CreatorSocialAccountRepository socialAccountRepo;
    private final V2CampaignRepository campaignRepo;
    private final V2CampaignCategoryRepository campCatRepo;
    private final V2DeliverableRepository deliverableRepo;
    private final V2DeliverableCategoryRepository delivCatRepo;
    private final V2MetricSnapshotRepository snapshotRepo;
    private final V2DeliverableFinancialRepository financialRepo;
    private final V2CollaborationRequestRepository requestRepo;
    private final V2SharedReportRepository reportRepo;
    private final V2SyncJobRepository syncJobRepo;
    private final DeliverableShareRepository deliverableShareRepo;

    @Value("${app.frontend.url:https://converge-etp.pages.dev}")
    private String frontendUrl = "https://converge-etp.pages.dev";

    public V2WorkspaceService(
            V2AccessService access,
            V2AnalyticsService analytics,
            V2SyncWorkerService syncWorker,
            YouTubeIngestionAdapter ytAdapter,
            InstagramIngestionAdapter igAdapter,
            InstagramGraphService instagramGraphService,
            EmailService emailService,
            V2WorkspaceRepository workspaceRepo,
            V2WorkspaceMemberRepository memberRepo,
            V2CategoryRepository categoryRepo,
            V2CategoryManagerRepository catManagerRepo,
            V2CreatorRepository creatorRepo,
            V2CreatorSocialAccountRepository socialAccountRepo,
            V2CampaignRepository campaignRepo,
            V2CampaignCategoryRepository campCatRepo,
            V2DeliverableRepository deliverableRepo,
            V2DeliverableCategoryRepository delivCatRepo,
            V2MetricSnapshotRepository snapshotRepo,
            V2DeliverableFinancialRepository financialRepo,
            V2CollaborationRequestRepository requestRepo,
            V2SharedReportRepository reportRepo,
            V2SyncJobRepository syncJobRepo,
            DeliverableShareRepository deliverableShareRepo) {
        this.access = access;
        this.analytics = analytics;
        this.syncWorker = syncWorker;
        this.ytAdapter = ytAdapter;
        this.igAdapter = igAdapter;
        this.instagramGraphService = instagramGraphService;
        this.emailService = emailService;
        this.workspaceRepo = workspaceRepo;
        this.memberRepo = memberRepo;
        this.categoryRepo = categoryRepo;
        this.catManagerRepo = catManagerRepo;
        this.creatorRepo = creatorRepo;
        this.socialAccountRepo = socialAccountRepo;
        this.campaignRepo = campaignRepo;
        this.campCatRepo = campCatRepo;
        this.deliverableRepo = deliverableRepo;
        this.delivCatRepo = delivCatRepo;
        this.snapshotRepo = snapshotRepo;
        this.financialRepo = financialRepo;
        this.requestRepo = requestRepo;
        this.reportRepo = reportRepo;
        this.syncJobRepo = syncJobRepo;
        this.deliverableShareRepo = deliverableShareRepo;
    }

    // =========================================================================
    // 1. BOOTSTRAP & WORKSPACE SETUP
    // =========================================================================

    @Transactional
    public Map<String, Object> getBootstrap(Authentication auth) {
        V2AccessService.CallerContext ctx = access.resolveOptionalContext(auth);
        User user = ctx.user();

        List<V2CollaborationRequest> pendingIncoming = requestRepo
                .findByTargetEmailIgnoreCaseAndStatusOrderByCreatedAtDesc(user.getEmail(), "PENDING");

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("user", Map.of(
                "id", user.getId(),
                "name", user.getName(),
                "email", user.getEmail()
        ));
        out.put("hasWorkspace", ctx.hasWorkspace());
        out.put("pendingIncomingCount", pendingIncoming.size());
        out.put("pendingIncoming", pendingIncoming);

        if (ctx.hasWorkspace()) {
            out.put("workspace", ctx.workspace());
            out.put("member", ctx.member());
            List<V2Category> assignedCats = ctx.isOrgManager()
                    ? categoryRepo.findByWorkspaceIdOrderByNameAsc(ctx.workspace().getId())
                    : (ctx.assignedCategoryIds().isEmpty() ? List.of() : categoryRepo.findByIdIn(ctx.assignedCategoryIds()));
            out.put("assignedCategories", assignedCats);
        }
        return out;
    }

    @Transactional
    public Map<String, Object> createWorkspace(Map<String, Object> payload, Authentication auth) {
        V2AccessService.CallerContext ctx = access.resolveOptionalContext(auth);
        if (ctx.hasWorkspace()) {
            throw new IllegalArgumentException("This email account already belongs to a workspace.");
        }
        String type = "AGENCY".equalsIgnoreCase(str(payload.get("type"))) ? "AGENCY" : "BRAND";
        String name = str(payload.get("name"));
        if (name.isEmpty()) throw new IllegalArgumentException("Workspace name is required.");
        String currency = str(payload.get("currencyCode")).isEmpty() ? "INR" : str(payload.get("currencyCode")).toUpperCase(Locale.ROOT);
        createWorkspaceInternal(ctx.user(), type, name, currency);
        return getBootstrap(auth);
    }

    private void createWorkspaceInternal(User user, String type, String name, String currency) {
        V2Workspace ws = new V2Workspace();
        ws.setType(type);
        ws.setName(name);
        ws.setSlug(generateUniqueSlug(name));
        ws.setCurrencyCode(currency);
        ws = workspaceRepo.save(ws);

        V2WorkspaceMember member = memberRepo.findByUserId(user.getId()).orElseGet(V2WorkspaceMember::new);
        member.setWorkspaceId(ws.getId());
        member.setUserId(user.getId());
        member.setEmail(user.getEmail());
        member.setDisplayName(user.getName());
        member.setRole("ORG_MANAGER");
        member.setStatus("ACTIVE");
        memberRepo.save(member);
    }

    /** Create the V2 workspace only after the user explicitly completes manager onboarding. */
    @Transactional
    public void createWorkspaceForOnboarding(User user, String type, String name) {
        if (user == null) throw new IllegalArgumentException("User account is required.");
        String normalizedType = str(type).toUpperCase(Locale.ROOT);
        if (!"BRAND".equals(normalizedType) && !"AGENCY".equals(normalizedType)) {
            throw new IllegalArgumentException("Workspace type must be BRAND or AGENCY.");
        }
        String normalizedName = str(name).trim();
        if (normalizedName.length() < 2 || normalizedName.length() > 120) {
            throw new IllegalArgumentException("Workspace name must be between 2 and 120 characters.");
        }
        if (memberRepo.findByUserId(user.getId()).isPresent()) {
            throw new IllegalArgumentException("This account already has workspace membership.");
        }
        createWorkspaceInternal(user, normalizedType, normalizedName, "INR");
    }

    // =========================================================================
    // 2. HOME / OVERVIEW (STEP 1)
    // =========================================================================

    @Transactional(readOnly = true)
    public Map<String, Object> getOverview(UUID workspaceId, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        return buildOverview(workspaceId, ctx);
    }

    private Map<String, Object> buildOverview(UUID workspaceId, V2AccessService.CallerContext ctx) {
        List<V2Category> allWsCats = categoryRepo.findByWorkspaceIdOrderByNameAsc(workspaceId);
        Map<UUID, V2Category> catById = allWsCats.stream().collect(Collectors.toMap(V2Category::getId, c -> c));

        List<V2Campaign> visibleCampaigns = loadVisibleCampaigns(ctx);
        List<V2Creator> visibleCreators = loadVisibleCreators(ctx);
        List<V2Deliverable> visibleDeliverables = loadVisibleDeliverables(ctx, visibleCampaigns, visibleCreators);

        V2AnalyticsService.DistinctTotals totals = analytics.computeDistinctTotals(visibleDeliverables);

        // Multi-category attribution for category rows
        List<UUID> campIds = visibleCampaigns.stream().map(V2Campaign::getId).toList();
        List<UUID> delivIds = visibleDeliverables.stream().map(V2Deliverable::getId).toList();
        Map<UUID, List<V2CampaignCategory>> ccByCamp = campIds.isEmpty() ? Map.of()
                : campCatRepo.findByCampaignIdIn(campIds).stream().collect(Collectors.groupingBy(V2CampaignCategory::getCampaignId));
        Map<UUID, List<V2DeliverableCategory>> dcByDeliv = delivIds.isEmpty() ? Map.of()
                : delivCatRepo.findByDeliverableIdIn(delivIds).stream().collect(Collectors.groupingBy(V2DeliverableCategory::getDeliverableId));

        List<V2Category> scopedCats = ctx.isOrgManager()
                ? allWsCats
                : allWsCats.stream().filter(c -> ctx.assignedCategoryIds().contains(c.getId())).toList();

        List<V2AnalyticsService.CategoryAttributionRow> attribution =
                analytics.computeCategoryAttribution(scopedCats, visibleDeliverables, ccByCamp, dcByDeliv);
        Map<UUID, V2AnalyticsService.CategoryAttributionRow> attrByCat = attribution.stream()
                .collect(Collectors.toMap(V2AnalyticsService.CategoryAttributionRow::categoryId, r -> r));

        // Category manager directory map
        List<V2WorkspaceMember> members = memberRepo.findByWorkspaceIdOrderByJoinedAtAsc(workspaceId);
        Map<UUID, V2WorkspaceMember> memberById = members.stream().collect(Collectors.toMap(V2WorkspaceMember::getId, m -> m));
        Map<UUID, List<V2CategoryManager>> cmByCat = catManagerRepo.findByWorkspaceId(workspaceId).stream()
                .collect(Collectors.groupingBy(V2CategoryManager::getCategoryId));

        List<Map<String, Object>> categoryRows = new ArrayList<>();
        for (V2Category cat : scopedCats) {
            List<Map<String, Object>> mgrs = cmByCat.getOrDefault(cat.getId(), List.of()).stream()
                    .map(cm -> memberById.get(cm.getMemberId()))
                    .filter(Objects::nonNull)
                    .map(m -> Map.<String, Object>of("memberId", m.getId(), "name", m.getDisplayName(), "email", m.getEmail()))
                    .toList();
            long campCount = visibleCampaigns.stream().filter(c -> cat.getId().equals(c.getOwningCategoryId())).count();
            long creatorCount = visibleCreators.stream().filter(c -> cat.getId().equals(c.getOwningCategoryId())).count();
            V2AnalyticsService.CategoryAttributionRow ar = attrByCat.get(cat.getId());

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", cat.getId());
            row.put("name", cat.getName());
            row.put("code", cat.getCode());
            row.put("description", cat.getDescription());
            row.put("status", cat.getStatus());
            row.put("managers", mgrs);
            row.put("campaignsCount", campCount);
            row.put("creatorsCount", creatorCount);
            row.put("attributedViews", ar != null ? ar.attributedViews() : 0L);
            row.put("distinctViews", ar != null ? ar.distinctReachViews() : 0L);
            categoryRows.add(row);
        }

        List<Map<String, Object>> campaignSummaries = buildCampaignSummaries(ctx, visibleCampaigns, visibleDeliverables, catById, ccByCamp);
        List<Map<String, Object>> creatorSummaries = buildCreatorSummaries(visibleCreators, visibleDeliverables, catById);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("workspace", ctx.workspace());
        out.put("role", ctx.member().getRole());
        out.put("totals", totals);
        out.put("categories", categoryRows);
        out.put("campaigns", campaignSummaries);
        out.put("creators", creatorSummaries);
        out.put("recentDeliverables", toDeliverableViews(visibleDeliverables.stream().limit(8).toList(), ctx, catById));
        out.put("recentActivity", buildPersonalRecentActivity(ctx, visibleCampaigns, visibleCreators, visibleDeliverables, catById));
        return out;
    }

    private List<Map<String, Object>> buildPersonalRecentActivity(
            V2AccessService.CallerContext ctx,
            List<V2Campaign> campaigns,
            List<V2Creator> creators,
            List<V2Deliverable> deliverables,
            Map<UUID, V2Category> categories) {
        UUID userId = ctx.user().getId();
        Map<UUID, V2Creator> creatorsById = creators.stream()
                .collect(Collectors.toMap(V2Creator::getId, creator -> creator, (first, ignored) -> first));
        List<Map<String, Object>> activities = new ArrayList<>();

        for (V2Campaign campaign : campaigns) {
            if (!userId.equals(campaign.getCreatedBy())) continue;
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("kind", "campaign");
            item.put("id", campaign.getId());
            item.put("label", campaign.getName());
            V2Category category = categories.get(campaign.getOwningCategoryId());
            item.put("sub", category != null ? category.getName() : "Campaigns");
            item.put("createdAt", campaign.getCreatedAt());
            activities.add(item);
        }
        for (V2Creator creator : creators) {
            if (!userId.equals(creator.getCreatedBy())) continue;
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("kind", "creator");
            item.put("id", creator.getId());
            item.put("label", creator.getDisplayName());
            item.put("sub", "Creators");
            item.put("createdAt", creator.getCreatedAt());
            activities.add(item);
        }
        for (V2Deliverable deliverable : deliverables) {
            if (!userId.equals(deliverable.getCreatedBy())) continue;
            V2Creator creator = creatorsById.get(deliverable.getCreatorId());
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("kind", "deliverable");
            item.put("id", deliverable.getId());
            item.put("label", deliverable.getTitle() != null && !deliverable.getTitle().isBlank() ? deliverable.getTitle() : "Deliverable");
            item.put("sub", creator != null ? creator.getDisplayName() : "Deliverables");
            item.put("createdAt", deliverable.getCreatedAt());
            activities.add(item);
        }
        activities.sort(Comparator.comparing(
                item -> (Instant) item.get("createdAt"), Comparator.nullsLast(Comparator.reverseOrder())));
        return activities.stream().limit(4).toList();
    }

    @Transactional
    public V2Workspace updateWorkspace(UUID workspaceId, Map<String, Object> payload, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        access.requireOrgManager(ctx);
        V2Workspace ws = ctx.workspace();
        if (payload.containsKey("name") && !str(payload.get("name")).isEmpty()) ws.setName(str(payload.get("name")));
        if (payload.containsKey("currencyCode") && !str(payload.get("currencyCode")).isEmpty()) {
            ws.setCurrencyCode(str(payload.get("currencyCode")).toUpperCase(Locale.ROOT));
        }
        if (payload.containsKey("timezone") && !str(payload.get("timezone")).isEmpty()) {
            ws.setTimezone(str(payload.get("timezone")));
        }
        return workspaceRepo.save(ws);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getCategoryDetail(UUID workspaceId, UUID categoryId, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        V2Category cat = categoryRepo.findById(categoryId)
                .filter(c -> c.getWorkspaceId().equals(workspaceId))
                .orElseThrow(() -> new IllegalArgumentException("Category not found."));
        if (!ctx.isOrgManager() && !ctx.assignedCategoryIds().contains(categoryId)) {
            throw new AccessDeniedException("You do not have access to this category.");
        }
        return buildCategoryDetail(workspaceId, categoryId, ctx);
    }

    private Map<String, Object> buildCategoryDetail(UUID workspaceId, UUID categoryId, V2AccessService.CallerContext ctx) {
        V2Category cat = categoryRepo.findById(categoryId)
                .filter(c -> c.getWorkspaceId().equals(workspaceId))
                .orElseThrow(() -> new IllegalArgumentException("Category not found."));
        List<V2Category> allWsCats = categoryRepo.findByWorkspaceIdOrderByNameAsc(workspaceId);
        Map<UUID, V2Category> catById = allWsCats.stream().collect(Collectors.toMap(V2Category::getId, c -> c));

        List<V2WorkspaceMember> members = memberRepo.findByWorkspaceIdOrderByJoinedAtAsc(workspaceId);
        Map<UUID, V2WorkspaceMember> memberById = members.stream().collect(Collectors.toMap(V2WorkspaceMember::getId, m -> m));
        List<Map<String, Object>> managers = catManagerRepo.findByCategoryId(categoryId).stream()
                .map(cm -> memberById.get(cm.getMemberId()))
                .filter(Objects::nonNull)
                .map(m -> Map.<String, Object>of("memberId", m.getId(), "name", m.getDisplayName(), "email", m.getEmail()))
                .toList();

        List<V2CollaborationRequest> pendingManagerInvites = requestRepo
                .findByResourceTypeAndResourceIdAndStatus("CATEGORY", categoryId, "PENDING");

        List<V2Campaign> allVisibleCampaigns = loadVisibleCampaigns(ctx);
        List<UUID> campIds = allVisibleCampaigns.stream().map(V2Campaign::getId).toList();
        Map<UUID, List<V2CampaignCategory>> ccByCamp = campIds.isEmpty() ? Map.of()
                : campCatRepo.findByCampaignIdIn(campIds).stream().collect(Collectors.groupingBy(V2CampaignCategory::getCampaignId));

        List<V2Campaign> catCampaigns = allVisibleCampaigns.stream()
                .filter(c -> categoryId.equals(c.getOwningCategoryId())
                        || ccByCamp.getOrDefault(c.getId(), List.of()).stream().anyMatch(cc -> categoryId.equals(cc.getCategoryId())))
                .toList();

        List<V2Creator> allVisibleCreators = loadVisibleCreators(ctx);
        List<V2Creator> catCreators = allVisibleCreators.stream()
                .filter(cr -> categoryId.equals(cr.getOwningCategoryId()))
                .toList();

        List<V2Deliverable> allVisibleDeliverables = loadVisibleDeliverables(ctx, allVisibleCampaigns, allVisibleCreators);
        Set<UUID> catCampIds = catCampaigns.stream().map(V2Campaign::getId).collect(Collectors.toSet());
        List<V2Deliverable> catDeliverables = allVisibleDeliverables.stream()
                .filter(d -> categoryId.equals(d.getOwningCategoryId())
                        || (d.getCampaignId() != null && catCampIds.contains(d.getCampaignId())))
                .toList();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("category", cat);
        out.put("canManageStructure", ctx.isOrgManager());
        out.put("canWriteExecution", !ctx.isOrgManager() && ctx.assignedCategoryIds().contains(categoryId));
        out.put("managers", managers);
        out.put("pendingManagerInvites", pendingManagerInvites);
        out.put("totals", analytics.computeDistinctTotals(catDeliverables));
        out.put("campaigns", buildCampaignSummaries(ctx, catCampaigns, catDeliverables, catById, ccByCamp));
        out.put("creators", buildCreatorSummaries(catCreators, catDeliverables, catById));
        out.put("deliverables", toDeliverableViews(catDeliverables, ctx, catById));
        return out;
    }

    // =========================================================================
    // 3. CATEGORIES & MANAGER ASSIGNMENT (ORG_MANAGER WRITES ONLY)
    // =========================================================================

    @Transactional
    public V2Category createCategory(UUID workspaceId, Map<String, Object> payload, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        access.requireOrgManager(ctx);

        String name = str(payload.get("name"));
        if (name.isEmpty()) throw new IllegalArgumentException("Category name is required.");

        String baseSlug = slugify(name);
        String slug = baseSlug;
        int n = 2;
        while (categoryRepo.findByWorkspaceIdAndSlugIgnoreCase(workspaceId, slug).isPresent()) {
            slug = baseSlug + "-" + (n++);
        }

        V2Category cat = new V2Category();
        cat.setWorkspaceId(workspaceId);
        cat.setName(name);
        cat.setSlug(slug);
        cat.setCode(str(payload.get("code")));
        cat.setDescription(str(payload.get("description")));
        cat.setParentCategoryId(parseUuid(payload.get("parentCategoryId")));
        cat.setCreatedBy(ctx.user().getId());
        V2Category saved = categoryRepo.save(cat);

        // Optional immediate manager email invite right on creation (follow-request style!)
        String managerEmail = str(payload.get("managerEmail")).toLowerCase(Locale.ROOT);
        if (!managerEmail.isEmpty()) {
            createManagerInviteInternal(ctx, saved, managerEmail);
        }
        return saved;
    }

    @Transactional
    public V2Category updateCategory(UUID workspaceId, UUID categoryId, Map<String, Object> payload, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        access.requireOrgManager(ctx);

        V2Category cat = categoryRepo.findById(categoryId)
                .filter(c -> c.getWorkspaceId().equals(workspaceId))
                .orElseThrow(() -> new IllegalArgumentException("Category not found."));

        if (payload.containsKey("name") && !str(payload.get("name")).isEmpty()) cat.setName(str(payload.get("name")));
        if (payload.containsKey("code")) cat.setCode(str(payload.get("code")));
        if (payload.containsKey("description")) cat.setDescription(str(payload.get("description")));
        if (payload.containsKey("status") && !str(payload.get("status")).isEmpty()) {
            String status = str(payload.get("status")).toUpperCase(Locale.ROOT);
            if (!Set.of("ACTIVE", "ARCHIVED").contains(status)) {
                throw new IllegalArgumentException("Category status must be ACTIVE or ARCHIVED.");
            }
            cat.setStatus(status);
        }
        return categoryRepo.save(cat);
    }

    @Transactional
    public void deleteCategory(UUID workspaceId, UUID categoryId, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        access.requireOrgManager(ctx);
        V2Category category = categoryRepo.findById(categoryId)
                .filter(c -> workspaceId.equals(c.getWorkspaceId()))
                .orElseThrow(() -> new IllegalArgumentException("Category not found."));

        List<V2Campaign> campaigns = campaignRepo.findByWorkspaceIdAndOwningCategoryIdInOrderByCreatedAtDesc(workspaceId, List.of(categoryId));
        List<V2Creator> creators = creatorRepo.findByWorkspaceIdAndOwningCategoryIdInOrderByCreatedAtDesc(workspaceId, List.of(categoryId));
        List<UUID> campaignIds = campaigns.stream().map(V2Campaign::getId).toList();
        List<UUID> creatorIds = creators.stream().map(V2Creator::getId).toList();

        Map<UUID, V2Deliverable> categoryDeliverables = new LinkedHashMap<>();
        deliverableRepo.findByWorkspaceIdAndOwningCategoryIdInOrderByCreatedAtDesc(workspaceId, List.of(categoryId))
                .forEach(d -> categoryDeliverables.put(d.getId(), d));
        if (!campaignIds.isEmpty()) deliverableRepo.findByCampaignIdInOrderByCreatedAtDesc(campaignIds)
                .forEach(d -> categoryDeliverables.put(d.getId(), d));
        if (!creatorIds.isEmpty()) deliverableRepo.findByCreatorIdInOrderByCreatedAtDesc(creatorIds)
                .forEach(d -> categoryDeliverables.put(d.getId(), d));
        List<V2Deliverable> deliverables = new ArrayList<>(categoryDeliverables.values());

        // Stop before mutating anything if a provider sync is actively using a post.
        ensureNoDeliverablesAreSyncing(deliverables);
        deleteDeliverableRecords(deliverables);

        campCatRepo.deleteByCategoryId(categoryId);
        delivCatRepo.deleteByCategoryId(categoryId);
        if (!campaignIds.isEmpty()) {
            campCatRepo.deleteByCampaignIdIn(campaignIds);
            deliverableShareRepo.deleteByTargetCampaignIdIn(campaignIds);
        }
        if (!creatorIds.isEmpty()) deliverableShareRepo.deleteByCreatorIdIn(creatorIds);

        Set<UUID> deletedCampaignIds = new HashSet<>(campaignIds);
        for (V2SharedReport report : reportRepo.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId)) {
            if (categoryId.equals(report.getOwningCategoryId()) || deletedCampaignIds.contains(report.getCampaignId())) {
                reportRepo.delete(report);
            } else if (report.getCategoryIdsCsv() != null && !report.getCategoryIdsCsv().isBlank()) {
                String remainingCategories = Arrays.stream(report.getCategoryIdsCsv().split(","))
                        .map(String::trim).filter(value -> !value.equals(categoryId.toString()))
                        .collect(Collectors.joining(","));
                if (!remainingCategories.equals(report.getCategoryIdsCsv())) {
                    report.setCategoryIdsCsv(remainingCategories);
                    reportRepo.save(report);
                }
            }
        }

        cancelResourceRequests("CATEGORY", List.of(categoryId));
        cancelResourceRequests("CAMPAIGN", campaignIds);
        cancelResourceRequests("CREATOR", creatorIds);
        if (!creatorIds.isEmpty()) socialAccountRepo.deleteAll(socialAccountRepo.findByCreatorIdIn(creatorIds));
        if (!campaigns.isEmpty()) campaignRepo.deleteAll(campaigns);
        if (!creators.isEmpty()) creatorRepo.deleteAll(creators);

        // Keep child categories but detach their optional parent link.
        List<V2Category> children = categoryRepo.findByParentCategoryId(categoryId);
        children.forEach(child -> child.setParentCategoryId(null));
        if (!children.isEmpty()) categoryRepo.saveAll(children);

        catManagerRepo.deleteByCategoryId(categoryId);
        categoryRepo.delete(category);
    }

    private void cancelResourceRequests(String resourceType, Collection<UUID> resourceIds) {
        for (UUID resourceId : resourceIds) {
            for (String status : List.of("PENDING", "ACCEPTED")) {
                List<V2CollaborationRequest> requests = requestRepo
                        .findByResourceTypeAndResourceIdAndStatus(resourceType, resourceId, status);
                requests.forEach(request -> {
                    request.setStatus("CANCELLED");
                    request.setRespondedAt(Instant.now());
                });
                if (!requests.isEmpty()) requestRepo.saveAll(requests);
            }
        }
    }

    private void ensureNoDeliverablesAreSyncing(Collection<V2Deliverable> deliverables) {
        for (V2Deliverable deliverable : deliverables) {
            if (syncJobRepo.existsByTargetIdAndJobTypeAndStatusIn(
                    deliverable.getId(), "SYNC_DELIVERABLE", List.of("RUNNING"))) {
                throw new IllegalStateException("A post in this category is syncing right now. Try deleting the category again when sync finishes.");
            }
        }
    }

    private void deleteDeliverableRecords(Collection<V2Deliverable> deliverables) {
        if (deliverables.isEmpty()) return;
        List<UUID> ids = deliverables.stream().map(V2Deliverable::getId).toList();
        syncJobRepo.deleteByTargetIdInAndJobType(ids, "SYNC_DELIVERABLE");
        snapshotRepo.deleteByDeliverableIdIn(ids);
        financialRepo.deleteByDeliverableIdIn(ids);
        delivCatRepo.deleteByDeliverableIdIn(ids);
        deliverableShareRepo.deleteByDeliverableIdIn(ids);
        deliverableRepo.deleteAll(deliverables);
    }

    @Transactional
    public V2CollaborationRequest inviteCategoryManager(UUID workspaceId, UUID categoryId, Map<String, Object> payload, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        access.requireOrgManager(ctx);

        V2Category cat = categoryRepo.findById(categoryId)
                .filter(c -> c.getWorkspaceId().equals(workspaceId))
                .orElseThrow(() -> new IllegalArgumentException("Category not found."));
        if (!"ACTIVE".equalsIgnoreCase(cat.getStatus())) {
            throw new IllegalStateException("This category is archived. Restore it before inviting a manager.");
        }

        String targetEmail = str(payload.get("email")).toLowerCase(Locale.ROOT);
        if (targetEmail.isEmpty() || !targetEmail.contains("@")) {
            throw new IllegalArgumentException("Enter a valid email address.");
        }
        return createManagerInviteInternal(ctx, cat, targetEmail);
    }

    @Transactional
    public void removeCategoryManager(UUID workspaceId, UUID categoryId, UUID memberId, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        access.requireOrgManager(ctx);
        catManagerRepo.deleteByCategoryIdAndMemberId(categoryId, memberId);
    }

    private V2CollaborationRequest createManagerInviteInternal(V2AccessService.CallerContext ctx, V2Category cat, String targetEmail) {
        if (targetEmail.equalsIgnoreCase(ctx.user().getEmail())) {
            throw new IllegalArgumentException("Every user in the system must have a distinct email address.");
        }
        // Check if target email already belongs to ANOTHER workspace or is an ORG_MANAGER
        Optional<V2WorkspaceMember> existing = memberRepo.findByEmailIgnoreCase(targetEmail);
        if (existing.isPresent()) {
            V2WorkspaceMember m = existing.get();
            if (!m.getWorkspaceId().equals(ctx.workspace().getId())) {
                throw new IllegalArgumentException("This email already belongs to another organization.");
            }
            if ("ORG_MANAGER".equalsIgnoreCase(m.getRole())) {
                throw new IllegalArgumentException("Organization manager email cannot be assigned as a category manager.");
            }
        }

        Optional<V2CollaborationRequest> dup = requestRepo
                .findByRequestTypeAndResourceTypeAndResourceIdAndTargetEmailIgnoreCaseAndStatus(
                        "CATEGORY_MANAGER_ASSIGN", "CATEGORY", cat.getId(), targetEmail, "PENDING");
        if (dup.isPresent()) return dup.get();

        V2CollaborationRequest req = new V2CollaborationRequest();
        req.setRequestType("CATEGORY_MANAGER_ASSIGN");
        req.setResourceType("CATEGORY");
        req.setResourceId(cat.getId());
        req.setResourceLabel(cat.getName());
        req.setInvitingWorkspaceId(ctx.workspace().getId());
        req.setInvitingWorkspaceName(ctx.workspace().getName());
        req.setInvitingCategoryId(cat.getId());
        req.setInvitingCategoryName(cat.getName());
        req.setInvitedByUserId(ctx.user().getId());
        req.setInvitedByEmail(ctx.user().getEmail());
        req.setTargetEmail(targetEmail);
        req.setPermissionLevel("COLLABORATE");
        req.setStatus("PENDING");
        V2CollaborationRequest saved = requestRepo.save(req);

        sendInviteEmailSafe(targetEmail, ctx.workspace().getName(),
                ctx.user().getName() + " invited you to manage the " + cat.getName() + " category on Converge.");
        return saved;
    }

    // =========================================================================
    // 4. CAMPAIGNS (ORG_MANAGER CREATES; CATEGORY_MANAGER EXECUTES IN ASSIGNED CATEGORIES)
    // =========================================================================

    @Transactional
    public Map<String, Object> createCampaign(UUID workspaceId, Map<String, Object> payload, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        if (payload == null) throw new IllegalArgumentException("Campaign details are required.");
        UUID owningCatId = resolveTargetOwnCategory(ctx, parseUuid(payload.get("categoryId")));
        // The workspace manager owns campaign setup. Category managers may only
        // create campaigns inside categories assigned to them.
        if (!ctx.isOrgManager()) {
            access.requireCategoryManagerForOwnCategory(ctx, owningCatId);
        }

        String name = str(payload.get("name"));
        if (name.isEmpty()) throw new IllegalArgumentException("Campaign name is required.");

        V2Campaign camp = new V2Campaign();
        camp.setWorkspaceId(workspaceId);
        camp.setOwningCategoryId(owningCatId);
        camp.setName(name);
        camp.setStatus(str(payload.get("status")).isEmpty() ? "ACTIVE" : str(payload.get("status")).toUpperCase(Locale.ROOT));
        camp.setTargetViews(parseNullableLong(payload.get("targetViews")));
        camp.setBudget(parseNullableDouble(payload.get("budget")));
        camp.setRequiredHashtagsCsv(str(payload.get("requiredHashtags")));
        camp.setRequiredMentionsCsv(str(payload.get("requiredMentions")));
        camp.setRequireDisclosure(Boolean.TRUE.equals(payload.get("requireDisclosure")));
        if (!str(payload.get("startDate")).isEmpty()) camp.setStartDate(LocalDate.parse(str(payload.get("startDate"))));
        if (!str(payload.get("endDate")).isEmpty()) camp.setEndDate(LocalDate.parse(str(payload.get("endDate"))));
        camp.setCreatedBy(ctx.user().getId());
        camp = campaignRepo.save(camp);

        // Save single OR multi-category tags
        saveCampaignCategories(ctx, camp, payload.get("categoryIds"), payload.get("categoryWeights"));
        return getCampaignDetail(workspaceId, camp.getId(), auth);
    }

    @SuppressWarnings("unchecked")
    private void saveCampaignCategories(V2AccessService.CallerContext ctx, V2Campaign camp, Object rawCatIds, Object rawWeights) {
        campCatRepo.deleteByCampaignId(camp.getId());
        Set<UUID> catIds = new LinkedHashSet<>();
        catIds.add(camp.getOwningCategoryId());
        if (rawCatIds instanceof Collection<?> list) {
            for (Object item : list) {
                UUID parsed = parseUuid(item);
                if (parsed != null) catIds.add(parsed);
            }
        }
        Map<String, Object> weights = rawWeights instanceof Map<?, ?> m ? (Map<String, Object>) m : Map.of();
        for (UUID cid : catIds) {
            V2Category category = categoryRepo.findById(cid)
                    .filter(c -> camp.getWorkspaceId().equals(c.getWorkspaceId()))
                    .orElseThrow(() -> new IllegalArgumentException("Campaign categories must belong to this workspace."));
            if (!"ACTIVE".equalsIgnoreCase(category.getStatus())) {
                throw new IllegalStateException("Restore archived categories before assigning them to a campaign.");
            }
            if (!ctx.isOrgManager() && !ctx.assignedCategoryIds().contains(cid)) {
                throw new AccessDeniedException("You can only assign campaigns to your categories.");
            }
            V2CampaignCategory cc = new V2CampaignCategory();
            cc.setCampaignId(camp.getId());
            cc.setCategoryId(cid);
            cc.setAttributionWeightPct(parseNullableDouble(weights.get(cid.toString())));
            campCatRepo.save(cc);
        }
    }

    public Map<String, Object> getCampaignDetail(UUID workspaceId, UUID campaignId, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        V2Campaign camp = campaignRepo.findById(campaignId)
                .orElseThrow(() -> new IllegalArgumentException("Campaign not found."));
        if (!access.canAccessCampaign(ctx, camp, false)) {
            throw new AccessDeniedException("You do not have access to this campaign.");
        }
        return buildCampaignDetail(campaignId, ctx, camp);
    }

    private Map<String, Object> buildCampaignDetail(UUID campaignId, V2AccessService.CallerContext ctx, V2Campaign camp) {
        List<V2Deliverable> delivs = deliverableRepo.findByCampaignIdOrderByCreatedAtDesc(campaignId);
        List<V2Category> wsCats = categoryRepo.findByWorkspaceIdOrderByNameAsc(camp.getWorkspaceId());
        Map<UUID, V2Category> catById = wsCats.stream().collect(Collectors.toMap(V2Category::getId, c -> c));
        List<V2CampaignCategory> ccs = campCatRepo.findByCampaignId(campaignId);
        List<V2CollaborationRequest> activeCollabs = requestRepo.findByResourceTypeAndResourceIdAndStatus("CAMPAIGN", campaignId, "ACCEPTED");

        Set<UUID> creatorIds = delivs.stream().map(V2Deliverable::getCreatorId).collect(Collectors.toCollection(LinkedHashSet::new));
        List<V2Creator> creators = creatorIds.isEmpty() ? List.of() : creatorRepo.findByIdIn(creatorIds);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("campaign", camp);
        out.put("canWrite", access.canAccessCampaign(ctx, camp, true));
        out.put("categories", ccs.stream().map(cc -> {
            V2Category cat = catById.get(cc.getCategoryId());
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", cc.getCategoryId());
            m.put("name", cat != null ? cat.getName() : "Category");
            m.put("weightPct", cc.getAttributionWeightPct());
            return m;
        }).toList());
        out.put("totals", analytics.computeDistinctTotals(delivs));
        out.put("deliverables", toDeliverableViews(delivs, ctx, catById));
        out.put("creators", buildCreatorSummaries(creators, delivs, catById));
        out.put("collaborations", activeCollabs);
        return out;
    }

    // =========================================================================
    // 5. CREATORS & DELIVERABLES (INSIDE OR OUTSIDE CAMPAIGNS)
    // =========================================================================

    public List<Map<String, Object>> getCreatorPosts(
            UUID workspaceId, UUID creatorId, String rawPlatform, int requestedLimit, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        V2Creator creator = creatorRepo.findById(creatorId)
                .orElseThrow(() -> new IllegalArgumentException("Creator not found."));
        if (!access.canAccessCreator(ctx, creator, false)) {
            throw new AccessDeniedException("You do not have access to this creator.");
        }

        String platform = str(rawPlatform).toUpperCase(Locale.ROOT);
        if (!"INSTAGRAM".equals(platform) && !"YOUTUBE".equals(platform)) {
            throw new IllegalArgumentException("Choose Instagram or YouTube.");
        }
        V2CreatorSocialAccount account = socialAccountRepo.findByCreatorId(creatorId).stream()
                .filter(a -> creator.getWorkspaceId().equals(a.getWorkspaceId()))
                .filter(a -> platform.equalsIgnoreCase(a.getPlatform()))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("This creator does not have a linked " + platform + " account."));

        int limit = Math.max(1, Math.min(requestedLimit, 100));
        List<Map<String, Object>> fetched;
        int estimatedRequests = 1 + (int) Math.ceil(limit / 50.0);
        if (!syncWorker.reserveProviderDailyBudget(workspaceId, platform, estimatedRequests)) {
            throw new IllegalStateException("This workspace reached its daily " + platform + " data budget. Try again after the daily reset.");
        }
        if ("INSTAGRAM".equals(platform)) {
            fetched = instagramGraphService.fetchRecentMedia(account.getHandle(), limit, null);
        } else {
            fetched = ytAdapter.fetchRecentPosts(account.getHandle(), limit);
        }

        Set<String> trackedUrls = deliverableRepo.findByCreatorIdOrderByCreatedAtDesc(creatorId).stream()
                .filter(d -> platform.equalsIgnoreCase(d.getPlatform()))
                .map(d -> normalizePostUrl(d.getCanonicalUrl()))
                .collect(Collectors.toSet());

        List<Map<String, Object>> posts = new ArrayList<>(fetched.size());
        for (Map<String, Object> source : fetched) {
            String url = "INSTAGRAM".equals(platform) ? str(source.get("permalink")) : str(source.get("url"));
            if (url.isBlank()) continue;
            String caption = "INSTAGRAM".equals(platform) ? str(source.get("caption")) : str(source.get("caption"));
            String title = "YOUTUBE".equals(platform) ? str(source.get("title")) : firstCaptionLine(caption);
            Map<String, Object> post = new LinkedHashMap<>();
            post.put("id", str(source.get("id")));
            post.put("platform", platform);
            post.put("contentType", "YOUTUBE".equals(platform)
                    ? str(source.get("contentType"))
                    : Boolean.TRUE.equals(source.get("isReel")) ? "IG_REEL" : "IG_POST");
            post.put("url", url);
            post.put("title", title.isBlank() ? ("INSTAGRAM".equals(platform) ? "Instagram post" : "YouTube video") : title);
            post.put("caption", caption);
            post.put("thumbnailUrl", str(source.get("thumbnailUrl")));
            post.put("publishedAt", "INSTAGRAM".equals(platform) ? str(source.get("timestamp")) : str(source.get("publishedAt")));
            post.put("tracked", trackedUrls.contains(normalizePostUrl(url)));
            posts.add(post);
        }
        return posts;
    }

    /**
     * Resolve a manager's batch of public Reel links through Meta Business Discovery.
     * A Reel shortcode does not identify its author, so callers may supply the Instagram
     * handle per row; owner-qualified Instagram URLs are accepted without a separate handle.
     */
    public List<Map<String, Object>> previewInstagramReels(
            UUID workspaceId, Map<String, Object> payload, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        requireOrgManagerForReelImport(ctx);
        Object rawRows = payload.get("items");
        if (!(rawRows instanceof List<?> rows) || rows.isEmpty()) {
            throw new IllegalArgumentException("Add at least one Instagram Reel link.");
        }
        if (rows.size() > 50) throw new IllegalArgumentException("Review up to 50 Reels at a time.");

        List<V2Creator> creators = creatorRepo.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId);
        Map<UUID, V2Creator> creatorById = creators.stream().collect(Collectors.toMap(V2Creator::getId, c -> c));
        List<UUID> creatorIds = creators.stream().map(V2Creator::getId).toList();
        Map<String, V2Creator> creatorByHandle = new HashMap<>();
        Map<UUID, String> instagramHandleByCreatorId = new HashMap<>();
        if (!creatorIds.isEmpty()) {
            for (V2CreatorSocialAccount account : socialAccountRepo.findByCreatorIdIn(creatorIds)) {
                if ("INSTAGRAM".equalsIgnoreCase(account.getPlatform())) {
                    String normalizedHandle = cleanInstagramHandle(account.getHandle());
                    if (normalizedHandle != null && !normalizedHandle.isBlank()) {
                        creatorByHandle.putIfAbsent(normalizedHandle, creatorById.get(account.getCreatorId()));
                        instagramHandleByCreatorId.putIfAbsent(account.getCreatorId(), normalizedHandle);
                    }
                }
            }
        }
        Set<String> trackedShortcodes = deliverableRepo.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId).stream()
                .filter(d -> "INSTAGRAM".equalsIgnoreCase(d.getPlatform()))
                .map(V2Deliverable::getShortcodeOrVideoId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<UUID, V2Category> categories = categoryRepo.findByWorkspaceIdOrderByNameAsc(workspaceId).stream()
                .collect(Collectors.toMap(V2Category::getId, c -> c));

        List<Map<String, Object>> previews = new ArrayList<>(rows.size());
        for (int index = 0; index < rows.size(); index++) {
            Map<String, Object> row = rows.get(index) instanceof Map<?, ?> rawMap
                    ? rawMap.entrySet().stream().collect(Collectors.toMap(e -> String.valueOf(e.getKey()), Map.Entry::getValue, (a, b) -> b, LinkedHashMap::new))
                    : Map.of();
            String url = str(row.get("url"));
            String suppliedHandle = str(row.get("handle"));
            UUID requestedCreatorId = parseUuid(row.get("creatorId"));
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("index", index);
            result.put("url", url);
            try {
                PlatformIngestionAdapter.ParsedPostUrl parsed = igAdapter.parseUrl(url);
                if (parsed == null || !"IG_REEL".equals(parsed.contentType())) {
                    throw new IllegalArgumentException("Enter a public Instagram Reel URL.");
                }
                if (trackedShortcodes.contains(parsed.externalId())) {
                    result.put("valid", true);
                    result.put("url", parsed.canonicalUrl());
                    result.put("title", "Already tracked in this workspace");
                    result.put("handle", cleanInstagramHandle(suppliedHandle));
                    result.put("alreadyTracked", true);
                    previews.add(result);
                    continue;
                }
                if (!str(row.get("creatorId")).isBlank() && requestedCreatorId == null) {
                    throw new IllegalArgumentException("Choose a valid creator from this workspace.");
                }
                V2Creator requestedCreator = requestedCreatorId == null ? null : creatorById.get(requestedCreatorId);
                if (requestedCreatorId != null && requestedCreator == null) {
                    throw new IllegalArgumentException("Choose a valid creator from this workspace.");
                }
                String handle = suppliedHandle.isBlank() ? parsed.optionalHandle() : cleanInstagramHandle(suppliedHandle);
                if ((handle == null || handle.isBlank()) && requestedCreatorId != null) {
                    handle = instagramHandleByCreatorId.get(requestedCreatorId);
                }
                if (handle == null || handle.isBlank()) {
                    result.put("requiresCreatorMatch", true);
                    result.put("valid", true);
                    result.put("url", parsed.canonicalUrl());
                    result.put("title", "Instagram Reel · " + parsed.externalId());
                    result.put("creatorId", requestedCreatorId);
                    result.put("creatorName", requestedCreator == null ? null : requestedCreator.getDisplayName());
                    result.put("error", requestedCreator == null
                            ? "Instagram shared a Reel code without its creator name. You can save it now with a placeholder creator, or select a creator already in this workspace."
                            : "This creator has no Instagram handle saved, so the link can be saved but its details and metrics will stay pending until one is added.");
                    previews.add(result);
                    continue;
                }
                if (!handle.matches("(?i)[a-z0-9._]{1,30}")) {
                    throw new IllegalArgumentException("Enter a valid Instagram handle.");
                }
                if (!syncWorker.reserveProviderDailyBudget(workspaceId, "INSTAGRAM", 2)) {
                    throw new IllegalStateException("This workspace reached its daily Instagram data budget. Try again after the daily reset.");
                }
                Map<String, Object> profile = instagramGraphService.fetchCreatorProfile(handle);
                Map<String, Object> media = instagramGraphService.inspectPublicReel(parsed.canonicalUrl(), handle);
                String canonicalUrl = parsed.canonicalUrl();
                String shortcode = str(media.get("shortcode")).isBlank() ? parsed.externalId() : str(media.get("shortcode"));
                V2Creator matchedCreator = creatorByHandle.get(handle.toLowerCase(Locale.ROOT));
                UUID matchedCreatorId = matchedCreator == null ? null : matchedCreator.getId();
                V2Category matchedCategory = matchedCreator == null ? null : categories.get(matchedCreator.getOwningCategoryId());
                if (matchedCreator != null && (matchedCategory == null || !"ACTIVE".equalsIgnoreCase(matchedCategory.getStatus()))) {
                    throw new IllegalArgumentException("This handle belongs to a creator in an archived category. Restore that category before importing its Reels.");
                }

                result.put("valid", true);
                result.put("url", canonicalUrl);
                result.put("handle", handle);
                result.put("title", firstCaptionLine(str(media.get("caption"))).isBlank() ? "Instagram Reel" : firstCaptionLine(str(media.get("caption"))));
                result.put("caption", str(media.get("caption")));
                result.put("thumbnailUrl", str(media.get("thumbnailUrl")));
                result.put("publishedAt", str(media.get("timestamp")));
                result.put("viewsCount", media.get("viewsCount"));
                result.put("likesCount", media.get("likeCount"));
                result.put("commentsCount", media.get("commentsCount"));
                result.put("alreadyTracked", trackedShortcodes.contains(shortcode));
                result.put("creatorId", matchedCreatorId);
                result.put("creatorName", matchedCreator == null ? null : matchedCreator.getDisplayName());
                result.put("profileName", str(profile.getOrDefault("name", handle)));
                result.put("followersCount", profile.get("followersCount"));
                result.put("categoryId", matchedCreator == null ? null : matchedCreator.getOwningCategoryId());
                result.put("categoryName", matchedCategory == null ? null : matchedCategory.getName());
            } catch (RuntimeException ex) {
                result.put("valid", false);
                result.put("error", ex.getMessage() == null || ex.getMessage().isBlank()
                        ? "We couldn't fetch this Reel. Check the link and creator handle, then try again."
                        : ex.getMessage());
            }
            previews.add(result);
        }
        return previews;
    }

    @Transactional
    public Map<String, Object> importInstagramReels(
            UUID workspaceId, Map<String, Object> payload, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        requireOrgManagerForReelImport(ctx);

        Object rawRows = payload.get("items");
        if (!(rawRows instanceof List<?> rows) || rows.isEmpty()) {
            throw new IllegalArgumentException("Select at least one Reel to import.");
        }
        if (rows.size() > 50) throw new IllegalArgumentException("Import up to 50 Reels at a time.");

        UUID categoryId = parseUuid(payload.get("categoryId"));
        V2Category createCategory = null;
        if (categoryId != null) {
            createCategory = categoryRepo.findById(categoryId)
                    .filter(c -> workspaceId.equals(c.getWorkspaceId()) && "ACTIVE".equalsIgnoreCase(c.getStatus()))
                    .orElseThrow(() -> new IllegalArgumentException("Choose an active category for new creators."));
        }

        List<V2Creator> workspaceCreators = creatorRepo.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId);
        Map<UUID, V2Creator> creatorById = workspaceCreators.stream().collect(Collectors.toMap(V2Creator::getId, c -> c));
        Map<String, V2Creator> creatorByHandle = new HashMap<>();
        List<UUID> creatorIds = workspaceCreators.stream().map(V2Creator::getId).toList();
        if (!creatorIds.isEmpty()) {
            for (V2CreatorSocialAccount account : socialAccountRepo.findByCreatorIdIn(creatorIds)) {
                if ("INSTAGRAM".equalsIgnoreCase(account.getPlatform())) {
                    creatorByHandle.putIfAbsent(cleanInstagramHandle(account.getHandle()), creatorById.get(account.getCreatorId()));
                }
            }
        }
        List<V2Deliverable> existingDeliverables = deliverableRepo.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId);
        Set<String> trackedShortcodes = existingDeliverables.stream()
                .filter(d -> "INSTAGRAM".equalsIgnoreCase(d.getPlatform()))
                .map(V2Deliverable::getShortcodeOrVideoId).filter(Objects::nonNull).collect(Collectors.toSet());
        Set<String> submittedShortcodes = new HashSet<>();
        List<Map<String, Object>> created = new ArrayList<>(rows.size());
        int creatorsCreated = 0;

        for (Object rawRow : rows) {
            if (!(rawRow instanceof Map<?, ?> rawMap)) throw new IllegalArgumentException("One of the selected Reel rows is invalid.");
            // Optional import fields (creatorId, handle, etc.) are intentionally sent as
            // null by the client. Collectors.toMap rejects null values, which caused a
            // server error before this row could be validated or imported.
            Map<String, Object> row = new LinkedHashMap<>();
            rawMap.forEach((key, value) -> row.put(String.valueOf(key), value));
            String url = str(row.get("url"));
            PlatformIngestionAdapter.ParsedPostUrl parsed = igAdapter.parseUrl(url);
            if (parsed == null || !"IG_REEL".equals(parsed.contentType())) {
                throw new IllegalArgumentException("One of the selected items is not a valid Instagram Reel URL.");
            }
            String shortcode = parsed.externalId();
            if (trackedShortcodes.contains(shortcode) || !submittedShortcodes.add(shortcode)) {
                throw new IllegalArgumentException("A selected Reel is already tracked or appears more than once.");
            }

            String handle = cleanInstagramHandle(str(row.get("handle")));
            UUID selectedCreatorId = parseUuid(row.get("creatorId"));
            boolean allowUnverified = Boolean.TRUE.equals(row.get("allowUnverified"));
            if (handle != null && !handle.matches("(?i)[a-z0-9._]{1,30}")) {
                throw new IllegalArgumentException("Enter a valid Instagram handle.");
            }
            if (handle == null && !allowUnverified) {
                throw new IllegalArgumentException("Select a creator or save this Reel with a placeholder creator.");
            }
            V2Creator creator = selectedCreatorId == null
                    ? (handle == null ? null : creatorByHandle.get(handle.toLowerCase(Locale.ROOT)))
                    : creatorById.get(selectedCreatorId);
            if (selectedCreatorId != null && (creator == null || !access.canAddDeliverables(ctx, creator))) {
                throw new IllegalArgumentException("A selected creator is no longer available in this workspace.");
            }
            if (creator != null) {
                V2Category creatorCategory = categoryRepo.findById(creator.getOwningCategoryId())
                        .filter(c -> workspaceId.equals(c.getWorkspaceId()))
                        .orElseThrow(() -> new IllegalArgumentException("The selected creator's category is unavailable."));
                if (!"ACTIVE".equalsIgnoreCase(creatorCategory.getStatus())) {
                    throw new IllegalArgumentException("Restore the creator's category before importing Reels to it.");
                }
            }
            if (creator == null) {
                if (createCategory == null) {
                    throw new IllegalArgumentException("Choose an active category to create records for new creators.");
                }
                creator = new V2Creator();
                creator.setWorkspaceId(workspaceId);
                creator.setOwningCategoryId(createCategory.getId());
                String displayName = str(row.get("displayName"));
                if (displayName.isBlank()) displayName = handle == null ? "Creator to identify · " + shortcode : handle;
                creator.setDisplayName(truncate(displayName, 160));
                if (handle == null) {
                    creator.setNotes("Instagram identity is not confirmed yet. Add the creator's public @handle to fetch Reel details and metrics.");
                }
                creator.setCreatedBy(ctx.user().getId());
                creator = creatorRepo.save(creator);
                creatorsCreated++;
                creatorById.put(creator.getId(), creator);
                if (handle != null) creatorByHandle.put(handle.toLowerCase(Locale.ROOT), creator);
            }

            if (handle != null) {
                Optional<V2CreatorSocialAccount> conflictingAccount = socialAccountRepo
                        .findByWorkspaceIdAndOwningCategoryIdAndPlatformAndHandleIgnoreCase(
                                workspaceId, creator.getOwningCategoryId(), "INSTAGRAM", "@" + handle);
                if (conflictingAccount.isPresent() && !creator.getId().equals(conflictingAccount.get().getCreatorId())) {
                    String ownerName = creatorRepo.findById(conflictingAccount.get().getCreatorId())
                            .map(V2Creator::getDisplayName).orElse("another creator");
                    throw new IllegalArgumentException("@" + handle + " is already linked to " + ownerName + ". Choose that creator instead.");
                }
                attachSocialAccountInternal(creator, "INSTAGRAM", handle);
            }

            Map<String, Object> deliverablePayload = new LinkedHashMap<>();
            deliverablePayload.put("url", parsed.canonicalUrl());
            deliverablePayload.put("creatorId", creator.getId());
            if (handle != null) deliverablePayload.put("creatorHandle", handle);
            String title = str(row.get("title"));
            deliverablePayload.put("title", title.isBlank() ? "Instagram Reel · " + shortcode : title);
            created.add(addDeliverableInternal(workspaceId, deliverablePayload, auth));
            trackedShortcodes.add(shortcode);
        }
        return Map.of("created", created, "creatorsCreated", creatorsCreated);
    }

    private static void requireOrgManagerForReelImport(V2AccessService.CallerContext ctx) {
        if (!ctx.isOrgManager() || ctx.workspace() == null || !"BRAND".equalsIgnoreCase(ctx.workspace().getType())) {
            throw new AccessDeniedException("Only a brand manager can bulk import Reels.");
        }
    }

    private static String cleanInstagramHandle(String rawHandle) {
        if (rawHandle == null || rawHandle.isBlank()) return null;
        String handle = rawHandle.trim().replaceFirst("^@+", "").toLowerCase(Locale.ROOT);
        return handle.isBlank() ? null : handle;
    }

    private static String firstCaptionLine(String caption) {
        if (caption == null || caption.isBlank()) return "";
        String title = caption.lines().map(String::trim).filter(line -> !line.isEmpty()).findFirst().orElse("");
        return truncate(title, 180);
    }

    private static String truncate(String value, int maxCodePoints) {
        if (value == null) return "";
        int length = value.codePointCount(0, value.length());
        if (length <= maxCodePoints) return value;
        return value.substring(0, value.offsetByCodePoints(0, maxCodePoints - 1)) + "…";
    }

    private static String normalizePostUrl(String rawUrl) {
        if (rawUrl == null) return "";
        String normalized = rawUrl.trim().toLowerCase(Locale.ROOT);
        while (normalized.endsWith("/")) normalized = normalized.substring(0, normalized.length() - 1);
        return normalized;
    }

    @Transactional
    public Map<String, Object> createCreator(UUID workspaceId, Map<String, Object> payload, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        UUID owningCatId = resolveTargetOwnCategory(ctx, parseUuid(payload.get("categoryId")));
        // Brand managers may register creators in an active category of their own
        // workspace. Category managers remain limited to their assigned categories.
        if (!(ctx.isOrgManager() && "BRAND".equalsIgnoreCase(ctx.workspace().getType()))) {
            access.requireCategoryManagerForOwnCategory(ctx, owningCatId);
        }

        String name = str(payload.get("displayName"));
        if (name.isEmpty()) throw new IllegalArgumentException("Creator name is required.");
        if (name.length() > 160) throw new IllegalArgumentException("Creator name must be at most 160 characters.");

        V2Creator creator = new V2Creator();
        creator.setWorkspaceId(workspaceId);
        creator.setOwningCategoryId(owningCatId);
        creator.setDisplayName(name);
        creator.setCountry(str(payload.get("country")));
        creator.setNiche(str(payload.get("niche")));
        creator.setManagementContact(str(payload.getOrDefault("managementContact", payload.get("contactEmail"))));
        creator.setNotes(str(payload.get("notes")));
        creator.setCreatedBy(ctx.user().getId());
        creator = creatorRepo.save(creator);

        // Verify any supplied platform accounts before saving them on the creator.
        String igHandle = str(payload.get("instagramHandle"));
        if (!igHandle.isEmpty()) {
            Map<String, Object> verified = verifySocialAccount(workspaceId, "INSTAGRAM", igHandle);
            attachSocialAccountInternal(creator, "INSTAGRAM", str(verified.get("handle")));
        }
        String ytHandle = str(payload.get("youtubeHandle"));
        if (!ytHandle.isEmpty()) {
            Map<String, Object> verified = verifySocialAccount(workspaceId, "YOUTUBE", ytHandle);
            attachSocialAccountInternal(creator, "YOUTUBE", str(verified.get("handle")));
        }
        return getCreatorDetail(workspaceId, creator.getId(), auth);
    }

    @Transactional
    public Map<String, Object> updateCreator(UUID workspaceId, UUID creatorId, Map<String, Object> payload, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        V2Creator creator = creatorRepo.findById(creatorId)
                .orElseThrow(() -> new IllegalArgumentException("Creator not found."));
        if (!workspaceId.equals(creator.getWorkspaceId()) || !access.canManageCreatorRecord(ctx, creator)) {
            throw new AccessDeniedException("You do not have permission to edit this creator.");
        }
        if (payload.containsKey("displayName")) {
            String name = str(payload.get("displayName"));
            if (name.isBlank()) throw new IllegalArgumentException("Creator name is required.");
            creator.setDisplayName(name.trim());
        }
        if (payload.containsKey("country")) creator.setCountry(str(payload.get("country")));
        if (payload.containsKey("niche")) creator.setNiche(str(payload.get("niche")));
        if (payload.containsKey("managementContact") || payload.containsKey("contactEmail")) {
            creator.setManagementContact(str(payload.getOrDefault("managementContact", payload.get("contactEmail"))));
        }
        if (payload.containsKey("notes")) creator.setNotes(str(payload.get("notes")));
        creatorRepo.save(creator);
        return getCreatorDetail(workspaceId, creatorId, auth);
    }

    @Transactional
    public void deleteCreator(UUID workspaceId, UUID creatorId, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        V2Creator creator = creatorRepo.findById(creatorId)
                .orElseThrow(() -> new IllegalArgumentException("Creator not found."));
        if (!workspaceId.equals(creator.getWorkspaceId()) || !access.canManageCreatorRecord(ctx, creator)) {
            throw new AccessDeniedException("You do not have permission to delete this creator.");
        }
        List<V2Deliverable> deliverables = deliverableRepo.findByCreatorIdOrderByCreatedAtDesc(creatorId);
        ensureNoDeliverablesAreSyncing(deliverables);
        deleteDeliverableRecords(deliverables);
        deliverableShareRepo.deleteByCreatorId(creatorId);
        cancelResourceRequests("CREATOR", List.of(creatorId));
        socialAccountRepo.deleteAll(socialAccountRepo.findByCreatorId(creatorId));
        creatorRepo.delete(creator);
    }

    @Transactional
    public V2CreatorSocialAccount addSocialAccount(UUID workspaceId, UUID creatorId, Map<String, Object> payload, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        V2Creator creator = creatorRepo.findById(creatorId)
                .orElseThrow(() -> new IllegalArgumentException("Creator not found."));
        if (!access.canManageCreatorRecord(ctx, creator)) {
            throw new AccessDeniedException("You do not have permission to edit this creator.");
        }
        String platform = str(payload.get("platform")).toUpperCase(Locale.ROOT);
        if (!"INSTAGRAM".equals(platform) && !"YOUTUBE".equals(platform)) {
            throw new IllegalArgumentException("Supported platforms are INSTAGRAM and YOUTUBE.");
        }
        String handle = str(payload.get("handle"));
        Map<String, Object> verified = verifySocialAccount(workspaceId, platform, handle);
        V2CreatorSocialAccount account = attachSocialAccountInternal(creator, platform, str(verified.get("handle")));
        account.setExternalAccountId(str(verified.get("channelId")));
        Object subscribers = verified.get("subscriberCount");
        if (subscribers != null) {
            try { account.setFollowersCount(Long.parseLong(String.valueOf(subscribers))); } catch (NumberFormatException ignored) { }
        }
        account = socialAccountRepo.save(account);
        if ("INSTAGRAM".equals(platform)) {
            // Reel imports without an author are deliberately held until the manager links
            // the correct public Instagram account. Resume those syncs as soon as identity
            // becomes available instead of making the manager re-add the post.
            List<V2Deliverable> waiting = deliverableRepo.findByCreatorIdOrderByCreatedAtDesc(creatorId).stream()
                    .filter(d -> "INSTAGRAM".equalsIgnoreCase(d.getPlatform()))
                    .filter(d -> "ACCOUNT_INELIGIBLE".equalsIgnoreCase(d.getSyncState()))
                    .filter(d -> "IG_HANDLE_REQUIRED".equalsIgnoreCase(d.getSyncErrorCode()))
                    .toList();
            for (V2Deliverable deliverable : waiting) {
                deliverable.setSocialAccountId(account.getId());
                deliverable.setSyncState("QUEUED");
                deliverable.setSyncErrorCode(null);
                deliverable.setSyncErrorDetail(null);
                deliverableRepo.save(deliverable);
                syncWorker.enqueueDeliverableSync(deliverable, 10);
            }
        }
        return account;
    }

    private Map<String, Object> verifySocialAccount(UUID workspaceId, String platform, String rawHandle) {
        if (!"INSTAGRAM".equals(platform) && !"YOUTUBE".equals(platform)) {
            throw new IllegalArgumentException("Supported platforms are Instagram and YouTube.");
        }
        String handle = normalizeSocialHandle(platform, rawHandle);
        if (!syncWorker.reserveProviderDailyBudget(workspaceId, platform, 1)) {
            throw new IllegalStateException("This workspace reached its daily " + platform + " data budget. Try again after the daily reset.");
        }
        if ("YOUTUBE".equals(platform)) return ytAdapter.validateChannelHandle(handle);

        Map<String, Object> profile = instagramGraphService.fetchCreatorProfile(handle);
        Map<String, Object> verified = new LinkedHashMap<>();
        verified.put("valid", true);
        verified.put("platform", platform);
        verified.put("handle", str(profile.getOrDefault("handle", handle)));
        verified.put("displayName", str(profile.getOrDefault("name", handle)));
        verified.put("accountId", str(profile.get("igUserId")));
        verified.put("followersCount", profile.get("followersCount"));
        return verified;
    }

    private String normalizeSocialHandle(String platform, String rawHandle) {
        String raw = str(rawHandle);
        if (raw.isBlank()) throw new IllegalArgumentException("Enter a public profile handle or profile URL.");
        String value = raw;
        if (raw.contains("://") || raw.matches("(?i)^(www\\.)?(instagram\\.com|youtube\\.com|youtu\\.be)/.*$")) {
            try {
                URI uri = URI.create(raw.contains("://") ? raw : "https://" + raw);
                String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
                String path = uri.getPath() == null ? "" : uri.getPath().replaceAll("^/+|/+$", "");
                String[] parts = path.isBlank() ? new String[0] : path.split("/");
                if ("INSTAGRAM".equals(platform)) {
                    if (!Set.of("instagram.com", "www.instagram.com", "m.instagram.com").contains(host)
                            || parts.length != 1 || Set.of("p", "reel", "reels", "stories", "explore", "accounts").contains(parts[0].toLowerCase(Locale.ROOT))) {
                        throw new IllegalArgumentException("Enter an Instagram profile URL, not a post URL.");
                    }
                    value = parts[0];
                } else {
                    if (!Set.of("youtube.com", "www.youtube.com", "m.youtube.com").contains(host)) {
                        throw new IllegalArgumentException("Enter a YouTube channel URL or handle.");
                    }
                    if (parts.length == 1 && parts[0].startsWith("@")) value = parts[0];
                    else if (parts.length == 2 && "channel".equalsIgnoreCase(parts[0])) value = parts[1];
                    else throw new IllegalArgumentException("Use a YouTube @handle or a /channel/ channel URL.");
                }
            } catch (IllegalArgumentException ex) {
                String message = ex.getMessage();
                if (message != null && (message.startsWith("Enter ") || message.startsWith("Use "))) throw ex;
                throw new IllegalArgumentException("That profile URL is not valid.");
            }
        }
        String clean = value.trim().replaceFirst("^@+", "");
        if ("INSTAGRAM".equals(platform)) clean = clean.toLowerCase(Locale.ROOT);
        if (clean.isBlank()) throw new IllegalArgumentException("Enter a valid public profile handle.");
        return "@" + clean;
    }

    private V2CreatorSocialAccount attachSocialAccountInternal(V2Creator creator, String platform, String rawHandle) {
        String clean = rawHandle.trim().replaceFirst("^@+", "");
        if (!("YOUTUBE".equals(platform) && clean.matches("^UC[A-Za-z0-9_-]{20,}$"))) {
            clean = clean.toLowerCase(Locale.ROOT);
        }
        String normalized = "@" + clean;
        Optional<V2CreatorSocialAccount> existing = socialAccountRepo
                .findByWorkspaceIdAndOwningCategoryIdAndPlatformAndHandleIgnoreCase(
                        creator.getWorkspaceId(), creator.getOwningCategoryId(), platform, normalized);
        if (existing.isPresent()) return existing.get();

        V2CreatorSocialAccount acc = new V2CreatorSocialAccount();
        acc.setCreatorId(creator.getId());
        acc.setWorkspaceId(creator.getWorkspaceId());
        acc.setOwningCategoryId(creator.getOwningCategoryId());
        acc.setPlatform(platform);
        acc.setHandle(normalized);
        acc.setAccountType("YOUTUBE".equals(platform) ? "CHANNEL" : "CREATOR");
        return socialAccountRepo.save(acc);
    }

    public Map<String, Object> getCreatorDetail(UUID workspaceId, UUID creatorId, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        V2Creator creator = creatorRepo.findById(creatorId)
                .orElseThrow(() -> new IllegalArgumentException("Creator not found."));
        if (!workspaceId.equals(creator.getWorkspaceId())) throw new IllegalArgumentException("Creator not found.");
        if (!access.canAccessCreator(ctx, creator, false)) {
            throw new AccessDeniedException("You do not have access to this creator.");
        }
        return buildCreatorDetail(creatorId, ctx, creator);
    }

    private Map<String, Object> buildCreatorDetail(UUID creatorId, V2AccessService.CallerContext ctx, V2Creator creator) {
        List<V2CreatorSocialAccount> accounts = socialAccountRepo.findByCreatorId(creatorId);
        List<V2Deliverable> delivs = deliverableRepo.findByCreatorIdOrderByCreatedAtDesc(creatorId);
        Map<UUID, V2Category> catById = categoryRepo.findByWorkspaceIdOrderByNameAsc(creator.getWorkspaceId())
                .stream().collect(Collectors.toMap(V2Category::getId, c -> c));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("creator", creator);
        out.put("canWrite", access.canAccessCreator(ctx, creator, true));
        out.put("canManageCreator", access.canManageCreatorRecord(ctx, creator));
        out.put("canAddDeliverables", access.canAddDeliverables(ctx, creator));
        out.put("socialAccounts", accounts);
        out.put("totals", analytics.computeDistinctTotals(delivs));
        out.put("deliverables", toDeliverableViews(delivs, ctx, catById));
        out.put("collaborations", requestRepo.findByResourceTypeAndResourceIdAndStatus("CREATOR", creatorId, "ACCEPTED"));
        return out;
    }

    @Transactional
    public Map<String, Object> addDeliverable(UUID workspaceId, Map<String, Object> payload, Authentication auth) {
        return addDeliverableInternal(workspaceId, payload, auth);
    }

    @Transactional
    public List<Map<String, Object>> addDeliverables(UUID workspaceId, Map<String, Object> payload, Authentication auth) {
        Object rawPosts = payload.get("posts");
        if (!(rawPosts instanceof List<?> posts) || posts.isEmpty()) {
            throw new IllegalArgumentException("Select at least one post to add.");
        }
        if (posts.size() > 100) {
            throw new IllegalArgumentException("Add up to 100 posts at a time.");
        }

        Map<String, Object> shared = new LinkedHashMap<>(payload);
        shared.remove("posts");
        List<Map<String, Object>> created = new ArrayList<>(posts.size());
        for (Object rawPost : posts) {
            if (!(rawPost instanceof Map<?, ?> post)) {
                throw new IllegalArgumentException("One of the selected posts is invalid.");
            }
            Map<String, Object> postPayload = new LinkedHashMap<>(shared);
            post.forEach((key, value) -> postPayload.put(String.valueOf(key), value));
            created.add(addDeliverableInternal(workspaceId, postPayload, auth));
        }
        return created;
    }

    private Map<String, Object> addDeliverableInternal(UUID workspaceId, Map<String, Object> payload, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);

        UUID campaignId = parseUuid(payload.get("campaignId"));
        UUID creatorId = parseUuid(payload.get("creatorId"));
        UUID owningCatId;

        V2Campaign campaign = null;
        if (campaignId != null) {
            campaign = campaignRepo.findById(campaignId)
                    .orElseThrow(() -> new IllegalArgumentException("Campaign not found."));
            if (!access.canAccessCampaign(ctx, campaign, true)) {
                throw new AccessDeniedException("You cannot add deliverables to this campaign.");
            }
            boolean categoryActive = categoryRepo.findById(campaign.getOwningCategoryId())
                    .filter(c -> "ACTIVE".equalsIgnoreCase(c.getStatus())).isPresent();
            if (!categoryActive) {
                throw new IllegalStateException("This campaign belongs to an archived category. Restore the category before adding deliverables.");
            }
            owningCatId = ctx.assignedCategoryIds().isEmpty() ? campaign.getOwningCategoryId() : ctx.assignedCategoryIds().iterator().next();
        } else if (ctx.isOrgManager()) {
            if (creatorId == null) {
                throw new IllegalArgumentException("Select a creator for this deliverable.");
            }
            V2Creator targetCreator = creatorRepo.findById(creatorId)
                    .orElseThrow(() -> new IllegalArgumentException("Creator not found."));
            if (!access.canAddDeliverables(ctx, targetCreator)) {
                throw new AccessDeniedException("Organization managers can add deliverables only within their own workspace.");
            }
            owningCatId = targetCreator.getOwningCategoryId();
        } else {
            owningCatId = resolveTargetOwnCategory(ctx, parseUuid(payload.get("categoryId")));
            access.requireCategoryManagerForOwnCategory(ctx, owningCatId);
        }

        if (creatorId == null) {
            throw new IllegalArgumentException("Select a creator for this deliverable.");
        }
        V2Creator creator = creatorRepo.findById(creatorId)
                .orElseThrow(() -> new IllegalArgumentException("Creator not found."));
        if (!access.canAccessCreator(ctx, creator, false) && campaign == null) {
            throw new AccessDeniedException("You do not have access to this creator.");
        }

        String rawUrl = str(payload.get("url"));
        PlatformIngestionAdapter.ParsedPostUrl parsed = ytAdapter.parseUrl(rawUrl);
        if (parsed == null) parsed = igAdapter.parseUrl(rawUrl);
        if (parsed == null) {
            throw new IllegalArgumentException("Paste a valid public Instagram (Reel/Post) or YouTube (Short/Video) URL.");
        }

        // Match or create creator's social account for that platform
        List<V2CreatorSocialAccount> accounts = socialAccountRepo.findByCreatorId(creator.getId());
        String targetPlatform = parsed.platform();
        String requestedHandle = cleanInstagramHandle(str(payload.get("creatorHandle")));
        V2CreatorSocialAccount matchedAcc = accounts.stream()
                .filter(a -> targetPlatform.equalsIgnoreCase(a.getPlatform()))
                .filter(a -> requestedHandle != null && requestedHandle.equals(cleanInstagramHandle(a.getHandle())))
                .findFirst()
                .orElseGet(() -> accounts.stream()
                .filter(a -> targetPlatform.equalsIgnoreCase(a.getPlatform()))
                .findFirst()
                .orElse(null));
        if (matchedAcc == null && parsed.optionalHandle() != null) {
            matchedAcc = attachSocialAccountInternal(creator, targetPlatform, parsed.optionalHandle());
        } else if (matchedAcc == null && requestedHandle != null && "INSTAGRAM".equals(targetPlatform)) {
            matchedAcc = attachSocialAccountInternal(creator, targetPlatform, requestedHandle);
        }

        V2Deliverable d = new V2Deliverable();
        d.setWorkspaceId(ctx.workspace().getId());
        d.setOwningCategoryId(owningCatId);
        d.setCampaignId(campaignId);
        d.setCreatorId(creator.getId());
        d.setSocialAccountId(matchedAcc != null ? matchedAcc.getId() : null);
        d.setPlatform(parsed.platform());
        d.setContentType(parsed.contentType());
        d.setShortcodeOrVideoId(parsed.externalId());
        d.setCanonicalUrl(parsed.canonicalUrl());
        String customTitle = str(payload.get("title"));
        d.setTitle(truncate(!customTitle.isEmpty() ? customTitle : (creator.getDisplayName() + " · " + parsed.contentType().replace('_', ' ')), 250));
        d.setDataTier("PENDING");
        boolean waitingForInstagramIdentity = "INSTAGRAM".equalsIgnoreCase(parsed.platform()) && matchedAcc == null;
        d.setSyncState(waitingForInstagramIdentity ? "ACCOUNT_INELIGIBLE" : "QUEUED");
        if (waitingForInstagramIdentity) {
            d.setSyncErrorCode("IG_HANDLE_REQUIRED");
            d.setSyncErrorDetail("Add this creator's public Instagram handle to fetch Reel details and metrics.");
        }
        d.setComplianceStatus("PENDING");
        d.setCreatedBy(ctx.user().getId());
        d = deliverableRepo.save(d);

        // Optional deliverable-level category tag override
        if (payload.get("categoryIds") instanceof Collection<?> catList) {
            for (Object item : catList) {
                UUID cid = parseUuid(item);
                if (cid != null) {
                    V2DeliverableCategory dc = new V2DeliverableCategory();
                    dc.setDeliverableId(d.getId());
                    dc.setCategoryId(cid);
                    delivCatRepo.save(dc);
                }
            }
        }
        // Optional private creator fee / client bill (strictly bound to caller's ownerWorkspaceId!)
        Double creatorFee = parseNullableDouble(payload.get("creatorFee"));
        Double clientBill = parseNullableDouble(payload.get("clientBillAmount"));
        if (creatorFee != null || clientBill != null) {
            V2DeliverableFinancial fin = new V2DeliverableFinancial();
            fin.setDeliverableId(d.getId());
            fin.setOwnerWorkspaceId(ctx.workspace().getId());
            fin.setCreatorFee(creatorFee);
            fin.setClientBillAmount(clientBill);
            fin.setCurrencyCode(ctx.workspace().getCurrencyCode());
            financialRepo.save(fin);
        }

        // Enqueue high-priority async sync job immediately
        if (!waitingForInstagramIdentity) syncWorker.enqueueDeliverableSync(d, 10);

        Map<UUID, V2Category> catById = categoryRepo.findByWorkspaceIdOrderByNameAsc(workspaceId)
                .stream().collect(Collectors.toMap(V2Category::getId, c -> c));
        return toDeliverableView(d, ctx, catById);
    }

    public Map<String, Object> getDeliverableDetail(UUID workspaceId, UUID deliverableId, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        V2Deliverable d = deliverableRepo.findById(deliverableId)
                .orElseThrow(() -> new IllegalArgumentException("Deliverable not found."));
        V2Campaign camp = d.getCampaignId() != null ? campaignRepo.findById(d.getCampaignId()).orElse(null) : null;
        V2Creator creator = creatorRepo.findById(d.getCreatorId()).orElse(null);

        if (!access.canAccessDeliverable(ctx, d, camp, creator, false)) {
            throw new AccessDeniedException("You do not have access to this deliverable.");
        }
        V2Campaign authorizedCampaign = camp;
        V2Creator authorizedCreator = creator;
        return buildDeliverableDetail(ctx, d, authorizedCampaign, authorizedCreator);
    }

    @Transactional
    public void deleteDeliverable(UUID workspaceId, UUID deliverableId, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        V2Deliverable deliverable = deliverableRepo.findById(deliverableId)
                .filter(d -> workspaceId.equals(d.getWorkspaceId()))
                .orElseThrow(() -> new IllegalArgumentException("Deliverable not found."));
        V2Campaign campaign = deliverable.getCampaignId() == null ? null
                : campaignRepo.findById(deliverable.getCampaignId()).orElse(null);
        V2Creator creator = creatorRepo.findById(deliverable.getCreatorId()).orElse(null);
        if (!access.canAccessDeliverable(ctx, deliverable, campaign, creator, true)) {
            throw new AccessDeniedException("You do not have permission to delete this deliverable.");
        }

        if (syncJobRepo.existsByTargetIdAndJobTypeAndStatusIn(
                deliverableId, "SYNC_DELIVERABLE", List.of("RUNNING"))) {
            throw new IllegalStateException("This post is syncing right now. Try deleting it again when sync finishes.");
        }

        syncJobRepo.deleteByTargetIdAndJobType(deliverableId, "SYNC_DELIVERABLE");
        snapshotRepo.deleteByDeliverableId(deliverableId);
        financialRepo.deleteByDeliverableId(deliverableId);
        delivCatRepo.deleteByDeliverableId(deliverableId);
        deliverableShareRepo.deleteByDeliverableId(deliverableId);
        deliverableRepo.delete(deliverable);
    }

    private Map<String, Object> buildDeliverableDetail(V2AccessService.CallerContext ctx, V2Deliverable d, V2Campaign camp, V2Creator creator) {
        Map<UUID, V2Category> catById = categoryRepo.findByWorkspaceIdOrderByNameAsc(d.getWorkspaceId())
                .stream().collect(Collectors.toMap(V2Category::getId, c -> c));
        Map<String, Object> out = new LinkedHashMap<>(toDeliverableView(d, ctx, catById));
        out.put("canWrite", access.canAccessDeliverable(ctx, d, camp, creator, true));
        out.put("creator", creator);
        out.put("campaign", camp);
        out.put("snapshots", snapshotRepo.findByDeliverableIdOrderByCapturedAtAsc(d.getId()));
        return out;
    }

    @Transactional
    public Map<String, Object> triggerDeliverableSync(UUID workspaceId, UUID deliverableId, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        V2Deliverable d = deliverableRepo.findById(deliverableId)
                .orElseThrow(() -> new IllegalArgumentException("Deliverable not found."));
        V2Campaign camp = d.getCampaignId() != null ? campaignRepo.findById(d.getCampaignId()).orElse(null) : null;
        V2Creator creator = creatorRepo.findById(d.getCreatorId()).orElse(null);
        if (!access.canAccessDeliverable(ctx, d, camp, creator, true)) {
            throw new AccessDeniedException("You cannot trigger sync for this deliverable.");
        }
        d.setSyncState("QUEUED");
        deliverableRepo.save(d);
        syncWorker.enqueueDeliverableSync(d, 10);
        return getDeliverableDetail(workspaceId, deliverableId, auth);
    }

    @Transactional
    public V2DeliverableFinancial upsertFinancials(UUID workspaceId, UUID deliverableId, Map<String, Object> payload, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        if (ctx.isOrgManager()) {
            throw new AccessDeniedException("Organization managers have read-only oversight.");
        }
        V2Deliverable d = deliverableRepo.findById(deliverableId)
                .orElseThrow(() -> new IllegalArgumentException("Deliverable not found."));
        if (!d.getWorkspaceId().equals(workspaceId)) {
            throw new AccessDeniedException("Only the workspace that owns this deliverable can edit private fees.");
        }
        V2DeliverableFinancial fin = financialRepo.findByDeliverableIdAndOwnerWorkspaceId(deliverableId, workspaceId)
                .orElseGet(() -> {
                    V2DeliverableFinancial f = new V2DeliverableFinancial();
                    f.setDeliverableId(deliverableId);
                    f.setOwnerWorkspaceId(workspaceId);
                    f.setCurrencyCode(ctx.workspace().getCurrencyCode());
                    return f;
                });
        if (payload.containsKey("creatorFee")) fin.setCreatorFee(parseNullableDouble(payload.get("creatorFee")));
        if (payload.containsKey("clientBillAmount")) fin.setClientBillAmount(parseNullableDouble(payload.get("clientBillAmount")));
        if (payload.containsKey("notes")) fin.setNotes(str(payload.get("notes")));
        fin.setUpdatedAt(Instant.now());
        return financialRepo.save(fin);
    }

    // =========================================================================
    // 6. UNIVERSAL FOLLOW-REQUEST COLLABORATIONS (BY DISTINCT EMAIL ID)
    // =========================================================================

    @Transactional
    public V2CollaborationRequest sendCollaborationRequest(UUID workspaceId, Map<String, Object> payload, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        if (ctx.isOrgManager()) {
            throw new AccessDeniedException("Category managers initiate collaboration requests.");
        }

        String resourceType = str(payload.get("resourceType")).toUpperCase(Locale.ROOT);
        UUID resourceId = parseUuid(payload.get("resourceId"));
        String targetEmail = str(payload.get("targetEmail")).toLowerCase(Locale.ROOT);
        String permission = "VIEW_ONLY".equalsIgnoreCase(str(payload.get("permissionLevel"))) ? "VIEW_ONLY" : "COLLABORATE";

        if (resourceId == null || (!"CAMPAIGN".equals(resourceType) && !"CREATOR".equals(resourceType))) {
            throw new IllegalArgumentException("Choose a Campaign or Creator to collaborate on.");
        }
        if (targetEmail.isEmpty() || !targetEmail.contains("@")) {
            throw new IllegalArgumentException("Enter the collaborator's email address.");
        }
        if (targetEmail.equalsIgnoreCase(ctx.user().getEmail())) {
            throw new IllegalArgumentException("You cannot send a collaboration request to yourself.");
        }

        String resourceLabel;
        UUID sourceCategoryId;
        if ("CAMPAIGN".equals(resourceType)) {
            V2Campaign camp = campaignRepo.findById(resourceId)
                    .orElseThrow(() -> new IllegalArgumentException("Campaign not found."));
            access.requireCategoryManagerForOwnCategory(ctx, camp.getOwningCategoryId());
            resourceLabel = camp.getName();
            sourceCategoryId = camp.getOwningCategoryId();
        } else {
            V2Creator creator = creatorRepo.findById(resourceId)
                    .orElseThrow(() -> new IllegalArgumentException("Creator not found."));
            access.requireCategoryManagerForOwnCategory(ctx, creator.getOwningCategoryId());
            resourceLabel = creator.getDisplayName();
            sourceCategoryId = creator.getOwningCategoryId();
        }

        String sourceCatName = categoryRepo.findById(sourceCategoryId).map(V2Category::getName).orElse("");

        // Determine INTERNAL vs EXTERNAL based on whether targetEmail is in the same workspace
        Optional<V2WorkspaceMember> targetMemberOpt = memberRepo.findByEmailIgnoreCase(targetEmail);
        String reqType = "COLLAB_EXTERNAL";
        UUID targetWsId = null;
        UUID targetCatId = null;
        if (targetMemberOpt.isPresent()) {
            V2WorkspaceMember tm = targetMemberOpt.get();
            if ("ORG_MANAGER".equalsIgnoreCase(tm.getRole())) {
                throw new IllegalArgumentException("Send collaboration requests to a Category Manager's email address.");
            }
            targetWsId = tm.getWorkspaceId();
            if (targetWsId.equals(workspaceId)) reqType = "COLLAB_INTERNAL";
            List<V2CategoryManager> targetCats = catManagerRepo.findByMemberId(tm.getId());
            if (!targetCats.isEmpty()) targetCatId = targetCats.get(0).getCategoryId();
        }

        Optional<V2CollaborationRequest> existing = requestRepo
                .findByRequestTypeAndResourceTypeAndResourceIdAndTargetEmailIgnoreCaseAndStatus(
                        reqType, resourceType, resourceId, targetEmail, "PENDING");
        if (existing.isPresent()) return existing.get();

        V2CollaborationRequest req = new V2CollaborationRequest();
        req.setRequestType(reqType);
        req.setResourceType(resourceType);
        req.setResourceId(resourceId);
        req.setResourceLabel(resourceLabel);
        req.setInvitingWorkspaceId(workspaceId);
        req.setInvitingWorkspaceName(ctx.workspace().getName());
        req.setInvitingCategoryId(sourceCategoryId);
        req.setInvitingCategoryName(sourceCatName);
        req.setInvitedByUserId(ctx.user().getId());
        req.setInvitedByEmail(ctx.user().getEmail());
        req.setTargetEmail(targetEmail);
        req.setInvitedWorkspaceId(targetWsId);
        req.setInvitedCategoryId(targetCatId);
        req.setPermissionLevel(permission);
        req.setStatus("PENDING");
        V2CollaborationRequest saved = requestRepo.save(req);

        sendInviteEmailSafe(targetEmail, ctx.workspace().getName(),
                ctx.user().getEmail() + " sent you a collaboration request for " + resourceLabel + " on Converge.");
        return saved;
    }

    public Map<String, Object> listRequests(Authentication auth) {
        V2AccessService.CallerContext ctx = access.resolveOptionalContext(auth);
        List<V2CollaborationRequest> incoming = requestRepo
                .findByTargetEmailIgnoreCaseOrderByCreatedAtDesc(ctx.user().getEmail());
        List<V2CollaborationRequest> sent = ctx.hasWorkspace() && ctx.isOrgManager()
                ? requestRepo.findByInvitingWorkspaceIdOrderByCreatedAtDesc(ctx.workspace().getId())
                : requestRepo.findByInvitedByUserIdOrderByCreatedAtDesc(ctx.user().getId());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("incoming", incoming);
        out.put("sent", sent);
        out.put("pendingIncomingCount", incoming.stream().filter(r -> "PENDING".equalsIgnoreCase(r.getStatus())).count());
        return out;
    }

    @Transactional
    public V2CollaborationRequest respondToRequest(UUID requestId, Map<String, Object> payload, Authentication auth) {
        V2AccessService.CallerContext ctx = access.resolveOptionalContext(auth);
        V2CollaborationRequest req = requestRepo.findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Request not found."));

        if (!ctx.user().getEmail().equalsIgnoreCase(req.getTargetEmail())) {
            throw new AccessDeniedException("Only the invited user can respond to this request.");
        }
        if (!"PENDING".equalsIgnoreCase(req.getStatus())) {
            throw new IllegalArgumentException("This request has already been handled.");
        }

        String rawAction = !str(payload.get("action")).isEmpty() ? str(payload.get("action")) : str(payload.get("decision"));
        String action = rawAction.toUpperCase(Locale.ROOT);
        if (!"ACCEPT".equals(action) && !"DECLINE".equals(action)) {
            throw new IllegalArgumentException("Action must be ACCEPT or DECLINE.");
        }

        if ("DECLINE".equals(action)) {
            req.setStatus("DECLINED");
            req.setRespondedByUserId(ctx.user().getId());
            req.setRespondedAt(Instant.now());
            return requestRepo.save(req);
        }

        // ACCEPT branch
        if ("CATEGORY_MANAGER_ASSIGN".equalsIgnoreCase(req.getRequestType())) {
            V2WorkspaceMember member = memberRepo.findByUserId(ctx.user().getId()).orElse(null);
            if (member != null && !member.getWorkspaceId().equals(req.getInvitingWorkspaceId())) {
                throw new IllegalArgumentException("Your email already belongs to a different organization.");
            }
            if (member == null) {
                member = new V2WorkspaceMember();
                member.setWorkspaceId(req.getInvitingWorkspaceId());
                member.setUserId(ctx.user().getId());
                member.setEmail(ctx.user().getEmail());
                member.setDisplayName(ctx.user().getName());
                member.setRole("CATEGORY_MANAGER");
                member.setInvitedBy(req.getInvitedByUserId());
                member.setStatus("ACTIVE");
                member = memberRepo.save(member);
            }
            if (catManagerRepo.findByCategoryIdAndMemberId(req.getResourceId(), member.getId()).isEmpty()) {
                V2CategoryManager cm = new V2CategoryManager();
                cm.setWorkspaceId(req.getInvitingWorkspaceId());
                cm.setCategoryId(req.getResourceId());
                cm.setMemberId(member.getId());
                cm.setAssignedBy(req.getInvitedByUserId());
                catManagerRepo.save(cm);
            }
            req.setInvitedWorkspaceId(req.getInvitingWorkspaceId());
            req.setInvitedCategoryId(req.getResourceId());
        } else {
            // COLLAB_INTERNAL or COLLAB_EXTERNAL: bind to the accepting Category Manager's category
            if (!ctx.hasWorkspace() || !ctx.isCategoryManager() || ctx.assignedCategoryIds().isEmpty()) {
                throw new IllegalArgumentException("You must be an active Category Manager to accept a collaboration request.");
            }
            UUID chosenCat = parseUuid(payload.get("categoryId"));
            UUID targetCat = (chosenCat != null && ctx.assignedCategoryIds().contains(chosenCat))
                    ? chosenCat
                    : ctx.assignedCategoryIds().iterator().next();
            req.setInvitedWorkspaceId(ctx.workspace().getId());
            req.setInvitedCategoryId(targetCat);
            if (ctx.workspace().getId().equals(req.getInvitingWorkspaceId())) {
                req.setRequestType("COLLAB_INTERNAL");
            } else {
                req.setRequestType("COLLAB_EXTERNAL");
            }
        }

        req.setStatus("ACCEPTED");
        req.setRespondedByUserId(ctx.user().getId());
        req.setRespondedAt(Instant.now());
        return requestRepo.save(req);
    }

    @Transactional
    public void cancelOrRevokeRequest(UUID requestId, Authentication auth) {
        V2AccessService.CallerContext ctx = access.resolveOptionalContext(auth);
        V2CollaborationRequest req = requestRepo.findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Request not found."));
        boolean isSender = ctx.user().getId().equals(req.getInvitedByUserId());
        boolean isRecipient = ctx.user().getEmail().equalsIgnoreCase(req.getTargetEmail());
        if (!isSender && !isRecipient) {
            throw new AccessDeniedException("You cannot modify this request.");
        }
        req.setStatus("PENDING".equalsIgnoreCase(req.getStatus()) ? "CANCELLED" : "REVOKED");
        req.setRespondedAt(Instant.now());
        requestRepo.save(req);
    }

    // =========================================================================
    // 7. REPORTS & CSV EXPORTS (ZERO PRIVATE FINANCIAL LEAKAGE)
    // =========================================================================

    @Transactional
    public V2SharedReport createSharedReport(UUID workspaceId, Map<String, Object> payload, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        String title = str(payload.get("title"));
        if (title.isEmpty()) title = ctx.workspace().getName() + " Report";
        if (title.length() > 180) throw new IllegalArgumentException("Report title must be 180 characters or fewer.");
        Set<UUID> requestedCategoryIds = parseUuidSet(payload.get("categoryIds"));
        UUID campaignId = parseUuid(payload.get("campaignId"));
        if (campaignId != null && !requestedCategoryIds.isEmpty()) {
            throw new IllegalArgumentException("Choose either a campaign or categories for this report, not both.");
        }
        if (campaignId == null && ctx.isCategoryManager()) {
            if (ctx.assignedCategoryIds().isEmpty()) {
                throw new AccessDeniedException("Assign at least one active category before creating a public report.");
            }
            if (requestedCategoryIds.isEmpty()) requestedCategoryIds.addAll(ctx.assignedCategoryIds());
            if (!ctx.assignedCategoryIds().containsAll(requestedCategoryIds)) {
                throw new AccessDeniedException("A public report can include only your assigned categories.");
            }
        } else if (!requestedCategoryIds.isEmpty()) {
            Set<UUID> activeWorkspaceCategories = categoryRepo.findByWorkspaceIdAndStatusOrderByNameAsc(workspaceId, "ACTIVE")
                    .stream().map(V2Category::getId).collect(Collectors.toSet());
            if (!activeWorkspaceCategories.containsAll(requestedCategoryIds)) {
                throw new IllegalArgumentException("Choose active categories from this workspace only.");
            }
        }
        if (campaignId != null) {
            V2Campaign campaign = campaignRepo.findById(campaignId)
                    .filter(c -> workspaceId.equals(c.getWorkspaceId()))
                    .orElseThrow(() -> new IllegalArgumentException("Campaign not found in this workspace."));
            if (!access.canAccessCampaign(ctx, campaign, false)) {
                throw new AccessDeniedException("You do not have access to create a report for this campaign.");
            }
            if (campaign.getOwningCategoryId() != null && categoryRepo.findById(campaign.getOwningCategoryId())
                    .filter(category -> workspaceId.equals(category.getWorkspaceId())
                            && "ACTIVE".equalsIgnoreCase(category.getStatus())).isEmpty()) {
                throw new IllegalArgumentException("A report cannot include a campaign from an archived category.");
            }
        }
        if (requestedCategoryIds.isEmpty() && campaignId == null) {
            throw new IllegalArgumentException("Choose at least one active category or a campaign for this report.");
        }

        V2SharedReport rpt = new V2SharedReport();
        rpt.setWorkspaceId(workspaceId);
        rpt.setOwningCategoryId(requestedCategoryIds.size() == 1
                ? requestedCategoryIds.iterator().next() : null);
        rpt.setPublicToken(generateToken(24));
        rpt.setTitle(title);
        rpt.setCampaignId(campaignId);
        rpt.setCategoryIdsCsv(requestedCategoryIds.stream().map(UUID::toString).sorted().collect(Collectors.joining(",")));
        // Public links never disclose private financial data.
        rpt.setIncludeBudget(false);
        rpt.setExpiresAt(Instant.now().plus(Duration.ofDays(30)));
        rpt.setCreatedBy(ctx.user().getId());
        return reportRepo.save(rpt);
    }

    public List<V2SharedReport> listSharedReports(UUID workspaceId, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        if (ctx.isOrgManager()) {
            return reportRepo.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId);
        }
        if (ctx.assignedCategoryIds().isEmpty()) return List.of();
        return reportRepo.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId).stream()
                .filter(report -> {
                    Set<UUID> scope = parseUuidSet(report.getCategoryIdsCsv());
                    if (scope.isEmpty() && report.getOwningCategoryId() != null) scope.add(report.getOwningCategoryId());
                    return !scope.isEmpty() && ctx.assignedCategoryIds().containsAll(scope);
                }).toList();
    }

    @Transactional
    public Map<String, Object> getPublicReport(String token) {
        V2SharedReport rpt = reportRepo.findByPublicToken(token)
                .orElseThrow(() -> new IllegalArgumentException("Report link is invalid or has expired."));
        if (rpt.getRevokedAt() != null || (rpt.getExpiresAt() != null && !rpt.getExpiresAt().isAfter(Instant.now()))) {
            throw new IllegalArgumentException("This report link is no longer active.");
        }
        V2Workspace ws = workspaceRepo.findById(rpt.getWorkspaceId())
                .orElseThrow(() -> new IllegalArgumentException("Workspace not found."));

        Set<UUID> activeCategoryIds = categoryRepo.findByWorkspaceIdAndStatusOrderByNameAsc(ws.getId(), "ACTIVE")
                .stream().map(V2Category::getId).collect(Collectors.toSet());
        Set<UUID> reportCategoryIds = parseUuidSet(rpt.getCategoryIdsCsv());
        if (reportCategoryIds.isEmpty() && rpt.getOwningCategoryId() != null) {
            reportCategoryIds.add(rpt.getOwningCategoryId());
        }
        boolean hasCategoryScope = !reportCategoryIds.isEmpty();
        if (rpt.getCampaignId() == null && !hasCategoryScope) {
            throw new IllegalArgumentException("This report link has no valid scope and is no longer active.");
        }
        V2Campaign reportCampaign = null;
        if (rpt.getCampaignId() != null) {
            reportCampaign = campaignRepo.findById(rpt.getCampaignId())
                    .filter(campaign -> ws.getId().equals(campaign.getWorkspaceId()))
                    .orElseThrow(() -> new IllegalArgumentException("This report link's campaign is no longer active."));
            if (reportCampaign.getOwningCategoryId() != null && categoryRepo.findById(reportCampaign.getOwningCategoryId())
                    .filter(category -> ws.getId().equals(category.getWorkspaceId())
                            && "ACTIVE".equalsIgnoreCase(category.getStatus())).isEmpty()) {
                throw new IllegalArgumentException("This report link's campaign category is no longer active.");
            }
        }
        if (hasCategoryScope) reportCategoryIds.retainAll(activeCategoryIds);

        List<V2Deliverable> delivs = rpt.getCampaignId() != null
                ? deliverableRepo.findByCampaignIdOrderByCreatedAtDesc(rpt.getCampaignId()).stream()
                    .filter(d -> ws.getId().equals(d.getWorkspaceId())).toList()
                : (hasCategoryScope && !reportCategoryIds.isEmpty()
                    ? deliverableRepo.findByWorkspaceIdAndOwningCategoryIdInOrderByCreatedAtDesc(ws.getId(), reportCategoryIds)
                    : List.of());
        if (hasCategoryScope && !reportCategoryIds.isEmpty()) {
            delivs = delivs.stream().filter(d -> reportCategoryIds.contains(d.getOwningCategoryId())).toList();
        } else if (hasCategoryScope) {
            delivs = List.of();
        }
        rpt.setViewCount(rpt.getViewCount() + 1);
        reportRepo.save(rpt);

        Set<UUID> creatorIds = delivs.stream().map(V2Deliverable::getCreatorId).collect(Collectors.toSet());
        Map<UUID, V2Creator> creatorById = creatorIds.isEmpty() ? Map.of()
                : creatorRepo.findByIdIn(creatorIds).stream().collect(Collectors.toMap(V2Creator::getId, c -> c));

        // PublicReportView strictly omits ALL V2DeliverableFinancial rows!
        List<Map<String, Object>> publicDelivs = delivs.stream().map(d -> {
            V2Creator c = creatorById.get(d.getCreatorId());
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", d.getId());
            m.put("title", d.getTitle());
            m.put("creatorName", c != null ? c.getDisplayName() : "Creator");
            m.put("platform", d.getPlatform());
            m.put("contentType", d.getContentType());
            m.put("canonicalUrl", d.getCanonicalUrl());
            m.put("thumbnailUrl", d.getThumbnailUrl());
            m.put("viewsCount", d.getViewsCount());
            m.put("likesCount", d.getLikesCount());
            m.put("commentsCount", d.getCommentsCount());
            // The public report uses the public data tier only; private Instagram insights
            // must not be inferred or exposed through a share link.
            if ("IG_OAUTH_INSIGHTS".equalsIgnoreCase(d.getDataTier())) {
                m.put("savesCount", d.getSavesCount());
            }
            m.put("engagementRatePct", d.getEngagementRatePct());
            m.put("complianceStatus", d.getComplianceStatus());
            m.put("publishedAt", d.getPublishedAt());
            return m;
        }).toList();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("report", Map.of(
                "title", rpt.getTitle(),
                "workspaceName", ws.getName(),
                "createdAt", rpt.getCreatedAt(),
                "viewCount", rpt.getViewCount()
        ));
        out.put("totals", analytics.computeDistinctTotals(delivs));
        out.put("deliverables", publicDelivs);
        return out;
    }

    public String exportCsv(UUID workspaceId, UUID campaignId, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        List<V2Campaign> camps = loadVisibleCampaigns(ctx);
        List<V2Creator> creators = loadVisibleCreators(ctx);
        List<V2Deliverable> delivs = loadVisibleDeliverables(ctx, camps, creators);
        if (campaignId != null) {
            if (camps.stream().noneMatch(c -> campaignId.equals(c.getId()))) {
                throw new AccessDeniedException("You do not have access to this campaign export.");
            }
            delivs = delivs.stream().filter(d -> campaignId.equals(d.getCampaignId())).toList();
        }

        Map<UUID, V2Creator> creatorById = creators.stream().collect(Collectors.toMap(V2Creator::getId, c -> c));
        StringBuilder sb = new StringBuilder("\uFEFFTitle,Creator,Platform,URL,Views,Likes,Comments,Saves,EngagementPct,Compliance,PublishedAt\r\n");
        for (V2Deliverable d : delivs) {
            V2Creator c = creatorById.get(d.getCreatorId());
            sb.append(csvEsc(d.getTitle())).append(',')
                    .append(csvEsc(c != null ? c.getDisplayName() : "")).append(',')
                    .append(csvEsc(d.getPlatform())).append(',')
                    .append(csvEsc(d.getCanonicalUrl())).append(',')
                    .append(d.getViewsCount() != null ? d.getViewsCount() : "").append(',')
                    .append(d.getLikesCount() != null ? d.getLikesCount() : "").append(',')
                    .append(d.getCommentsCount() != null ? d.getCommentsCount() : "").append(',')
                    .append(d.getSavesCount() != null ? d.getSavesCount() : "").append(',')
                    .append(d.getEngagementRatePct() != null ? d.getEngagementRatePct() : "").append(',')
                    .append(csvEsc(d.getComplianceStatus())).append(',')
                    .append(d.getPublishedAt() != null ? d.getPublishedAt() : "").append("\r\n");
        }
        return sb.toString();
    }

    public String exportSharedReportCsv(UUID workspaceId, UUID reportId, Authentication auth) {
        V2AccessService.CallerContext ctx = access.requireWorkspaceContext(workspaceId, auth);
        V2SharedReport report = reportRepo.findById(reportId)
                .filter(r -> workspaceId.equals(r.getWorkspaceId()))
                .orElseThrow(() -> new IllegalArgumentException("Report not found."));
        UUID categoryId = report.getOwningCategoryId();
        Set<UUID> reportCategoryIds = parseUuidSet(report.getCategoryIdsCsv());
        if (reportCategoryIds.isEmpty() && categoryId != null) reportCategoryIds.add(categoryId);
        boolean hasCategoryScope = !reportCategoryIds.isEmpty();
        if (!ctx.isOrgManager() && (reportCategoryIds.isEmpty() || !ctx.assignedCategoryIds().containsAll(reportCategoryIds))) {
            throw new AccessDeniedException("You do not have access to this report export.");
        }

        List<V2Deliverable> delivs;
        if (report.getCampaignId() != null) {
            V2Campaign campaign = campaignRepo.findById(report.getCampaignId())
                    .filter(c -> workspaceId.equals(c.getWorkspaceId()))
                    .orElseThrow(() -> new IllegalArgumentException("Report campaign not found."));
            if (!access.canAccessCampaign(ctx, campaign, false)) {
                throw new AccessDeniedException("You do not have access to this report campaign.");
            }
            delivs = deliverableRepo.findByCampaignIdOrderByCreatedAtDesc(campaign.getId()).stream()
                    .filter(d -> workspaceId.equals(d.getWorkspaceId())).toList();
        } else if (hasCategoryScope) {
            delivs = deliverableRepo.findByWorkspaceIdAndOwningCategoryIdInOrderByCreatedAtDesc(workspaceId, reportCategoryIds);
        } else {
            throw new IllegalArgumentException("This report has no valid scope and cannot be exported.");
        }
        if (hasCategoryScope) {
            Set<UUID> activeCategoryIds = categoryRepo.findByWorkspaceIdAndStatusOrderByNameAsc(workspaceId, "ACTIVE")
                    .stream().map(V2Category::getId).collect(Collectors.toSet());
            reportCategoryIds.retainAll(activeCategoryIds);
            delivs = reportCategoryIds.isEmpty() ? List.of()
                    : delivs.stream().filter(d -> reportCategoryIds.contains(d.getOwningCategoryId())).toList();
        }

        Set<UUID> creatorIds = delivs.stream().map(V2Deliverable::getCreatorId).collect(Collectors.toSet());
        Map<UUID, V2Creator> creatorById = creatorIds.isEmpty() ? Map.of()
                : creatorRepo.findByIdIn(creatorIds).stream().collect(Collectors.toMap(V2Creator::getId, c -> c));
        StringBuilder csv = new StringBuilder("\uFEFFTitle,Creator,Platform,URL,Views,Likes,Comments,Saves,EngagementPct,Compliance,PublishedAt\r\n");
        for (V2Deliverable d : delivs) {
            V2Creator creator = creatorById.get(d.getCreatorId());
            Long saves = "IG_OAUTH_INSIGHTS".equalsIgnoreCase(d.getDataTier()) ? d.getSavesCount() : null;
            csv.append(csvEsc(d.getTitle())).append(',')
                    .append(csvEsc(creator == null ? "" : creator.getDisplayName())).append(',')
                    .append(csvEsc(d.getPlatform())).append(',')
                    .append(csvEsc(d.getCanonicalUrl())).append(',')
                    .append(d.getViewsCount() == null ? "" : d.getViewsCount()).append(',')
                    .append(d.getLikesCount() == null ? "" : d.getLikesCount()).append(',')
                    .append(d.getCommentsCount() == null ? "" : d.getCommentsCount()).append(',')
                    .append(saves == null ? "" : saves).append(',')
                    .append(d.getEngagementRatePct() == null ? "" : d.getEngagementRatePct()).append(',')
                    .append(csvEsc(d.getComplianceStatus())).append(',')
                    .append(d.getPublishedAt() == null ? "" : d.getPublishedAt()).append("\r\n");
        }
        return csv.toString();
    }

    // =========================================================================
    // INTERNAL SCOPED LOADERS & VIEW MAPPERS
    // =========================================================================

    private List<V2Campaign> loadVisibleCampaigns(V2AccessService.CallerContext ctx) {
        Map<UUID, V2Campaign> map = new LinkedHashMap<>();
        if (ctx.isOrgManager()) {
            campaignRepo.findByWorkspaceIdOrderByCreatedAtDesc(ctx.workspace().getId())
                    .forEach(c -> map.put(c.getId(), c));
        } else {
            if (!ctx.assignedCategoryIds().isEmpty()) {
                campaignRepo.findByWorkspaceIdAndOwningCategoryIdInOrderByCreatedAtDesc(ctx.workspace().getId(), ctx.assignedCategoryIds())
                        .forEach(c -> map.put(c.getId(), c));
            }
            Set<UUID> collabIds = access.getAcceptedCollabResourceIds(ctx, "CAMPAIGN");
            if (!collabIds.isEmpty()) {
                campaignRepo.findByIdIn(collabIds).forEach(c -> map.putIfAbsent(c.getId(), c));
            }
        }
        return new ArrayList<>(map.values());
    }

    private List<V2Creator> loadVisibleCreators(V2AccessService.CallerContext ctx) {
        Map<UUID, V2Creator> map = new LinkedHashMap<>();
        if (ctx.isOrgManager()) {
            creatorRepo.findByWorkspaceIdOrderByCreatedAtDesc(ctx.workspace().getId())
                    .forEach(c -> map.put(c.getId(), c));
        } else {
            if (!ctx.assignedCategoryIds().isEmpty()) {
                creatorRepo.findByWorkspaceIdAndOwningCategoryIdInOrderByCreatedAtDesc(ctx.workspace().getId(), ctx.assignedCategoryIds())
                        .forEach(c -> map.put(c.getId(), c));
            }
            Set<UUID> collabIds = access.getAcceptedCollabResourceIds(ctx, "CREATOR");
            if (!collabIds.isEmpty()) {
                creatorRepo.findByIdIn(collabIds).forEach(c -> map.putIfAbsent(c.getId(), c));
            }
        }
        return new ArrayList<>(map.values());
    }

    private List<V2Deliverable> loadVisibleDeliverables(V2AccessService.CallerContext ctx, List<V2Campaign> camps, List<V2Creator> creators) {
        Map<UUID, V2Deliverable> map = new LinkedHashMap<>();
        if (ctx.isOrgManager()) {
            deliverableRepo.findByWorkspaceIdOrderByCreatedAtDesc(ctx.workspace().getId())
                    .forEach(d -> map.put(d.getId(), d));
        } else {
            if (!ctx.assignedCategoryIds().isEmpty()) {
                deliverableRepo.findByWorkspaceIdAndOwningCategoryIdInOrderByCreatedAtDesc(ctx.workspace().getId(), ctx.assignedCategoryIds())
                        .forEach(d -> map.put(d.getId(), d));
            }
            List<UUID> campIds = camps.stream().map(V2Campaign::getId).toList();
            if (!campIds.isEmpty()) {
                deliverableRepo.findByCampaignIdInOrderByCreatedAtDesc(campIds).forEach(d -> map.putIfAbsent(d.getId(), d));
            }
            List<UUID> creatorIds = creators.stream().map(V2Creator::getId).toList();
            if (!creatorIds.isEmpty()) {
                deliverableRepo.findByCreatorIdInOrderByCreatedAtDesc(creatorIds).forEach(d -> map.putIfAbsent(d.getId(), d));
            }
        }
        return new ArrayList<>(map.values());
    }

    private List<Map<String, Object>> buildCampaignSummaries(
            V2AccessService.CallerContext ctx,
            List<V2Campaign> camps,
            List<V2Deliverable> delivs,
            Map<UUID, V2Category> catById,
            Map<UUID, List<V2CampaignCategory>> ccByCamp) {
        Map<UUID, List<V2Deliverable>> delivsByCamp = delivs.stream()
                .filter(d -> d.getCampaignId() != null)
                .collect(Collectors.groupingBy(V2Deliverable::getCampaignId));
        List<Map<String, Object>> list = new ArrayList<>();
        for (V2Campaign c : camps) {
            List<V2Deliverable> cDelivs = delivsByCamp.getOrDefault(c.getId(), List.of());
            V2AnalyticsService.DistinctTotals t = analytics.computeDistinctTotals(cDelivs);
            List<String> catNames = ccByCamp.getOrDefault(c.getId(), List.of()).stream()
                    .map(cc -> catById.get(cc.getCategoryId()))
                    .filter(Objects::nonNull)
                    .map(V2Category::getName)
                    .toList();
            if (catNames.isEmpty() && catById.containsKey(c.getOwningCategoryId())) {
                catNames = List.of(catById.get(c.getOwningCategoryId()).getName());
            }
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", c.getId());
            m.put("name", c.getName());
            m.put("status", c.getStatus());
            m.put("owningCategoryId", c.getOwningCategoryId());
            m.put("categories", catNames);
            m.put("isSharedCollaboration", !c.getWorkspaceId().equals(ctx.workspace().getId())
                    || (ctx.isCategoryManager() && !ctx.assignedCategoryIds().contains(c.getOwningCategoryId())));
            m.put("deliverablesCount", t.deliverablesCount());
            m.put("totalViews", t.totalViews());
            m.put("engagementRatePct", t.blendedEngagementRatePct());
            m.put("targetViews", c.getTargetViews());
            list.add(m);
        }
        return list;
    }

    private List<Map<String, Object>> buildCreatorSummaries(List<V2Creator> creators, List<V2Deliverable> delivs, Map<UUID, V2Category> catById) {
        List<UUID> ids = creators.stream().map(V2Creator::getId).toList();
        Map<UUID, List<V2CreatorSocialAccount>> accByCreator = ids.isEmpty() ? Map.of()
                : socialAccountRepo.findByCreatorIdIn(ids).stream().collect(Collectors.groupingBy(V2CreatorSocialAccount::getCreatorId));
        Map<UUID, List<V2Deliverable>> delivsByCreator = delivs.stream()
                .collect(Collectors.groupingBy(V2Deliverable::getCreatorId));

        List<Map<String, Object>> list = new ArrayList<>();
        for (V2Creator c : creators) {
            List<V2Deliverable> cDelivs = delivsByCreator.getOrDefault(c.getId(), List.of());
            V2AnalyticsService.DistinctTotals t = analytics.computeDistinctTotals(cDelivs);
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", c.getId());
            m.put("displayName", c.getDisplayName());
            m.put("niche", c.getNiche());
            m.put("owningCategoryId", c.getOwningCategoryId());
            m.put("categoryName", catById.containsKey(c.getOwningCategoryId()) ? catById.get(c.getOwningCategoryId()).getName() : "");
            m.put("socialAccounts", accByCreator.getOrDefault(c.getId(), List.of()));
            m.put("deliverablesCount", t.deliverablesCount());
            m.put("totalViews", t.totalViews());
            list.add(m);
        }
        return list;
    }

    private List<Map<String, Object>> toDeliverableViews(
            List<V2Deliverable> deliverables,
            V2AccessService.CallerContext ctx,
            Map<UUID, V2Category> catById) {
        if (deliverables == null || deliverables.isEmpty()) return List.of();

        Set<UUID> creatorIds = deliverables.stream()
                .map(V2Deliverable::getCreatorId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<UUID, String> creatorNames = creatorIds.isEmpty() ? Map.of()
                : creatorRepo.findByIdIn(creatorIds).stream()
                .collect(Collectors.toMap(V2Creator::getId, V2Creator::getDisplayName, (a, b) -> a));

        UUID callerWsId = ctx.workspace().getId();
        List<UUID> ownedDelivIds = deliverables.stream()
                .filter(d -> callerWsId.equals(d.getWorkspaceId()))
                .map(V2Deliverable::getId)
                .toList();
        Map<UUID, V2DeliverableFinancial> finByDeliv = ownedDelivIds.isEmpty() ? Map.of()
                : financialRepo.findByDeliverableIdInAndOwnerWorkspaceId(ownedDelivIds, callerWsId).stream()
                .collect(Collectors.toMap(V2DeliverableFinancial::getDeliverableId, f -> f, (a, b) -> a));

        List<Map<String, Object>> out = new ArrayList<>(deliverables.size());
        for (V2Deliverable d : deliverables) {
            out.add(buildDeliverableViewMap(d, callerWsId, catById, creatorNames.get(d.getCreatorId()), finByDeliv.get(d.getId())));
        }
        return out;
    }

    private Map<String, Object> toDeliverableView(V2Deliverable d, V2AccessService.CallerContext ctx, Map<UUID, V2Category> catById) {
        String creatorName = d.getCreatorId() != null
                ? creatorRepo.findById(d.getCreatorId()).map(V2Creator::getDisplayName).orElse(null)
                : null;
        UUID callerWsId = ctx.workspace().getId();
        V2DeliverableFinancial fin = callerWsId.equals(d.getWorkspaceId())
                ? financialRepo.findByDeliverableIdAndOwnerWorkspaceId(d.getId(), callerWsId).orElse(null)
                : null;
        return buildDeliverableViewMap(d, callerWsId, catById, creatorName, fin);
    }

    private Map<String, Object> buildDeliverableViewMap(
            V2Deliverable d,
            UUID callerWsId,
            Map<UUID, V2Category> catById,
            String creatorName,
            V2DeliverableFinancial fin) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", d.getId());
        m.put("campaignId", d.getCampaignId());
        m.put("creatorId", d.getCreatorId());
        if (creatorName != null) m.put("creatorName", creatorName);
        m.put("owningCategoryId", d.getOwningCategoryId());
        m.put("categoryName", catById.containsKey(d.getOwningCategoryId()) ? catById.get(d.getOwningCategoryId()).getName() : "");
        m.put("platform", d.getPlatform());
        m.put("contentType", d.getContentType());
        m.put("canonicalUrl", d.getCanonicalUrl());
        m.put("title", d.getTitle());
        m.put("caption", d.getCaption());
        m.put("thumbnailUrl", d.getThumbnailUrl());
        m.put("publishedAt", d.getPublishedAt());
        m.put("viewsCount", d.getViewsCount());
        m.put("reachCount", d.getReachCount());
        m.put("likesCount", d.getLikesCount());
        m.put("commentsCount", d.getCommentsCount());
        m.put("savesCount", d.getSavesCount());
        m.put("sharesCount", d.getSharesCount());
        m.put("hookRatePct", d.getHookRatePct());
        m.put("engagementRatePct", d.getEngagementRatePct());
        m.put("dataTier", d.getDataTier());
        m.put("syncState", d.getSyncState());
        m.put("syncErrorCode", d.getSyncErrorCode());
        m.put("syncErrorDetail", d.getSyncErrorDetail());
        m.put("complianceStatus", d.getComplianceStatus());
        m.put("complianceMissing", d.getComplianceMissingCsv());
        m.put("lastSyncedAt", d.getLastSyncedAt());

        // STRICT COST-PRIVACY BOUNDARY: financials ONLY attached when caller is inside ownerWorkspaceId!
        if (fin != null && callerWsId.equals(d.getWorkspaceId())) {
            m.put("financials", Map.of(
                    "creatorFee", fin.getCreatorFee() != null ? fin.getCreatorFee() : 0.0,
                    "clientBillAmount", fin.getClientBillAmount() != null ? fin.getClientBillAmount() : 0.0,
                    "currencyCode", fin.getCurrencyCode()
            ));
        }
        return m;
    }

    private UUID resolveTargetOwnCategory(V2AccessService.CallerContext ctx, UUID requested) {
        UUID categoryId = requested != null ? requested
                : ctx.assignedCategoryIds().stream().findFirst().orElse(null);
        if (categoryId != null) {
            V2Category category = categoryRepo.findById(categoryId)
                    .filter(c -> ctx.workspace().getId().equals(c.getWorkspaceId()))
                    .orElseThrow(() -> new IllegalArgumentException("Category not found in this workspace."));
            if (!"ACTIVE".equalsIgnoreCase(category.getStatus())) {
                throw new IllegalStateException("This category is archived. Restore it before adding or changing work.");
            }
            return categoryId;
        }
        throw new IllegalArgumentException("Category is required.");
    }

    private void sendInviteEmailSafe(String email, String workspaceName, String message) {
        if (emailService == null) return;
        final String targetUrl = frontendUrl + "/auth";
        CompletableFuture.runAsync(() -> {
            try {
                emailService.sendWorkspaceInviteEmail(email, workspaceName, message, targetUrl);
            } catch (Exception ignored) {
                // Email delivery never blocks in-app follow-request creation
            }
        });
    }

    private String generateUniqueSlug(String name) {
        String base = slugify(name);
        String candidate = base;
        int n = 2;
        while (workspaceRepo.existsBySlugIgnoreCase(candidate)) {
            candidate = base + "-" + (n++);
        }
        return candidate;
    }

    private static String slugify(String raw) {
        String s = raw == null ? "workspace" : raw.trim().toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        return s.isEmpty() ? "workspace" : s;
    }

    private static String generateToken(int bytes) {
        byte[] b = new byte[bytes];
        RANDOM.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }

    private static String str(Object o) { return o == null ? "" : String.valueOf(o).trim(); }
    private static UUID parseUuid(Object o) {
        String s = str(o);
        if (s.isEmpty()) return null;
        try { return UUID.fromString(s); } catch (Exception ex) { return null; }
    }
    private static Set<UUID> parseUuidSet(Object raw) {
        if (raw == null) return new LinkedHashSet<>();
        Collection<?> values = raw instanceof Collection<?> collection
                ? collection : Arrays.asList(String.valueOf(raw).split(","));
        Set<UUID> ids = new LinkedHashSet<>();
        for (Object value : values) {
            String candidate = str(value);
            if (candidate.isEmpty()) continue;
            try { ids.add(UUID.fromString(candidate)); }
            catch (IllegalArgumentException ex) { throw new IllegalArgumentException("One of the report categories is invalid."); }
        }
        return ids;
    }
    private static Long parseNullableLong(Object o) {
        String s = str(o);
        if (s.isEmpty()) return null;
        try { return Long.parseLong(s); } catch (Exception ex) { return null; }
    }
    private static Double parseNullableDouble(Object o) {
        String s = str(o);
        if (s.isEmpty()) return null;
        try { return Double.parseDouble(s); } catch (Exception ex) { return null; }
    }
    private static String csvEsc(String v) {
        if (v == null) return "";
        String safe = v;
        if (safe.matches("(?s)^[\\p{Cntrl}\\s]*[=+@\\-].*")) safe = "'" + safe;
        String cleaned = safe.replace("\"", "\"\"");
        return (cleaned.contains(",") || cleaned.contains("\n") || cleaned.contains("\r") || cleaned.contains("\""))
                ? "\"" + cleaned + "\"" : cleaned;
    }
}
