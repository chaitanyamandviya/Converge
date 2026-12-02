package com.converge.v2.ingestion;

import com.converge.v2.config.YouTubeProperties;
import com.converge.v2.entity.V2CreatorSocialAccount;
import com.converge.v2.entity.V2Deliverable;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Official YouTube Data API v3 adapter.
 * Batches up to 50 video/short IDs into 1 quota unit with zero creator login required.
 */
@Component
public class YouTubeIngestionAdapter implements PlatformIngestionAdapter {

    private static final Logger log = LoggerFactory.getLogger(YouTubeIngestionAdapter.class);
    private static final Set<String> ALLOWED_HOSTS = Set.of(
            "youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"
    );
    private static final Pattern VIDEO_ID_PATTERN = Pattern.compile("^[A-Za-z0-9_-]{11}$");
    private static final Pattern ISO_DURATION_PATTERN = Pattern.compile("PT(?:(\\d+)H)?(?:(\\d+)M)?(?:(\\d+)S)?");

    private final YouTubeProperties properties;
    private final RestClient restClient;
    private final Cache<String, List<Map<String, Object>>> recentPostsCache = Caffeine.newBuilder()
            .maximumSize(500).expireAfterWrite(Duration.ofMinutes(10)).build();
    private final Cache<String, Map<String, Object>> channelValidationCache = Caffeine.newBuilder()
            .maximumSize(500).expireAfterWrite(Duration.ofMinutes(30)).build();
    private final Cache<String, Map<String, Object>> videoDetailsCache = Caffeine.newBuilder()
            .maximumSize(10_000).expireAfterWrite(Duration.ofMinutes(5)).build();

