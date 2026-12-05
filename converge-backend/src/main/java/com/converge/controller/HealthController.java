package com.converge.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.sql.DataSource;
import java.sql.Connection;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
public class HealthController {

    private final DataSource dataSource;

    public HealthController(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @GetMapping("/")
    public Map<String, Object> root() {
        return Map.of(
                "service", "Converge API",
                "status", "UP",
                "health", "/api/health"
        );
    }

    @GetMapping("/api/health")
    public Map<String, Object> health() {
        boolean dbConnected = false;
        try (Connection conn = dataSource.getConnection()) {
            dbConnected = conn.isValid(3);
        } catch (Exception ignored) {
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("status", dbConnected ? "UP" : "DEGRADED");
        out.put("timestamp", Instant.now().toString());
        return out;
    }

    @GetMapping("/api/health/live")
    public Map<String, Object> liveness() {
        return Map.of("status", "UP", "timestamp", Instant.now().toString());
    }

    @GetMapping("/api/health/ready")
    public org.springframework.http.ResponseEntity<Map<String, Object>> readiness() {
        try (Connection conn = dataSource.getConnection()) {
            boolean connected = conn.isValid(3);
            Map<String, Object> body = Map.of("status", connected ? "UP" : "DOWN");
            return org.springframework.http.ResponseEntity.status(connected ? 200 : 503).body(body);
        } catch (Exception ex) {
            return org.springframework.http.ResponseEntity.status(503).body(Map.of("status", "DOWN"));
        }
    }
}
