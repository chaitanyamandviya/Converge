import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { LucideChevronRight, LucideRefreshCw, LucideSearch, LucideX } from '@lucide/angular';
import { AdminBreadcrumb, AdminKumoShellComponent } from '../components/admin-kumo-shell.component';
import { AgencyDetailsModalComponent } from '../components/agency-details-modal.component';
import { AgencyFormModalComponent, AgencyFormPayload } from '../components/agency-form-modal.component';
import { ConfirmModalComponent } from '../components/confirm-modal.component';
import {
  CountryPickerComponent,
  enforcePhoneKeydown,
  findCountryByIso,
  splitPhoneNumber,
  validatePhoneDigits
} from '../components/country-picker.component';
import { Agency, ApiService, AuditLog, Brand, Creator, ReelDeliverable } from '../services/api.service';
import { DashboardExitAware, DashboardExitController } from '../services/auth.guard';
import { AuthService } from '../services/auth.service';
import { SeoService } from '../services/seo.service';
import { formatAuditSummary, formatAuditTitle } from '../utils/audit-format';

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

@Component({
  selector: 'app-admin-brand-details',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    AdminKumoShellComponent,
    ConfirmModalComponent,
    AgencyFormModalComponent,
    AgencyDetailsModalComponent,
    CountryPickerComponent,
    LucideSearch,
    LucideChevronRight,
    LucideRefreshCw,
    LucideX
  ],
  styles: [`
    .km-tile { background: var(--km-tile); }
    .km-row-btn { transition: background-color 140ms ease; }
    .km-row-btn:hover { background: var(--km-hover); }
    .km-primary-btn { background: var(--km-primary); color: var(--km-primary-ink); transition: background-color 140ms ease; }
    .km-primary-btn:hover { background: var(--km-primary-hover); }
    .km-border { border-color: var(--km-border); }
    .km-border-med { border-color: var(--km-border-med); }
    .km-text { color: var(--km-text); }
    .km-muted { color: var(--km-muted); }
    .km-subtle { color: var(--km-subtle); }
    .km-bg { background: var(--km-bg); }
    .km-shadow { box-shadow: var(--km-shadow); }
    .km-search-shell {
      background: var(--km-bg);
      border-color: var(--km-border-med);
      transition: box-shadow 150ms ease, border-color 150ms ease;
    }
    .km-search-shell:focus-within {
      border-color: var(--km-ring-border);
      box-shadow: 0 0 0 3px var(--km-ring);
    }
    .km-input {
      background: var(--km-bg);
      border-color: var(--km-border-med);
      color: var(--km-text);
      transition: border-color 140ms ease, box-shadow 140ms ease;
    }
    .km-input:focus {
      outline: none;
      border-color: var(--km-ring-border);
      box-shadow: 0 0 0 3px var(--km-ring);
    }
    .km-fade { animation: kmFade 160ms cubic-bezier(0.22, 1, 0.36, 1); }
    @keyframes kmFade { from { opacity: 0; transform: translateY(3px); } to { opacity: 1; transform: translateY(0); } }
  `],
  template: `
    <app-admin-kumo-shell
      activeNav="brands"
      [breadcrumbs]="breadcrumbs()"
      (signOutRequest)="showSignOutConfirm.set(true)">

      @if (!loaded()) {
        <div class="w-full max-w-[920px] space-y-6">
          <div class="flex items-center justify-between gap-4">
            <div class="space-y-2"><div class="km-skeleton h-6 w-48"></div><div class="km-skeleton h-3.5 w-36"></div></div>
            <div class="km-skeleton h-8 w-28"></div>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div class="km-skeleton h-20 rounded-[8px]"></div>
            <div class="km-skeleton h-20 rounded-[8px]"></div>
            <div class="km-skeleton h-20 rounded-[8px]"></div>
            <div class="km-skeleton h-20 rounded-[8px]"></div>
          </div>
          <div class="space-y-2"><div class="km-skeleton h-14"></div><div class="km-skeleton h-14"></div></div>
        </div>
      } @else if (brand(); as b) {
        <div class="w-full max-w-[920px] space-y-6 km-fade">
          @if (toastMsg()) {
            <div class="px-3.5 py-2.5 rounded-[8px] border km-border-med km-tile text-[12.5px] flex items-center justify-between gap-3">
              <span>{{ toastMsg() }}</span>
              <button type="button" (click)="toastMsg.set('')" class="opacity-60 hover:opacity-100 cursor-pointer">
                <svg lucideX [size]="14" [strokeWidth]="1.75"></svg>
              </button>
            </div>
          }

          <!-- Header -->
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 class="text-[22px] font-semibold tracking-[-0.02em]">{{ b.name }}</h1>
              <p class="text-[13px] km-muted mt-0.5">
                {{ b.status === 'DRAFT' ? 'Draft' : 'Active' }} · {{ b.managerName || 'No manager' }}
                @if (b.managerEmail) { · {{ b.managerEmail }} }
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              @if (b.status === 'DRAFT') {
                <button type="button" (click)="activateBrand()"
                        class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer">
                  Activate
                </button>
              }
              <button type="button" (click)="openEditModal()"
                      class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer km-row-btn">
                Edit
              </button>
              <button type="button" (click)="exportCsv()"
                      class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer km-row-btn">
                Download CSV
              </button>
              <button type="button" (click)="showDeleteModal.set(true)"
                      class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] text-cv-danger-ink cursor-pointer km-row-btn">
                Delete
              </button>
            </div>
          </div>

          <!-- Quiet Underline Tabs -->
          <div class="flex items-center gap-5 border-b km-border text-[13px] overflow-x-auto no-scrollbar">
            @for (tab of tabs; track tab.key) {
              <button type="button" (click)="switchTab(tab.key)"
                      class="pb-2.5 border-b-[1.5px] cursor-pointer transition-colors whitespace-nowrap"
                      [style.border-color]="activeTab() === tab.key ? 'var(--km-text)' : 'transparent'"
                      [class.km-text]="activeTab() === tab.key"
                      [class.font-medium]="activeTab() === tab.key"
                      [class.km-muted]="activeTab() !== tab.key">
                {{ tab.label }}
              </button>
            }
          </div>

          <!-- TAB: OVERVIEW -->
          @if (activeTab() === 'overview') {
            <div class="space-y-6">
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                <div class="p-4 rounded-[8px] km-tile">
                  <div class="text-[12px] km-muted">Views</div>
                  <div class="text-[22px] font-semibold mt-1 tracking-tight">{{ formatNum(stats().totalViews || 0) }}</div>
                </div>
                <div class="p-4 rounded-[8px] km-tile">
                  <div class="text-[12px] km-muted">Deliverables</div>
                  <div class="text-[22px] font-semibold mt-1 tracking-tight">{{ stats().totalReels || 0 }}</div>
                </div>
                <div class="p-4 rounded-[8px] km-tile">
                  <div class="text-[12px] km-muted">Creators</div>
                  <div class="text-[22px] font-semibold mt-1 tracking-tight">{{ creators().length }}</div>
                </div>
                <div class="p-4 rounded-[8px] km-tile">
                  <div class="text-[12px] km-muted">Partner agencies</div>
                  <div class="text-[22px] font-semibold mt-1 tracking-tight">{{ agencies().length }}</div>
                </div>
              </div>

              <div class="space-y-2.5">
                <div class="flex items-center justify-between">
                  <h2 class="text-[13px] font-medium">Recent deliverables</h2>
                  <button type="button" [disabled]="syncing()" (click)="syncNow()"
                          class="h-7 px-2.5 rounded-[7px] border km-border-med text-[12px] cursor-pointer km-row-btn inline-flex items-center gap-1.5 disabled:opacity-50">
                    <svg lucideRefreshCw [size]="12" [strokeWidth]="1.75" [class.animate-spin]="syncing()"></svg>
                    <span>{{ syncing() ? 'Refreshing…' : 'Refresh' }}</span>
                  </button>
                </div>

                <div class="divide-y border-t border-b km-border tabular-nums">
                  @if (recentReels().length === 0) {
                    <div class="py-10 text-center text-[13px] km-muted">No tracked deliverables yet.</div>
                  } @else {
                    @for (r of recentReels(); track r.id) {
                      <div class="py-3 px-2 flex items-center justify-between gap-4 km-border">
                        <div class="min-w-0">
                          <div class="text-[13.5px] font-medium truncate">{{ r.title || 'Deliverable' }}</div>
                          <div class="text-[12px] km-muted mt-0.5 truncate">{{ r.creatorHandle }}</div>
                        </div>
                        <div class="flex items-center gap-6 shrink-0 text-[13px]">
                          <div class="text-right">
                            <div class="font-medium">{{ formatNum(r.viewsCount || 0) }}</div>
                            <div class="text-[11.5px] km-muted">views</div>
                          </div>
                          <div class="text-right hidden sm:block">
                            <div class="font-medium">{{ formatNum(r.likesCount || 0) }}</div>
                            <div class="text-[11.5px] km-muted">likes</div>
                          </div>
                        </div>
                      </div>
                    }
                  }
                </div>
              </div>
            </div>
          }

          <!-- TAB: PARTNER AGENCIES -->
          @if (activeTab() === 'agencies') {
            <div class="space-y-4">
              <div class="flex items-center justify-between">
                <p class="text-[13px] km-muted">{{ agencies().length }} partner agenc{{ agencies().length === 1 ? 'y' : 'ies' }}</p>
                <button type="button" (click)="openAgencyCreateModal()"
                        class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer">
                  Add partner agency
                </button>
              </div>

              <div class="divide-y border-t border-b km-border">
                @if (agencies().length === 0) {
                  <div class="py-12 text-center text-[13px] km-muted">No partner agencies linked to this brand yet.</div>
                } @else {
                  @for (ag of agencies(); track ag.id) {
                    <button type="button" (click)="viewedAgency.set(ag)"
                            class="w-full py-3.5 px-2 flex items-center justify-between gap-4 text-left cursor-pointer km-row-btn km-border">
                      <div class="min-w-0">
                        <div class="text-[13.5px] font-medium truncate">{{ ag.name }}</div>
                        <div class="text-[12px] km-muted mt-0.5 truncate">{{ ag.contactName }} · {{ ag.contactEmail }}</div>
                      </div>
                      <div class="flex items-center gap-4 shrink-0 text-[12.5px]">
                        <span class="km-muted">{{ ag.status === 'DRAFT' ? 'Draft' : 'Connected' }}</span>
                        <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-35"></svg>
                      </div>
                    </button>
                  }
                }
              </div>
            </div>
          }

          <!-- TAB: CREATORS -->
          @if (activeTab() === 'creators') {
            <div class="space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div class="km-search-shell h-9 px-3 rounded-[8px] border flex items-center gap-2 w-full max-w-[320px]">
                  <svg lucideSearch [size]="14" [strokeWidth]="1.7" class="opacity-45 shrink-0"></svg>
                  <input type="text" [(ngModel)]="creatorSearch" (ngModelChange)="creatorSearchSig.set($event)"
                         placeholder="Filter creators…"
                         class="w-full bg-transparent outline-none text-[13px] km-text" />
                </div>
                <div class="flex items-center gap-1.5 text-[12.5px]">
                  <button type="button" (click)="creatorAgencyFilter.set('all')"
                          class="h-8 px-2.5 rounded-[7px] cursor-pointer"
                          [class.km-tile]="creatorAgencyFilter() === 'all'"
                          [class.font-medium]="creatorAgencyFilter() === 'all'">
                    All ({{ creators().length }})
                  </button>
                  <button type="button" (click)="creatorAgencyFilter.set('DIRECT')"
                          class="h-8 px-2.5 rounded-[7px] cursor-pointer"
                          [class.km-tile]="creatorAgencyFilter() === 'DIRECT'"
                          [class.font-medium]="creatorAgencyFilter() === 'DIRECT'">
                    Direct ({{ directCreatorsCount() }})
                  </button>
                  <button type="button" (click)="creatorAgencyFilter.set('AGENCY')"
                          class="h-8 px-2.5 rounded-[7px] cursor-pointer"
                          [class.km-tile]="creatorAgencyFilter() === 'AGENCY'"
                          [class.font-medium]="creatorAgencyFilter() === 'AGENCY'">
                    Agency ({{ agencyCreatorsCount() }})
                  </button>
                </div>
              </div>

              <div class="divide-y border-t border-b km-border">
                @if (filteredCreators().length === 0) {
                  <div class="py-12 text-center text-[13px] km-muted">No creators match this filter.</div>
                } @else {
                  @for (c of filteredCreators(); track c.id) {
                    <div class="py-3.5 px-2 flex items-center justify-between gap-4 km-border">
                      <div class="min-w-0">
                        <div class="text-[13.5px] font-medium truncate">{{ c.name }}</div>
                        <div class="text-[12px] km-muted mt-0.5 truncate">{{ c.handle }} · {{ c.sourceType === 'AGENCY' ? (c.agencyName || 'Agency') : 'Direct' }}</div>
                      </div>
                      <span class="text-[12.5px] km-muted tabular-nums">{{ formatNum(c.followersCount || 0) }} followers</span>
                    </div>
                  }
                }
              </div>
            </div>
          }

          <!-- TAB: ACTIVITY -->
          @if (activeTab() === 'audit') {
            <div class="space-y-4">
              <div class="km-search-shell h-9 px-3 rounded-[8px] border flex items-center gap-2 max-w-[320px]">
                <svg lucideSearch [size]="14" [strokeWidth]="1.7" class="opacity-45 shrink-0"></svg>
                <input type="text" [(ngModel)]="auditSearch" (keyup.enter)="loadAuditLogs()"
                       placeholder="Search activity and press Enter…"
                       class="w-full bg-transparent outline-none text-[13px] km-text" />
              </div>

              <div class="divide-y border-t border-b km-border">
                @if (auditLogs().length === 0) {
                  <div class="py-12 text-center text-[13px] km-muted">No recorded activity yet.</div>
                } @else {
                  @for (log of auditLogs(); track log.id) {
                    <div class="py-3.5 px-2 flex items-start justify-between gap-4 km-border text-[13px]">
                      <div class="min-w-0">
                        <div class="font-medium">{{ cleanAuditTitle(log.title) }}</div>
                        <div class="text-[12px] km-muted mt-0.5">{{ cleanAuditSummary(log.description) }}</div>
                      </div>
                      <span class="text-[12px] km-subtle shrink-0 tabular-nums">{{ log.createdAt | date:'MMM d, h:mm a' }}</span>
                    </div>
                  }
                }
              </div>
            </div>
          }
        </div>
      }

      <!-- Edit Brand Modal -->
      @if (showEditModal()) {
        <div class="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4 km-backdrop-in" (click)="showEditModal.set(false)">
          <div class="w-full max-w-[440px] max-h-[90dvh] overflow-y-auto rounded-[8px] border km-border-med km-bg km-shadow p-5 sm:p-6 space-y-4 km-modal-in text-[13px]"
               (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between">
              <h2 class="text-[15px] font-semibold">Edit brand</h2>
              <button type="button" (click)="showEditModal.set(false)" class="opacity-60 hover:opacity-100 cursor-pointer">
                <svg lucideX [size]="16" [strokeWidth]="1.75"></svg>
              </button>
            </div>

            @if (editError()) {
              <p class="text-[12.5px] text-cv-danger-ink">{{ editError() }}</p>
            }

            <div class="space-y-3">
              <label class="block space-y-1.5">
                <span class="km-muted">Brand name</span>
                <input type="text" [(ngModel)]="editName" class="w-full h-10 px-3 rounded-[6px] border km-input" />
              </label>
              <label class="block space-y-1.5">
                <span class="km-muted">Manager name</span>
                <input type="text" [(ngModel)]="editManagerName" class="w-full h-10 px-3 rounded-[6px] border km-input" />
              </label>
              <label class="block space-y-1.5">
                <span class="km-muted">Manager email</span>
                <input type="email" [(ngModel)]="editManagerEmail" class="w-full h-10 px-3 rounded-[6px] border km-input" />
              </label>
              <div class="space-y-1.5">
                <span class="km-muted block">Contact number</span>
                <div class="flex items-center gap-2">
                  <app-country-picker [iso]="editPhoneIso()" (isoChange)="onEditCountryChange($event)"></app-country-picker>
                  <input type="tel" [value]="editPhoneLocal()" (keydown)="onEditPhoneKeydown($event)" (input)="onEditPhoneInput($event)"
                         class="flex-1 h-10 px-3 rounded-[6px] border km-input" />
                </div>
              </div>
            </div>

            <div class="flex justify-end gap-2 pt-2">
              <button type="button" (click)="showEditModal.set(false)" class="h-8 px-3 rounded-[8px] border km-border-med cursor-pointer">Cancel</button>
              <button type="button" [disabled]="savingEdit()" (click)="saveBrandEdit()"
                      class="h-8 px-3.5 rounded-[8px] font-medium km-primary-btn cursor-pointer disabled:opacity-50">
                {{ savingEdit() ? 'Saving…' : 'Save' }}
              </button>
            </div>
          </div>
        </div>
      }

      <app-agency-form-modal
        [open]="showAgencyModal()"
        [agency]="editingAgency()"
        [busy]="agencySaving()"
        [errorMsg]="agencyFormError()"
        (save)="saveAgency($event)"
        (close)="closeAgencyFormModal()">
      </app-agency-form-modal>

      <app-agency-details-modal
        [agency]="viewedAgency()"
        (close)="viewedAgency.set(null)"
        (edit)="openAgencyEditModal($event)"
        (activate)="activateAgency($event)"
        (remove)="agencyToDelete.set($event)">
      </app-agency-details-modal>

      <app-confirm-modal
        [open]="!!agencyToDelete()"
        title="Remove partner agency?"
        [message]="'Remove ' + (agencyToDelete()?.name || 'this agency') + ' from this brand?'"
        confirmLabel="Remove"
        [busy]="removingAgencyId() === agencyToDelete()?.id"
        busyLabel="Removing…"
        cancelLabel="Cancel"
        tone="danger"
        (confirm)="agencyToDelete() && confirmDeleteAgency(agencyToDelete()!)"
        (cancel)="agencyToDelete.set(null)">
      </app-confirm-modal>

      <app-confirm-modal
        [open]="showDeleteModal()"
        title="Delete brand workspace?"
        message="This permanently removes the brand, its creators, and tracked deliverables."
        confirmLabel="Delete brand"
        [busy]="deleting()"
        busyLabel="Deleting…"
        cancelLabel="Cancel"
        tone="danger"
        (confirm)="confirmDelete()"
        (cancel)="showDeleteModal.set(false)">
      </app-confirm-modal>

      <app-confirm-modal
        [open]="showSignOutConfirm()"
        title="Sign out of Admin?"
        message="You will be returned to the sign-in screen."
        confirmLabel="Sign out"
        cancelLabel="Cancel"
        tone="primary"
        (confirm)="confirmSignOutModal()"
        (cancel)="cancelSignOutModal()">
      </app-confirm-modal>
    </app-admin-kumo-shell>
  `
})
export class AdminBrandDetailsComponent implements OnInit, OnDestroy, DashboardExitAware {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly seo = inject(SeoService);

