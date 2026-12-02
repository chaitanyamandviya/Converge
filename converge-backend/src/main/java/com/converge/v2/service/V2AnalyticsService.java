package com.converge.v2.service;

import com.converge.v2.entity.*;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * Anti-double-counting multi-category analytics engine.
 * - Distinct totals deduplicate deliverables by ID so combo campaigns never double-count total views.
 * - Attributed category breakdown weights each deliverable by explicit campaign weightPct or equal 1/N split.
 */
@Service
public class V2AnalyticsService {

    public record DistinctTotals(
            int deliverablesCount,
            long totalViews,
            long totalLikes,
            long totalComments,
            Long totalSaves,
            Double blendedEngagementRatePct,
            int compliancePassCount,
            int complianceCheckedCount
    ) {}

    public record CategoryAttributionRow(
            UUID categoryId,
            String categoryName,
            long attributedViews,
            long distinctReachViews,
            int deliverablesCount
    ) {}

    public DistinctTotals computeDistinctTotals(Collection<V2Deliverable> rawDeliverables) {
        Map<UUID, V2Deliverable> unique = new LinkedHashMap<>();
        if (rawDeliverables != null) {
            for (V2Deliverable d : rawDeliverables) {
                if (d != null && d.getId() != null) unique.putIfAbsent(d.getId(), d);
            }
        }

        long views = 0L;
        long likes = 0L;
        long comments = 0L;
        long saves = 0L;
        boolean hasAnySaves = false;
        long interactionsForEng = 0L;
        long viewsForEng = 0L;
        int pass = 0;
        int checked = 0;

        for (V2Deliverable d : unique.values()) {
            long v = d.getViewsCount() != null ? d.getViewsCount() : 0L;
            long l = d.getLikesCount() != null ? d.getLikesCount() : 0L;
            long c = d.getCommentsCount() != null ? d.getCommentsCount() : 0L;
            long s = d.getSavesCount() != null ? d.getSavesCount() : 0L;
            long sh = d.getSharesCount() != null ? d.getSharesCount() : 0L;
            if (d.getSavesCount() != null) hasAnySaves = true;

            views += v;
            likes += l;
            comments += c;
            saves += s;
            if (v > 0) {
                viewsForEng += v;
                interactionsForEng += (l + c + s + sh);
            }
            if ("PASS".equalsIgnoreCase(d.getComplianceStatus())) {
                pass++;
                checked++;
            } else if ("MISSING_TAGS".equalsIgnoreCase(d.getComplianceStatus())) {
                checked++;
            }
        }

        Double engPct = viewsForEng > 0
                ? Math.round(((double) interactionsForEng * 100.0 / viewsForEng) * 100.0) / 100.0
                : null;

        return new DistinctTotals(
                unique.size(), views, likes, comments,
                hasAnySaves ? saves : null,
                engPct, pass, checked
        );
    }

    public List<CategoryAttributionRow> computeCategoryAttribution(
            List<V2Category> categories,
            Collection<V2Deliverable> rawDeliverables,
            Map<UUID, List<V2CampaignCategory>> campaignCatsByCampId,
            Map<UUID, List<V2DeliverableCategory>> delivCatsByDelivId) {

        Map<UUID, V2Deliverable> unique = new LinkedHashMap<>();
        if (rawDeliverables != null) {
            for (V2Deliverable d : rawDeliverables) {
                if (d != null && d.getId() != null) unique.putIfAbsent(d.getId(), d);
            }
        }

        Map<UUID, Double> attributedViews = new LinkedHashMap<>();
        Map<UUID, Long> distinctViews = new LinkedHashMap<>();
        Map<UUID, Integer> delivCounts = new LinkedHashMap<>();
        for (V2Category cat : categories) {
            attributedViews.put(cat.getId(), 0.0);
            distinctViews.put(cat.getId(), 0L);
            delivCounts.put(cat.getId(), 0);
        }

        for (V2Deliverable d : unique.values()) {
            long views = d.getViewsCount() != null ? d.getViewsCount() : 0L;
            Map<UUID, Double> weights = resolveWeights(d, campaignCatsByCampId, delivCatsByDelivId);
            for (Map.Entry<UUID, Double> entry : weights.entrySet()) {
                UUID catId = entry.getKey();
                if (!attributedViews.containsKey(catId)) continue;
                attributedViews.put(catId, attributedViews.get(catId) + (views * entry.getValue()));
                distinctViews.put(catId, distinctViews.get(catId) + views);
                delivCounts.put(catId, delivCounts.get(catId) + 1);
            }
        }

        List<CategoryAttributionRow> rows = new ArrayList<>();
        for (V2Category cat : categories) {
            rows.add(new CategoryAttributionRow(
                    cat.getId(),
                    cat.getName(),
                    Math.round(attributedViews.getOrDefault(cat.getId(), 0.0)),
                    distinctViews.getOrDefault(cat.getId(), 0L),
                    delivCounts.getOrDefault(cat.getId(), 0)
            ));
        }
        rows.sort(Comparator.comparingLong(CategoryAttributionRow::attributedViews).reversed());
        return rows;
    }

    private Map<UUID, Double> resolveWeights(
            V2Deliverable d,
            Map<UUID, List<V2CampaignCategory>> campaignCatsByCampId,
            Map<UUID, List<V2DeliverableCategory>> delivCatsByDelivId) {
        // 1. Deliverable-level explicit category overrides take precedence (equal split across override categories)
        List<V2DeliverableCategory> overrides = delivCatsByDelivId != null
                ? delivCatsByDelivId.getOrDefault(d.getId(), List.of())
                : List.of();
        if (!overrides.isEmpty()) {
            double share = 1.0 / overrides.size();
            Map<UUID, Double> m = new LinkedHashMap<>();
            for (V2DeliverableCategory dc : overrides) m.put(dc.getCategoryId(), share);
            return m;
        }

        // 2. Otherwise inherit parent Campaign's multi-category weights (explicit weightPct or equal 1/N)
        if (d.getCampaignId() != null && campaignCatsByCampId != null) {
            List<V2CampaignCategory> ccs = campaignCatsByCampId.getOrDefault(d.getCampaignId(), List.of());
            if (!ccs.isEmpty()) {
                double explicitSum = ccs.stream()
                        .filter(cc -> cc.getAttributionWeightPct() != null && cc.getAttributionWeightPct() > 0)
                        .mapToDouble(V2CampaignCategory::getAttributionWeightPct)
                        .sum();
                Map<UUID, Double> m = new LinkedHashMap<>();
                if (explicitSum > 0.0) {
                    for (V2CampaignCategory cc : ccs) {
                        double w = (cc.getAttributionWeightPct() != null && cc.getAttributionWeightPct() > 0)
                                ? (cc.getAttributionWeightPct() / explicitSum)
                                : 0.0;
                        m.put(cc.getCategoryId(), w);
                    }
                } else {
                    double share = 1.0 / ccs.size();
                    for (V2CampaignCategory cc : ccs) m.put(cc.getCategoryId(), share);
                }
                return m;
            }
        }

        // 3. Fallback: 100% to deliverable's owning category
        return d.getOwningCategoryId() != null ? Map.of(d.getOwningCategoryId(), 1.0) : Map.of();
    }
}
