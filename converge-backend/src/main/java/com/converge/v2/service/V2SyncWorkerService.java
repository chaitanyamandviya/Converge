package com.converge.v2.service;

import com.converge.v2.entity.*;
import com.converge.v2.ingestion.InstagramIngestionAdapter;
import com.converge.v2.ingestion.PlatformIngestionAdapter;
import com.converge.v2.ingestion.R2MediaService;
import com.converge.v2.ingestion.YouTubeIngestionAdapter;
import com.converge.v2.repository.*;
import com.converge.service.CaptionLanguageSafety;
import com.converge.security.SharedRateLimitService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * DB-backed async sync queue worker using PostgreSQL FOR UPDATE SKIP LOCKED.
 * Works identically for BOTH Brand and Agency workspaces, batching up to 50 YouTube videos per call.
 */
@Service
public class V2SyncWorkerService {

    private static final Logger log = LoggerFactory.getLogger(V2SyncWorkerService.class);

    private final V2SyncJobRepository syncJobRepo;
    private final V2DeliverableRepository deliverableRepo;
    private final V2CreatorSocialAccountRepository socialAccountRepo;
    private final V2CampaignRepository campaignRepo;
    private final V2MetricSnapshotRepository snapshotRepo;
    private final YouTubeIngestionAdapter ytAdapter;
    private final InstagramIngestionAdapter igAdapter;
    private final R2MediaService r2Media;
    private final SharedRateLimitService providerBudgets;
    private final AtomicBoolean running = new AtomicBoolean(false);
    private final String workerId = "worker-" + UUID.randomUUID().toString().substring(0, 8);

    @Value("${app.v2.sync-worker.enabled:true}")
    private boolean workerEnabled = true;
    @Value("${app.v2.sync-worker.instagram-on-demand-enabled:false}")
    private boolean instagramOnDemandEnabled;
    @Value("${app.external-api.youtube-daily-global-budget-units:8500}")
    private int youtubeGlobalDailyBudget = 8500;
    @Value("${app.external-api.youtube-daily-workspace-budget-units:2500}")
    private int youtubeWorkspaceDailyBudget = 2500;
    @Value("${app.external-api.instagram-daily-global-request-budget:10000}")
    private int instagramGlobalDailyBudget = 10000;
    @Value("${app.external-api.instagram-daily-workspace-request-budget:3000}")
    private int instagramWorkspaceDailyBudget = 3000;

    public V2SyncWorkerService(
            V2SyncJobRepository syncJobRepo,
            V2DeliverableRepository deliverableRepo,
            V2CreatorSocialAccountRepository socialAccountRepo,
            V2CampaignRepository campaignRepo,
            V2MetricSnapshotRepository snapshotRepo,
            YouTubeIngestionAdapter ytAdapter,
            InstagramIngestionAdapter igAdapter,
            R2MediaService r2Media,
            SharedRateLimitService providerBudgets) {
        this.syncJobRepo = syncJobRepo;
        this.deliverableRepo = deliverableRepo;
        this.socialAccountRepo = socialAccountRepo;
        this.campaignRepo = campaignRepo;
        this.snapshotRepo = snapshotRepo;
        this.ytAdapter = ytAdapter;
        this.igAdapter = igAdapter;
        this.r2Media = r2Media;
        this.providerBudgets = providerBudgets;
    }

