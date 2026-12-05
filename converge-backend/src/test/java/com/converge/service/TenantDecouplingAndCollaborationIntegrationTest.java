package com.converge.service;

import com.converge.entity.ReelDeliverable;
import com.converge.entity.User;
import com.converge.repository.*;
import com.converge.security.JwtService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.mockito.ArgumentCaptor;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:converge_collab_test;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect",
        "app.jwt.secret=collab-integration-test-jwt-secret-key-with-at-least-64-bytes-hs256",
        "app.admin.email=collabadmin@converge.test",
        "app.admin.password-hash=$2a$10$7EqJtq98hPqEX7fNZaFWoOHi7f7nB0rK7j8C5mE7zK0c7B5J6qW2K",
        "app.google.client-id=test-google-client-id",
        "app.instagram.auto-sync.enabled=false"
})
@AutoConfigureMockMvc
class TenantDecouplingAndCollaborationIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private BrandRepository brandRepository;
    @Autowired private AgencyRepository agencyRepository;
    @Autowired private CreatorRepository creatorRepository;
    @Autowired private ReelDeliverableRepository reelRepository;
    @Autowired private CampaignRepository campaignRepository;
    @Autowired private CampaignCreatorRepository campaignCreatorRepository;
    @Autowired private SharedReportRepository sharedReportRepository;
    @Autowired private AuditLogRepository auditLogRepository;
    @Autowired private BrandAgencyLinkRepository linkRepository;
    @Autowired private CampaignShareRepository campaignShareRepository;
    @Autowired private DeliverableShareRepository deliverableShareRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;
    @Autowired private AdminMfaService adminMfaService;
    @MockBean private EmailService emailService;

    private String adminToken;
    private String lastRefreshToken;

    @BeforeEach
    void cleanDb() {
        reset(emailService);
        deliverableShareRepository.deleteAll();
        campaignShareRepository.deleteAll();
        linkRepository.deleteAll();
        sharedReportRepository.deleteAll();
        campaignCreatorRepository.deleteAll();
        campaignRepository.deleteAll();
        reelRepository.deleteAll();
        creatorRepository.deleteAll();
        auditLogRepository.deleteAll();
        agencyRepository.deleteAll();
        brandRepository.deleteAll();
        userRepository.deleteAll();

        User admin = new User();
        admin.setName("System Admin");
        admin.setEmail("collabadmin@converge.test");
        admin.setPasswordHash(passwordEncoder.encode("AdminPass123!"));
        admin.setRole("SYSTEM_ADMIN");
        admin.setVerified(true);
        admin = userRepository.save(admin);
        adminToken = jwtService.generateToken(admin);
    }

    @Test
    void strictSinglePersonaLoginEnforcedAndSystemAdminBypasses() throws Exception {
        // Accounts with a requested workspace are activated only after email verification.
        String brandToken = signupAndGetToken("Brand Owner", "owner@brandsolo.test", "BRAND", "Brand Solo Labs");
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + brandToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$.role").value("BRAND_MANAGER"));
        String agencyToken = signupAndGetToken("Agency Lead", "lead@agencysolo.test", "AGENCY", "Prism Talent Studio");
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + agencyToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$.role").value("AGENCY_MANAGER"));

        // Brand trying to login on AGENCY tab -> 409 Conflict with registeredAccountType=BRAND
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "owner@brandsolo.test",
                                "password", "StrongPass123",
                                "accountType", "AGENCY"
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.registeredAccountType").value("BRAND"));

        // Agency trying to login on BRAND tab -> 409 Conflict with registeredAccountType=AGENCY
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "lead@agencysolo.test",
                                "password", "StrongPass123",
                                "accountType", "BRAND"
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.registeredAccountType").value("AGENCY"));

        // System Admin must enroll an authenticator before receiving any access token.
        MvcResult setupRequired = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "collabadmin@converge.test",
                                "password", "AdminPass123!",
                                "accountType", "AGENCY"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mfaSetupRequired").value(true))
                .andExpect(jsonPath("$.token").doesNotExist())
                .andReturn();
        JsonNode setup = objectMapper.readTree(setupRequired.getResponse().getContentAsString());
        String secret = setup.path("manualSecret").asText();
        String setupToken = setup.path("setupToken").asText();
        String code = adminMfaService.codeAt(secret, java.time.Instant.now().getEpochSecond() / 30);
        MvcResult setupComplete = mockMvc.perform(post("/api/auth/mfa/setup/confirm")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("setupToken", setupToken, "code", code))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("SYSTEM_ADMIN"))
                .andReturn();
        assertFalse(objectMapper.readTree(setupComplete.getResponse().getContentAsString()).path("token").asText().isBlank());

        MvcResult challenge = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "collabadmin@converge.test", "password", "AdminPass123!"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mfaRequired").value(true))
                .andExpect(jsonPath("$.token").doesNotExist())
                .andReturn();
        String challengeToken = objectMapper.readTree(challenge.getResponse().getContentAsString()).path("challengeToken").asText();
        code = adminMfaService.codeAt(secret, java.time.Instant.now().getEpochSecond() / 30);
        mockMvc.perform(post("/api/auth/mfa/login/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("challengeToken", challengeToken, "code", code))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("SYSTEM_ADMIN"));
    }

    @Test
    void refreshTokensRotateAndReplayRevokesTheSession() throws Exception {
        String firstAccess = signupAndGetToken("Rotate User", "rotate@brand.test", "BRAND", "Rotate Brand");
        String firstRefresh = lastRefreshToken;
        MvcResult rotated = mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", firstRefresh))))
                .andExpect(status().isOk()).andReturn();
        JsonNode session = objectMapper.readTree(rotated.getResponse().getContentAsString());
        String secondAccess = session.path("token").asText();
        String secondRefresh = session.path("refreshToken").asText();
        assertFalse(secondRefresh.isBlank());
        assertNotEquals(firstRefresh, secondRefresh);
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + secondAccess))
                .andExpect(status().isOk());

        // A used refresh token replay revokes the current token version and all outstanding refresh tokens.
        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", firstRefresh))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + secondAccess))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", secondRefresh))))
                .andExpect(status().isBadRequest());
        MvcResult login = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "rotate@brand.test", "password", "StrongPass123"))))
                .andExpect(status().isOk()).andReturn();
        String loginToken = objectMapper.readTree(login.getResponse().getContentAsString()).path("token").asText();
        mockMvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + loginToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + loginToken))
                .andExpect(status().isUnauthorized());
        assertFalse(firstAccess.isBlank());
    }

    @Test
    void passwordSignupRequiresVerifiedSingleUseEmailToken() throws Exception {
        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Verify User", "email", "verify@brand.test", "password", "StrongPass123"))))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.verificationRequired").value(true));
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "verify@brand.test", "password", "StrongPass123"))))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("token", "wrong-token"))))
                .andExpect(status().isBadRequest());
        ArgumentCaptor<String> token = ArgumentCaptor.forClass(String.class);
        verify(emailService).sendEmailVerification(eq("verify@brand.test"), anyString(), token.capture());
        mockMvc.perform(post("/api/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("token", token.getValue()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.verified").value(true));
        mockMvc.perform(post("/api/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("token", token.getValue()))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void standaloneAgencyOperatesCompletelySoloWithPublicReports() throws Exception {
        // Sign up standalone agency with ZERO brands in DB
        String agencyToken = signupAndGetToken(
                "Solo Agency Ops", "solo@talenthouse.test", "AGENCY", "Talent House Solo");

        // List standalone agency workspace
        MvcResult listRes = mockMvc.perform(get("/api/agencies")
                        .header("Authorization", "Bearer " + agencyToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].code", startsWith("AGY-")))
                .andReturn();
        String agencyId = objectMapper.readTree(listRes.getResponse().getContentAsString()).get(0).get("id").asText();

        // Create standalone agency campaign with externalClientName
        MvcResult campRes = mockMvc.perform(post("/api/agencies/" + agencyId + "/campaigns")
                        .header("Authorization", "Bearer " + agencyToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Summer Launch Q2",
                                "externalClientName", "Off-Platform Beverage Co",
                                "status", "ACTIVE",
                                "targetViewsGoal", 500000
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.externalClientName").value("Off-Platform Beverage Co"))
                .andReturn();
        String campId = objectMapper.readTree(campRes.getResponse().getContentAsString()).get("id").asText();

        // Add creator to standalone agency roster (brandId is null!)
        MvcResult creatorRes = mockMvc.perform(post("/api/agencies/" + agencyId + "/creators")
                        .header("Authorization", "Bearer " + agencyToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Aarav Creator",
                                "handle", "@aaravcreates",
                                "costQuoted", "20000"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ownerType").value("AGENCY"))
                .andReturn();
        String creatorId = objectMapper.readTree(creatorRes.getResponse().getContentAsString()).get("id").asText();

        // Add Reel deliverable linked to standalone agency campaign
        mockMvc.perform(post("/api/creators/" + creatorId + "/deliverables")
                        .header("Authorization", "Bearer " + agencyToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Hero Launch Reel",
                                "reelUrl", "https://www.instagram.com/reel/C8SoloReel123/",
                                "campaignId", campId,
                                "costQuoted", "20000"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ownerType").value("AGENCY"));

        // Generate public share report directly from standalone agency
        MvcResult repRes = mockMvc.perform(post("/api/agencies/" + agencyId + "/share-reports")
                        .header("Authorization", "Bearer " + agencyToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Talent House Live Recap",
                                "campaignId", campId,
                                "includeSpend", false
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String shareToken = objectMapper.readTree(repRes.getResponse().getContentAsString()).get("shareToken").asText();

        // Verify unauthenticated public report renders standalone agency metrics cleanly with spend hidden
        mockMvc.perform(get("/api/public/reports/" + shareToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.brand.name").value("Talent House Solo"))
                .andExpect(jsonPath("$.brand.workspaceType").value("AGENCY"))
                .andExpect(jsonPath("$.creators", hasSize(1)))
                .andExpect(jsonPath("$.creators[0].costQuoted").value(nullValue()))
                .andExpect(jsonPath("$.deliverables", hasSize(1)));
    }

    @Test
    void fullCollaborationLifecycle_Handshake_DeliverableShare_SpendPrivacy_CampaignShare_And_DisconnectRevocation() throws Exception {
        // 1. Create standalone Brand & standalone Agency
        String brandToken = signupAndGetToken("Maya Brand", "maya@lumina.test", "BRAND", "Lumina Beauty");
        String agencyToken = signupAndGetToken("Rohan Agency", "rohan@orbit.test", "AGENCY", "Orbit Talent");

        JsonNode brandObj = objectMapper.readTree(
                mockMvc.perform(get("/api/brands").header("Authorization", "Bearer " + brandToken))
                        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()
        ).get(0);
        String brandId = brandObj.get("id").asText();
        String brandCode = brandObj.get("code").asText();

        JsonNode agencyObj = objectMapper.readTree(
                mockMvc.perform(get("/api/agencies").header("Authorization", "Bearer " + agencyToken))
                        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()
        ).get(0);
        String agencyId = agencyObj.get("id").asText();

        // Brand creates a direct creator (must remain strictly hidden from Agency!) and a Brand campaign
        mockMvc.perform(post("/api/brands/" + brandId + "/creators")
                        .header("Authorization", "Bearer " + brandToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Direct Brand Talent",
                                "handle", "@directbrandcreator"
                        ))))
                .andExpect(status().isOk());

        String brandCampId = objectMapper.readTree(
                mockMvc.perform(post("/api/brands/" + brandId + "/campaigns")
                                .header("Authorization", "Bearer " + brandToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "name", "Diwali Mega Drop",
                                        "status", "ACTIVE",
                                        "budgetAmount", 500000
                                ))))
                        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()
        ).get("campaign").get("id").asText();

        // Agency creates its own creator + Reel with internal cost 20000 + Agency standalone campaign
        String agCreatorId = objectMapper.readTree(
                mockMvc.perform(post("/api/agencies/" + agencyId + "/creators")
                                .header("Authorization", "Bearer " + agencyToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "name", "Neha Orbit",
                                        "handle", "@nehaorbit",
                                        "costQuoted", "20000"
                                ))))
                        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()
        ).get("id").asText();

        String agReelId = objectMapper.readTree(
                mockMvc.perform(post("/api/creators/" + agCreatorId + "/deliverables")
                                .header("Authorization", "Bearer " + agencyToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "title", "Orbit Skincare Review",
                                        "reelUrl", "https://www.instagram.com/reel/C8OrbitShare1/",
                                        "costQuoted", "20000"
                                ))))
                        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()
        ).get("id").asText();

        String agCampId = objectMapper.readTree(
                mockMvc.perform(post("/api/agencies/" + agencyId + "/campaigns")
                                .header("Authorization", "Bearer " + agencyToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "name", "Orbit Creator Showcase",
                                        "status", "ACTIVE"
                                ))))
                        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()
        ).get("id").asText();

        // 2. Two-Way Handshake: Agency invites Brand using BRD-XXXXX code
        String linkId = objectMapper.readTree(
                mockMvc.perform(post("/api/collaborations/links/invite")
                                .header("Authorization", "Bearer " + agencyToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "workspaceType", "AGENCY",
                                        "workspaceId", agencyId,
                                        "partnerIdentifier", brandCode
                                ))))
                        .andExpect(status().isOk())
                        .andExpect(jsonPath("$.status").value("PENDING"))
                        .andReturn().getResponse().getContentAsString()
        ).get("id").asText();

        // Agency cannot accept its own invite (only Brand recipient can!)
        mockMvc.perform(post("/api/collaborations/links/" + linkId + "/accept")
                        .header("Authorization", "Bearer " + agencyToken))
                .andExpect(status().isForbidden());

        // Brand accepts invite
        mockMvc.perform(post("/api/collaborations/links/" + linkId + "/accept")
                        .header("Authorization", "Bearer " + brandToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACCEPTED"));

        // 3. Direct Live Deliverable Share with Spend HIDDEN (includeSpend=false)
        String shareId = objectMapper.readTree(
                mockMvc.perform(post("/api/collaborations/shares")
                                .header("Authorization", "Bearer " + agencyToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "sourceOwnerType", "AGENCY",
                                        "sourceOwnerId", agencyId,
                                        "targetId", brandId,
                                        "shareScope", "DELIVERABLE",
                                        "creatorId", agCreatorId,
                                        "deliverableIds", List.of(agReelId),
                                        "includeSpend", false
                                ))))
                        .andExpect(status().isOk())
                        .andReturn().getResponse().getContentAsString()
        ).get(0).get("id").asText();

        // Brand sees live shared deliverable in overview, with costQuoted strictly STRIPPED (null)!
        mockMvc.perform(get("/api/brands/" + brandId)
                        .header("Authorization", "Bearer " + brandToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.deliverables[?(@.id=='" + agReelId + "')].title", contains("Orbit Skincare Review")))
                .andExpect(jsonPath("$.deliverables[?(@.id=='" + agReelId + "')].costQuoted", contains(nullValue())))
                .andExpect(jsonPath("$.sharedDeliverableMeta['" + agReelId + "'].readOnly").value(true));

        // Brand cannot mutate or delete the Agency's standalone creator!
        mockMvc.perform(delete("/api/creators/" + agCreatorId)
                        .header("Authorization", "Bearer " + brandToken))
                .andExpect(status().isForbidden());

        // Brand tags the shared deliverable into its own campaign WITHOUT mutating Agency's Reel!
        mockMvc.perform(patch("/api/collaborations/shares/" + shareId)
                        .header("Authorization", "Bearer " + brandToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("targetCampaignId", brandCampId))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.targetCampaignId").value(brandCampId));

        ReelDeliverable agencyOriginalReel = reelRepository.findById(UUID.fromString(agReelId)).orElseThrow();
        assertNull(agencyOriginalReel.getCampaignId(), "Recipient campaign tag must NOT mutate agency's master deliverable!");

        // Agency switches share to includeSpend=true with custom quotedCost=35000 (margin protected!)
        mockMvc.perform(patch("/api/collaborations/shares/" + shareId)
                        .header("Authorization", "Bearer " + agencyToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("includeSpend", true, "quotedCost", 35000))))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/brands/" + brandId)
                        .header("Authorization", "Bearer " + brandToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.deliverables[?(@.id=='" + agReelId + "')].costQuoted", contains(35000.0)));

        // 4. Bidirectional Shared Campaigns + Strict Tenant Isolation
        mockMvc.perform(post("/api/collaborations/campaigns/" + brandCampId + "/share")
                        .header("Authorization", "Bearer " + brandToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "partnerId", agencyId,
                                "includeSpend", false
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.canContribute").value(true));

        // Agency opens Brand-shared campaign detail: MUST NOT see Brand's direct creator @directbrandcreator!
        mockMvc.perform(get("/api/collaborations/campaigns/" + brandCampId + "/detail")
                        .header("Authorization", "Bearer " + agencyToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.canContribute").value(true))
                .andExpect(jsonPath("$.sharedWithMe").value(true))
                .andExpect(jsonPath("$.availableCreators[*].handle", not(hasItem("@directbrandcreator"))));

        // Agency shares its own campaign with Brand (read-only live view)
        mockMvc.perform(post("/api/collaborations/campaigns/" + agCampId + "/share")
                        .header("Authorization", "Bearer " + agencyToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "partnerId", brandId,
                                "includeSpend", false
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.canContribute").value(false));

        mockMvc.perform(get("/api/collaborations/campaigns/" + agCampId + "/detail")
                        .header("Authorization", "Bearer " + brandToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sharedWithMe").value(true))
                .andExpect(jsonPath("$.canManage").value(false));

        // 5. Disconnect revokes ALL active campaign & deliverable shares atomically while preserving owned data
        mockMvc.perform(post("/api/collaborations/links/" + linkId + "/disconnect")
                        .header("Authorization", "Bearer " + brandToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.disconnected").value(true))
                .andExpect(jsonPath("$.revokedCampaignShares").value(2))
                .andExpect(jsonPath("$.revokedDeliverableShares").value(1));

        // Brand no longer sees shared agency deliverable
        mockMvc.perform(get("/api/brands/" + brandId)
                        .header("Authorization", "Bearer " + brandToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.deliverables[?(@.id=='" + agReelId + "')]", hasSize(0)));

        // Agency STILL owns its creator, deliverable, and campaign 100% intact!
        mockMvc.perform(get("/api/agencies/" + agencyId)
                        .header("Authorization", "Bearer " + agencyToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.creators", hasSize(1)))
                .andExpect(jsonPath("$.deliverables", hasSize(1)))
                .andExpect(jsonPath("$.campaigns", hasSize(1)));

        // Admin can list both Brands and standalone Agencies independently
        mockMvc.perform(get("/api/agencies").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));
    }

    private String signupAndGetToken(String name, String email, String accountType, String workspaceName) throws Exception {
        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", name,
                                "email", email,
                                "password", "StrongPass123",
                                "accountType", accountType,
                                "workspaceName", workspaceName
                        ))))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.verificationRequired").value(true));
        ArgumentCaptor<String> token = ArgumentCaptor.forClass(String.class);
        verify(emailService).sendEmailVerification(eq(email), anyString(), token.capture());
        MvcResult verified = mockMvc.perform(post("/api/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("token", token.getValue()))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode auth = objectMapper.readTree(verified.getResponse().getContentAsString());
        lastRefreshToken = auth.path("refreshToken").asText();
        return auth.path("token").asText();
    }
}
