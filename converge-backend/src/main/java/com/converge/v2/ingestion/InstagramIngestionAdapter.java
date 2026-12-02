package com.converge.v2.ingestion;

import com.converge.config.InstagramProperties;
import com.converge.service.InstagramGraphService;
import com.converge.v2.config.TokenCryptoService;
import com.converge.v2.entity.V2CreatorSocialAccount;
import com.converge.v2.entity.V2Deliverable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.*;

/**
 * Official Meta Instagram Graph API adapter.
 * Path 1: Connected Creator OAuth (views, reach, likes, comments, saves, shares, avg_watch_time, skip/hook rate).
 * Path 2: Meta Business Discovery (public Business/Creator accounts only; never returns unavailable private fields as 0).
 */
@Component
public class InstagramIngestionAdapter implements PlatformIngestionAdapter {

    private static final Logger log = LoggerFactory.getLogger(InstagramIngestionAdapter.class);

    private final InstagramGraphService igGraph;
    private final InstagramProperties igProps;
    private final TokenCryptoService crypto;

    public InstagramIngestionAdapter(
            InstagramGraphService igGraph,
            InstagramProperties igProps,
            TokenCryptoService crypto) {
        this.igGraph = igGraph;
        this.igProps = igProps;
        this.crypto = crypto;
    }

    @Override
    public String platform() {
        return "INSTAGRAM";
    }

    @Override
    public ParsedPostUrl parseUrl(String rawUrl) {
        String shortcode = InstagramGraphService.extractShortcode(rawUrl);
        if (shortcode == null) return null;
        String owner = InstagramGraphService.extractUrlOwnerHandle(rawUrl);
        String lower = rawUrl.toLowerCase(Locale.ROOT);
        String contentType = lower.contains("/reel") ? "IG_REEL" : "IG_POST";
        String canonical = "IG_REEL".equals(contentType)
                ? "https://www.instagram.com/reel/" + shortcode + "/"
                : "https://www.instagram.com/p/" + shortcode + "/";
        return new ParsedPostUrl("INSTAGRAM", contentType, shortcode, owner, canonical);
    }

    @Override
    public Map<UUID, MediaMetricsResult> fetchBatchMedia(
            List<V2Deliverable> deliverables,
            Map<UUID, V2CreatorSocialAccount> accountsById) {
        Map<UUID, MediaMetricsResult> out = new LinkedHashMap<>();
        if (deliverables == null) return out;
        for (V2Deliverable d : deliverables) {
            V2CreatorSocialAccount acc = d.getSocialAccountId() != null ? accountsById.get(d.getSocialAccountId()) : null;
            out.put(d.getId(), fetchSingle(d, acc));
        }
        return out;
    }

