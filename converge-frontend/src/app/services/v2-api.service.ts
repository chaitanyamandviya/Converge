import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

export interface V2Workspace {
  id: string;
  type: 'BRAND' | 'AGENCY';
  name: string;
  slug: string;
  currencyCode: string;
  timezone: string;
  createdAt?: string;
}

export interface V2WorkspaceMember {
  id: string;
  workspaceId: string;
  userId: string;
  email: string;
  displayName: string;
  role: 'ORG_MANAGER' | 'CATEGORY_MANAGER';
  status: string;
}

export interface V2Category {
  id: string;
  workspaceId: string;
  name: string;
  slug: string;
  code?: string;
  description?: string;
  status: string;
}

export interface V2CategorySummary {
  id: string;
  name: string;
  code?: string;
  description?: string;
  status: string;
  managers: { memberId: string; name: string; email: string }[];
  campaignsCount: number;
  creatorsCount: number;
  attributedViews: number;
  distinctViews: number;
}

export interface V2Totals {
  deliverablesCount: number;
  totalViews: number;
  totalLikes: number;
  totalComments: number;
  totalSaves?: number | null;
  blendedEngagementRatePct?: number | null;
  compliancePassCount?: number;
  complianceCheckedCount?: number;
}

export interface V2CampaignSummary {
  id: string;
  name: string;
  status: string;
  owningCategoryId: string;
  categories: string[];
  isSharedCollaboration?: boolean;
  deliverablesCount: number;
  totalViews: number;
  engagementRatePct?: number | null;
  targetViews?: number | null;
}

export interface V2CreatorSummary {
  id: string;
  displayName: string;
  owningCategoryId: string;
  categoryName?: string;
  contactEmail?: string;
  notes?: string;
  deliverablesCount: number;
  totalViews: number;
  socialAccounts?: { id: string; platform: 'INSTAGRAM' | 'YOUTUBE'; handle: string }[];
}

export interface V2CreatorPost {
  id: string;
  platform: 'INSTAGRAM' | 'YOUTUBE';
  contentType: string;
  url: string;
  title: string;
  caption?: string;
  thumbnailUrl?: string;
  publishedAt?: string;
  tracked: boolean;
}

export interface V2InstagramReelPreview {
  index: number;
  url: string;
  valid: boolean;
  error?: string;
  requiresCreatorMatch?: boolean;
  handle?: string;
  title?: string;
  caption?: string;
  thumbnailUrl?: string;
  publishedAt?: string;
  viewsCount?: number | null;
  likesCount?: number | null;
  commentsCount?: number | null;
  followersCount?: number | null;
  profileName?: string | null;
  alreadyTracked?: boolean;
  creatorId?: string | null;
  creatorName?: string | null;
  categoryId?: string | null;
  categoryName?: string | null;
}

export interface V2DeliverableView {
  id: string;
  campaignId?: string | null;
  creatorId: string;
  creatorName?: string;
  owningCategoryId: string;
  categoryName?: string;
  platform: 'INSTAGRAM' | 'YOUTUBE';
  contentType: string;
  canonicalUrl: string;
  title?: string;
  caption?: string;
  thumbnailUrl?: string;
  publishedAt?: string;
  viewsCount?: number | null;
  reachCount?: number | null;
  likesCount?: number | null;
  commentsCount?: number | null;
  savesCount?: number | null;
  sharesCount?: number | null;
  hookRatePct?: number | null;
  engagementRatePct?: number | null;
  syncState?: string;
  syncErrorCode?: string;
  syncErrorDetail?: string;
  complianceStatus?: string;
  complianceMissing?: string;
  lastSyncedAt?: string;
  financials?: {
    creatorFee: number;
    clientBillAmount: number;
    currencyCode: string;
  };
}

