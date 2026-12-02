package com.converge.v2.controller;

import com.converge.v2.service.V2WorkspaceService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v2/public/reports")
public class V2PublicReportController {

    private final V2WorkspaceService service;

    public V2PublicReportController(V2WorkspaceService service) {
        this.service = service;
    }

    @GetMapping("/{token}")
    public Map<String, Object> getPublicReport(@PathVariable String token) {
        return service.getPublicReport(token);
    }
}