    private MediaMetricsResult fetchSingle(V2Deliverable d, V2CreatorSocialAccount acc) {
        String shortcode = d.getShortcodeOrVideoId();
        if (shortcode == null || shortcode.isBlank()) {
            shortcode = InstagramGraphService.extractShortcode(d.getCanonicalUrl());
        }
        if (shortcode == null) {
            return MediaMetricsResult.failure("NOT_FOUND", "IG_INVALID_URL", "Invalid Instagram post or Reel URL.");
        }

        // Path 1: Connected Creator OAuth (Official Private Insights)
        if (acc != null && acc.isOauthConnected() && acc.getOauthTokenEnc() != null) {
            if (acc.getOauthExpiresAt() != null && acc.getOauthExpiresAt().isBefore(Instant.now())) {
                return MediaMetricsResult.failure("TOKEN_EXPIRED", "IG_TOKEN_EXPIRED", "Creator Instagram connection expired. Reconnect to continue syncing Insights.");
            }
            try {
                String token = crypto.decrypt(acc.getOauthTokenEnc(), acc.getOauthTokenIv());
                String mediaId = d.getExternalMediaId();
                if (mediaId == null || mediaId.isBlank()) {
                    List<Map<String, Object>> own = igGraph.fetchRecentMedia(acc.getHandle(), 50, token);
                    String targetCode = shortcode;
                    Optional<Map<String, Object>> hit = own.stream()
                            .filter(m -> targetCode.equalsIgnoreCase(String.valueOf(m.getOrDefault("shortcode", "")))
                                    || String.valueOf(m.getOrDefault("permalink", "")).contains("/" + targetCode + "/"))
                            .findFirst();
                    if (hit.isPresent()) {
                        mediaId = String.valueOf(hit.get().get("id"));
                    }
                }
                if (mediaId != null && !mediaId.isBlank()) {
                    Map<String, Object> ins = igGraph.fetchMediaInsights(mediaId, token, igProps.getGraphBaseUrl());
                    return mapResult(ins, "IG_OAUTH_INSIGHTS", "SYNCED_FULL", true);
                }
            } catch (Exception ex) {
                String msg = ex.getMessage() != null ? ex.getMessage() : "";
                if (msg.contains("190") || msg.toLowerCase(Locale.ROOT).contains("token")) {
                    return MediaMetricsResult.failure("TOKEN_EXPIRED", "IG_TOKEN_EXPIRED", "Creator OAuth token needs renewal.");
                }
                log.warn("IG OAuth sync fallback for {}: {}", shortcode, msg);
            }
        }

        // Path 2: Meta Business Discovery (Public Business/Creator Accounts)
        if (!igGraph.isBusinessDiscoveryConfigured()) {
            return MediaMetricsResult.failure("RATE_LIMITED", "IG_API_UNCONFIGURED", "Instagram Graph API credentials are not configured on the server.");
        }

        String handle = acc != null && acc.getHandle() != null && !acc.getHandle().isBlank()
                ? acc.getHandle()
                : InstagramGraphService.extractUrlOwnerHandle(d.getCanonicalUrl());
        if (handle == null || handle.isBlank()) {
            return MediaMetricsResult.failure("ACCOUNT_INELIGIBLE", "IG_HANDLE_REQUIRED", "Enter the creator's Instagram handle to match this post.");
        }

        try {
            Map<String, Object> res = igGraph.inspectPublicReel(d.getCanonicalUrl(), handle);
            return mapResult(res, "IG_BUSINESS_DISCOVERY", "SYNCED_PUBLIC", false);
        } catch (Exception ex) {
            String msg = ex.getMessage() != null ? ex.getMessage() : "";
            String lower = msg.toLowerCase(Locale.ROOT);
            if (lower.contains("rate") || lower.contains("limit") || lower.contains("429")) {
                return MediaMetricsResult.failure("RATE_LIMITED", "IG_RATE_LIMITED", "Instagram API rate limit reached; queued for automatic retry.");
            }
            if (lower.contains("business") || lower.contains("invalid user") || lower.contains("personal")) {
                return MediaMetricsResult.failure("ACCOUNT_INELIGIBLE", "IG_PERSONAL_ACCOUNT", "Account must be a public Instagram Business or Creator account.");
            }
            return MediaMetricsResult.failure("NOT_FOUND", "IG_MEDIA_NOT_IN_RECENT", msg.isBlank() ? "Post not found in creator's recent public feed." : msg);
        }
    }

    private static MediaMetricsResult mapResult(Map<String, Object> m, String tier, String state, boolean includePrivate) {
        String id = m.get("id") != null ? String.valueOf(m.get("id")) : null;
        String caption = m.get("caption") != null ? String.valueOf(m.get("caption")) : "";
        String thumb = m.get("thumbnailUrl") != null ? String.valueOf(m.get("thumbnailUrl")) : null;
        Instant pub = null;
        if (m.get("timestamp") != null) {
            try { pub = Instant.parse(String.valueOf(m.get("timestamp"))); } catch (Exception ignored) {}
        }

        boolean viewsSupported = !Boolean.FALSE.equals(m.get("viewsFieldSupported"));
        Long views = viewsSupported ? nullableLong(m.get("viewsCount")) : null;
        Long likes = nullableLong(m.get("likeCount"));
        Long comments = nullableLong(m.get("commentsCount"));

        Long reach = includePrivate ? nullableLong(m.get("reachCount")) : null;
        Long saves = includePrivate ? nullableLong(m.get("savesCount")) : null;
        Long shares = includePrivate ? nullableLong(m.get("sharesCount")) : null;
        Long watchMs = includePrivate ? nullableLong(m.get("avgWatchTimeMs")) : null;
        Double hookPct = includePrivate && m.get("hookRatePct") instanceof Number n ? n.doubleValue() : null;

        String title = deriveTitleFromCaption(caption);
        return new MediaMetricsResult(
                true, tier, state, null, null,
                id, title, caption, thumb, null, pub,
                views, reach, likes, comments, saves, shares, watchMs, hookPct
        );
    }

    private static String deriveTitleFromCaption(String caption) {
        if (caption == null || caption.isBlank()) return null;
        String firstLine = caption.split("\\r?\\n")[0].trim();
        return firstLine.length() > 90 ? firstLine.substring(0, 87) + "..." : firstLine;
    }

    private static Long nullableLong(Object o) {
        if (o == null) return null;
        if (o instanceof Number n) return n.longValue();
        try { return Long.parseLong(String.valueOf(o).trim()); } catch (Exception ex) { return null; }
    }
}
