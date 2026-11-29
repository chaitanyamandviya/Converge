package com.converge.controller;

import com.converge.service.CollaborationService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/collaborations")
public class CollaborationController {

    private final CollaborationService collaborationService;

    public CollaborationController(CollaborationService collaborationService) {
        this.collaborationService = collaborationService;
    }

    // ---- Two-Way Brand <-> Agency Partner Links ----

    @GetMapping("/links")
    public Map<String, Object> listLinks(
            @RequestParam String workspaceType,
            @RequestParam UUID workspaceId,
            Authentication auth) {
        return collaborationService.listLinks(workspaceType, workspaceId, auth);
    }

    @PostMapping("/links/invite")
    public Map<String, Object> invitePartner(@RequestBody Map<String, String> payload, Authentication auth) {
        return collaborationService.invitePartner(payload, auth);
    }

    @PostMapping("/links/{linkId}/accept")
    public Map<String, Object> acceptLink(@PathVariable UUID linkId, Authentication auth) {
        return collaborationService.acceptLink(linkId, auth);
    }

    @PostMapping("/links/{linkId}/decline")
    public Map<String, Object> declineLink(@PathVariable UUID linkId, Authentication auth) {
        return collaborationService.declineLink(linkId, auth);
    }

    @PostMapping("/links/{linkId}/disconnect")
    public Map<String, Object> disconnectLink(@PathVariable UUID linkId, Authentication auth) {
        return collaborationService.disconnectLink(linkId, auth);
    }

    // ---- Bidirectional Shared Campaigns ----

    @GetMapping("/campaigns/{campaignId}/detail")
    public Map<String, Object> campaignDetail(@PathVariable UUID campaignId, Authentication auth) {
        return collaborationService.getUnifiedCampaignDetail(campaignId, auth);
    }

    @GetMapping("/campaigns/{campaignId}/shares")
    public List<Map<String, Object>> listCampaignShares(@PathVariable UUID campaignId, Authentication auth) {
        return collaborationService.listCampaignShares(campaignId, auth);
    }

    @PostMapping("/campaigns/{campaignId}/share")
    public Map<String, Object> shareCampaign(
            @PathVariable UUID campaignId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return collaborationService.shareCampaign(campaignId, payload, auth);
    }

    @DeleteMapping("/campaigns/{campaignId}/shares/{shareId}")
    public Map<String, Object> revokeCampaignShare(
            @PathVariable UUID campaignId,
            @PathVariable UUID shareId,
            Authentication auth) {
        collaborationService.revokeCampaignShare(campaignId, shareId, auth);
        return Map.of("revoked", true);
    }

    @PostMapping("/campaigns/{campaignId}/contribute")
    public Map<String, Object> contributeToCampaign(
            @PathVariable UUID campaignId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return collaborationService.contributeToSharedCampaign(campaignId, payload, auth);
    }

    // ---- Direct Live Deliverable & Creator Shares ----

    @GetMapping("/shares")
    public Map<String, Object> listShares(
            @RequestParam String workspaceType,
            @RequestParam UUID workspaceId,
            Authentication auth) {
        return collaborationService.listDeliverableShares(workspaceType, workspaceId, auth);
    }

    @PostMapping("/shares")
    public List<Map<String, Object>> createShares(@RequestBody Map<String, Object> payload, Authentication auth) {
        return collaborationService.createDeliverableShares(payload, auth);
    }

    @PatchMapping("/shares/{shareId}")
    public Map<String, Object> updateShare(
            @PathVariable UUID shareId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return collaborationService.updateDeliverableShare(shareId, payload, auth);
    }

    @DeleteMapping("/shares/{shareId}")
    public Map<String, Object> revokeShare(@PathVariable UUID shareId, Authentication auth) {
        collaborationService.revokeDeliverableShare(shareId, auth);
        return Map.of("revoked", true);
    }
}
