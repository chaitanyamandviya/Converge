package com.converge.v2.controller;

import com.converge.v2.entity.*;
import com.converge.v2.service.V2WorkspaceService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v2")
public class V2WorkspaceController {

    private final V2WorkspaceService service;

    public V2WorkspaceController(V2WorkspaceService service) {
        this.service = service;
    }

    @GetMapping("/me")
    public Map<String, Object> bootstrap(Authentication auth) {
        return service.getBootstrap(auth);
    }

    @PostMapping("/workspaces")
    public Map<String, Object> createWorkspace(@RequestBody Map<String, Object> payload, Authentication auth) {
        return service.createWorkspace(payload, auth);
    }

    @GetMapping("/workspaces/{workspaceId}/overview")
    public Map<String, Object> overview(@PathVariable UUID workspaceId, Authentication auth) {
        return service.getOverview(workspaceId, auth);
    }

    @PatchMapping("/workspaces/{workspaceId}")
    public V2Workspace updateWorkspace(
            @PathVariable UUID workspaceId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return service.updateWorkspace(workspaceId, payload, auth);
    }

    @GetMapping("/workspaces/{workspaceId}/categories/{categoryId}")
    public Map<String, Object> categoryDetail(
            @PathVariable UUID workspaceId,
            @PathVariable UUID categoryId,
            Authentication auth) {
        return service.getCategoryDetail(workspaceId, categoryId, auth);
    }

    // --- Categories & Manager Assignment (ORG_MANAGER writes) ---

    @PostMapping("/workspaces/{workspaceId}/categories")
    public V2Category createCategory(
            @PathVariable UUID workspaceId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return service.createCategory(workspaceId, payload, auth);
    }

    @PatchMapping("/workspaces/{workspaceId}/categories/{categoryId}")
    public V2Category updateCategory(
            @PathVariable UUID workspaceId,
            @PathVariable UUID categoryId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return service.updateCategory(workspaceId, categoryId, payload, auth);
    }

    @DeleteMapping("/workspaces/{workspaceId}/categories/{categoryId}")
    public Map<String, Object> deleteCategory(
            @PathVariable UUID workspaceId,
            @PathVariable UUID categoryId,
            Authentication auth) {
        service.deleteCategory(workspaceId, categoryId, auth);
        return Map.of("deleted", true);
    }

    @PostMapping("/workspaces/{workspaceId}/categories/{categoryId}/managers/invite")
    public V2CollaborationRequest inviteCategoryManager(
            @PathVariable UUID workspaceId,
            @PathVariable UUID categoryId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return service.inviteCategoryManager(workspaceId, categoryId, payload, auth);
    }

    @DeleteMapping("/workspaces/{workspaceId}/categories/{categoryId}/managers/{memberId}")
    public Map<String, Object> removeCategoryManager(
            @PathVariable UUID workspaceId,
            @PathVariable UUID categoryId,
            @PathVariable UUID memberId,
            Authentication auth) {
        service.removeCategoryManager(workspaceId, categoryId, memberId, auth);
        return Map.of("removed", true);
    }

    // --- Campaigns (ORG_MANAGER creates; CATEGORY_MANAGER executes in assigned categories) ---

    @PostMapping("/workspaces/{workspaceId}/campaigns")
    public Map<String, Object> createCampaign(
            @PathVariable UUID workspaceId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return service.createCampaign(workspaceId, payload, auth);
    }

    @GetMapping("/workspaces/{workspaceId}/campaigns/{campaignId}")
    public Map<String, Object> campaignDetail(
            @PathVariable UUID workspaceId,
            @PathVariable UUID campaignId,
            Authentication auth) {
        return service.getCampaignDetail(workspaceId, campaignId, auth);
    }

    // --- Creators & Deliverables (Inside or Outside Campaigns) ---

    @PostMapping("/workspaces/{workspaceId}/creators")
    public Map<String, Object> createCreator(
            @PathVariable UUID workspaceId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return service.createCreator(workspaceId, payload, auth);
    }

    @PutMapping("/workspaces/{workspaceId}/creators/{creatorId}")
    public Map<String, Object> updateCreator(
            @PathVariable UUID workspaceId,
            @PathVariable UUID creatorId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return service.updateCreator(workspaceId, creatorId, payload, auth);
    }

    @DeleteMapping("/workspaces/{workspaceId}/creators/{creatorId}")
    public Map<String, Object> deleteCreator(
            @PathVariable UUID workspaceId,
            @PathVariable UUID creatorId,
            Authentication auth) {
        service.deleteCreator(workspaceId, creatorId, auth);
        return Map.of("deleted", true);
    }

    @GetMapping("/workspaces/{workspaceId}/creators/{creatorId}")
    public Map<String, Object> creatorDetail(
            @PathVariable UUID workspaceId,
            @PathVariable UUID creatorId,
            Authentication auth) {
        return service.getCreatorDetail(workspaceId, creatorId, auth);
    }

