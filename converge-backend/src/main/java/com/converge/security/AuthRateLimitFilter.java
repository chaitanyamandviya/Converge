package com.converge.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.net.InetAddress;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/** Limits authentication, bulk provider work, and public share traffic. */
public class AuthRateLimitFilter extends OncePerRequestFilter {
    private static final Set<String> AUTH_PATHS = Set.of(
            "/api/auth/login", "/api/auth/signup", "/api/auth/google", "/api/auth/forgot-password",
            "/api/auth/verify-email", "/api/auth/reset-password", "/api/auth/refresh"
    );
    private static final int MAX_AUTH_BODY_FOR_IDENTIFIER = 16 * 1024;

    private final SharedRateLimitService limiter;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final List<TrustedCidr> trustedProxies;

    public AuthRateLimitFilter() { this(null, ""); }
    public AuthRateLimitFilter(int ignoredMaxAttempts, long ignoredWindowMs) { this(null, ""); }
    public AuthRateLimitFilter(SharedRateLimitService limiter) { this(limiter, ""); }
    public AuthRateLimitFilter(SharedRateLimitService limiter, String trustedProxyCidrs) {
        this.limiter = limiter;
        this.trustedProxies = parseTrustedCidrs(trustedProxyCidrs);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String uri = request.getRequestURI();
        String bucket = classify(request.getMethod(), uri);
        if (bucket == null) {
            chain.doFilter(request, response);
            return;
        }
        HttpServletRequest effectiveRequest = request;
        String accountKey = null;
        if (bucket.startsWith("auth|") && "POST".equalsIgnoreCase(request.getMethod())
                && request.getContentType() != null && request.getContentType().toLowerCase().contains("application/json")
                && request.getContentLengthLong() >= 0 && request.getContentLengthLong() <= MAX_AUTH_BODY_FOR_IDENTIFIER) {
            byte[] body = request.getInputStream().readAllBytes();
            effectiveRequest = new CachedBodyRequest(request, body);
            accountKey = extractAccountKey(body);
        }

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String actor = auth != null && auth.isAuthenticated() ? auth.getName() : "anonymous";
        String remote = resolveClientIp(request);
        String ip = remote == null ? "unknown" : remote;
        String key = ip + "|" + actor + "|" + bucket;
        int limit = bucket.startsWith("auth|") ? 20 : bucket.startsWith("share|") ? 60 : 8;
        long window = 60_000L;
        boolean allowed;
        try {
            if (limiter == null) {
                allowed = true;
            } else {
                boolean ipAllowed = limiter.allow(key, limit, window);
                boolean accountAllowed = accountKey == null || !bucket.startsWith("auth|")
                        || limiter.allow("account|" + accountKey + "|" + bucket, limit, window);
                allowed = ipAllowed && accountAllowed;
            }
        } catch (RuntimeException unavailable) {
            response.setStatus(HttpServletResponse.SC_SERVICE_UNAVAILABLE);
            response.setHeader("Retry-After", "30");
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.getWriter().write("{\"error\":\"Request protection is temporarily unavailable. Please retry shortly.\"}");
            return;
        }
        if (!allowed) {
            response.setStatus(429);
            response.setHeader("Retry-After", "60");
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.getWriter().write("{\"error\":\"Too many requests. Please try again shortly.\"}");
            return;
        }
        chain.doFilter(effectiveRequest, response);
    }