    public YouTubeIngestionAdapter(YouTubeProperties properties) {
        this.properties = properties;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(12));
        this.restClient = RestClient.builder().requestFactory(factory).build();
    }

    @Override
    public String platform() {
        return "YOUTUBE";
    }

    @SuppressWarnings("unchecked")
    public List<Map<String, Object>> fetchRecentPosts(String rawHandle, int requestedLimit) {
        String handle = rawHandle == null ? "" : rawHandle.trim().replaceFirst("^@+", "");
        int safeLimit = Math.max(1, Math.min(requestedLimit, 100));
        if (!properties.isConfigured()) {
            throw new IllegalStateException("YouTube post browsing is unavailable because the server API key is not configured.");
        }
        if (handle.isBlank()) throw new IllegalArgumentException("This creator has no YouTube handle linked.");
        String cacheKey = handle.toLowerCase(Locale.ROOT) + ":" + safeLimit;
        return recentPostsCache.get(cacheKey, ignored -> fetchRecentPostsUncached(handle, safeLimit));
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> fetchRecentPostsUncached(String handle, int safeLimit) {
        if (!properties.isConfigured()) {
            throw new IllegalStateException("YouTube post browsing is unavailable because the server API key is not configured.");
        }

        UriComponentsBuilder channelQuery = UriComponentsBuilder.fromUriString(properties.getBaseUrl() + "/channels")
                .queryParam("part", "contentDetails")
                .queryParam("key", properties.getApiKey());
        if (handle.matches("^UC[A-Za-z0-9_-]{20,}$")) channelQuery.queryParam("id", handle);
        else channelQuery.queryParam("forHandle", handle);

        Map<String, Object> channelBody = restClient.get().uri(channelQuery.build().encode().toUri())
                .retrieve().body(Map.class);
        if (channelBody == null || !(channelBody.get("items") instanceof List<?> channels) || channels.isEmpty()) {
            return List.of();
        }
        Object first = channels.get(0);
        if (!(first instanceof Map<?, ?> channel)
                || !(channel.get("contentDetails") instanceof Map<?, ?> details)
                || !(details.get("relatedPlaylists") instanceof Map<?, ?> playlists)) {
            return List.of();
        }
        String uploadsId = playlists.get("uploads") != null ? String.valueOf(playlists.get("uploads")) : "";
        if (uploadsId.isBlank()) return List.of();

        List<Map<String, Object>> posts = new ArrayList<>();
        String pageToken = null;
        while (posts.size() < safeLimit) {
            int pageSize = Math.min(50, safeLimit - posts.size());
            UriComponentsBuilder itemsQuery = UriComponentsBuilder.fromUriString(properties.getBaseUrl() + "/playlistItems")
                    .queryParam("part", "snippet,contentDetails")
                    .queryParam("playlistId", uploadsId)
                    .queryParam("maxResults", pageSize)
                    .queryParam("key", properties.getApiKey());
            if (pageToken != null && !pageToken.isBlank()) itemsQuery.queryParam("pageToken", pageToken);
            Map<String, Object> page = restClient.get().uri(itemsQuery.build().encode().toUri())
                    .retrieve().body(Map.class);
            if (page == null || !(page.get("items") instanceof List<?> items) || items.isEmpty()) break;

            for (Object itemObj : items) {
                if (!(itemObj instanceof Map<?, ?> item)
                        || !(item.get("snippet") instanceof Map<?, ?> snippet)) continue;
                Map<?, ?> contentDetails = item.get("contentDetails") instanceof Map<?, ?> cd ? cd : Map.of();
                String videoId = contentDetails.get("videoId") != null ? String.valueOf(contentDetails.get("videoId")) : "";
                if (!VIDEO_ID_PATTERN.matcher(videoId).matches()) continue;
                Map<String, Object> post = new LinkedHashMap<>();
                post.put("id", videoId);
                post.put("platform", "YOUTUBE");
                post.put("contentType", "YT_VIDEO");
                post.put("url", "https://www.youtube.com/watch?v=" + videoId);
                post.put("title", snippet.get("title") != null ? String.valueOf(snippet.get("title")) : "YouTube video");
                post.put("caption", snippet.get("description") != null ? String.valueOf(snippet.get("description")) : "");
                post.put("publishedAt", snippet.get("publishedAt") != null ? String.valueOf(snippet.get("publishedAt")) : "");
                post.put("thumbnailUrl", extractBestThumbnail(snippet.get("thumbnails")));
                posts.add(post);
                if (posts.size() >= safeLimit) break;
            }
            pageToken = page.get("nextPageToken") != null ? String.valueOf(page.get("nextPageToken")) : null;
            if (pageToken == null || pageToken.isBlank()) break;
        }
        return List.copyOf(posts);
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> validateChannelHandle(String rawHandle) {
        if (!properties.isConfigured()) {
            throw new IllegalStateException("YouTube verification is unavailable. Configure YOUTUBE_API_KEY on the server first.");
        }
        String handle = rawHandle == null ? "" : rawHandle.trim().replaceFirst("^@+", "");
        if (handle.isBlank()) throw new IllegalArgumentException("Enter a YouTube channel handle or channel ID.");
        String cacheKey = handle.toLowerCase(Locale.ROOT);
        return channelValidationCache.get(cacheKey, ignored -> validateChannelHandleUncached(handle));
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> validateChannelHandleUncached(String handle) {
        UriComponentsBuilder query = UriComponentsBuilder.fromUriString(properties.getBaseUrl() + "/channels")
                .queryParam("part", "snippet,statistics")
                .queryParam("key", properties.getApiKey());
        if (handle.matches("^UC[A-Za-z0-9_-]{20,}$")) query.queryParam("id", handle);
        else query.queryParam("forHandle", handle);
        try {
            Map<String, Object> body = restClient.get().uri(query.build().encode().toUri()).retrieve().body(Map.class);
            if (body == null || !(body.get("items") instanceof List<?> items) || items.isEmpty()
                    || !(items.get(0) instanceof Map<?, ?> channel)) {
                throw new IllegalArgumentException("No YouTube channel was found for that handle or channel ID.");
            }
            Map<?, ?> snippet = channel.get("snippet") instanceof Map<?, ?> value ? value : Map.of();
            Map<?, ?> statistics = channel.get("statistics") instanceof Map<?, ?> value ? value : Map.of();
            String channelId = channel.get("id") != null ? String.valueOf(channel.get("id")) : "";
            String title = snippet.get("title") != null ? String.valueOf(snippet.get("title")) : "YouTube channel";
            String canonicalHandle = snippet.get("customUrl") != null ? String.valueOf(snippet.get("customUrl")) : "@" + handle;
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("valid", !channelId.isBlank());
            result.put("platform", "YOUTUBE");
            result.put("handle", canonicalHandle.startsWith("@") ? canonicalHandle : "@" + canonicalHandle);
            result.put("channelId", channelId);
            result.put("displayName", title);
            result.put("subscriberCount", statistics.get("subscriberCount"));
            return result;
        } catch (RestClientResponseException ex) {
            int status = ex.getStatusCode().value();
            if (status == 400 || status == 401) {
                throw new IllegalStateException("YouTube rejected the API key. Check that it is correct and YouTube Data API v3 is enabled.");
            }
            if (status == 403) {
                throw new IllegalStateException("YouTube API access is blocked or its quota is exhausted. Check API restrictions and quota in Google Cloud.");
            }
            throw new IllegalStateException("YouTube could not verify this channel right now. Please try again.");
        }
    }

    @Override
    public ParsedPostUrl parseUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) return null;
        try {
            URI uri = URI.create(rawUrl.trim());
            if (!"https".equalsIgnoreCase(uri.getScheme()) && !"http".equalsIgnoreCase(uri.getScheme())) return null;
            String host = uri.getHost() != null ? uri.getHost().toLowerCase(Locale.ROOT) : "";
            if (!ALLOWED_HOSTS.contains(host)) return null;

            String path = uri.getPath() != null ? uri.getPath() : "";
            String videoId = null;
            String contentType = "YT_VIDEO";

            if ("youtu.be".equals(host)) {
                String seg = path.replaceFirst("^/+", "").split("/")[0];
                if (VIDEO_ID_PATTERN.matcher(seg).matches()) videoId = seg;
            } else if (path.startsWith("/shorts/")) {
                String seg = path.substring("/shorts/".length()).split("/")[0];
                if (VIDEO_ID_PATTERN.matcher(seg).matches()) {
                    videoId = seg;
                    contentType = "YT_SHORT";
                }
            } else if (path.startsWith("/live/")) {
                String seg = path.substring("/live/".length()).split("/")[0];
                if (VIDEO_ID_PATTERN.matcher(seg).matches()) videoId = seg;
            } else if (path.startsWith("/watch")) {
                String query = uri.getQuery();
                if (query != null) {
                    for (String pair : query.split("&")) {
                        String[] kv = pair.split("=", 2);
                        if (kv.length == 2 && "v".equals(kv[0]) && VIDEO_ID_PATTERN.matcher(kv[1]).matches()) {
                            videoId = kv[1];
                            break;
                        }
                    }
                }
            }
            if (videoId == null) return null;

            String canonical = "YT_SHORT".equals(contentType)
                    ? "https://www.youtube.com/shorts/" + videoId
                    : "https://www.youtube.com/watch?v=" + videoId;
            return new ParsedPostUrl("YOUTUBE", contentType, videoId, null, canonical);
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    @Override
    @SuppressWarnings("unchecked")
    public Map<UUID, MediaMetricsResult> fetchBatchMedia(
            List<V2Deliverable> deliverables,
            Map<UUID, V2CreatorSocialAccount> accountsById) {
        Map<UUID, MediaMetricsResult> results = new LinkedHashMap<>();
        if (deliverables == null || deliverables.isEmpty()) return results;

        if (!properties.isConfigured()) {
            for (V2Deliverable d : deliverables) {
                results.put(d.getId(), MediaMetricsResult.failure(
                        "RATE_LIMITED", "YT_API_UNCONFIGURED",
                        "YouTube Data API v3 key is not configured on the server."));
            }
            return results;
        }

        // Batch up to 50 IDs per 1 YouTube Data API v3 call
        List<V2Deliverable> valid = new ArrayList<>();
        Map<String, List<V2Deliverable>> byVideoId = new LinkedHashMap<>();
        for (V2Deliverable d : deliverables) {
            String vid = d.getShortcodeOrVideoId();
            if (vid == null || !VIDEO_ID_PATTERN.matcher(vid).matches()) {
                ParsedPostUrl parsed = parseUrl(d.getCanonicalUrl());
                vid = parsed != null ? parsed.externalId() : null;
            }
            if (vid == null) {
                results.put(d.getId(), MediaMetricsResult.failure("NOT_FOUND", "YT_INVALID_URL", "Could not extract a valid YouTube video ID."));
            } else {
                valid.add(d);
                byVideoId.computeIfAbsent(vid, k -> new ArrayList<>()).add(d);
            }
        }
        if (valid.isEmpty()) return results;

        List<String> allIds = new ArrayList<>(byVideoId.keySet());
        Map<String, Map<String, Object>> foundById = new HashMap<>();
        List<String> uncachedIds = new ArrayList<>();
        for (String videoId : allIds) {
            Map<String, Object> cached = videoDetailsCache.getIfPresent(videoId);
            if (cached == null) uncachedIds.add(videoId);
            else foundById.put(videoId, cached);
        }
        for (int start = 0; start < uncachedIds.size(); start += 50) {
            List<String> chunk = uncachedIds.subList(start, Math.min(start + 50, uncachedIds.size()));
            String joined = String.join(",", chunk);
            URI uri = UriComponentsBuilder.fromUriString(properties.getBaseUrl() + "/videos")
                    .queryParam("part", "snippet,contentDetails,statistics")
                    .queryParam("id", joined)
                    .queryParam("key", properties.getApiKey())
                    .build(true)
                    .toUri();
            try {
                Map<String, Object> body = restClient.get().uri(uri).retrieve().body(Map.class);
                if (body != null && body.get("items") instanceof List<?> items) {
                    for (Object obj : items) {
                        if (obj instanceof Map<?, ?> item) {
                            String id = item.get("id") != null ? String.valueOf(item.get("id")) : "";
                            if (!id.isEmpty()) {
                                Map<String, Object> details = (Map<String, Object>) item;
                                foundById.put(id, details);
                                videoDetailsCache.put(id, details);
                            }
                        }
                    }
                }
                for (String vid : chunk) {
                    Map<String, Object> item = foundById.get(vid);
                    for (V2Deliverable d : byVideoId.getOrDefault(vid, List.of())) {
                        if (item == null) {
                            results.put(d.getId(), MediaMetricsResult.failure("NOT_FOUND", "YT_VIDEO_NOT_FOUND", "Video is private, unlisted, or deleted on YouTube."));
                        } else {
                            results.put(d.getId(), mapYouTubeItem(vid, item));
                        }
                    }
                }
            } catch (RestClientResponseException ex) {
                boolean quota = ex.getStatusCode().value() == 403 || ex.getStatusCode().value() == 429;
                String state = quota ? "RATE_LIMITED" : "NOT_FOUND";
                String code = quota ? "YT_QUOTA_EXCEEDED" : "YT_API_ERROR";
                log.warn("YouTube batch fetch failed ({}): {}", ex.getStatusCode(), ex.getMessage());
                for (String vid : chunk) {
                    for (V2Deliverable d : byVideoId.getOrDefault(vid, List.of())) {
                        results.put(d.getId(), MediaMetricsResult.failure(state, code, "YouTube API returned HTTP " + ex.getStatusCode().value()));
                    }
                }
            } catch (Exception ex) {
                log.warn("YouTube batch network error: {}", ex.getMessage());
                for (String vid : chunk) {
                    for (V2Deliverable d : byVideoId.getOrDefault(vid, List.of())) {
                        results.put(d.getId(), MediaMetricsResult.failure("RATE_LIMITED", "YT_NETWORK_ERROR", ex.getMessage()));
                    }
                }
            }
        }
        // Re-use the fetched/cached public metadata to build a response for every deliverable.
        for (String vid : allIds) {
            Map<String, Object> item = foundById.get(vid);
            for (V2Deliverable d : byVideoId.getOrDefault(vid, List.of())) {
                if (results.containsKey(d.getId())) continue;
                if (item == null) {
                    results.put(d.getId(), MediaMetricsResult.failure("NOT_FOUND", "YT_VIDEO_NOT_FOUND", "Video is private, unlisted, or deleted on YouTube."));
                } else {
                    results.put(d.getId(), mapYouTubeItem(vid, item));
                }
            }
        }
        return results;
    }

    @SuppressWarnings("unchecked")
    private MediaMetricsResult mapYouTubeItem(String videoId, Map<String, Object> item) {
        Map<String, Object> snippet = item.get("snippet") instanceof Map<?, ?> m ? (Map<String, Object>) m : Map.of();
        Map<String, Object> stats = item.get("statistics") instanceof Map<?, ?> m ? (Map<String, Object>) m : Map.of();
        Map<String, Object> details = item.get("contentDetails") instanceof Map<?, ?> m ? (Map<String, Object>) m : Map.of();

        String title = snippet.get("title") != null ? String.valueOf(snippet.get("title")) : "YouTube Video";
        String description = snippet.get("description") != null ? String.valueOf(snippet.get("description")) : "";
        Instant publishedAt = null;
        if (snippet.get("publishedAt") != null) {
            try { publishedAt = Instant.parse(String.valueOf(snippet.get("publishedAt"))); } catch (Exception ignored) {}
        }

        String thumb = extractBestThumbnail(snippet.get("thumbnails"));
        Integer durationSec = parseIsoDurationSeconds(details.get("duration") != null ? String.valueOf(details.get("duration")) : null);

        Long views = parseNullableLong(stats.get("viewCount"));
        Long likes = parseNullableLong(stats.get("likeCount"));
        Long comments = parseNullableLong(stats.get("commentCount"));

        return new MediaMetricsResult(
                true, "YT_PUBLIC_API", "SYNCED_FULL", null, null,
                videoId, title, description, thumb, durationSec, publishedAt,
                views, null, likes, comments, null, null, null, null
        );
    }

    @SuppressWarnings("unchecked")
    private static String extractBestThumbnail(Object thumbnailsObj) {
        if (!(thumbnailsObj instanceof Map<?, ?> thumbs)) return null;
        for (String key : List.of("maxres", "standard", "high", "medium", "default")) {
            if (thumbs.get(key) instanceof Map<?, ?> t && t.get("url") != null) {
                return String.valueOf(t.get("url"));
            }
        }
        return null;
    }

    public static Integer parseIsoDurationSeconds(String iso) {
        if (iso == null || iso.isBlank()) return null;
        Matcher m = ISO_DURATION_PATTERN.matcher(iso.trim());
        if (!m.matches()) return null;
        int h = m.group(1) != null ? Integer.parseInt(m.group(1)) : 0;
        int min = m.group(2) != null ? Integer.parseInt(m.group(2)) : 0;
        int s = m.group(3) != null ? Integer.parseInt(m.group(3)) : 0;
        return h * 3600 + min * 60 + s;
    }

    private static Long parseNullableLong(Object raw) {
        if (raw == null) return null;
        try { return Long.parseLong(String.valueOf(raw).trim()); } catch (Exception ex) { return null; }
    }
}
