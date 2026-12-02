package com.converge.v2.ingestion;

import com.converge.v2.entity.V2CreatorSocialAccount;
import com.converge.v2.entity.V2Deliverable;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public interface PlatformIngestionAdapter {

    String platform(); // INSTAGRAM | YOUTUBE

    ParsedPostUrl parseUrl(String rawUrl);

    Map<UUID, MediaMetricsResult> fetchBatchMedia(
            List<V2Deliverable> deliverables,
            Map<UUID, V2CreatorSocialAccount> accountsById);

    record ParsedPostUrl(
            String platform,
            String contentType,
            String externalId,
            String optionalHandle,
            String canonicalUrl
    ) {}

    record MediaMetricsResult(
            boolean success,
            String dataTier,          // YT_PUBLIC_API | IG_OAUTH_INSIGHTS | IG_BUSINESS_DISCOVERY
            String syncState,         // SYNCED_FULL | SYNCED_PUBLIC | RATE_LIMITED | TOKEN_EXPIRED | ACCOUNT_INELIGIBLE | NOT_FOUND
            String errorCode,
            String errorDetail,
            String externalMediaId,
            String title,
            String caption,
            String thumbnailUrl,
            Integer durationSec,
            Instant publishedAt,
            Long viewsCount,
            Long reachCount,
            Long likesCount,
            Long commentsCount,
            Long savesCount,
            Long sharesCount,
            Long avgWatchTimeMs,
            Double hookRatePct
    ) {
        public static MediaMetricsResult failure(String syncState, String errorCode, String detail) {
            return new MediaMetricsResult(
                    false, "PENDING", syncState, errorCode, detail,
                    null, null, null, null, null, null,
                    null, null, null, null, null, null, null, null
            );
        }
    }
}