export interface V2CollaborationRequest {
  id: string;
  requestType: 'CATEGORY_MANAGER_ASSIGN' | 'COLLAB_INTERNAL' | 'COLLAB_EXTERNAL';
  resourceType: 'CATEGORY' | 'CAMPAIGN' | 'CREATOR';
  resourceId: string;
  resourceLabel: string;
  invitingWorkspaceId: string;
  invitingWorkspaceName: string;
  invitingCategoryId?: string;
  invitingCategoryName?: string;
  invitedByEmail: string;
  targetEmail: string;
  permissionLevel: string;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'REVOKED' | 'CANCELLED';
  createdAt: string;
  respondedAt?: string;
}

export interface V2Bootstrap {
  user: { id: string; name: string; email: string };
  hasWorkspace: boolean;
  pendingIncomingCount: number;
  pendingIncoming: V2CollaborationRequest[];
  workspace?: V2Workspace;
  member?: V2WorkspaceMember;
  assignedCategories?: V2Category[];
}

export interface V2Overview {
  workspace: V2Workspace;
  role: 'ORG_MANAGER' | 'CATEGORY_MANAGER';
  totals: V2Totals;
  categories: V2CategorySummary[];
  campaigns: V2CampaignSummary[];
  creators: V2CreatorSummary[];
  recentDeliverables: V2DeliverableView[];
  recentActivity: { kind: 'campaign' | 'creator' | 'deliverable'; id: string; label: string; sub: string; createdAt?: string }[];
}

export interface V2CategoryDetail {
  category: V2Category;
  canManageStructure: boolean;
  canWriteExecution: boolean;
  managers: { memberId: string; name: string; email: string }[];
  pendingManagerInvites: V2CollaborationRequest[];
  totals: V2Totals;
  campaigns: V2CampaignSummary[];
  creators: V2CreatorSummary[];
  deliverables: V2DeliverableView[];
}

export interface V2CampaignDetail {
  campaign: {
    id: string;
    name: string;
    status: string;
    owningCategoryId: string;
    targetViews?: number | null;
    budget?: number | null;
    requiredHashtagsCsv?: string;
    requiredMentionsCsv?: string;
    requireDisclosure?: boolean;
    startDate?: string;
    endDate?: string;
  };
  canWrite: boolean;
  categories: { id: string; name: string; weightPct?: number | null }[];
  totals: V2Totals;
  deliverables: V2DeliverableView[];
  creators: { id: string; displayName: string; contactEmail?: string }[];
  collaborators: V2CollaborationRequest[];
}

export interface V2CreatorDetail {
  creator: {
    id: string;
    displayName: string;
    owningCategoryId: string;
    contactEmail?: string;
    managementContact?: string;
    country?: string;
    niche?: string;
    notes?: string;
  };
  canWrite: boolean;
  canManageCreator?: boolean;
  canAddDeliverables?: boolean;
  socialAccounts: {
    id: string;
    platform: 'INSTAGRAM' | 'YOUTUBE';
    handle: string;
    followersCount?: number | null;
    avatarUrl?: string;
  }[];
  totals: V2Totals;
  deliverables: V2DeliverableView[];
  collaborators: V2CollaborationRequest[];
}

export interface V2DeliverableDetail extends V2DeliverableView {
  canWrite: boolean;
  creator?: { id: string; displayName: string; contactEmail?: string };
  campaign?: { id: string; name: string; requiredHashtagsCsv?: string; requireDisclosure?: boolean };
  snapshots: {
    id: string;
    capturedAt: string;
    viewsCount?: number | null;
    likesCount?: number | null;
    commentsCount?: number | null;
    savesCount?: number | null;
    engagementRatePct?: number | null;
  }[];
}

export interface V2SharedReport {
  id: string;
  publicToken: string;
  title: string;
  campaignId?: string | null;
  createdAt: string;
  expiresAt?: string;
  viewCount?: number;
}

export interface V2RequestsEnvelope {
  incoming: V2CollaborationRequest[];
  sent: V2CollaborationRequest[];
  pendingIncomingCount: number;
}

@Injectable({ providedIn: 'root' })
export class V2ApiService {
  private readonly base = '/api/v2';