    public V2SyncJob enqueueDeliverableSync(V2Deliverable d, int priority) {
        if (syncJobRepo.existsByTargetIdAndJobTypeAndStatusIn(
                d.getId(), "SYNC_DELIVERABLE", List.of("PENDING", "RUNNING", "RETRY_WAIT"))) {
            return null;
        }
        String provider = "YOUTUBE".equalsIgnoreCase(d.getPlatform()) ? "YOUTUBE" : "INSTAGRAM_BD";
        if ("INSTAGRAM".equalsIgnoreCase(d.getPlatform()) && d.getSocialAccountId() != null) {
            boolean oauth = socialAccountRepo.findById(d.getSocialAccountId())
                    .map(V2CreatorSocialAccount::isOauthConnected)
                    .orElse(false);
            if (oauth) provider = "INSTAGRAM_OAUTH";
        }
        V2SyncJob job = new V2SyncJob();
        job.setWorkspaceId(d.getWorkspaceId());
        job.setProvider(provider);
        job.setJobType("SYNC_DELIVERABLE");
        job.setTargetId(d.getId());
        job.setPriority(priority);
        job.setStatus("PENDING");
        job.setNextRunAt(Instant.now());
        return syncJobRepo.save(job);
    }

    @Scheduled(fixedDelayString = "${app.v2.sync-worker.poll-ms:15000}", initialDelayString = "20000")
    public void pollAndProcess() {
        if ((!workerEnabled && !instagramOnDemandEnabled) || !running.compareAndSet(false, true)) return;
        try {
            if (workerEnabled) enqueueDueAdaptiveSyncs();
            // Priority 10 is reserved for user-requested imports and refreshes.
            int minPriority = workerEnabled ? 0 : 10;
            if (workerEnabled) processProviderBatch("YOUTUBE", 50, minPriority);
            processProviderBatch("INSTAGRAM_OAUTH", 10, minPriority);
            processProviderBatch("INSTAGRAM_BD", 10, minPriority);
        } catch (Exception ex) {
            log.warn("V2 sync worker cycle error ({})", ex.getClass().getSimpleName());
        } finally {
            running.set(false);
        }
    }

    /**
     * Re-enqueues any deliverable whose adaptive nextSyncAt window has elapsed (covers BOTH Brands & Agencies equally).
     */
    public int enqueueDueAdaptiveSyncs() {
        List<V2Deliverable> due = deliverableRepo.findByNextSyncAtBefore(Instant.now());
        int count = 0;
        for (V2Deliverable d : due) {
            if (enqueueDeliverableSync(d, 3) != null) count++;
        }
        return count;
    }

    /** Reserve provider API usage for foreground account browsing and validation. */
    public boolean reserveProviderDailyBudget(UUID workspaceId, String provider, int units) {
        if (workspaceId == null || provider == null) return false;
        String normalized = provider.toUpperCase(Locale.ROOT);
        int globalBudget = "YOUTUBE".equals(normalized) ? youtubeGlobalDailyBudget : instagramGlobalDailyBudget;
        int workspaceBudget = "YOUTUBE".equals(normalized) ? youtubeWorkspaceDailyBudget : instagramWorkspaceDailyBudget;
        return providerBudgets.reserveProviderDaily(
                workspaceId.toString(), normalized, units, globalBudget, workspaceBudget);
    }