    private String extractAccountKey(byte[] body) {
        try {
            JsonNode root = objectMapper.readTree(body);
            JsonNode emailNode = root != null ? root.get("email") : null;
            if (emailNode == null || !emailNode.isTextual()) return null;
            String email = emailNode.asText().trim().toLowerCase(java.util.Locale.ROOT);
            if (email.isBlank() || email.length() > 254) return null;
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(email.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ignored) {
            return null;
        }
    }

    private String resolveClientIp(HttpServletRequest request) {
        String remote = request.getRemoteAddr();
        if (trustedProxies.isEmpty() || !isTrusted(remote)) return remote;
        String forwardedFor = request.getHeader("X-Forwarded-For");
        if (forwardedFor == null || forwardedFor.isBlank() || forwardedFor.length() > 2048) return remote;
        String[] forwarded = forwardedFor.split(",");
        if (forwarded.length > 16) return remote;
        List<String> chain = new ArrayList<>(forwarded.length + 1);
        for (String value : forwarded) {
            String address = value.trim();
            if (!isIpLiteral(address)) return remote;
            chain.add(address);
        }
        chain.add(remote);
        int index = chain.size() - 1;
        while (index > 0 && isTrusted(chain.get(index))) index--;
        return chain.get(index);
    }

    private boolean isTrusted(String address) {
        if (!isIpLiteral(address)) return false;
        try {
            byte[] candidate = InetAddress.getByName(address).getAddress();
            return trustedProxies.stream().anyMatch(cidr -> cidr.contains(candidate));
        } catch (Exception ignored) {
            return false;
        }
    }

    private static boolean isIpLiteral(String address) {
        return address != null && address.length() <= 45 && address.matches("[0-9a-fA-F:.]+")
                && (address.contains(".") || address.contains(":"));
    }

    private static List<TrustedCidr> parseTrustedCidrs(String configured) {
        List<TrustedCidr> result = new ArrayList<>();
        if (configured == null || configured.isBlank()) return List.of();
        for (String raw : configured.split(",")) {
            String value = raw.trim();
            if (value.isEmpty()) continue;
            try {
                String[] parts = value.split("/", 2);
                if (!isIpLiteral(parts[0])) throw new IllegalArgumentException();
                byte[] address = InetAddress.getByName(parts[0]).getAddress();
                int prefix = parts.length == 2 ? Integer.parseInt(parts[1]) : address.length * 8;
                if (prefix < 0 || prefix > address.length * 8) throw new IllegalArgumentException();
                result.add(new TrustedCidr(address, prefix));
            } catch (Exception ex) {
                throw new IllegalArgumentException("TRUSTED_PROXY_CIDRS contains an invalid CIDR entry.");
            }
        }
        return List.copyOf(result);
    }

    private record TrustedCidr(byte[] network, int prefixLength) {
        private boolean contains(byte[] candidate) {
            if (candidate.length != network.length) return false;
            int wholeBytes = prefixLength / 8;
            int remainingBits = prefixLength % 8;
            for (int i = 0; i < wholeBytes; i++) if (candidate[i] != network[i]) return false;
            if (remainingBits == 0) return true;
            int mask = 0xff << (8 - remainingBits);
            return (candidate[wholeBytes] & mask) == (network[wholeBytes] & mask);
        }
    }

    private static final class CachedBodyRequest extends HttpServletRequestWrapper {
        private final byte[] body;

        private CachedBodyRequest(HttpServletRequest request, byte[] body) {
            super(request);
            this.body = body;
        }

        @Override
        public ServletInputStream getInputStream() {
            ByteArrayInputStream input = new ByteArrayInputStream(body);
            return new ServletInputStream() {
                @Override public int read() { return input.read(); }
                @Override public boolean isFinished() { return input.available() == 0; }
                @Override public boolean isReady() { return true; }
                @Override public void setReadListener(ReadListener listener) {
                    if (listener == null) return;
                    try {
                        if (input.available() > 0) listener.onDataAvailable();
                        if (input.available() == 0) listener.onAllDataRead();
                    } catch (IOException ex) {
                        listener.onError(ex);
                    }
                }
            };
        }

        @Override
        public BufferedReader getReader() {
            return new BufferedReader(new InputStreamReader(getInputStream(), StandardCharsets.UTF_8));
        }
    }

    private static String classify(String method, String uri) {
        if ("POST".equalsIgnoreCase(method)
                && (AUTH_PATHS.contains(uri) || uri.matches("/api/auth/mfa/(setup/confirm|login/verify)"))) return "auth|" + uri;
        if ("POST".equalsIgnoreCase(method)
                && uri.matches("/api/v2/workspaces/[^/]+/instagram/reels/(preview|import)")) return "provider|" + uri;
        if ("GET".equalsIgnoreCase(method) && uri.matches("/api/v2/workspaces/[^/]+/creators/[^/]+/posts")) {
            return "provider|creator-posts";
        }
        if ("POST".equalsIgnoreCase(method)
                && (uri.matches("/api/v2/workspaces/[^/]+/creators")
                    || uri.matches("/api/v2/workspaces/[^/]+/creators/[^/]+/accounts"))) {
            return "provider|creator-account";
        }
        if ("GET".equalsIgnoreCase(method)
                && Set.of("/api/instagram/profile", "/api/instagram/media").contains(uri)) {
            return "provider|legacy-instagram-read";
        }
        if ("POST".equalsIgnoreCase(method)
                && (uri.equals("/api/instagram/inspect-reel")
                    || uri.matches("/api/instagram/(creators|deliverables|brands)/[^/]+/sync")
                    || uri.equals("/api/instagram/oauth/callback")
                    || uri.matches("/api/brands/[^/]+/sync")
                    || uri.matches("/api/agencies/[^/]+/sync"))) {
            return "provider|legacy-instagram-write";
        }
        if ("POST".equalsIgnoreCase(method) && uri.matches("/api/v2/workspaces/[^/]+/deliverables/[^/]+/sync")) {
            return "sync|" + uri.replaceAll("/deliverables/[^/]+/sync$", "/deliverables/sync");
        }
        if ("GET".equalsIgnoreCase(method) && uri.matches("/api/v2/public/reports/[^/]+")) return "share|" + uri;
        return null;
    }
}