  // Instant Stale-While-Revalidate (SWR) in-memory cache for zero-lag navigation
  private bootstrapCache: V2Bootstrap | null = null;
  private overviewCache = new Map<string, V2Overview>();
  private categoryCache = new Map<string, V2CategoryDetail>();
  private campaignCache = new Map<string, V2CampaignDetail>();
  private creatorCache = new Map<string, V2CreatorDetail>();
  private deliverableCache = new Map<string, V2DeliverableDetail>();
  private reportsCache = new Map<string, V2SharedReport[]>();
  private requestsCache: V2RequestsEnvelope | null = null;

  constructor(private http: HttpClient) {}

  peekBootstrap(): V2Bootstrap | null { return this.bootstrapCache; }
  peekOverview(wsId: string): V2Overview | null { return this.overviewCache.get(wsId) || null; }
  peekCategory(wsId: string, catId: string): V2CategoryDetail | null { return this.categoryCache.get(`${wsId}:${catId}`) || null; }
  peekCampaign(wsId: string, campId: string): V2CampaignDetail | null { return this.campaignCache.get(`${wsId}:${campId}`) || null; }
  peekCreator(wsId: string, crId: string): V2CreatorDetail | null { return this.creatorCache.get(`${wsId}:${crId}`) || null; }
  peekDeliverable(wsId: string, dId: string): V2DeliverableDetail | null { return this.deliverableCache.get(`${wsId}:${dId}`) || null; }
  peekReports(wsId: string): V2SharedReport[] | null { return this.reportsCache.get(wsId) || null; }
  peekRequests(): V2RequestsEnvelope | null { return this.requestsCache; }

  clearCache(): void {
    this.bootstrapCache = null;
    this.overviewCache.clear();
    this.categoryCache.clear();
    this.campaignCache.clear();
    this.creatorCache.clear();
    this.deliverableCache.clear();
    this.reportsCache.clear();
    this.requestsCache = null;
  }

  getBootstrap(): Observable<V2Bootstrap> {
    return this.http.get<V2Bootstrap>(`${this.base}/me`).pipe(
      tap(res => { this.bootstrapCache = res; })
    );
  }

  createWorkspace(payload: { name: string; type: 'BRAND' | 'AGENCY'; currencyCode?: string }): Observable<V2Bootstrap> {
    return this.http.post<V2Bootstrap>(`${this.base}/workspaces`, payload).pipe(
      tap(res => { this.bootstrapCache = res; })
    );
  }

  updateWorkspace(workspaceId: string, payload: { name?: string; currencyCode?: string; timezone?: string }): Observable<V2Workspace> {
    return this.http.patch<V2Workspace>(`${this.base}/workspaces/${workspaceId}`, payload).pipe(
      tap(() => { this.bootstrapCache = null; this.overviewCache.delete(workspaceId); })
    );
  }

  getOverview(workspaceId: string): Observable<V2Overview> {
    return this.http.get<V2Overview>(`${this.base}/workspaces/${workspaceId}/overview`).pipe(
      tap(res => this.overviewCache.set(workspaceId, res))
    );
  }

  getCategoryDetail(workspaceId: string, categoryId: string): Observable<V2CategoryDetail> {
    return this.http.get<V2CategoryDetail>(`${this.base}/workspaces/${workspaceId}/categories/${categoryId}`).pipe(
      tap(res => this.categoryCache.set(`${workspaceId}:${categoryId}`, res))
    );
  }

  createCategory(workspaceId: string, payload: { name: string; code?: string; description?: string; managerEmail?: string }): Observable<V2Category> {
    return this.http.post<V2Category>(`${this.base}/workspaces/${workspaceId}/categories`, payload).pipe(
      tap(() => { this.overviewCache.delete(workspaceId); })
    );
  }

  updateCategory(workspaceId: string, categoryId: string, payload: { name?: string; code?: string; description?: string; status?: string }): Observable<V2Category> {
    return this.http.patch<V2Category>(`${this.base}/workspaces/${workspaceId}/categories/${categoryId}`, payload).pipe(
      tap(() => { this.overviewCache.delete(workspaceId); this.categoryCache.delete(`${workspaceId}:${categoryId}`); })
    );
  }