    public int processProviderBatch(String provider, int limit, int minPriority) {
        List<V2SyncJob> jobs = claimJobs(provider, limit, minPriority);
        if (jobs.isEmpty()) return 0;

        Instant now = Instant.now();
        for (V2SyncJob j : jobs) {
            j.setStatus("RUNNING");
            j.setLockedBy(workerId);
            j.setLockedAt(now);
            j.setAttemptCount(j.getAttemptCount() + 1);
        }
        syncJobRepo.saveAll(jobs);

        List<UUID> delivIds = jobs.stream().map(V2SyncJob::getTargetId).distinct().toList();
        List<V2Deliverable> deliverables = deliverableRepo.findAllById(delivIds);
        Map<UUID, V2Deliverable> delivById = new HashMap<>();
        Set<UUID> accountIds = new HashSet<>();
        for (V2Deliverable d : deliverables) {
            delivById.put(d.getId(), d);
            if (d.getSocialAccountId() != null) accountIds.add(d.getSocialAccountId());
        }
        Map<UUID, V2CreatorSocialAccount> accounts = new HashMap<>();
        if (!accountIds.isEmpty()) {
            socialAccountRepo.findAllById(accountIds).forEach(a -> accounts.put(a.getId(), a));
        }

        PlatformIngestionAdapter adapter = "YOUTUBE".equals(provider) ? ytAdapter : igAdapter;
        Map<UUID, List<V2SyncJob>> jobsByWorkspace = new LinkedHashMap<>();
        for (V2SyncJob job : jobs) {
            V2Deliverable deliverable = delivById.get(job.getTargetId());
            if (deliverable == null) {
                job.setStatus("DONE");
            } else {
                jobsByWorkspace.computeIfAbsent(deliverable.getWorkspaceId(), ignored -> new ArrayList<>()).add(job);
            }
        }

        for (Map.Entry<UUID, List<V2SyncJob>> workspaceBatch : jobsByWorkspace.entrySet()) {
            UUID workspaceId = workspaceBatch.getKey();
            List<V2SyncJob> workspaceJobs = workspaceBatch.getValue();
            List<V2Deliverable> workspaceDeliverables = workspaceJobs.stream()
                    .map(job -> delivById.get(job.getTargetId())).filter(Objects::nonNull).toList();
            String budgetProvider = "YOUTUBE".equals(provider) ? "YOUTUBE" : "INSTAGRAM";
            int estimatedUnits = estimateProviderUnits(budgetProvider, workspaceDeliverables);
            if (!reserveProviderDailyBudget(workspaceId, budgetProvider, estimatedUnits)) {
                Instant retryAt = LocalDate.now(ZoneOffset.UTC).plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant().plusSeconds(300);
                for (V2SyncJob job : workspaceJobs) {
                    V2Deliverable d = delivById.get(job.getTargetId());
                    d.setSyncState("RATE_LIMITED");
                    d.setSyncErrorCode("DAILY_API_BUDGET_EXHAUSTED");
                    d.setSyncErrorDetail("This workspace reached its daily provider data budget. Sync will retry after the daily reset.");
                    d.setNextSyncAt(retryAt);
                    deliverableRepo.save(d);
                    job.setStatus("RETRY_WAIT");
                    job.setLastError("DAILY_API_BUDGET_EXHAUSTED");
                    job.setNextRunAt(retryAt);
                    job.setLockedAt(null);
                    job.setLockedBy(null);
                }
                syncJobRepo.saveAll(workspaceJobs);
                continue;
            }
            Set<UUID> workspaceAccountIds = workspaceDeliverables.stream().map(V2Deliverable::getSocialAccountId)
                    .filter(Objects::nonNull).collect(java.util.stream.Collectors.toSet());
            Map<UUID, V2CreatorSocialAccount> workspaceAccounts = new HashMap<>();
            workspaceAccountIds.forEach(id -> {
                V2CreatorSocialAccount account = accounts.get(id);
                if (account != null) workspaceAccounts.put(id, account);
            });
            Map<UUID, PlatformIngestionAdapter.MediaMetricsResult> results = adapter.fetchBatchMedia(workspaceDeliverables, workspaceAccounts);
            for (V2SyncJob job : workspaceJobs) {
                V2Deliverable d = delivById.get(job.getTargetId());
                PlatformIngestionAdapter.MediaMetricsResult res = results.get(d.getId());
                if (res == null) {
                    job.setStatus("DONE");
                    continue;
                }
                applyResult(d, res, job);
                deliverableRepo.save(d);
            }
            syncJobRepo.saveAll(workspaceJobs);
        }
        syncJobRepo.saveAll(jobs);
        return jobs.size();
    }

    private static int estimateProviderUnits(String provider, List<V2Deliverable> deliverables) {
        if ("YOUTUBE".equals(provider)) {
            long uniqueIds = deliverables.stream().map(V2Deliverable::getShortcodeOrVideoId)
                    .filter(id -> id != null && !id.isBlank()).distinct().count();
            return (int) Math.max(1, Math.ceil(uniqueIds / 50.0));
        }
        // Public lookup and private insight paths typically make multiple Graph calls per post.
        return Math.max(1, deliverables.size() * 3);
    }

