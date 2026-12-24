package com.converge.v2;

import com.converge.entity.User;
import com.converge.repository.UserRepository;
import com.converge.security.JwtService;
import com.converge.v2.config.TokenCryptoService;
import com.converge.v2.entity.V2Deliverable;
import com.converge.v2.ingestion.YouTubeIngestionAdapter;
import com.converge.v2.repository.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:converge_v2_arch_test;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect",
        "app.jwt.secret=v2-architecture-integration-test-jwt-secret-key-at-least-64-bytes",
        "app.admin.email=v2admin@converge.test",
        "app.admin.password-hash=$2a$10$7EqJtq98hPqEX7fNZaFWoOHi7f7nB0rK7j8C5mE7zK0c7B5J6qW2K",
        "app.google.client-id=test-google-client-id",
        "app.instagram.auto-sync.enabled=false",
        "app.v2.sync.enabled=false"
})
@AutoConfigureMockMvc
class V2ArchitectureTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepo;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;
    @Autowired private TokenCryptoService tokenCryptoService;
    @Autowired private YouTubeIngestionAdapter ytAdapter;

    @Autowired private V2SharedReportRepository reportRepo;
    @Autowired private V2SyncJobRepository syncJobRepo;
    @Autowired private V2CollaborationRequestRepository requestRepo;
    @Autowired private V2DeliverableFinancialRepository financialRepo;
    @Autowired private V2MetricSnapshotRepository snapshotRepo;
    @Autowired private V2DeliverableCategoryRepository delivCatRepo;
    @Autowired private V2DeliverableRepository deliverableRepo;
    @Autowired private V2CampaignCategoryRepository campCatRepo;
    @Autowired private V2CampaignRepository campaignRepo;
    @Autowired private V2CreatorSocialAccountRepository socialRepo;
    @Autowired private V2CreatorRepository creatorRepo;
    @Autowired private V2CategoryManagerRepository catMgrRepo;
    @Autowired private V2CategoryRepository categoryRepo;
    @Autowired private V2WorkspaceMemberRepository memberRepo;
    @Autowired private V2WorkspaceRepository workspaceRepo;

    @BeforeEach
    void cleanDb() {
        reportRepo.deleteAll();
        syncJobRepo.deleteAll();
        requestRepo.deleteAll();
        financialRepo.deleteAll();
        snapshotRepo.deleteAll();
        delivCatRepo.deleteAll();
        deliverableRepo.deleteAll();
        campCatRepo.deleteAll();
        campaignRepo.deleteAll();
        socialRepo.deleteAll();
        creatorRepo.deleteAll();
        catMgrRepo.deleteAll();
        categoryRepo.deleteAll();
        memberRepo.deleteAll();
        workspaceRepo.deleteAll();
        userRepo.deleteAll();
    }

    private String createUserToken(String name, String email, String role) {
        User u = new User();
        u.setName(name);
        u.setEmail(email);
        u.setPasswordHash(passwordEncoder.encode("StrongPass123!"));
        u.setRole(role);
        u.setVerified(true);
        u = userRepo.save(u);
        return jwtService.generateToken(u);
    }

    @Test
    void symmetricTwoTierRbacFollowRequestIsolationAndCostPrivacy() throws Exception {
        // 1. A manager role alone must not silently create a workspace; workspace creation is explicit.
        String brandOrgToken = createUserToken("Aura Brand Head", "head@aura.test", "BRAND_MANAGER");
        mockMvc.perform(get("/api/v2/me")
                        .header("Authorization", "Bearer " + brandOrgToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasWorkspace").value(false));
        MvcResult bootRes = mockMvc.perform(post("/api/v2/workspaces")
                        .header("Authorization", "Bearer " + brandOrgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Aura Brand Workspace", "type", "BRAND"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasWorkspace").value(true))
                .andExpect(jsonPath("$.workspace.type").value("BRAND"))
                .andExpect(jsonPath("$.member.role").value("ORG_MANAGER"))
                .andReturn();
        String brandWsId = objectMapper.readTree(bootRes.getResponse().getContentAsString()).path("workspace").path("id").asText();

        // 2. Org Manager creates Skincare & Haircare categories and invites unregistered skin@aura.test
        MvcResult skinCatRes = mockMvc.perform(post("/api/v2/workspaces/" + brandWsId + "/categories")
                        .header("Authorization", "Bearer " + brandOrgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Skincare",
                                "code", "SKIN",
                                "managerEmail", "skin@aura.test"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Skincare"))
                .andReturn();
        String skinCatId = objectMapper.readTree(skinCatRes.getResponse().getContentAsString()).path("id").asText();

        MvcResult hairCatRes = mockMvc.perform(post("/api/v2/workspaces/" + brandWsId + "/categories")
                        .header("Authorization", "Bearer " + brandOrgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Haircare",
                                "code", "HAIR",
                                "managerEmail", "hair@aura.test"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String hairCatId = objectMapper.readTree(hairCatRes.getResponse().getContentAsString()).path("id").asText();

        // 3. Brand managers can register campaigns and creators in their workspace.
        mockMvc.perform(post("/api/v2/workspaces/" + brandWsId + "/campaigns")
                        .header("Authorization", "Bearer " + brandOrgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Brand Manager Campaign", "categoryId", skinCatId))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.campaign.name").value("Brand Manager Campaign"));

        mockMvc.perform(post("/api/v2/workspaces/" + brandWsId + "/creators")
                        .header("Authorization", "Bearer " + brandOrgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("displayName", "Brand Creator", "categoryId", skinCatId))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.creator.displayName").value("Brand Creator"));

        // 4. Unregistered skin@aura.test signs up later -> sees pending follow-request invite, NOT auto-workspace!
        String skinToken = createUserToken("Priya Skin", "skin@aura.test", "BRAND_MANAGER");
        MvcResult skinBoot = mockMvc.perform(get("/api/v2/me")
                        .header("Authorization", "Bearer " + skinToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasWorkspace").value(false))
                .andExpect(jsonPath("$.pendingIncomingCount").value(1))
                .andReturn();
        String assignReqId = objectMapper.readTree(skinBoot.getResponse().getContentAsString())
                .path("pendingIncoming").get(0).path("id").asText();

        // 5. skin@aura.test accepts the CATEGORY_MANAGER_ASSIGN follow-request
        mockMvc.perform(post("/api/v2/requests/" + assignReqId + "/respond")
                        .header("Authorization", "Bearer " + skinToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("decision", "ACCEPT"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACCEPTED"));

        // Verify skin@aura.test is now CATEGORY_MANAGER inside brandWsId
        mockMvc.perform(get("/api/v2/me")
                        .header("Authorization", "Bearer " + skinToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasWorkspace").value(true))
                .andExpect(jsonPath("$.member.role").value("CATEGORY_MANAGER"))
                .andExpect(jsonPath("$.assignedCategories", hasSize(1)));

        // Category Manager CANNOT create categories (403)
        mockMvc.perform(post("/api/v2/workspaces/" + brandWsId + "/categories")
                        .header("Authorization", "Bearer " + skinToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Rogue Cat"))))
                .andExpect(status().isForbidden());

        // Category Manager CANNOT inspect unshared Haircare category (403)
        mockMvc.perform(get("/api/v2/workspaces/" + brandWsId + "/categories/" + hairCatId)
                        .header("Authorization", "Bearer " + skinToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v2/workspaces/" + brandWsId + "/creators")
                        .header("Authorization", "Bearer " + skinToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("displayName", "Other Category Creator", "categoryId", hairCatId))))
                .andExpect(status().isForbidden());

        // 6. skin@aura.test creates a Campaign, a Creator, a Campaign Deliverable, AND a Standalone Deliverable outside any campaign!
        MvcResult campRes = mockMvc.perform(post("/api/v2/workspaces/" + brandWsId + "/campaigns")
                        .header("Authorization", "Bearer " + skinToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Summer Glow Launch",
                                "categoryId", skinCatId,
                                "requiredHashtags", "#AuraGlow,#ad"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.campaign.name").value("Summer Glow Launch"))
                .andReturn();
        String campId = objectMapper.readTree(campRes.getResponse().getContentAsString()).path("campaign").path("id").asText();

        MvcResult creatorRes = mockMvc.perform(post("/api/v2/workspaces/" + brandWsId + "/creators")
                        .header("Authorization", "Bearer " + skinToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "displayName", "Aisha Verma",
                                "categoryId", skinCatId
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.creator.displayName").value("Aisha Verma"))
                .andReturn();
        String creatorId = objectMapper.readTree(creatorRes.getResponse().getContentAsString()).path("creator").path("id").asText();

        // Campaign deliverable (YouTube Short) + private financials
        MvcResult delivRes = mockMvc.perform(post("/api/v2/workspaces/" + brandWsId + "/deliverables")
                        .header("Authorization", "Bearer " + skinToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "campaignId", campId,
                                "creatorId", creatorId,
                                "categoryId", skinCatId,
                                "url", "https://youtube.com/shorts/dQw4w9WgXcQ",
                                "title", "AM Skincare Routine",
                                "creatorFee", 50000,
                                "clientBillAmount", 65000
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.platform").value("YOUTUBE"))
                .andExpect(jsonPath("$.financials.creatorFee").value(50000.0))
                .andReturn();
        String delivId = objectMapper.readTree(delivRes.getResponse().getContentAsString()).path("id").asText();

        // Standalone deliverable (no campaignId!)
        mockMvc.perform(post("/api/v2/workspaces/" + brandWsId + "/deliverables")
                        .header("Authorization", "Bearer " + skinToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "creatorId", creatorId,
                                "categoryId", skinCatId,
                                "url", "https://www.instagram.com/reel/C8xYzAb1234/",
                                "title", "Always-On Organic Mention"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.platform").value("INSTAGRAM"))
                .andExpect(jsonPath("$.campaignId").value(nullValue()));

        // 7. Agency Setup (Symmetric 2-tier!) + External Follow-Request Collaboration + Airtight Cost Privacy
        String agencyOrgToken = createUserToken("Apex Agency Head", "ceo@apex.test", "AGENCY_MANAGER");
        mockMvc.perform(get("/api/v2/me")
                        .header("Authorization", "Bearer " + agencyOrgToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasWorkspace").value(false));
        MvcResult agencyBoot = mockMvc.perform(post("/api/v2/workspaces")
                        .header("Authorization", "Bearer " + agencyOrgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Apex Agency Workspace", "type", "AGENCY"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.workspace.type").value("AGENCY"))
                .andReturn();
        String agencyWsId = objectMapper.readTree(agencyBoot.getResponse().getContentAsString()).path("workspace").path("id").asText();

        MvcResult agencyCatRes = mockMvc.perform(post("/api/v2/workspaces/" + agencyWsId + "/categories")
                        .header("Authorization", "Bearer " + agencyOrgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Beauty Pod", "managerEmail", "pod@apex.test"))))
                .andExpect(status().isOk())
                .andReturn();
        assertNotNull(objectMapper.readTree(agencyCatRes.getResponse().getContentAsString()).path("id").asText());

        String agencyPodToken = createUserToken("Rohan Pod", "pod@apex.test", "AGENCY_MANAGER");
        MvcResult podBoot = mockMvc.perform(get("/api/v2/me")
                        .header("Authorization", "Bearer " + agencyPodToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pendingIncomingCount").value(1))
                .andReturn();
        String podAssignId = objectMapper.readTree(podBoot.getResponse().getContentAsString())
                .path("pendingIncoming").get(0).path("id").asText();
        mockMvc.perform(post("/api/v2/requests/" + podAssignId + "/respond")
                        .header("Authorization", "Bearer " + agencyPodToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("decision", "ACCEPT"))))
                .andExpect(status().isOk());

        // Before collaboration is accepted, Agency Pod gets 403 on Brand's campaign!
        mockMvc.perform(get("/api/v2/workspaces/" + agencyWsId + "/campaigns/" + campId)
                        .header("Authorization", "Bearer " + agencyPodToken))
                .andExpect(status().isForbidden());

        // Brand Skincare Manager sends COLLAB_EXTERNAL request to pod@apex.test
        MvcResult collabReqRes = mockMvc.perform(post("/api/v2/workspaces/" + brandWsId + "/collaborations")
                        .header("Authorization", "Bearer " + skinToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "resourceType", "CAMPAIGN",
                                "resourceId", campId,
                                "targetEmail", "pod@apex.test",
                                "permissionLevel", "COLLABORATE"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.requestType").value("COLLAB_EXTERNAL"))
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andReturn();
        String collabReqId = objectMapper.readTree(collabReqRes.getResponse().getContentAsString()).path("id").asText();

        // Still 403 while PENDING (Instagram follow-request guarantee!)
        mockMvc.perform(get("/api/v2/workspaces/" + agencyWsId + "/campaigns/" + campId)
                        .header("Authorization", "Bearer " + agencyPodToken))
                .andExpect(status().isForbidden());

        // Agency Pod accepts the follow-request
        mockMvc.perform(post("/api/v2/requests/" + collabReqId + "/respond")
                        .header("Authorization", "Bearer " + agencyPodToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("decision", "ACCEPT"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACCEPTED"));

        // Agency Pod now accesses the campaign AND deliverable — and NEVER sees Brand's private financials!
        mockMvc.perform(get("/api/v2/workspaces/" + agencyWsId + "/campaigns/" + campId)
                        .header("Authorization", "Bearer " + agencyPodToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.campaign.name").value("Summer Glow Launch"))
                .andExpect(jsonPath("$.deliverables", hasSize(1)))
                .andExpect(jsonPath("$.deliverables[0].financials").doesNotExist());

        // Brand still sees its own financials
        mockMvc.perform(get("/api/v2/workspaces/" + brandWsId + "/deliverables/" + delivId)
                        .header("Authorization", "Bearer " + skinToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.financials.creatorFee").value(50000.0));

        // 8. Public Report loads without auth and NEVER leaks financials
        MvcResult repRes = mockMvc.perform(post("/api/v2/workspaces/" + brandWsId + "/reports")
                        .header("Authorization", "Bearer " + skinToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Summer Glow Executive Report",
                                "campaignId", campId
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String publicToken = objectMapper.readTree(repRes.getResponse().getContentAsString()).path("publicToken").asText();

        mockMvc.perform(get("/api/v2/public/reports/" + publicToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.report.title").value("Summer Glow Executive Report"))
                .andExpect(jsonPath("$.deliverables", hasSize(1)))
                .andExpect(jsonPath("$.deliverables[0].financials").doesNotExist());
    }

    @Test
    void multiCategoryComboCampaignNeverDoubleCountsWorkspaceTotals() throws Exception {
        String orgToken = createUserToken("Brand Org", "combo-head@brand.test", "BRAND_MANAGER");
        mockMvc.perform(get("/api/v2/me").header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasWorkspace").value(false));
        MvcResult boot = mockMvc.perform(post("/api/v2/workspaces")
                        .header("Authorization", "Bearer " + orgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Combo Brand", "type", "BRAND"))))
                .andExpect(status().isOk())
                .andReturn();
        String wsId = objectMapper.readTree(boot.getResponse().getContentAsString()).path("workspace").path("id").asText();

        String cat1Id = objectMapper.readTree(mockMvc.perform(post("/api/v2/workspaces/" + wsId + "/categories")
                        .header("Authorization", "Bearer " + orgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Skincare", "managerEmail", "mgr@brand.test"))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("id").asText();

        String cat2Id = objectMapper.readTree(mockMvc.perform(post("/api/v2/workspaces/" + wsId + "/categories")
                        .header("Authorization", "Bearer " + orgToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Haircare", "managerEmail", "mgr@brand.test"))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("id").asText();

        // Manager accepts both category assignments
        String mgrToken = createUserToken("Combo Manager", "mgr@brand.test", "BRAND_MANAGER");
        JsonNode pending = objectMapper.readTree(mockMvc.perform(get("/api/v2/me").header("Authorization", "Bearer " + mgrToken))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("pendingIncoming");
        for (JsonNode req : pending) {
            mockMvc.perform(post("/api/v2/requests/" + req.path("id").asText() + "/respond")
                            .header("Authorization", "Bearer " + mgrToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("decision", "ACCEPT"))))
                    .andExpect(status().isOk());
        }

        // Create Combo Campaign tagged 60% Skincare, 40% Haircare
        String campId = objectMapper.readTree(mockMvc.perform(post("/api/v2/workspaces/" + wsId + "/campaigns")
                        .header("Authorization", "Bearer " + mgrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Monsoon Combo Bundle",
                                "categoryId", cat1Id,
                                "categoryIds", List.of(cat1Id, cat2Id),
                                "categoryWeights", Map.of(cat1Id, 60, cat2Id, 40)
                        ))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("campaign").path("id").asText();

        String creatorId = objectMapper.readTree(mockMvc.perform(post("/api/v2/workspaces/" + wsId + "/creators")
                        .header("Authorization", "Bearer " + mgrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("displayName", "Dev Kapoor", "categoryId", cat1Id))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("creator").path("id").asText();

        String delivId = objectMapper.readTree(mockMvc.perform(post("/api/v2/workspaces/" + wsId + "/deliverables")
                        .header("Authorization", "Bearer " + mgrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "campaignId", campId,
                                "creatorId", creatorId,
                                "categoryId", cat1Id,
                                "url", "https://youtu.be/abc123XYZ89",
                                "title", "Bundle Review"
                        ))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("id").asText();

        // Populate 100,000 views on the deliverable
        V2Deliverable saved = deliverableRepo.findById(UUID.fromString(delivId)).orElseThrow();
        saved.setViewsCount(100_000L);
        saved.setLikesCount(5_000L);
        deliverableRepo.save(saved);

        // Verify Org Overview: Distinct Total = 100,000 (NOT 200,000!), Skincare = 60,000, Haircare = 40,000!
        MvcResult overviewRes = mockMvc.perform(get("/api/v2/workspaces/" + wsId + "/overview")
                        .header("Authorization", "Bearer " + orgToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totals.totalViews").value(100000))
                .andReturn();

        JsonNode cats = objectMapper.readTree(overviewRes.getResponse().getContentAsString()).path("categories");
        long skinAttr = 0, hairAttr = 0;
        for (JsonNode c : cats) {
            if ("Skincare".equals(c.path("name").asText())) skinAttr = c.path("attributedViews").asLong();
            if ("Haircare".equals(c.path("name").asText())) hairAttr = c.path("attributedViews").asLong();
        }
        assertEquals(60_000L, skinAttr);
        assertEquals(40_000L, hairAttr);
    }

    @Test
    void publicReportsRejectMissingScopeAndLegacyUnscopedLinksCannotExposeWorkspaceData() throws Exception {
        String ownerToken = createUserToken("Scope Owner", "scope-owner@brand.test", "BRAND_MANAGER");
        MvcResult createdWorkspace = mockMvc.perform(post("/api/v2/workspaces")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Scoped Workspace", "type", "BRAND"))))
                .andExpect(status().isOk()).andReturn();
        String workspaceId = objectMapper.readTree(createdWorkspace.getResponse().getContentAsString())
                .path("workspace").path("id").asText();

        mockMvc.perform(post("/api/v2/workspaces/" + workspaceId + "/reports")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Unscoped report"))))
                .andExpect(status().isBadRequest());

        String categoryId = objectMapper.readTree(mockMvc.perform(post("/api/v2/workspaces/" + workspaceId + "/categories")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Report scope category"))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("id").asText();
        String campaignId = objectMapper.readTree(mockMvc.perform(post("/api/v2/workspaces/" + workspaceId + "/campaigns")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Report scope campaign", "categoryId", categoryId))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("campaign").path("id").asText();
        mockMvc.perform(post("/api/v2/workspaces/" + workspaceId + "/reports")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Ambiguous report scope",
                                "categoryIds", List.of(categoryId),
                                "campaignId", campaignId
                        ))))
                .andExpect(status().isBadRequest());

        com.converge.v2.entity.V2SharedReport legacy = new com.converge.v2.entity.V2SharedReport();
        legacy.setWorkspaceId(UUID.fromString(workspaceId));
        legacy.setPublicToken("legacy-unscoped-" + UUID.randomUUID());
        legacy.setTitle("Legacy unscoped report");
        legacy.setExpiresAt(java.time.Instant.now().plusSeconds(3600));
        legacy = reportRepo.save(legacy);
        mockMvc.perform(get("/api/v2/public/reports/" + legacy.getPublicToken()))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/v2/workspaces/" + workspaceId + "/reports/" + legacy.getId() + "/export.csv")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isBadRequest());

        com.converge.v2.entity.V2SharedReport expired = new com.converge.v2.entity.V2SharedReport();
        expired.setWorkspaceId(UUID.fromString(workspaceId));
        expired.setPublicToken("expired-report-" + UUID.randomUUID());
        expired.setTitle("Expired report");
        expired.setExpiresAt(java.time.Instant.now().minusSeconds(1));
        reportRepo.save(expired);
        mockMvc.perform(get("/api/v2/public/reports/" + expired.getPublicToken()))
                .andExpect(status().isBadRequest());
    }

    @Test
    void youtubeParsersAndAesTokenCryptoRoundTrip() {
        assertEquals("dQw4w9WgXcQ", ytAdapter.parseUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ").externalId());
        assertEquals("YT_SHORT", ytAdapter.parseUrl("https://youtube.com/shorts/dQw4w9WgXcQ?feature=share").contentType());
        assertEquals("dQw4w9WgXcQ", ytAdapter.parseUrl("https://youtu.be/dQw4w9WgXcQ").externalId());
        assertEquals("dQw4w9WgXcQ", ytAdapter.parseUrl("https://www.youtube.com/live/dQw4w9WgXcQ").externalId());

        assertEquals(45, YouTubeIngestionAdapter.parseIsoDurationSeconds("PT45S"));
        assertEquals(185, YouTubeIngestionAdapter.parseIsoDurationSeconds("PT3M5S"));
        assertEquals(3661, YouTubeIngestionAdapter.parseIsoDurationSeconds("PT1H1M1S"));

        String secretToken = "IGQWRP_official_meta_graph_long_lived_token_sample";
        TokenCryptoService.EncryptedToken enc = tokenCryptoService.encrypt(secretToken);
        assertNotNull(enc.ciphertext());
        assertNotNull(enc.iv());
        assertEquals(secretToken, tokenCryptoService.decrypt(enc.ciphertext(), enc.iv()));
    }
}