  deleteCategory(workspaceId: string, categoryId: string): Observable<{ deleted: boolean }> {
    return this.http.delete<{ deleted: boolean }>(`${this.base}/workspaces/${workspaceId}/categories/${categoryId}`).pipe(
      tap(() => {
        this.bootstrapCache = null;
        this.overviewCache.delete(workspaceId);
        this.categoryCache.delete(`${workspaceId}:${categoryId}`);
      })
    );
  }

  inviteCategoryManager(workspaceId: string, categoryId: string, email: string): Observable<V2CollaborationRequest> {
    return this.http.post<V2CollaborationRequest>(`${this.base}/workspaces/${workspaceId}/categories/${categoryId}/managers/invite`, { email }).pipe(
      tap(() => { this.categoryCache.delete(`${workspaceId}:${categoryId}`); this.requestsCache = null; })
    );
  }

  removeCategoryManager(workspaceId: string, categoryId: string, memberId: string): Observable<{ removed: boolean }> {
    return this.http.delete<{ removed: boolean }>(`${this.base}/workspaces/${workspaceId}/categories/${categoryId}/managers/${memberId}`).pipe(
      tap(() => { this.categoryCache.delete(`${workspaceId}:${categoryId}`); this.overviewCache.delete(workspaceId); })
    );
  }

  createCampaign(workspaceId: string, payload: {
    name: string;
    categoryId: string;
    categoryIds?: string[];
    categoryWeights?: Record<string, number>;
    targetViews?: number | null;
    budget?: number | null;
    requiredHashtags?: string;
    requiredMentions?: string;
    requireDisclosure?: boolean;
    startDate?: string;
    endDate?: string;
  }): Observable<V2CampaignDetail> {
    return this.http.post<V2CampaignDetail>(`${this.base}/workspaces/${workspaceId}/campaigns`, payload).pipe(
      tap(res => {
        this.overviewCache.delete(workspaceId);
        if (res?.campaign?.id) this.campaignCache.set(`${workspaceId}:${res.campaign.id}`, res);
      })
    );
  }

  getCampaignDetail(workspaceId: string, campaignId: string): Observable<V2CampaignDetail> {
    return this.http.get<V2CampaignDetail>(`${this.base}/workspaces/${workspaceId}/campaigns/${campaignId}`).pipe(
      tap(res => this.campaignCache.set(`${workspaceId}:${campaignId}`, res))
    );
  }

  createCreator(workspaceId: string, payload: {
    displayName: string;
    categoryId: string;
    contactEmail?: string;
    notes?: string;
    instagramHandle?: string;
    youtubeHandle?: string;
  }): Observable<V2CreatorDetail> {
    return this.http.post<V2CreatorDetail>(`${this.base}/workspaces/${workspaceId}/creators`, payload).pipe(
      tap(res => {
        this.overviewCache.delete(workspaceId);
        if (res?.creator?.id) this.creatorCache.set(`${workspaceId}:${res.creator.id}`, res);
      })
    );
  }

  updateCreator(workspaceId: string, creatorId: string, payload: {
    displayName: string;
    managementContact?: string;
  }): Observable<V2CreatorDetail> {
    return this.http.put<V2CreatorDetail>(`${this.base}/workspaces/${workspaceId}/creators/${creatorId}`, payload).pipe(
      tap(res => {
        this.overviewCache.delete(workspaceId);
        this.creatorCache.set(`${workspaceId}:${creatorId}`, res);
      })
    );
  }

  deleteCreator(workspaceId: string, creatorId: string): Observable<{ deleted: boolean }> {
    return this.http.delete<{ deleted: boolean }>(`${this.base}/workspaces/${workspaceId}/creators/${creatorId}`).pipe(
      tap(() => {
        this.overviewCache.delete(workspaceId);
        this.creatorCache.delete(`${workspaceId}:${creatorId}`);
      })
    );
  }

