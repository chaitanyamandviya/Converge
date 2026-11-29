package com.converge.controller;

import com.converge.entity.Agency;
import com.converge.entity.CampaignCreator;
import com.converge.entity.Creator;
import com.converge.entity.SharedReport;
import com.converge.service.AgencyService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/agencies")
public class AgencyController {

    private final AgencyService agencyService;

    public AgencyController(AgencyService agencyService) {
        this.agencyService = agencyService;
    }

    @GetMapping
    public List<Agency> list(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String search,
            Authentication auth) {
        return agencyService.listAgenciesForCaller(status, search, auth);
    }

    @PostMapping
    public Agency create(@RequestBody Map<String, String> payload, Authentication auth) {
        return agencyService.provisionAgency(payload, auth);
    }

    @GetMapping("/{id}")
    public Map<String, Object> overview(@PathVariable UUID id, Authentication auth) {
        return agencyService.getAgencyOverview(id, auth);
    }

    @PatchMapping("/{id}")
    public Agency update(@PathVariable UUID id, @RequestBody Map<String, String> payload, Authentication auth) {
        return agencyService.updateAgency(id, payload, auth);
    }

    @PatchMapping("/{id}/settings")
    public Agency updateSettings(@PathVariable UUID id, @RequestBody Map<String, Object> payload, Authentication auth) {
        return agencyService.updateAgencySettings(id, payload, auth);
    }

    @DeleteMapping("/{id}")
    public Map<String, Object> delete(@PathVariable UUID id, Authentication auth) {
        agencyService.deleteAgencyWorkspace(id, auth);
        return Map.of("deleted", true);
    }

    @PostMapping("/{id}/creators")
    public Creator addCreator(@PathVariable UUID id, @RequestBody Map<String, String> payload, Authentication auth) {
        return agencyService.addAgencyCreator(id, payload, auth);
    }

    @PostMapping("/{id}/sync")
    public Map<String, Object> sync(@PathVariable UUID id, Authentication auth) {
        return agencyService.syncAgencyDeliverables(id, auth);
    }

    @PostMapping("/{id}/deliverables/bulk")
    public Map<String, Object> bulkImport(@PathVariable UUID id, @RequestBody Map<String, Object> payload, Authentication auth) {
        return agencyService.bulkImportAgencyDeliverables(id, payload, auth);
    }

    @GetMapping("/{id}/campaigns")
    public List<Map<String, Object>> listCampaigns(@PathVariable UUID id, Authentication auth) {
        return agencyService.listAgencyCampaigns(id, auth);
    }

    @PostMapping("/{id}/campaigns")
    public Map<String, Object> createCampaign(@PathVariable UUID id, @RequestBody Map<String, Object> payload, Authentication auth) {
        return agencyService.createAgencyCampaign(id, payload, auth);
    }

    @PutMapping("/{id}/campaigns/{campaignId}")
    public Map<String, Object> updateCampaign(
            @PathVariable UUID id,
            @PathVariable UUID campaignId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return agencyService.updateAgencyCampaign(id, campaignId, payload, auth);
    }

    @DeleteMapping("/{id}/campaigns/{campaignId}")
    public Map<String, Object> deleteCampaign(@PathVariable UUID id, @PathVariable UUID campaignId, Authentication auth) {
        agencyService.deleteAgencyCampaign(id, campaignId, auth);
        return Map.of("deleted", true);
    }

    @PostMapping("/{id}/campaigns/{campaignId}/creators")
    public CampaignCreator assignCreator(
            @PathVariable UUID id,
            @PathVariable UUID campaignId,
            @RequestBody Map<String, Object> payload,
            Authentication auth) {
        return agencyService.assignCreatorToAgencyCampaign(id, campaignId, payload, auth);
    }

    @DeleteMapping("/{id}/campaigns/{campaignId}/creators/{creatorId}")
    public Map<String, Object> removeCreator(
            @PathVariable UUID id,
            @PathVariable UUID campaignId,
            @PathVariable UUID creatorId,
            Authentication auth) {
        agencyService.removeCreatorFromAgencyCampaign(id, campaignId, creatorId, auth);
        return Map.of("removed", true);
    }

    @GetMapping("/{id}/share-reports")
    public List<SharedReport> listSharedReports(@PathVariable UUID id, Authentication auth) {
        return agencyService.listAgencySharedReports(id, auth);
    }

    @PostMapping("/{id}/share-reports")
    public SharedReport createSharedReport(
            @PathVariable UUID id,
            @RequestBody(required = false) Map<String, Object> payload,
            Authentication auth) {
        return agencyService.createAgencySharedReport(id, payload, auth);
    }

    @DeleteMapping("/{id}/share-reports/{reportId}")
    public Map<String, Object> revokeSharedReport(@PathVariable UUID id, @PathVariable UUID reportId, Authentication auth) {
        agencyService.revokeAgencySharedReport(id, reportId, auth);
        return Map.of("revoked", true);
    }

    @GetMapping("/{id}/audit-logs")
    public Map<String, Object> auditLogs(
            @PathVariable UUID id,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            Authentication auth) {
        return agencyService.listAgencyAuditLogs(id, category, search, page, size, auth);
    }

    @GetMapping("/{id}/export")
    public ResponseEntity<String> exportCsv(
            @PathVariable UUID id,
            @RequestParam(required = false) String campaign,
            Authentication auth) {
        String csv = agencyService.exportAgencyCsv(id, auth, campaign);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=converge-agency-report.csv")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(csv);
    }
}
