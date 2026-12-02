import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Brand {
  id: string;
  code: string;
  name: string;
  slug: string;
  domain: string;
  region: string;
  tier: string;
  currency: string;
  locale: string;
  description: string;
  instagramHandle: string;
  contactNumber: string;
  status: 'ACTIVE' | 'PENDING' | 'DRAFT';
  managerName: string;
  managerEmail: string;
  managerRoleTitle: string;
  targetViewsGoal?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface Agency {
  id: string;
  brandId?: string | null;
  code?: string;
  slug?: string;
  domain?: string;
  currency?: string;
  locale?: string;
  instagramHandle?: string;
  description?: string;
  managerId?: string | null;
  targetViewsGoal?: number | null;
  name: string;
  handle: string;
  monogram: string;
  roleBadge: string;
  scopeDescription: string;
  region: string;
  contactName: string;
  contactEmail: string;
  contactNumber?: string;
  creatorsCount: number;
  auditedReelsCount: number;
  status: string;
  connectedAt: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PartnerLinkRecord {
  id: string;
  brandId?: string | null;
  agencyId?: string | null;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'DISCONNECTED';
  initiatedByType: 'BRAND' | 'AGENCY';
  roleBadge: string;
  scopeDescription: string;
  createdAt: string;
  respondedAt?: string | null;
  invitedEmail?: string;
  invitedName?: string;
  partnerType: 'BRAND' | 'AGENCY';
  partnerId?: string | null;
  partnerName: string;
  partnerCode: string;
  partnerEmail: string;
  partnerContactName?: string;
  partnerRegion?: string;
  partnerRegistered: boolean;
}

export interface PartnerLinksBundle {
  connected: PartnerLinkRecord[];
  incomingRequests: PartnerLinkRecord[];
  outgoingRequests: PartnerLinkRecord[];
}

export interface CampaignShareRecord {
  id: string;
  campaignId: string;
  partnerType: 'BRAND' | 'AGENCY';
  partnerId: string;
  partnerName: string;
  canContribute: boolean;
  includeSpend: boolean;
  createdAt: string;
}

export interface DeliverableShareMeta {
  shareId: string;
  shareScope: 'CREATOR' | 'DELIVERABLE';
  sourceOwnerType: 'BRAND' | 'AGENCY';
  sourceOwnerId: string;
  sourceOwnerName: string;
  includeSpend: boolean;
  quotedCost?: number | null;
  targetCampaignId?: string | null;
  readOnly: boolean;
}

export interface DeliverableShareRecord {
  id: string;
  direction: 'OUTGOING' | 'INCOMING';
  shareScope: 'CREATOR' | 'DELIVERABLE';
  creatorId: string;
  creatorName: string;
  creatorHandle: string;
  deliverableId?: string | null;
  deliverableTitle?: string;
  deliverableViews?: number | null;
  deliverableThumbnail?: string | null;
  sourceOwnerType: 'BRAND' | 'AGENCY';
  sourceOwnerId: string;
  sourceOwnerName: string;
  targetType: 'BRAND' | 'AGENCY';
  targetId: string;
  targetName: string;
  targetCampaignId?: string | null;
  targetCampaignName?: string;
  includeSpend: boolean;
  quotedCost?: number | null;
  status: 'ACTIVE' | 'REVOKED';
  createdAt: string;
}

export interface DeliverableSharesBundle {
  outgoing: DeliverableShareRecord[];
  incoming: DeliverableShareRecord[];
}

export interface Creator {
  id: string;
  brandId: string;
  agencyId: string | null;
  agencyName: string;
  agencyBadge: string;
  name: string;
  handle: string;
  email: string;
  avatarUrl: string | null;
  profileUrl?: string | null;
  igUserId?: string | null;
  niche: string;
  bio: string;
  followersDisplay: string;
  followersCount: number;
  followsCount?: number;
  mediaCount?: number;
  sourceType: 'DIRECT' | 'AGENCY';
  campaignName: string;
  reachCount: number;
  auditedReelsCount: number;
  engagementRate: number;
  igConnected?: boolean;
  verified?: boolean;
  category?: string;
  managementHandle?: string;
  country?: string;
  gender?: string;
  ageBracket?: string;
  creatorTraits?: string;
  previousBrandPartners?: string;
  partnershipAdCount?: number;
  accountInteractions30d?: number;
  totalViews30d?: number;
  interactionRate90d?: number;
  hookRate90d?: number;
  postedLast28Days?: boolean;
  topCollaborator?: boolean;
  predictedAdPerformance?: string;
  insightsSource?: string;
  costMode?: 'COLLECTIVE' | 'PER_DELIVERABLE';
  costQuoted?: number | null;
  currency?: string;
  lastSyncedAt?: string;
  status: string;
  demoData?: boolean;
  linkedAt: string;
}

export interface CreatorInsightsBundle {
  creator: Creator;
  deliverables: ReelDeliverable[];
  kpiSummary?: {
    totalViews: number;
    totalLikes: number;
    totalComments: number;
    totalInteractions: number;
    submittedDeliverables: number;
    metricsScope: 'DELIVERABLES' | 'RECENT_MEDIA';
    postsAnalyzedCount: number;
    postsWithViewsCount: number;
    staticPhotoCount?: number;
    avgHookRatePct?: number | null;
    hookMeasuredReelsCount?: number;
  };
  roiBenchmarks?: {
    tier: string;
    followersCount: number;
    followersDisplay: string;
    interactionRatePct: number;
    avgHookRatePct?: number | null;
    hookMeasuredReelsCount?: number;
    avgViewsPerPost: number;
    avgViewsPostCount: number;
    costMode?: 'COLLECTIVE' | 'PER_DELIVERABLE';
    baseRate?: number | null;
    pricedDeliverablesCount?: number;
    costQuoted: number | null;
    currency: string;
    costPer1kFollowers: number | null;
    costPerInteraction: number | null;
    costPerView: number | null;
  };
  insightsOverview: {
    totalFollowers: number;
    totalFollowersDisplay: string;
    accountInteractions30d: number;
    accountInteractionsDisplay: string;
    interactionsWindowLabel?: string;
    totalViews30d: number;
    totalViewsDisplay: string;
    interactionRate90d: number;
  };
  recentMedia?: any[];
  demographics: {
    country: string;
    gender: string;
    ageBracket: string;
  };
  traits: string[];
  associatedBrands?: string[];
  previousBrandPartners: string[];
  metaConfigured: boolean;
}

export interface ReelSnapshotPoint {
  viewsCount: number;
  likesCount: number;
  commentsCount: number;
  savesCount?: number;
  hookRatePct?: number | null;
  deltaViews: number;
  deltaLikes?: number;
  capturedAt: string;
}

export interface ReelDeltaSummary {
  snapshotCount: number;
  viewsDeltaLastSync: number;
  likesDeltaLastSync: number;
  commentsDeltaLastSync: number;
  snapshots: ReelSnapshotPoint[];
}

export interface DeliverableInsightsBundle {
  deliverable: ReelDeliverable;
  creator: Creator;
  snapshots?: ReelSnapshotPoint[];
  derived: {
    totalInteractions: number;
    likeRatePct: number;
    commentRatePct: number;
    viewToFollowerRatioPct: number;
    shareOfCreatorViewsPct: number;
    engagementVsCreatorAvgPct: number;
    hookRatePct?: number | null;
    skipRatePct?: number | null;
    hookRateSource?: string | null;
    creatorAvgHookRatePct?: number | null;
    viewsDeltaLastSync?: number;
    likesDeltaLastSync?: number;
    commentsDeltaLastSync?: number;
    snapshotCount?: number;
    costMode?: 'COLLECTIVE' | 'PER_DELIVERABLE';
    costLabel?: string;
    costQuoted?: number | null;
    costPerView?: number | null;
    costPerInteraction?: number | null;
  };
  metaConfigured: boolean;
}

export interface ReelDeliverable {
  id: string;
  brandId: string;
  creatorId: string;
  creatorHandle: string;
  title: string;
  reelUrl: string;
  igMediaId?: string;
  shortcode?: string;
  mediaType?: string;
  caption?: string;
  thumbnailUrl?: string;
  duration: string;
  costQuoted?: number | null;
  campaignId?: string | null;
  campaignTag?: string;
  demoData?: boolean;
  viewsCount: number;
  reachCount?: number;
  likesCount: number;
  commentsCount: number;
  savesCount?: number;
  sharesCount?: number;
  avgWatchTimeMs?: number;
  hookRatePct?: number | null;
  skipRatePct?: number | null;
  hookRateSource?: string | null;
  engagementRate: number;
  status: string;
  metricsSource?: string;
  publishedAt?: string;
  syncedAt: string;
}

export interface HashtagPerfRow {
  hashtag: string;
  normalizedHashtag?: string;
  reelsCount: number;
  creatorsCount: number;
  totalViews: number;
  avgViews: number;
  totalInteractions: number;
  engagementRate: number;
  avgHookRatePct?: number | null;
}

export interface DeliverableComplianceStatus {
  hashtags: string[];
  hasDisclosure: boolean;
  hasRules: boolean;
  captionPresent: boolean;
  requiredTags: string[];
  missingTags: string[];
  requireDisclosure: boolean;
  disclosureMissing: boolean;
  compliant: boolean;
  containsProfanity: boolean;
  status: 'UNCONFIGURED' | 'NO_CAPTION' | 'COMPLIANT' | 'MISSING_DISCLOSURE' | 'MISSING_TAGS' | 'MISSING_BOTH';
}

export interface CampaignComplianceSummary {
  hasRules: boolean;
  requiredTags: string[];
  requireDisclosure: boolean;
  totalReels: number;
  evaluableReels: number;
  compliantCount: number;
  nonCompliantCount: number;
  missingDisclosureCount: number;
  missingTagsCount: number;
  noCaptionCount: number;
  languageReviewCount?: number;
  complianceRatePct?: number | null;
}

export interface CampaignSummary {
  id: string;
  brandId?: string | null;
  agencyId?: string | null;
  ownerType?: 'BRAND' | 'AGENCY';
  ownerId?: string | null;
  externalClientName?: string;
  name: string;
  status: 'ACTIVE' | 'PLANNING' | 'COMPLETED' | 'DRAFT';
  budgetAmount?: number | null;
  targetViewsGoal?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  briefNotes?: string;
  requiredHashtags?: string;
  requireDisclosure?: boolean;
  complianceSummary?: CampaignComplianceSummary;
  demoData?: boolean;
  createdAt: string;
  creatorsCount: number;
  reelsCount: number;
  viewsCount: number;
  interactionsCount: number;
  spendAmount: number;
  blendedCpv?: number | null;
  engagementRate: number;
  avgHookRatePct?: number | null;
  hookMeasuredReelsCount?: number;
  sharedWithMe?: boolean;
  shareId?: string | null;
  sharedByName?: string;
  sharedByType?: 'BRAND' | 'AGENCY';
  canContribute?: boolean;
  readOnly?: boolean;
}

export interface Campaign {
  id: string;
  brandId?: string | null;
  agencyId?: string | null;
  ownerType?: 'BRAND' | 'AGENCY';
  ownerId?: string | null;
  externalClientName?: string;
  name: string;
  status: 'ACTIVE' | 'PLANNING' | 'COMPLETED' | 'DRAFT';
  budgetAmount?: number | null;
  targetViewsGoal?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  briefNotes?: string;
  requiredHashtags?: string;
  requireDisclosure?: boolean;
  demoData?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignCreatorAssignment {
  id: string;
  campaignId: string;
  brandId: string;
  creatorId: string;
  agreedCost?: number | null;
  expectedReels: number;
  notes?: string;
  demoData?: boolean;
  assignedAt: string;
}

export interface CampaignCreatorEntry {
  assignment?: CampaignCreatorAssignment | null;
  creator: Creator;
  reelsCount: number;
  expectedReels: number;
  viewsCount: number;
  likesCount: number;
  commentsCount: number;
  hookRatePct?: number | null;
  calculatedSpend?: number | null;
  status: 'POSTED' | 'PENDING_POST';
}

export interface CampaignDetailBundle {
  campaign: Campaign;
  brand: { id: string; name: string; currency: string };
  assignedCreators: CampaignCreatorEntry[];
  deliverables: ReelDeliverable[];
  availableCreators?: Creator[];
  reelDeltas?: Record<string, ReelDeltaSummary>;
  complianceSummary?: CampaignComplianceSummary;
  deliverableCompliance?: Record<string, DeliverableComplianceStatus>;
  hashtagAnalytics?: HashtagPerfRow[];
  sharedPartners?: CampaignShareRecord[];
  canManage?: boolean;
  canContribute?: boolean;
  sharedWithMe?: boolean;
  sharedByName?: string;
  stats: {
    viewsDelivered: number;
    totalInteractions: number;
    totalSpend: number;
    budgetRemaining?: number | null;
    budgetUtilizationPct?: number | null;
    goalProgressPct?: number | null;
    blendedCpv?: number | null;
    blendedCpe?: number | null;
    engagementRate: number;
    avgHookRatePct?: number | null;
    hookMeasuredReelsCount?: number;
    assignedCreatorsCount: number;
    postedCreatorsCount: number;
    expectedReelsCount: number;
    deliverablesCount: number;
  };
}

export interface SharedReportRecord {
  id: string;
  brandId: string;
  agencyId?: string | null;
  shareToken: string;
  title: string;
  campaignId?: string | null;
  campaignFilter: string;
  includeSpend: boolean;
  createdBy?: string;
  active: boolean;
  expiresAt?: string | null;
  createdAt: string;
}

export interface PublicReportBundle {
  report: {
    title: string;
    campaignFilter: string;
    includeSpend: boolean;
    avgHookRatePct?: number | null;
    hookMeasuredReelsCount?: number;
    createdAt: string;
    expiresAt: string;
  };
  brand: {
    name: string;
    brandName: string;
    slug: string;
    currency: string;
    targetViewsGoal?: number | null;
  };
  creators: Creator[];
  deliverables: ReelDeliverable[];
  reelDeltas?: Record<string, ReelDeltaSummary>;
}

export interface InstagramStatus {
  configured: boolean;
  hasAccessToken?: boolean;
  hasBusinessAccountId?: boolean;
  hasOAuthApp: boolean;
  hasAppSecretProof?: boolean;
  creatorMarketplaceEnabled?: boolean;
  baseUrl?: string;
  missingEnvVars?: string[];
}

export interface AuditLog {
  id: string;
  brandId: string;
  eventCode: string;
  category: string;
  title: string;
  statusBadge: string;
  description: string;
  actor: string;
  metadataTag: string;
  sha256Hash: string;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  constructor(private http: HttpClient) {}

  searchUsersByEmail(email: string): Observable<any[]> {
    return this.http.get<any[]>('/api/users/search', { params: { email } });
  }

  listBrands(status?: string, search?: string): Observable<Brand[]> {
    let params = new HttpParams();
    if (status && status !== 'ALL') params = params.set('status', status);
    if (search) params = params.set('search', search);
    return this.http.get<Brand[]>('/api/brands', { params });
  }

  provisionBrand(payload: Partial<Brand>): Observable<Brand> {
    return this.http.post<Brand>('/api/brands', payload);
  }

  getBrandOverview(brandId: string): Observable<{
    workspaceType?: 'BRAND' | 'AGENCY';
    brand: Brand;
    agencies: Agency[];
    creators: Creator[];
    recentReels: ReelDeliverable[];
    deliverables?: ReelDeliverable[];
    campaigns?: CampaignSummary[];
    sharedDeliverableMeta?: Record<string, DeliverableShareMeta>;
    sharedCreatorMeta?: Record<string, DeliverableShareMeta>;
    hashtagAnalytics?: HashtagPerfRow[];
    creatorHashtags?: Record<string, string[]>;
    reelDeltas?: Record<string, ReelDeltaSummary>;
    stats: {
      totalReels: number;
      totalReach: number;
      avgEngagement: number;
      avgHookRatePct?: number | null;
      hookMeasuredReelsCount?: number;
      activeAgencies: number;
      totalCreators: number;
    };
  }> {
    return this.http.get<any>(`/api/brands/${brandId}`);
  }

  selfSetupBrand(payload: { name: string; region?: string; currency?: string; instagramHandle?: string; contactNumber?: string; description?: string }): Observable<Brand> {
    return this.http.post<Brand>('/api/brands/self-setup', payload);
  }

  updateBrand(brandId: string, payload: Partial<Brand>): Observable<Brand> {
    return this.http.patch<Brand>(`/api/brands/${brandId}`, payload);
  }

  deleteBrand(brandId: string): Observable<void> {
    return this.http.delete<void>(`/api/brands/${brandId}`);
  }

  listAgencies(brandId: string): Observable<Agency[]> {
    return this.http.get<Agency[]>(`/api/brands/${brandId}/agencies`);
  }

  addAgency(brandId: string, payload: Partial<Agency>): Observable<Agency> {
    return this.http.post<Agency>(`/api/brands/${brandId}/agencies`, payload);
  }

  updateAgencyPermissions(brandId: string, agencyId: string, payload: Partial<Agency>): Observable<Agency> {
    return this.http.patch<Agency>(`/api/brands/${brandId}/agencies/${agencyId}`, payload);
  }

  deleteAgency(brandId: string, agencyId: string): Observable<{ deleted: boolean }> {
    return this.http.delete<{ deleted: boolean }>(`/api/brands/${brandId}/agencies/${agencyId}`);
  }

  listCreators(brandId: string, filters?: { type?: string; agency?: string; search?: string }): Observable<Creator[]> {
    let params = new HttpParams();
    if (filters?.type && filters.type !== 'all') params = params.set('type', filters.type);
    if (filters?.agency && filters.agency !== 'all') params = params.set('agency', filters.agency);
    if (filters?.search) params = params.set('search', filters.search);
    return this.http.get<Creator[]>(`/api/brands/${brandId}/creators`, { params });
  }

  addDirectCreator(brandId: string, payload: Record<string, any>): Observable<Creator> {
    return this.http.post<Creator>(`/api/brands/${brandId}/creators`, payload);
  }

  getCreatorInsights(creatorId: string): Observable<CreatorInsightsBundle> {
    return this.http.get<CreatorInsightsBundle>(`/api/creators/${creatorId}/insights`);
  }

  updateCreatorInsightsProfile(creatorId: string, payload: Record<string, any>): Observable<CreatorInsightsBundle> {
    return this.http.put<CreatorInsightsBundle>(`/api/creators/${creatorId}/insights-profile`, payload);
  }

  deleteCreator(creatorId: string): Observable<{ deleted: boolean }> {
    return this.http.delete<{ deleted: boolean }>(`/api/creators/${creatorId}`);
  }

  listCreatorDeliverables(creatorId: string): Observable<ReelDeliverable[]> {
    return this.http.get<ReelDeliverable[]>(`/api/creators/${creatorId}/deliverables`);
  }

  addReelDeliverable(creatorId: string, payload: { title: string; reelUrl: string; caption?: string; costQuoted?: string | number | null; campaignId?: string | null; campaignTag?: string; hookRatePct?: string | number | null }): Observable<ReelDeliverable> {
    return this.http.post<ReelDeliverable>(`/api/creators/${creatorId}/deliverables`, payload);
  }

  updateDeliverable(deliverableId: string, payload: { title?: string; costQuoted?: number | null; campaignId?: string | null; campaignTag?: string; hookRatePct?: number | null }): Observable<ReelDeliverable> {
    return this.http.put<ReelDeliverable>(`/api/creators/deliverables/${deliverableId}`, payload);
  }

  deleteDeliverable(deliverableId: string): Observable<{ deleted: boolean }> {
    return this.http.delete<{ deleted: boolean }>(`/api/creators/deliverables/${deliverableId}`);
  }

  getDeliverableInsights(deliverableId: string): Observable<DeliverableInsightsBundle> {
    return this.http.get<DeliverableInsightsBundle>(`/api/creators/deliverables/${deliverableId}/insights`);
  }

  getInstagramStatus(): Observable<InstagramStatus> {
    return this.http.get<InstagramStatus>('/api/instagram/status');
  }

  lookupInstagramProfile(handle: string, refresh = false): Observable<any> {
    let params = new HttpParams().set('handle', handle);
    if (refresh) params = params.set('refresh', 'true');
    return this.http.get<any>('/api/instagram/profile', { params });
  }

  fetchInstagramMedia(handle: string, limit = 100, creatorId?: string): Observable<any[]> {
    let params = new HttpParams().set('limit', limit);
    if (handle) params = params.set('handle', handle);
    if (creatorId) params = params.set('creatorId', creatorId);
    return this.http.get<any[]>('/api/instagram/media', { params });
  }

  inspectInstagramReel(reelUrl: string, creatorHandle: string): Observable<any> {
    return this.http.post<any>('/api/instagram/inspect-reel', { reelUrl, creatorHandle });
  }

  syncCreatorInstagram(creatorId: string): Observable<CreatorInsightsBundle & { profileUpdated: boolean; verifiedDeliverables: number }> {
    return this.http.post<any>(`/api/instagram/creators/${creatorId}/sync`, {});
  }

  syncDeliverableInstagram(deliverableId: string): Observable<ReelDeliverable> {
    return this.http.post<ReelDeliverable>(`/api/instagram/deliverables/${deliverableId}/sync`, {});
  }

  syncBrandDeliverables(brandId: string, source?: 'login' | 'manual'): Observable<{ syncedCount: number; verifiedCount?: number; pendingCount?: number; metaConfigured?: boolean; status: string; syncedAt: string }> {
    let params = new HttpParams();
    if (source) params = params.set('source', source);
    return this.http.post<any>(`/api/brands/${brandId}/sync`, {}, { params });
  }

  getInstagramOAuthUrl(state?: string): Observable<{ authorizeUrl: string; redirectUri: string; scopes: string[] }> {
    let params = new HttpParams();
    if (state) params = params.set('state', state);
    return this.http.get<any>('/api/instagram/oauth/authorize-url', { params });
  }

  exchangeInstagramOAuthCode(code: string, state: string): Observable<any> {
    return this.http.post<any>('/api/instagram/oauth/callback', { code, state });
  }

  listAuditLogs(brandId: string, category?: string, search?: string, page = 0, size = 10): Observable<{
    items: AuditLog[];
    total: number;
    page: number;
    size: number;
  }> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (category && category !== 'ALL') params = params.set('category', category);
    if (search) params = params.set('search', search);
    return this.http.get<any>(`/api/brands/${brandId}/audit-logs`, { params });
  }

  exportBrandCsv(brandId: string, campaign?: string): Observable<Blob> {
    let params = new HttpParams();
    if (campaign && campaign !== 'ALL') params = params.set('campaign', campaign);
    return this.http.get(`/api/brands/${brandId}/export`, { params, responseType: 'blob' });
  }

  updateBrandWorkspaceSettings(brandId: string, payload: { targetViewsGoal: number | null }): Observable<Brand> {
    return this.http.patch<Brand>(`/api/brands/${brandId}/settings`, payload);
  }

  bulkImportDeliverables(brandId: string, payload: {
    defaultCreatorId?: string;
    defaultCampaignId?: string | null;
    defaultCampaignTag?: string;
    defaultCostQuoted?: number | string | null;
    items: Array<{ reelUrl: string; creatorHandle?: string; title?: string; costQuoted?: string | number | null; campaignId?: string | null; campaignTag?: string; hookRatePct?: string | number | null }>;
  }): Observable<{
    addedCount: number;
    skippedDuplicatesCount: number;
    failedCount: number;
    createdCreatorsCount: number;
    deliverables: ReelDeliverable[];
    errors: Array<{ row: number; reelUrl: string; reason: string }>;
  }> {
    return this.http.post<any>(`/api/brands/${brandId}/deliverables/bulk`, payload);
  }

  seedDemoCampaign(brandId: string): Observable<{ alreadyLoaded: boolean; creatorsAdded: number; reelsAdded: number }> {
    return this.http.post<any>(`/api/brands/${brandId}/demo-campaign`, {});
  }

  clearDemoCampaign(brandId: string): Observable<{ removedCreators: number; removedReels: number }> {
    return this.http.delete<any>(`/api/brands/${brandId}/demo-campaign`);
  }

  listSharedReports(brandId: string): Observable<SharedReportRecord[]> {
    return this.http.get<SharedReportRecord[]>(`/api/brands/${brandId}/share-reports`);
  }

  createSharedReport(brandId: string, payload: {
    title: string;
    campaignId?: string | null;
    campaignFilter: string;
    includeSpend: boolean;
    expiryDays?: number | null;
  }): Observable<SharedReportRecord> {
    return this.http.post<SharedReportRecord>(`/api/brands/${brandId}/share-reports`, payload);
  }

  revokeSharedReport(brandId: string, reportId: string): Observable<{ revoked: boolean }> {
    return this.http.delete<{ revoked: boolean }>(`/api/brands/${brandId}/share-reports/${reportId}`);
  }

  getPublicSharedReport(token: string): Observable<PublicReportBundle> {
    return this.http.get<PublicReportBundle>(`/api/public/reports/${encodeURIComponent(token)}`);
  }

  listCampaigns(brandId: string): Observable<CampaignSummary[]> {
    return this.http.get<CampaignSummary[]>(`/api/brands/${brandId}/campaigns`);
  }

  createCampaign(brandId: string, payload: {
    name: string;
    status?: string;
    budgetAmount?: number | null;
    targetViewsGoal?: number | null;
    startDate?: string | null;
    endDate?: string | null;
    briefNotes?: string;
    requiredHashtags?: string;
    requireDisclosure?: boolean;
  }): Observable<CampaignDetailBundle> {
    return this.http.post<CampaignDetailBundle>(`/api/brands/${brandId}/campaigns`, payload);
  }

  getCampaignDetail(campaignId: string): Observable<CampaignDetailBundle> {
    return this.http.get<CampaignDetailBundle>(`/api/campaigns/${campaignId}`);
  }

  updateCampaign(campaignId: string, payload: {
    name?: string;
    status?: string;
    budgetAmount?: number | null;
    targetViewsGoal?: number | null;
    startDate?: string | null;
    endDate?: string | null;
    briefNotes?: string;
    requiredHashtags?: string;
    requireDisclosure?: boolean;
  }): Observable<CampaignDetailBundle> {
    return this.http.patch<CampaignDetailBundle>(`/api/campaigns/${campaignId}`, payload);
  }

  deleteCampaign(campaignId: string): Observable<{ deleted: boolean }> {
    return this.http.delete<{ deleted: boolean }>(`/api/campaigns/${campaignId}`);
  }

  assignCreatorToCampaign(campaignId: string, payload: {
    creatorId: string;
    agreedCost?: number | null;
    expectedReels?: number;
    notes?: string;
  }): Observable<CampaignCreatorAssignment> {
    return this.http.post<CampaignCreatorAssignment>(`/api/campaigns/${campaignId}/creators`, payload);
  }

  removeCreatorFromCampaign(campaignId: string, creatorId: string): Observable<{ removed: boolean }> {
    return this.http.delete<{ removed: boolean }>(`/api/campaigns/${campaignId}/creators/${creatorId}`);
  }

  // ==================== STANDALONE AGENCY WORKSPACES ====================

  listStandaloneAgencies(status?: string, search?: string): Observable<Agency[]> {
    let params = new HttpParams();
    if (status && status !== 'ALL') params = params.set('status', status);
    if (search) params = params.set('search', search);
    return this.http.get<Agency[]>('/api/agencies', { params });
  }

  createStandaloneAgency(payload: Partial<Agency> & { name: string }): Observable<Agency> {
    return this.http.post<Agency>('/api/agencies', payload);
  }

  getAgencyOverview(agencyId: string): Observable<{
    workspaceType: 'AGENCY';
    agency: Agency;
    brand: Brand;
    connectedBrands: Brand[];
    agencies: Agency[];
    creators: Creator[];
    recentReels: ReelDeliverable[];
    deliverables: ReelDeliverable[];
    campaigns: CampaignSummary[];
    sharedDeliverableMeta?: Record<string, DeliverableShareMeta>;
    sharedCreatorMeta?: Record<string, DeliverableShareMeta>;
    hashtagAnalytics?: HashtagPerfRow[];
    creatorHashtags?: Record<string, string[]>;
    reelDeltas?: Record<string, ReelDeltaSummary>;
    stats: {
      totalReels: number;
      totalReach: number;
      avgEngagement: number;
      avgHookRatePct?: number | null;
      hookMeasuredReelsCount?: number;
      connectedBrands: number;
      activeAgencies: number;
      totalCreators: number;
    };
  }> {
    return this.http.get<any>(`/api/agencies/${agencyId}`);
  }

  updateStandaloneAgency(agencyId: string, payload: Partial<Agency>): Observable<Agency> {
    return this.http.patch<Agency>(`/api/agencies/${agencyId}`, payload);
  }

  updateAgencySettings(agencyId: string, payload: Record<string, any>): Observable<Agency> {
    return this.http.patch<Agency>(`/api/agencies/${agencyId}/settings`, payload);
  }

  deleteStandaloneAgency(agencyId: string): Observable<{ deleted: boolean }> {
    return this.http.delete<{ deleted: boolean }>(`/api/agencies/${agencyId}`);
  }

  addAgencyCreator(agencyId: string, payload: Record<string, any>): Observable<Creator> {
    return this.http.post<Creator>(`/api/agencies/${agencyId}/creators`, payload);
  }

  syncAgencyDeliverables(agencyId: string): Observable<{ syncedCount: number; verifiedCount?: number; pendingCount?: number; metaConfigured?: boolean; status: string; syncedAt: string }> {
    return this.http.post<any>(`/api/agencies/${agencyId}/sync`, {});
  }

  bulkImportAgencyDeliverables(agencyId: string, payload: {
    defaultCreatorId?: string;
    defaultCampaignId?: string | null;
    defaultCampaignTag?: string;
    defaultCostQuoted?: number | string | null;
    items: Array<{ reelUrl: string; creatorHandle?: string; title?: string; costQuoted?: string | number | null; campaignId?: string | null; campaignTag?: string; hookRatePct?: string | number | null }>;
  }): Observable<{
    addedCount: number;
    skippedDuplicatesCount: number;
    failedCount: number;
    createdCreatorsCount: number;
    deliverables: ReelDeliverable[];
    errors: Array<{ row: number; reelUrl: string; reason: string }>;
  }> {
    return this.http.post<any>(`/api/agencies/${agencyId}/deliverables/bulk`, payload);
  }

  createAgencyCampaign(agencyId: string, payload: {
    name: string;
    externalClientName?: string;
    status?: string;
    budgetAmount?: number | null;
    targetViewsGoal?: number | null;
    startDate?: string | null;
    endDate?: string | null;
    briefNotes?: string;
    requiredHashtags?: string;
    requireDisclosure?: boolean;
  }): Observable<CampaignSummary> {
    return this.http.post<CampaignSummary>(`/api/agencies/${agencyId}/campaigns`, payload);
  }

  updateAgencyCampaign(agencyId: string, campaignId: string, payload: {
    name?: string;
    externalClientName?: string;
    status?: string;
    budgetAmount?: number | null;
    targetViewsGoal?: number | null;
    startDate?: string | null;
    endDate?: string | null;
    briefNotes?: string;
    requiredHashtags?: string;
    requireDisclosure?: boolean;
  }): Observable<CampaignSummary> {
    return this.http.put<CampaignSummary>(`/api/agencies/${agencyId}/campaigns/${campaignId}`, payload);
  }

  deleteAgencyCampaign(agencyId: string, campaignId: string): Observable<{ deleted: boolean }> {
    return this.http.delete<{ deleted: boolean }>(`/api/agencies/${agencyId}/campaigns/${campaignId}`);
  }

  assignCreatorToAgencyCampaign(agencyId: string, campaignId: string, payload: {
    creatorId: string;
    agreedCost?: number | null;
    expectedReels?: number;
    notes?: string;
  }): Observable<CampaignCreatorAssignment> {
    return this.http.post<CampaignCreatorAssignment>(`/api/agencies/${agencyId}/campaigns/${campaignId}/creators`, payload);
  }

  removeCreatorFromAgencyCampaign(agencyId: string, campaignId: string, creatorId: string): Observable<{ removed: boolean }> {
    return this.http.delete<{ removed: boolean }>(`/api/agencies/${agencyId}/campaigns/${campaignId}/creators/${creatorId}`);
  }

  listAgencySharedReports(agencyId: string): Observable<SharedReportRecord[]> {
    return this.http.get<SharedReportRecord[]>(`/api/agencies/${agencyId}/share-reports`);
  }

  createAgencySharedReport(agencyId: string, payload: {
    title: string;
    campaignId?: string | null;
    campaignFilter: string;
    includeSpend: boolean;
    expiryDays?: number | null;
  }): Observable<SharedReportRecord> {
    return this.http.post<SharedReportRecord>(`/api/agencies/${agencyId}/share-reports`, payload);
  }

  revokeAgencySharedReport(agencyId: string, reportId: string): Observable<{ revoked: boolean }> {
    return this.http.delete<{ revoked: boolean }>(`/api/agencies/${agencyId}/share-reports/${reportId}`);
  }

  listAgencyAuditLogs(agencyId: string, category?: string, search?: string, page = 0, size = 10): Observable<{
    items: AuditLog[];
    total: number;
    page: number;
    size: number;
  }> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (category && category !== 'ALL') params = params.set('category', category);
    if (search) params = params.set('search', search);
    return this.http.get<any>(`/api/agencies/${agencyId}/audit-logs`, { params });
  }

  exportAgencyCsv(agencyId: string, campaign?: string): Observable<Blob> {
    let params = new HttpParams();
    if (campaign && campaign !== 'ALL') params = params.set('campaign', campaign);
    return this.http.get(`/api/agencies/${agencyId}/export`, { params, responseType: 'blob' });
  }

  // ==================== BRAND <-> AGENCY COLLABORATIONS ====================

  listPartnerLinks(workspaceType: 'BRAND' | 'AGENCY', workspaceId: string): Observable<PartnerLinksBundle> {
    const params = new HttpParams().set('workspaceType', workspaceType).set('workspaceId', workspaceId);
    return this.http.get<PartnerLinksBundle>('/api/collaborations/links', { params });
  }

  invitePartner(payload: {
    workspaceType: 'BRAND' | 'AGENCY';
    workspaceId: string;
    partnerIdentifier: string;
    partnerName?: string;
    roleBadge?: string;
    scopeDescription?: string;
  }): Observable<PartnerLinkRecord> {
    return this.http.post<PartnerLinkRecord>('/api/collaborations/links/invite', payload);
  }

  acceptPartnerLink(linkId: string): Observable<PartnerLinkRecord> {
    return this.http.post<PartnerLinkRecord>(`/api/collaborations/links/${linkId}/accept`, {});
  }

  declinePartnerLink(linkId: string): Observable<PartnerLinkRecord> {
    return this.http.post<PartnerLinkRecord>(`/api/collaborations/links/${linkId}/decline`, {});
  }

  disconnectPartnerLink(linkId: string): Observable<{ disconnected: boolean; revokedCampaignShares: number; revokedDeliverableShares: number }> {
    return this.http.post<any>(`/api/collaborations/links/${linkId}/disconnect`, {});
  }

  getUnifiedCampaignDetail(campaignId: string): Observable<CampaignDetailBundle> {
    return this.http.get<CampaignDetailBundle>(`/api/collaborations/campaigns/${campaignId}/detail`);
  }

  listCampaignShares(campaignId: string): Observable<CampaignShareRecord[]> {
    return this.http.get<CampaignShareRecord[]>(`/api/collaborations/campaigns/${campaignId}/shares`);
  }

  shareCampaign(campaignId: string, payload: { partnerId: string; includeSpend: boolean }): Observable<CampaignShareRecord> {
    return this.http.post<CampaignShareRecord>(`/api/collaborations/campaigns/${campaignId}/share`, payload);
  }

  revokeCampaignShare(campaignId: string, shareId: string): Observable<{ revoked: boolean }> {
    return this.http.delete<{ revoked: boolean }>(`/api/collaborations/campaigns/${campaignId}/shares/${shareId}`);
  }

  contributeToSharedCampaign(campaignId: string, payload: {
    agencyId: string;
    creatorId: string;
    deliverableIds?: string[];
    expectedReels?: number;
    includeSpend: boolean;
    quotedCost?: number | null;
  }): Observable<{ contributed: boolean; sharesCreated: number }> {
    return this.http.post<any>(`/api/collaborations/campaigns/${campaignId}/contribute`, payload);
  }

  listDeliverableShares(workspaceType: 'BRAND' | 'AGENCY', workspaceId: string): Observable<DeliverableSharesBundle> {
    const params = new HttpParams().set('workspaceType', workspaceType).set('workspaceId', workspaceId);
    return this.http.get<DeliverableSharesBundle>('/api/collaborations/shares', { params });
  }

  createDeliverableShares(payload: {
    sourceOwnerType: 'BRAND' | 'AGENCY';
    sourceOwnerId: string;
    targetId: string;
    shareScope: 'CREATOR' | 'DELIVERABLE';
    creatorId: string;
    deliverableIds?: string[];
    includeSpend: boolean;
    quotedCost?: number | null;
  }): Observable<DeliverableShareRecord[]> {
    return this.http.post<DeliverableShareRecord[]>('/api/collaborations/shares', payload);
  }

  updateDeliverableShare(shareId: string, payload: {
    includeSpend?: boolean;
    quotedCost?: number | null;
    targetCampaignId?: string | null;
  }): Observable<DeliverableShareRecord> {
    return this.http.patch<DeliverableShareRecord>(`/api/collaborations/shares/${shareId}`, payload);
  }

  revokeDeliverableShare(shareId: string): Observable<{ revoked: boolean }> {
    return this.http.delete<{ revoked: boolean }>(`/api/collaborations/shares/${shareId}`);
  }
}