  getCreatorDetail(workspaceId: string, creatorId: string): Observable<V2CreatorDetail> {
    return this.http.get<V2CreatorDetail>(`${this.base}/workspaces/${workspaceId}/creators/${creatorId}`).pipe(
      tap(res => this.creatorCache.set(`${workspaceId}:${creatorId}`, res))
    );
  }

  getCreatorPosts(workspaceId: string, creatorId: string, platform: 'INSTAGRAM' | 'YOUTUBE', limit = 100): Observable<V2CreatorPost[]> {
    const params = new HttpParams().set('platform', platform).set('limit', String(limit));
    return this.http.get<V2CreatorPost[]>(`${this.base}/workspaces/${workspaceId}/creators/${creatorId}/posts`, { params });
  }

  previewInstagramReels(workspaceId: string, items: { url: string; handle?: string; creatorId?: string }[]): Observable<V2InstagramReelPreview[]> {
    return this.http.post<V2InstagramReelPreview[]>(`${this.base}/workspaces/${workspaceId}/instagram/reels/preview`, { items });
  }

  importInstagramReels(workspaceId: string, payload: {
    categoryId?: string | null;
    items: { url: string; handle: string; title?: string; displayName?: string; creatorId?: string | null; allowUnverified?: boolean }[];
  }): Observable<{ created: V2DeliverableView[]; creatorsCreated: number }> {
    return this.http.post<{ created: V2DeliverableView[]; creatorsCreated: number }>(
      `${this.base}/workspaces/${workspaceId}/instagram/reels/import`, payload
    ).pipe(tap(() => {
      this.overviewCache.delete(workspaceId);
      this.creatorCache.clear();
    }));
  }

  addSocialAccount(workspaceId: string, creatorId: string, payload: { platform: 'INSTAGRAM' | 'YOUTUBE'; handle: string }): Observable<any> {
    return this.http.post(`${this.base}/workspaces/${workspaceId}/creators/${creatorId}/accounts`, payload).pipe(
      tap(() => this.creatorCache.delete(`${workspaceId}:${creatorId}`))
    );
  }

  addDeliverable(workspaceId: string, payload: {
    url: string;
    creatorId: string;
    categoryId: string;
    campaignId?: string | null;
    title?: string;
    creatorFee?: number | null;
    clientBillAmount?: number | null;
  }): Observable<V2DeliverableView> {
    return this.http.post<V2DeliverableView>(`${this.base}/workspaces/${workspaceId}/deliverables`, payload).pipe(
      tap(() => {
        this.overviewCache.delete(workspaceId);
        if (payload.campaignId) this.campaignCache.delete(`${workspaceId}:${payload.campaignId}`);
        this.creatorCache.delete(`${workspaceId}:${payload.creatorId}`);
      })
    );
  }

  addDeliverables(workspaceId: string, payload: {
    creatorId: string;
    categoryId: string;
    campaignId?: string | null;
    creatorFee?: number | null;
    posts: { url: string; title?: string }[];
  }): Observable<V2DeliverableView[]> {
    return this.http.post<V2DeliverableView[]>(`${this.base}/workspaces/${workspaceId}/deliverables/bulk`, payload).pipe(
      tap(() => {
        this.overviewCache.delete(workspaceId);
        if (payload.campaignId) this.campaignCache.delete(`${workspaceId}:${payload.campaignId}`);
        this.creatorCache.delete(`${workspaceId}:${payload.creatorId}`);
      })
    );
  }

  getDeliverableDetail(workspaceId: string, deliverableId: string): Observable<V2DeliverableDetail> {
    return this.http.get<V2DeliverableDetail>(`${this.base}/workspaces/${workspaceId}/deliverables/${deliverableId}`).pipe(
      tap(res => this.deliverableCache.set(`${workspaceId}:${deliverableId}`, res))
    );
  }