  readonly exitCtrl = new DashboardExitController();
  readonly tabs: { key: 'overview' | 'agencies' | 'creators' | 'audit'; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'agencies', label: 'Partner agencies' },
    { key: 'creators', label: 'Creators' },
    { key: 'audit', label: 'Activity' }
  ];

  brandId = '';
  loaded = signal(false);
  activeTab = signal<'overview' | 'agencies' | 'creators' | 'audit'>('overview');
  brand = signal<Brand | null>(null);
  agencies = signal<Agency[]>([]);
  creators = signal<Creator[]>([]);
  recentReels = signal<ReelDeliverable[]>([]);
  stats = signal<any>({});
  auditLogs = signal<AuditLog[]>([]);
  auditTotal = signal(0);
  auditCategory = signal('ALL');

  creatorSearch = '';
  creatorSearchSig = signal('');
  creatorAgencyFilter = signal<'all' | 'DIRECT' | 'AGENCY'>('all');
  auditSearch = '';

  showAgencyModal = signal(false);
  editingAgency = signal<Agency | null>(null);
  viewedAgency = signal<Agency | null>(null);
  agencyToDelete = signal<Agency | null>(null);
  removingAgencyId = signal<string | null>(null);
  agencySaving = signal(false);
  agencyFormError = signal('');

  showEditModal = signal(false);
  showDeleteModal = signal(false);
  showSignOutConfirm = signal(false);
  deleting = signal(false);
  savingEdit = signal(false);
  syncing = signal(false);
  toastMsg = signal('');
  editError = signal('');
  editName = '';
  editManagerName = '';
  editManagerEmail = '';
  editPhoneIso = signal('IN');
  editPhoneLocal = signal('');
  editSelectedCountry = computed(() => findCountryByIso(this.editPhoneIso()));

  readonly breadcrumbs = computed<AdminBreadcrumb[]>(() => [
    { label: 'Account home', route: ['/admin'] },
    { label: 'Brands', route: ['/admin/brands'] },
    { label: this.brand()?.name || 'Brand' }
  ]);

  cleanAuditTitle = formatAuditTitle;
  cleanAuditSummary = formatAuditSummary;

  directCreatorsCount = computed(() => this.creators().filter(c => c.sourceType === 'DIRECT').length);
  agencyCreatorsCount = computed(() => this.creators().filter(c => c.sourceType === 'AGENCY').length);

  filteredCreators = computed(() => {
    const q = this.creatorSearchSig().toLowerCase();
    const f = this.creatorAgencyFilter();
    return this.creators().filter(c => {
      const mType = f === 'all' || c.sourceType === f;
      const mQuery = !q || c.name.toLowerCase().includes(q) || c.handle.toLowerCase().includes(q);
      return mType && mQuery;
    });
  });

  ngOnInit(): void {
    this.seo.update({
      title: 'Brand Details | Converge Admin',
      description: 'Internal brand workspace management view.',
      path: '/admin/brands',
      robots: 'noindex, nofollow'
    });
    this.route.params.subscribe(p => {
      this.brandId = p['id'];
      this.loadOverview();
      if (this.activeTab() === 'audit') this.loadAuditLogs();
    });
    this.route.queryParams.subscribe(q => {
      this.closeAgencyFormModal();
      this.viewedAgency.set(null);
      this.agencyToDelete.set(null);
      this.showEditModal.set(false);
      this.showDeleteModal.set(false);
      const tab = q['tab'];
      if (tab === 'overview' || tab === 'agencies' || tab === 'creators' || tab === 'audit') {
        this.activeTab.set(tab);
        if (tab === 'audit' && this.brandId) this.loadAuditLogs();
      } else {
        this.activeTab.set('overview');
      }
    });
  }

  switchTab(tab: 'overview' | 'agencies' | 'creators' | 'audit'): void {
    if (this.activeTab() === tab) {
      if (tab === 'audit' && this.brandId) this.loadAuditLogs();
      return;
    }
    this.activeTab.set(tab);
    if (tab === 'audit' && this.brandId) this.loadAuditLogs();
    this.router.navigate([], { relativeTo: this.route, queryParams: { tab }, replaceUrl: true });
  }

  private showToast(msg: string): void {
    this.toastMsg.set(msg);
    setTimeout(() => { if (this.toastMsg() === msg) this.toastMsg.set(''); }, 3200);
  }

  loadOverview(): void {
    this.api.getBrandOverview(this.brandId).subscribe({
      next: res => {
        this.brand.set(res.brand);
        this.agencies.set(res.agencies);
        this.creators.set(res.creators);
        this.recentReels.set(res.recentReels);
        this.stats.set(res.stats);
        this.loaded.set(true);
      },
      error: err => {
        this.loaded.set(true);
        this.showToast(err?.error?.error || 'Could not load brand details.');
      }
    });
  }

  loadAuditLogs(): void {
    this.api.listAuditLogs(this.brandId, this.auditCategory(), this.auditSearch).subscribe({
      next: res => {
        this.auditLogs.set(res.items);
        this.auditTotal.set(res.total);
      },
      error: err => this.showToast(err?.error?.error || 'Could not load activity.')
    });
  }

  syncNow(): void {
    if (this.syncing()) return;
    this.syncing.set(true);
    this.api.syncBrandDeliverables(this.brandId).subscribe({
      next: () => {
        this.syncing.set(false);
        this.loadOverview();
        this.showToast('Deliverables refreshed.');
      },
      error: err => {
        this.syncing.set(false);
        this.showToast(err?.error?.error || 'Could not refresh deliverables.');
      }
    });
  }

  openAgencyCreateModal(): void {
    this.viewedAgency.set(null);
    this.editingAgency.set(null);
    this.agencyFormError.set('');
    this.agencySaving.set(false);
    this.showAgencyModal.set(true);
  }

  openAgencyEditModal(ag: Agency): void {
    this.viewedAgency.set(null);
    this.editingAgency.set(ag);
    this.agencyFormError.set('');
    this.agencySaving.set(false);
    this.showAgencyModal.set(true);
  }

  closeAgencyFormModal(): void {
    this.showAgencyModal.set(false);
    this.editingAgency.set(null);
    this.agencyFormError.set('');
    this.agencySaving.set(false);
  }

  saveAgency(payload: AgencyFormPayload): void {
    if (!this.brandId || this.agencySaving()) return;
    this.agencySaving.set(true);
    this.agencyFormError.set('');

    const editing = this.editingAgency();
    if (editing) {
      this.api.updateAgencyPermissions(this.brandId, editing.id, {
        name: payload.name,
        contactName: payload.contactName,
        contactEmail: payload.contactEmail,
        contactNumber: payload.contactNumber
      }).subscribe({
        next: () => {
          this.closeAgencyFormModal();
          this.loadOverview();
          this.showToast('Agency updated.');
        },
        error: err => {
          this.agencySaving.set(false);
          this.agencyFormError.set(err?.error?.error || 'Could not update agency.');
        }
      });
      return;
    }

    this.api.addAgency(this.brandId, payload).subscribe({
      next: () => {
        this.closeAgencyFormModal();
        this.loadOverview();
        this.showToast('Partner agency added.');
      },
      error: err => {
        this.agencySaving.set(false);
        this.agencyFormError.set(err?.error?.error || 'Could not add partner agency.');
      }
    });
  }

  activateAgency(ag: Agency): void {
    if (!this.brandId) return;
    this.api.updateAgencyPermissions(this.brandId, ag.id, { status: 'CONNECTED' }).subscribe({
      next: updated => {
        this.viewedAgency.set(updated);
        this.loadOverview();
        this.showToast('Partner agency activated.');
      },
      error: err => this.showToast(err?.error?.error || 'Could not activate agency.')
    });
  }

  confirmDeleteAgency(ag: Agency): void {
    if (!this.brandId || this.removingAgencyId()) return;
    this.removingAgencyId.set(ag.id);
    this.api.deleteAgency(this.brandId, ag.id).subscribe({
      next: () => {
        this.removingAgencyId.set(null);
        this.agencyToDelete.set(null);
        if (this.viewedAgency()?.id === ag.id) this.viewedAgency.set(null);
        this.loadOverview();
        this.showToast('Partner agency removed.');
      },
      error: err => {
        this.removingAgencyId.set(null);
        this.agencyToDelete.set(null);
        this.showToast(err?.error?.error || 'Could not remove agency.');
      }
    });
  }

  activateBrand(): void {
    this.api.updateBrand(this.brandId, { status: 'ACTIVE' }).subscribe({
      next: () => {
        this.loadOverview();
        this.showToast('Brand activated.');
      },
      error: err => this.showToast(err?.error?.error || 'Could not activate brand.')
    });
  }

  openEditModal(): void {
    const b = this.brand();
    if (!b) return;
    this.editError.set('');
    this.editName = b.name || '';
    this.editManagerName = b.managerName || '';
    this.editManagerEmail = b.managerEmail || '';
    const parsed = splitPhoneNumber(b.contactNumber);
    this.editPhoneIso.set(parsed.iso);
    this.editPhoneLocal.set(parsed.local);
    this.showEditModal.set(true);
  }

  onEditCountryChange(iso: string): void {
    this.editPhoneIso.set(iso);
    const max = this.editSelectedCountry().maxDigits;
    this.editPhoneLocal.set(this.editPhoneLocal().replace(/\D/g, '').slice(0, max));
  }

  onEditPhoneKeydown(event: KeyboardEvent): void {
    enforcePhoneKeydown(event, this.editPhoneLocal(), this.editSelectedCountry().maxDigits);
  }

  onEditPhoneInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const max = this.editSelectedCountry().maxDigits;
    const digitsOnly = input.value.replace(/\D/g, '').slice(0, max);
    if (input.value !== digitsOnly) input.value = digitsOnly;
    this.editPhoneLocal.set(digitsOnly);
  }

  saveBrandEdit(): void {
    this.editError.set('');
    const name = this.editName.trim();
    const managerName = this.editManagerName.trim();
    const managerEmail = this.editManagerEmail.trim();
    const phoneDigits = this.editPhoneLocal().replace(/\D/g, '');
    const phoneErr = validatePhoneDigits(this.editPhoneIso(), phoneDigits, false);

    if (name.length < 2) { this.editError.set('Brand name must be at least 2 characters.'); return; }
    if (managerName.length < 2) { this.editError.set('Manager name must be at least 2 characters.'); return; }
    if (!EMAIL_REGEX.test(managerEmail)) { this.editError.set('Enter a valid manager email.'); return; }
    if (phoneErr) { this.editError.set(`Contact number: ${phoneErr}.`); return; }

    const formattedPhone = phoneDigits ? `${this.editSelectedCountry().dial} ${phoneDigits}` : '';
    this.savingEdit.set(true);
    this.api.updateBrand(this.brandId, {
      name, managerName, managerEmail, contactNumber: formattedPhone
    }).subscribe({
      next: () => {
        this.savingEdit.set(false);
        this.showEditModal.set(false);
        this.loadOverview();
        this.showToast('Brand updated.');
      },
      error: err => {
        this.savingEdit.set(false);
        this.editError.set(err?.error?.error || 'Could not save brand.');
      }
    });
  }

  exportCsv(): void {
    this.api.exportBrandCsv(this.brandId).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${this.brand()?.slug || 'brand'}-report.csv`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: err => this.showToast(err?.error?.error || 'Could not export CSV.')
    });
  }

  formatNum(n: number): string {
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
    return String(n);
  }

  confirmDelete(): void {
    this.deleting.set(true);
    this.api.deleteBrand(this.brandId).subscribe({
      next: () => {
        this.deleting.set(false);
        this.router.navigateByUrl('/admin');
      },
      error: err => {
        this.deleting.set(false);
        this.showDeleteModal.set(false);
        this.showToast(err?.error?.error || 'Could not delete brand.');
      }
    });
  }

  ngOnDestroy(): void {
    this.exitCtrl.destroy();
  }

  confirmDashboardExit(): Observable<boolean> {
    return this.exitCtrl.requestExit(() => this.showSignOutConfirm.set(true));
  }

  confirmSignOutModal(): void {
    if (this.exitCtrl.confirm(() => this.auth.logout())) {
      this.showSignOutConfirm.set(false);
      return;
    }
    this.logout();
  }

  cancelSignOutModal(): void {
    this.exitCtrl.cancel(() => this.showSignOutConfirm.set(false));
  }

  logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/auth', { replaceUrl: true });
  }
}