    private List<V2SyncJob> claimJobs(String provider, int limit, int minPriority) {
        try {
            return syncJobRepo.claimBatchSkipLocked(provider, Instant.now(), minPriority, limit);
        } catch (Exception ex) {
            // An unlocked claim is unsafe once more than one application instance exists.
            // Tests using H2 should exercise result processing directly instead.
            log.error("Could not claim sync jobs atomically; refusing unsafe fallback", ex);
            throw new IllegalStateException("Sync queue requires an atomic PostgreSQL job claim.", ex);
        }
    }

    public void applyResult(V2Deliverable d, PlatformIngestionAdapter.MediaMetricsResult res, V2SyncJob job) {
        Instant now = Instant.now();
        d.setLastSyncedAt(now);
        if (res.success()) {
            if (res.externalMediaId() != null) d.setExternalMediaId(res.externalMediaId());
            if (res.title() != null && !res.title().isBlank()) d.setTitle(res.title());
            if (res.caption() != null) d.setCaption(res.caption());
            if (res.durationSec() != null) d.setDurationSec(res.durationSec());
            if (res.publishedAt() != null) d.setPublishedAt(res.publishedAt());
            if (res.thumbnailUrl() != null && !res.thumbnailUrl().isBlank()) {
                String r2Key = "media/" + d.getWorkspaceId() + "/" + d.getId() + ".jpg";
                String finalThumb = r2Media.mirrorImageSafe(res.thumbnailUrl(), r2Key);
                d.setThumbnailUrl(finalThumb);
                if (r2Media.isConfigured()) d.setR2ThumbnailKey(r2Key);
            }

            Long prevViews = d.getViewsCount();
            d.setViewsCount(res.viewsCount());
            d.setReachCount(res.reachCount());
            d.setLikesCount(res.likesCount());
            d.setCommentsCount(res.commentsCount());
            d.setSavesCount(res.savesCount());
            d.setSharesCount(res.sharesCount());
            d.setAvgWatchTimeMs(res.avgWatchTimeMs());
            d.setHookRatePct(res.hookRatePct());
            d.setEngagementRatePct(computeEngagementPct(res.viewsCount(), res.likesCount(), res.commentsCount(), res.savesCount(), res.sharesCount()));

            d.setDataTier(res.dataTier());
            d.setSyncState(res.syncState());
            d.setSyncErrorCode(null);
            d.setSyncErrorDetail(null);
            d.setNextSyncAt(computeNextAdaptiveSync(d.getPublishedAt(), now));

            evaluateCompliance(d);
            recordSnapshot(d, prevViews);
            if (job != null) {
                job.setStatus("DONE");
                job.setLastError(null);
            }
        } else {
            d.setSyncState(res.syncState());
            d.setSyncErrorCode(res.errorCode());
            d.setSyncErrorDetail(res.errorDetail());
            if (job != null) {
                job.setLastError(res.errorCode() + ": " + res.errorDetail());
                if ("RATE_LIMITED".equals(res.syncState()) && job.getAttemptCount() < job.getMaxAttempts()) {
                    long backoffMin = (long) Math.pow(2, job.getAttemptCount()) * 5L;
                    job.setStatus("RETRY_WAIT");
                    job.setNextRunAt(now.plus(Duration.ofMinutes(backoffMin)));
                } else {
                    job.setStatus("DEAD");
                }
            }
        }
    }

    private void recordSnapshot(V2Deliverable d, Long prevViews) {
        V2MetricSnapshot snap = new V2MetricSnapshot();
        snap.setDeliverableId(d.getId());
        snap.setCapturedAt(Instant.now());
        snap.setDataTier(d.getDataTier());
        snap.setViewsCount(d.getViewsCount());
        snap.setReachCount(d.getReachCount());
        snap.setLikesCount(d.getLikesCount());
        snap.setCommentsCount(d.getCommentsCount());
        snap.setSavesCount(d.getSavesCount());
        snap.setSharesCount(d.getSharesCount());
        snap.setHookRatePct(d.getHookRatePct());
        if (d.getViewsCount() != null && prevViews != null) {
            snap.setDeltaViews(Math.max(0L, d.getViewsCount() - prevViews));
        }
        snapshotRepo.save(snap);
    }