  deleteDeliverable(workspaceId: string, deliverableId: string, creatorId?: string, campaignId?: string | null, categoryId?: string): Observable<{ deleted: boolean }> {
    return this.http.delete<{ deleted: boolean }>(`${this.base}/workspaces/${workspaceId}/deliverables/${deliverableId}`).pipe(
      tap(() => {
        this.overviewCache.delete(workspaceId);
        this.deliverableCache.delete(`${workspaceId}:${deliverableId}`);
        if (creatorId) this.creatorCache.delete(`${workspaceId}:${creatorId}`);
        if (campaignId) this.campaignCache.delete(`${workspaceId}:${campaignId}`);
        if (categoryId) this.categoryCache.delete(`${workspaceId}:${categoryId}`);
      })
    );
  }

  syncDeliverable(workspaceId: string, deliverableId: string): Observable<V2DeliverableDetail> {
    return this.http.post<V2DeliverableDetail>(`${this.base}/workspaces/${workspaceId}/deliverables/${deliverableId}/sync`, {}).pipe(
      tap(res => this.deliverableCache.set(`${workspaceId}:${deliverableId}`, res))
    );
  }

  upsertFinancials(workspaceId: string, deliverableId: string, payload: { creatorFee?: number | null; clientBillAmount?: number | null; currencyCode?: string }): Observable<any> {
    return this.http.put(`${this.base}/workspaces/${workspaceId}/deliverables/${deliverableId}/financials`, payload).pipe(
      tap(() => this.deliverableCache.delete(`${workspaceId}:${deliverableId}`))
    );
  }

  sendCollaboration(workspaceId: string, payload: {
    resourceType: 'CAMPAIGN' | 'CREATOR';
    resourceId: string;
    targetEmail: string;
    permissionLevel?: 'VIEW' | 'COLLABORATE';
  }): Observable<V2CollaborationRequest> {
    return this.http.post<V2CollaborationRequest>(`${this.base}/workspaces/${workspaceId}/collaborations`, payload).pipe(
      tap(() => { this.requestsCache = null; })
    );
  }

  listRequests(): Observable<V2RequestsEnvelope> {
    return this.http.get<V2RequestsEnvelope>(`${this.base}/requests`).pipe(
      tap(res => { this.requestsCache = res; })
    );
  }

  respondToRequest(requestId: string, action: 'ACCEPT' | 'DECLINE'): Observable<V2CollaborationRequest> {
    return this.http.post<V2CollaborationRequest>(`${this.base}/requests/${requestId}/respond`, { action }).pipe(
      tap(() => this.clearCache())
    );
  }

  cancelOrRevokeRequest(requestId: string): Observable<{ updated: boolean }> {
    return this.http.delete<{ updated: boolean }>(`${this.base}/requests/${requestId}`).pipe(
      tap(() => { this.requestsCache = null; })
    );
  }

  listReports(workspaceId: string): Observable<V2SharedReport[]> {
    return this.http.get<V2SharedReport[]>(`${this.base}/workspaces/${workspaceId}/reports`).pipe(
      tap(res => this.reportsCache.set(workspaceId, res))
    );
  }

  createReport(workspaceId: string, payload: { title: string; campaignId?: string }): Observable<V2SharedReport> {
    return this.http.post<V2SharedReport>(`${this.base}/workspaces/${workspaceId}/reports`, payload).pipe(
      tap(() => this.reportsCache.delete(workspaceId))
    );
  }

  downloadCsv(workspaceId: string, campaignId?: string): Observable<Blob> {
    let params = new HttpParams();
    if (campaignId) params = params.set('campaignId', campaignId);
    return this.http.get(`${this.base}/workspaces/${workspaceId}/exports/csv`, {
      params,
      responseType: 'blob'
    });
  }

  downloadReportCsv(workspaceId: string, reportId: string): Observable<Blob> {
    return this.http.get(`${this.base}/workspaces/${workspaceId}/reports/${reportId}/export.csv`, {
      responseType: 'blob'
    });
  }

  getPublicReport(token: string): Observable<any> {
    return this.http.get(`${this.base}/public/reports/${encodeURIComponent(token)}`);
  }
}
