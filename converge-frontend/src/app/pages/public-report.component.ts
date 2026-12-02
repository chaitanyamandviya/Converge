import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { LucideExternalLink, LucidePrinter } from '@lucide/angular';
import { ApiService, PublicReportBundle } from '../services/api.service';
import { SeoService } from '../services/seo.service';
import { ThemeService } from '../services/theme.service';
import { ConvergeMarkComponent } from '../components/converge-mark.component';
import { V2ApiService } from '../services/v2-api.service';
import { safeExternalUrl } from '../utils/url-safety';

interface NormalizedReport {
  workspaceName: string;
  title: string;
  createdAt?: string;
  totals: {
    deliverablesCount: number;
    totalViews: number | null;
    totalLikes: number | null;
    totalComments: number | null;
    totalSaves?: number | null;
    blendedEngagementRatePct?: number | null;
  };
  deliverables: {
    id: string;
    title: string;
    creatorName: string;
    platform: string;
    canonicalUrl: string;
    viewsCount?: number | null;
    likesCount?: number | null;
    commentsCount?: number | null;
    savesCount?: number | null;
    engagementRatePct?: number | null;
    publishedAt?: string;
  }[];
}

@Component({
  selector: 'app-public-report',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ConvergeMarkComponent, LucideExternalLink, LucidePrinter],
  styles: [`
    :host {
      display: block;
      font-family: "DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .kumo-rpt {
      --km-bg: var(--cv-canvas);
      --km-tile: var(--cv-card-alt);
      --km-border: var(--cv-border-soft);
      --km-border-med: var(--cv-border-strong);
      --km-text: var(--cv-ink);
      --km-muted: var(--cv-ink-muted);
      --km-primary: var(--cv-accent);
      --km-primary-hover: var(--cv-accent-hover);
      --km-primary-ink: var(--cv-on-accent);
      background: var(--km-bg);
      color: var(--km-text);
    }
    .km-tile { background: var(--km-tile); }
    .km-border { border-color: var(--km-border); }
    .km-border-med { border-color: var(--km-border-med); }
    .km-muted { color: var(--km-muted); }
    .km-mark { background: var(--km-primary); color: var(--km-primary-ink); }
    .km-primary-btn { background: var(--km-primary); color: var(--km-primary-ink); transition: background-color 140ms ease; }
    .km-primary-btn:hover { background: var(--km-primary-hover); }
    @media print {
      .cv-print-hide { display: none !important; }
    }
  `],
  template: `
    <div class="kumo-rpt min-h-screen flex flex-col" [class.kumo-dark]="isDark()">
      <header class="h-12 px-5 border-b km-border flex items-center justify-between gap-4 cv-print-hide">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="flex items-center justify-center shrink-0"><app-converge-mark [size]="20" /></span>
          <span class="text-[13px] font-medium truncate">{{ report()?.workspaceName || 'Converge Report' }}</span>
        </div>

        @if (report()) {
          <button type="button" (click)="printReport()"
                  class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer inline-flex items-center gap-1.5">
            <svg lucidePrinter [size]="14" [strokeWidth]="1.75"></svg>
            <span>Print / Save PDF</span>
          </button>
        }
      </header>

      <main class="flex-1 w-full max-w-[920px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
        @if (loading()) {
          <div class="space-y-6">
            <div class="space-y-2">
              <div class="km-skeleton h-3.5 w-36"></div>
              <div class="km-skeleton h-7 w-72"></div>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div class="km-skeleton h-20 rounded-[8px]"></div>
              <div class="km-skeleton h-20 rounded-[8px]"></div>
              <div class="km-skeleton h-20 rounded-[8px]"></div>
              <div class="km-skeleton h-20 rounded-[8px]"></div>
            </div>
            <div class="space-y-2">
              <div class="km-skeleton h-14"></div>
              <div class="km-skeleton h-14"></div>
              <div class="km-skeleton h-14"></div>
            </div>
          </div>
        } @else if (errorMsg()) {
          <div class="max-w-[460px] mx-auto my-16 p-7 rounded-[8px] border km-border text-center space-y-2.5">
            <h1 class="text-[18px] font-semibold">Report unavailable</h1>
            <p class="text-[13px] km-muted leading-relaxed">{{ errorMsg() }}</p>
          </div>
        } @else if (report(); as r) {
          <div class="space-y-1">
            <p class="text-[12.5px] km-muted">
              {{ r.workspaceName }} @if (r.createdAt) { · Shared {{ r.createdAt | date:'MMM d, y' }} }
            </p>
            <h1 class="text-[24px] font-semibold tracking-[-0.025em]">{{ r.title }}</h1>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
            <div class="p-4 rounded-[8px] km-tile">
              <div class="text-[12px] km-muted">Views</div>
              <div class="text-[22px] font-semibold mt-1 tracking-tight">{{ fmtNum(r.totals.totalViews) }}</div>
            </div>
            <div class="p-4 rounded-[8px] km-tile">
              <div class="text-[12px] km-muted">Likes</div>
              <div class="text-[22px] font-semibold mt-1 tracking-tight">{{ fmtNum(r.totals.totalLikes) }}</div>
            </div>
            <div class="p-4 rounded-[8px] km-tile">
              <div class="text-[12px] km-muted">Comments</div>
              <div class="text-[22px] font-semibold mt-1 tracking-tight">{{ fmtNum(r.totals.totalComments) }}</div>
            </div>
            <div class="p-4 rounded-[8px] km-tile">
              <div class="text-[12px] km-muted">Engagement</div>
              <div class="text-[22px] font-semibold mt-1 tracking-tight">{{ fmtPct(r.totals.blendedEngagementRatePct) }}</div>
            </div>
          </div>

          <div class="space-y-3">
            <div class="flex items-center justify-between text-[13px]">
              <h2 class="font-medium">Deliverables</h2>
              <span class="km-muted tabular-nums">{{ r.deliverables.length }} tracked</span>
            </div>

            <div class="divide-y border-t border-b km-border tabular-nums">
              @if (r.deliverables.length === 0) {
                <div class="py-10 text-center text-[13px] km-muted">No deliverables in this report yet.</div>
              } @else {
                @for (d of r.deliverables; track d.id) {
                  <div class="py-3.5 px-1 flex items-center justify-between gap-4 km-border">
                    <div class="min-w-0">
                      <div class="text-[13.5px] font-medium truncate">{{ d.title }}</div>
                      <div class="text-[12px] km-muted mt-0.5">
                        {{ d.creatorName }} · {{ d.platform }}
                        @if (d.publishedAt) { · {{ d.publishedAt | date:'MMM d, y' }} }
                      </div>
                    </div>
                    <div class="flex items-center gap-6 shrink-0 text-[13px]">
                      <div class="text-right">
                        <div class="font-medium">{{ fmtMetric(d.viewsCount) }}</div>
                        <div class="text-[11.5px] km-muted">views</div>
                      </div>
                      <div class="text-right hidden sm:block">
                        <div class="font-medium">{{ fmtMetric(d.likesCount) }}</div>
                        <div class="text-[11.5px] km-muted">likes</div>
                      </div>
                      <div class="text-right hidden sm:block">
                        <div class="font-medium">{{ fmtPct(d.engagementRatePct) }}</div>
                        <div class="text-[11.5px] km-muted">engagement</div>
                      </div>
                      @if (safeUrl(d.canonicalUrl); as href) {
                        <a [href]="href" target="_blank" rel="noopener noreferrer"
                           class="opacity-55 hover:opacity-100 cv-print-hide" title="Open post">
                          <svg lucideExternalLink [size]="14" [strokeWidth]="1.7"></svg>
                        </a>
                      }
                    </div>
                  </div>
                }
              }
            </div>
          </div>
        }
      </main>
    </div>
  `
})
export class PublicReportComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly v2Api = inject(V2ApiService);
  private readonly v1Api = inject(ApiService);
  private readonly themeSvc = inject(ThemeService);
  private readonly seo = inject(SeoService);

  readonly loading = signal(true);
  readonly errorMsg = signal('');
  readonly report = signal<NormalizedReport | null>(null);
  readonly isDark = computed(() => this.themeSvc.theme() === 'dark');

  ngOnInit(): void {
    const token = this.route.snapshot.paramMap.get('token') || '';
    if (!token) {
      this.loading.set(false);
      this.errorMsg.set('This report link is invalid.');
      return;
    }

    this.v2Api.getPublicReport(token).subscribe({
      next: data => {
        const mapped = this.mapV2(data);
        this.report.set(mapped);
        this.seo.update({
          title: `${mapped.title} — Converge`,
          description: `${mapped.workspaceName} campaign report on Converge.`,
          path: `/report/${token}`,
          robots: 'noindex, nofollow'
        });
        this.loading.set(false);
      },
      error: () => {
        // Fallback to V1 public reports for legacy shared links
        this.v1Api.getPublicSharedReport(token).subscribe({
          next: (bundle: PublicReportBundle) => {
            const mapped = this.mapV1(bundle);
            this.report.set(mapped);
            this.seo.update({
              title: `${mapped.title} — Converge`,
              description: `${mapped.workspaceName} campaign report on Converge.`,
              path: `/report/${token}`,
              robots: 'noindex, nofollow'
            });
            this.loading.set(false);
          },
          error: (err: any) => {
            this.loading.set(false);
            this.errorMsg.set(err?.error?.error || 'This report link is invalid or has expired.');
          }
        });
      }
    });
  }

  printReport(): void {
    if (typeof window !== 'undefined') window.print();
  }

  safeUrl(raw?: string): string | null {
    return safeExternalUrl(raw || '');
  }

  fmtNum(v?: number | null): string {
    if (v === null || v === undefined) return '—';
    return Math.round(v).toLocaleString('en-US');
  }

  fmtMetric(v?: number | null): string {
    if (v === null || v === undefined) return '—';
    return Math.round(v).toLocaleString('en-US');
  }

  fmtPct(v?: number | null): string {
    if (v === null || v === undefined) return '—';
    if (v === 0) return '0%';
    return `${v.toFixed(1)}%`;
  }

  private mapV2(raw: any): NormalizedReport {
    const delivs: any[] = Array.isArray(raw?.deliverables) ? raw.deliverables : [];
    const totals = raw?.totals || {};
    return {
      workspaceName: raw?.workspace?.name || 'Converge',
      title: raw?.report?.title || 'Campaign Report',
      createdAt: raw?.report?.createdAt,
      totals: {
        deliverablesCount: totals.deliverablesCount ?? delivs.length,
        totalViews: totals.totalViews ?? null,
        totalLikes: totals.totalLikes ?? null,
        totalComments: totals.totalComments ?? null,
        totalSaves: totals.totalSaves ?? null,
        blendedEngagementRatePct: totals.blendedEngagementRatePct ?? null
      },
      deliverables: delivs.map(d => ({
        id: d.id,
        title: d.title || 'Tracked deliverable',
        creatorName: d.creatorName || 'Creator',
        platform: (d.platform || '').toUpperCase() === 'YOUTUBE' ? 'YouTube' : 'Instagram',
        canonicalUrl: d.canonicalUrl || '',
        viewsCount: d.viewsCount ?? null,
        likesCount: d.likesCount ?? null,
        commentsCount: d.commentsCount ?? null,
        savesCount: d.savesCount ?? null,
        engagementRatePct: d.engagementRatePct ?? null,
        publishedAt: d.publishedAt
      }))
    };
  }

  private mapV1(bundle: PublicReportBundle): NormalizedReport {
    const creatorById = new Map((bundle.creators || []).map(c => [c.id, c.name || c.handle || 'Creator']));
    const delivs = bundle.deliverables || [];
    let views = 0, likes = 0, comments = 0;
    let viewsComplete = true, likesComplete = true, commentsComplete = true;
    const rows = delivs.map(d => {
      const v = d.viewsCount;
      const l = d.likesCount;
      const c = d.commentsCount;
      if (v == null) viewsComplete = false; else views += v;
      if (l == null) likesComplete = false; else likes += l;
      if (c == null) commentsComplete = false; else comments += c;
      const er = v != null && l != null && c != null && v > 0 ? ((l + c) / v) * 100 : null;
      return {
        id: d.id,
        title: d.title || 'Tracked deliverable',
        creatorName: creatorById.get(d.creatorId) || 'Creator',
        platform: 'Instagram',
        canonicalUrl: d.reelUrl || '',
        viewsCount: d.viewsCount ?? null,
        likesCount: d.likesCount ?? null,
        commentsCount: d.commentsCount ?? null,
        savesCount: null,
        engagementRatePct: er,
        publishedAt: d.publishedAt
      };
    });
    return {
      workspaceName: bundle.brand?.name || 'Converge',
      title: bundle.report?.title || 'Campaign Report',
      createdAt: bundle.report?.createdAt,
      totals: {
        deliverablesCount: rows.length,
        totalViews: viewsComplete ? views : null,
        totalLikes: likesComplete ? likes : null,
        totalComments: commentsComplete ? comments : null,
        blendedEngagementRatePct: viewsComplete && likesComplete && commentsComplete && views > 0 ? ((likes + comments) / views) * 100 : null
      },
      deliverables: rows
    };
  }
}