    public void evaluateCompliance(V2Deliverable d) {
        boolean languageReview = CaptionLanguageSafety.containsPotentialProfanity(d.getCaption());
        if (d.getCampaignId() == null) {
            d.setComplianceStatus(languageReview ? "REVIEW_LANGUAGE" : "PASS");
            d.setComplianceMissingCsv(languageReview ? "Language review" : null);
            return;
        }
        Optional<V2Campaign> campOpt = campaignRepo.findById(d.getCampaignId());
        if (campOpt.isEmpty()) {
            d.setComplianceStatus(languageReview ? "REVIEW_LANGUAGE" : "PASS");
            d.setComplianceMissingCsv(languageReview ? "Language review" : null);
            return;
        }
        V2Campaign camp = campOpt.get();
        String captionLower = d.getCaption() != null ? d.getCaption().toLowerCase(Locale.ROOT) : "";
        List<String> missing = new ArrayList<>();

        if (camp.getRequiredHashtagsCsv() != null && !camp.getRequiredHashtagsCsv().isBlank()) {
            for (String raw : camp.getRequiredHashtagsCsv().split(",")) {
                String tag = raw.trim();
                if (tag.isEmpty()) continue;
                if (!tag.startsWith("#")) tag = "#" + tag;
                if (!captionLower.contains(tag.toLowerCase(Locale.ROOT))) {
                    missing.add(tag);
                }
            }
        }
        if (camp.getRequiredMentionsCsv() != null && !camp.getRequiredMentionsCsv().isBlank()) {
            for (String raw : camp.getRequiredMentionsCsv().split(",")) {
                String mention = raw.trim();
                if (mention.isEmpty()) continue;
                if (!mention.startsWith("@")) mention = "@" + mention;
                if (!captionLower.contains(mention.toLowerCase(Locale.ROOT))) {
                    missing.add(mention);
                }
            }
        }
        if (camp.isRequireDisclosure()) {
            boolean hasDisclosure = captionLower.contains("#ad") || captionLower.contains("#paidpartnership")
                    || captionLower.contains("paid partnership") || captionLower.contains("#sponsored")
                    || captionLower.contains("#collab");
            if (!hasDisclosure) missing.add("#ad");
        }

        if (languageReview) missing.add("Language review");
        if (missing.isEmpty()) {
            d.setComplianceStatus("PASS");
            d.setComplianceMissingCsv(null);
        } else {
            d.setComplianceStatus(languageReview ? "REVIEW_LANGUAGE" : "MISSING_TAGS");
            d.setComplianceMissingCsv(String.join(", ", missing));
        }
    }

    public static Double computeEngagementPct(Long views, Long likes, Long comments, Long saves, Long shares) {
        if (views == null || views <= 0) return null;
        long total = (likes != null ? likes : 0L)
                + (comments != null ? comments : 0L)
                + (saves != null ? saves : 0L)
                + (shares != null ? shares : 0L);
        return Math.round(((double) total * 100.0 / views) * 100.0) / 100.0;
    }

    public static Instant computeNextAdaptiveSync(Instant publishedAt, Instant now) {
        if (publishedAt == null) return now.plus(Duration.ofHours(6));
        long ageHours = Duration.between(publishedAt, now).toHours();
        if (ageHours <= 72) return now.plus(Duration.ofHours(4));
        if (ageHours <= 336) return now.plus(Duration.ofHours(24));
        if (ageHours <= 720) return now.plus(Duration.ofDays(7));
        return null; // > 30 days: manual refresh on demand
    }
}