    @GetMapping("/workspaces/{workspaceId}/creators/{creatorId}/posts")
    public List<Map<String, Object>> creatorPosts(
            @PathVariable UUID workspaceId,
            @PathVariable UUID creatorId,
            @RequestParam String platform,
            @RequestParam(defaultValue = "100") int limit,
            Authentication auth) {
        return service.getCreatorPosts(workspaceId, creatorId, platform, limit, auth);
    }

    @PostMapping("/workspaces/{workspaceId}/instagram/reels/preview")
    public List<Map<String, Object>> previewInstagramReels(
            @PathVariable UUID workspaceId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return service.previewInstagramReels(workspaceId, payload, auth);
    }

    @PostMapping("/workspaces/{workspaceId}/instagram/reels/import")
    public Map<String, Object> importInstagramReels(
            @PathVariable UUID workspaceId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return service.importInstagramReels(workspaceId, payload, auth);
    }

    @PostMapping("/workspaces/{workspaceId}/creators/{creatorId}/accounts")
    public V2CreatorSocialAccount addSocialAccount(
            @PathVariable UUID workspaceId,
            @PathVariable UUID creatorId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return service.addSocialAccount(workspaceId, creatorId, payload, auth);
    }

    @PostMapping("/workspaces/{workspaceId}/deliverables")
    public Map<String, Object> addDeliverable(
            @PathVariable UUID workspaceId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return service.addDeliverable(workspaceId, payload, auth);
    }

    @PostMapping("/workspaces/{workspaceId}/deliverables/bulk")
    public List<Map<String, Object>> addDeliverables(
            @PathVariable UUID workspaceId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return service.addDeliverables(workspaceId, payload, auth);
    }

    @GetMapping("/workspaces/{workspaceId}/deliverables/{deliverableId}")
    public Map<String, Object> deliverableDetail(
            @PathVariable UUID workspaceId,
            @PathVariable UUID deliverableId,
            Authentication auth) {
        return service.getDeliverableDetail(workspaceId, deliverableId, auth);
    }

    @DeleteMapping("/workspaces/{workspaceId}/deliverables/{deliverableId}")
    public Map<String, Object> deleteDeliverable(
            @PathVariable UUID workspaceId,
            @PathVariable UUID deliverableId,
            Authentication auth) {
        service.deleteDeliverable(workspaceId, deliverableId, auth);
        return Map.of("deleted", true);
    }

    @PostMapping("/workspaces/{workspaceId}/deliverables/{deliverableId}/sync")
    public Map<String, Object> syncDeliverable(
            @PathVariable UUID workspaceId,
            @PathVariable UUID deliverableId,
            Authentication auth) {
        return service.triggerDeliverableSync(workspaceId, deliverableId, auth);
    }

    @PutMapping("/workspaces/{workspaceId}/deliverables/{deliverableId}/financials")
    public V2DeliverableFinancial upsertFinancials(
            @PathVariable UUID workspaceId,
            @PathVariable UUID deliverableId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return service.upsertFinancials(workspaceId, deliverableId, payload, auth);
    }

    // --- Universal Follow-Request Collaborations (Email-based) ---

    @PostMapping("/workspaces/{workspaceId}/collaborations")
    public V2CollaborationRequest sendCollaboration(
            @PathVariable UUID workspaceId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return service.sendCollaborationRequest(workspaceId, payload, auth);
    }

    @GetMapping("/requests")
    public Map<String, Object> listRequests(Authentication auth) {
        return service.listRequests(auth);
    }

    @PostMapping("/requests/{requestId}/respond")
    public V2CollaborationRequest respondToRequest(
            @PathVariable UUID requestId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return service.respondToRequest(requestId, payload, auth);
    }

    @DeleteMapping("/requests/{requestId}")
    public Map<String, Object> cancelOrRevoke(@PathVariable UUID requestId, Authentication auth) {
        service.cancelOrRevokeRequest(requestId, auth);
        return Map.of("updated", true);
    }

    // --- Reports & Downloads ---

    @GetMapping("/workspaces/{workspaceId}/reports")
    public List<V2SharedReport> listReports(@PathVariable UUID workspaceId, Authentication auth) {
        return service.listSharedReports(workspaceId, auth);
    }

    @PostMapping("/workspaces/{workspaceId}/reports")
    public V2SharedReport createReport(
            @PathVariable UUID workspaceId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return service.createSharedReport(workspaceId, payload, auth);
    }

    @GetMapping("/workspaces/{workspaceId}/exports/csv")
    public ResponseEntity<String> exportCsv(
            @PathVariable UUID workspaceId,
            @RequestParam(required = false) UUID campaignId,
            Authentication auth) {
        String csv = service.exportCsv(workspaceId, campaignId, auth);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"converge-report.csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(csv);
    }

    @GetMapping("/workspaces/{workspaceId}/reports/{reportId}/export.csv")
    public ResponseEntity<String> exportSharedReportCsv(
            @PathVariable UUID workspaceId,
            @PathVariable UUID reportId,
            Authentication auth) {
        String csv = service.exportSharedReportCsv(workspaceId, reportId, auth);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"converge-report.csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(csv);
    }
}
