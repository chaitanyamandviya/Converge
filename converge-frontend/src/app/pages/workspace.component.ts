import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  LucideBell,
  LucideCheck,
  LucideChevronRight,
  LucideChevronsUpDown,
  LucideCircleCheck,
  LucideCircleQuestionMark,
  LucideTrash2,
  LucideVideo,
  LucideClock,
  LucideCopy,
  LucideDownload,
  LucideEllipsis,
  LucideExternalLink,
  LucideFileText,
  LucideFolder,
  LucideGitFork,
  LucideHouse,
  LucideMegaphone,
  LucideMenu,
  LucidePanelLeft,
  LucidePlus,
  LucideRefreshCw,
  LucideSearch,
  LucideSettings,
  LucideUser,
  LucideUsers,
  LucideX
} from '@lucide/angular';
import { AuthService } from '../services/auth.service';
import { ConvergeMarkComponent } from '../components/converge-mark.component';
import { ConfirmModalComponent } from '../components/confirm-modal.component';
import { BulkReelsImportComponent } from '../components/bulk-reels-import.component';
import { WorkspaceEmptyStateComponent } from '../components/workspace-empty-state.component';
import { DashboardExitAware, DashboardExitController } from '../services/auth.guard';
import { ThemePreference, ThemeService } from '../services/theme.service';
import {
  V2ApiService,
  V2Bootstrap,
  V2CampaignDetail,
  V2CategoryDetail,
  V2CollaborationRequest,
  V2CreatorDetail,
  V2CreatorPost,
  V2DeliverableDetail,
  V2Overview,
  V2RequestsEnvelope,
  V2SharedReport
} from '../services/v2-api.service';
import { Observable } from 'rxjs';

type ViewMode =
  | 'home'
  | 'categories-list'
  | 'campaigns-list'
  | 'creators-list'
  | 'bulk-reels'
  | 'reports-list'
  | 'category-detail'
  | 'campaign-detail'
  | 'creator-detail'
  | 'deliverable-detail';

type ModalKind =
  | null
  | 'add-category'
  | 'invite-manager'
  | 'add-campaign'
  | 'add-creator'
  | 'edit-creator'
  | 'add-social-account'
  | 'delete-creator'
  | 'delete-deliverable'
  | 'archive-category'
  | 'delete-category'
  | 'add-deliverable'
  | 'invite-collab'
  | 'create-report'
  | 'edit-financials'
  | 'settings';

interface SearchHit {
  kind: 'category' | 'campaign' | 'creator' | 'deliverable';
  id: string;
  label: string;
  sub: string;
}

@Component({
  selector: 'app-workspace',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
    CommonModule,
    FormsModule,
      ConfirmModalComponent,
      BulkReelsImportComponent,
    WorkspaceEmptyStateComponent,
    ConvergeMarkComponent,
    LucideHouse,
    LucideClock,
    LucideFolder,
    LucideMegaphone,
    LucideMenu,
    LucideUsers,
    LucideGitFork,
    LucideFileText,
    LucideSettings,
    LucideSearch,
    LucideChevronRight,
    LucideChevronsUpDown,
    LucidePanelLeft,
    LucideBell,
    LucideCircleQuestionMark,
    LucideUser,
    LucidePlus,
    LucideCheck,
    LucideX,
    LucideRefreshCw,
    LucideExternalLink,
    LucideDownload,
    LucideCopy,
    LucideEllipsis,
    LucideCircleCheck,
    LucideTrash2,
    LucideVideo
  ],
  styles: [`
    :host {
      display: block;
      font-family: "DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }
    .kumo-shell {
      --km-bg: var(--cv-canvas);
      --km-tile: var(--cv-card);
      --km-tile-hover: var(--cv-control-hover);
      --km-hover: var(--cv-hover-subtle);
      --km-border: var(--cv-border-soft);
      --km-border-med: var(--cv-border-strong);
      --km-text: var(--cv-ink);
      --km-muted: var(--cv-ink-muted);
      --km-subtle: var(--cv-ink-subtle);
      --km-primary: var(--cv-accent);
      --km-primary-hover: var(--cv-accent-hover);
      --km-primary-ink: var(--cv-on-accent);
      --km-ring: color-mix(in srgb, var(--cv-accent) 14%, transparent);
      --km-ring-border: color-mix(in srgb, var(--cv-accent) 65%, transparent);
      --km-shadow: 0 8px 28px var(--cv-shadow-ink);
      background: var(--km-bg);
      color: var(--km-text);
    }
    .km-bg { background: var(--km-bg); }
    .km-tile { background: var(--km-tile); }
    .km-tile-btn { background: var(--km-tile); transition: background-color 140ms ease; }
    .km-tile-btn:hover { background: var(--km-tile-hover); }
    .km-row-btn { transition: background-color 140ms ease; }
    .km-row-btn:hover { background: var(--km-hover); }
    .km-primary-btn {
      background: var(--km-primary);
      color: var(--km-primary-ink);
      transition: background-color 140ms ease, opacity 140ms ease;
    }
    .km-primary-btn:hover { background: var(--km-primary-hover); }
    .km-mark { background: var(--km-primary); color: var(--km-primary-ink); }
    .km-dot { background: var(--km-primary); }
    .km-border { border-color: var(--km-border); }
    .km-border-med { border-color: var(--km-border-med); }
    .km-text { color: var(--km-text); }
    .km-muted { color: var(--km-muted); }
    .km-subtle { color: var(--km-subtle); }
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
    @keyframes kmFade {
      from { opacity: 0; transform: translateY(3px); }
      to { opacity: 1; transform: translateY(0); }
    }
  `],
  template: `
    <div class="kumo-shell min-h-screen flex overflow-x-clip" [class.kumo-dark]="isDark()">
      @if (revalidating()) {
        <div class="km-topbar-progress" aria-hidden="true"></div>
      }
      @if (bootLoading()) {
        <div class="flex-1 min-h-screen flex flex-col">
          <div class="h-12 px-5 border-b km-border flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <span class="km-text flex items-center justify-center"><app-converge-mark [size]="18" /></span>
              <div class="km-skeleton h-3.5 w-28"></div>
            </div>
            <div class="flex items-center gap-2">
              <div class="km-skeleton h-7 w-16"></div>
              <div class="km-skeleton h-7 w-7"></div>
            </div>
          </div>
          <div class="flex-1 px-4 sm:px-10 py-14 flex flex-col items-center">
            <div class="w-full max-w-[780px] space-y-8">
              <div class="flex flex-col items-center gap-4">
                <div class="km-skeleton h-7 w-44"></div>
                <div class="km-skeleton h-12 w-full max-w-[680px] rounded-[8px]"></div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div class="space-y-2"><div class="km-skeleton h-11 rounded-[8px]"></div><div class="km-skeleton h-11 rounded-[8px]"></div></div>
                <div class="space-y-2"><div class="km-skeleton h-11 rounded-[8px]"></div><div class="km-skeleton h-11 rounded-[8px]"></div></div>
                <div class="space-y-2"><div class="km-skeleton h-11 rounded-[8px]"></div><div class="km-skeleton h-11 rounded-[8px]"></div></div>
              </div>
            </div>
          </div>
        </div>
      } @else if (bootstrap(); as boot) {
        @if (!boot.hasWorkspace) {
          <!-- ================= ONBOARDING / PENDING INVITE GATE ================= -->
          <div class="flex-1 min-h-screen flex flex-col">
            <header class="h-12 px-5 border-b km-border flex items-center justify-between">
              <div class="flex items-center gap-2.5">
                <span class="km-text flex items-center justify-center shrink-0"><app-converge-mark [size]="20" /></span>
                <span class="text-[13px] font-medium">Converge</span>
              </div>
              <div class="flex items-center gap-3 text-[13px]">
                <span class="km-muted hidden sm:inline">{{ boot.user.email }}</span>
                <button type="button" (click)="logout()" class="text-cv-danger-ink hover:opacity-80 cursor-pointer">Log out</button>
              </div>
            </header>

            <main class="flex-1 px-6 py-14 flex flex-col items-center">
              <div class="w-full max-w-[500px] space-y-8 km-fade">
                @if (boot.pendingIncoming.length > 0) {
                  <div class="space-y-2 text-center">
                    <h1 class="text-[24px] font-semibold tracking-[-0.025em]">Pending invitations</h1>
                    <p class="text-[13.5px] km-muted">Accept an invitation to join your team workspace.</p>
                  </div>

                  <div class="space-y-3">
                    @for (req of boot.pendingIncoming; track req.id) {
                      <div class="p-4 rounded-[8px] km-tile space-y-3">
                        <div class="flex items-center justify-between gap-2 text-[13px]">
                          <span class="font-medium">{{ req.invitingWorkspaceName }}</span>
                          <span class="text-[12px] km-muted">{{ req.resourceLabel }}</span>
                        </div>
                        <p class="text-[13px] km-muted">
                          {{ req.invitedByEmail }} invited you to manage <strong class="km-text font-medium">{{ req.resourceLabel }}</strong>.
                        </p>
                        <div class="flex items-center gap-2 pt-1">
                          <button type="button" [disabled]="busy()" (click)="respondInvite(req.id, 'ACCEPT')"
                                  class="h-8 px-3.5 rounded-[7px] text-[13px] font-medium km-primary-btn cursor-pointer transition-colors disabled:opacity-50">
                            Accept
                          </button>
                          <button type="button" [disabled]="busy()" (click)="respondInvite(req.id, 'DECLINE')"
                                  class="h-8 px-3 rounded-[7px] border km-border-med text-[13px] cursor-pointer km-row-btn disabled:opacity-50">
                            Decline
                          </button>
                        </div>
                      </div>
                    }
                  </div>
                }

                <div class="pt-4 border-t km-border space-y-4">
                  <div>
                    <h2 class="text-[15px] font-medium">No workspace access yet</h2>
                    <p class="text-[13px] km-muted mt-0.5">You’re signed in, but no brand or agency workspace is assigned to this account. Accept an invitation above or choose the workspace you need to set up.</p>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input type="text" [(ngModel)]="newWsName" placeholder="Workspace name"
                           class="sm:col-span-2 h-10 px-3 rounded-[8px] border km-input text-[13px]" />
                    <select [(ngModel)]="newWsType" class="h-10 px-2.5 rounded-[8px] border km-input text-[13px]">
                      <option [ngValue]="null" disabled>Choose type</option>
                      <option value="BRAND">Brand</option>
                      <option value="AGENCY">Agency</option>
                    </select>
                  </div>
                  <button type="button" [disabled]="busy() || !newWsName.trim() || !newWsType" (click)="createWorkspace()"
                          class="h-9 px-4 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer transition-colors disabled:opacity-45">
                    Continue setup
                  </button>
                </div>

                @if (errorToast()) {
                  <p class="text-[13px] text-cv-danger-ink">{{ errorToast() }}</p>
                }
              </div>
            </main>
          </div>
        } @else {
          <!-- ================= LEFT SIDEBAR (Desktop collapsible rail) ================= -->
          <aside class="hidden md:flex shrink-0 border-r km-border km-bg flex-col justify-between select-none transition-[width] duration-200 ease-out"
                 [style.width.px]="sidebarCollapsed() ? 60 : 232">
            <div>
              <!-- Top-Left C Mark + Workspace Name (48px aligned with topbar) -->
              <div class="h-12 px-3.5 border-b km-border flex items-center justify-between gap-2">
                <button type="button" (click)="goHome()" class="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1 text-left">
                  <span class="km-text flex items-center justify-center shrink-0"><app-converge-mark [size]="20" /></span>
                  @if (!sidebarCollapsed()) {
                    <span class="text-[13px] font-medium truncate">{{ boot.workspace?.name }}</span>
                  }
                </button>
                @if (!sidebarCollapsed()) {
                  <svg lucideChevronsUpDown [size]="14" [strokeWidth]="1.75" class="opacity-40 shrink-0"></svg>
                }
              </div>

              <!-- Quick Search Pill -->
              @if (!sidebarCollapsed()) {
                <div class="px-3 pt-3 pb-2">
                  <button type="button" (click)="focusSearch()"
                          class="w-full h-8 px-2.5 rounded-[8px] border km-border-med km-bg flex items-center justify-between gap-2 text-[12.5px] cursor-pointer km-row-btn">
                    <span class="flex items-center gap-2 opacity-55 truncate">
                      <svg lucideSearch [size]="13" [strokeWidth]="1.75" class="shrink-0"></svg>
                      <span>Quick search…</span>
                    </span>
                    <span class="text-[11px] opacity-40 shrink-0">Ctrl K</span>
                  </button>
                </div>
              }

              <!-- Quiet Grouped Navigation -->
              <nav class="px-2.5 pb-4 pt-1 space-y-4 text-[13px]">
                <!-- Primary Group -->
                <div class="space-y-0.5">
                  <button type="button" (click)="goHome()"
                          class="w-full h-8 px-2.5 rounded-[7px] flex items-center justify-between gap-2 cursor-pointer km-row-btn"
                          [class.km-tile]="view() === 'home'"
                          [class.font-medium]="view() === 'home'">
                    <span class="flex items-center gap-2.5 truncate">
                      <svg lucideHouse [size]="15" [strokeWidth]="1.6" [class.opacity-65]="view() !== 'home'" class="shrink-0"></svg>
                      @if (!sidebarCollapsed()) {
                        <span class="truncate">{{ isOrgManager() ? 'Account home' : 'Category home' }}</span>
                      }
                    </span>
                  </button>

                  <button type="button" (click)="goHome()"
                          class="w-full h-8 px-2.5 rounded-[7px] flex items-center justify-between gap-2 cursor-pointer km-row-btn">
                    <span class="flex items-center gap-2.5 truncate">
                      <svg lucideClock [size]="15" [strokeWidth]="1.6" class="opacity-65 shrink-0"></svg>
                      @if (!sidebarCollapsed()) { <span class="truncate">Recents</span> }
                    </span>
                    @if (!sidebarCollapsed()) { <svg lucideChevronRight [size]="13" [strokeWidth]="1.75" class="opacity-35 shrink-0"></svg> }
                  </button>
                </div>

                <!-- Work Group -->
                <div class="space-y-0.5">
                  @if (!sidebarCollapsed()) {
                    <div class="px-2.5 pb-1 text-[11.5px] km-subtle truncate">
                      {{ isOrgManager() ? 'Manage' : primaryCategoryLabel() }}
                    </div>
                  }

                  @if (isOrgManager()) {
                    <button type="button" (click)="openCollection('categories-list')"
                            class="w-full h-8 px-2.5 rounded-[7px] flex items-center justify-between gap-2 cursor-pointer km-row-btn"
                            [class.km-tile]="view() === 'categories-list' || view() === 'category-detail'"
                            [class.font-medium]="view() === 'categories-list' || view() === 'category-detail'">
                      <span class="flex items-center gap-2.5 truncate">
                        <svg lucideFolder [size]="15" [strokeWidth]="1.6" class="opacity-70 shrink-0"></svg>
                        @if (!sidebarCollapsed()) { <span class="truncate">Categories</span> }
                      </span>
                      @if (!sidebarCollapsed()) { <svg lucideChevronRight [size]="13" [strokeWidth]="1.75" class="opacity-35 shrink-0"></svg> }
                    </button>
                  }

                  <button type="button" (click)="openCollection('campaigns-list')"
                          class="w-full h-8 px-2.5 rounded-[7px] flex items-center justify-between gap-2 cursor-pointer km-row-btn"
                          [class.km-tile]="view() === 'campaigns-list' || view() === 'campaign-detail'"
                          [class.font-medium]="view() === 'campaigns-list' || view() === 'campaign-detail'">
                    <span class="flex items-center gap-2.5 truncate">
                      <svg lucideMegaphone [size]="15" [strokeWidth]="1.6" class="opacity-70 shrink-0"></svg>
                      @if (!sidebarCollapsed()) { <span class="truncate">Campaigns</span> }
                    </span>
                    @if (!sidebarCollapsed()) { <svg lucideChevronRight [size]="13" [strokeWidth]="1.75" class="opacity-35 shrink-0"></svg> }
                  </button>

                  <button type="button" (click)="openCollection('creators-list')"
                          class="w-full h-8 px-2.5 rounded-[7px] flex items-center justify-between gap-2 cursor-pointer km-row-btn"
                          [class.km-tile]="view() === 'creators-list' || view() === 'creator-detail'"
                          [class.font-medium]="view() === 'creators-list' || view() === 'creator-detail'">
                    <span class="flex items-center gap-2.5 truncate">
                      <svg lucideUsers [size]="15" [strokeWidth]="1.6" class="opacity-70 shrink-0"></svg>
                      @if (!sidebarCollapsed()) { <span class="truncate">Creators</span> }
                    </span>
                    @if (!sidebarCollapsed()) { <svg lucideChevronRight [size]="13" [strokeWidth]="1.75" class="opacity-35 shrink-0"></svg> }
                  </button>

                  @if (isBrandManager()) {
                    <button type="button" (click)="openCollection('bulk-reels')"
                            class="w-full h-8 px-2.5 rounded-[7px] flex items-center justify-between gap-2 cursor-pointer km-row-btn"
                            [class.km-tile]="view() === 'bulk-reels'"
                            [class.font-medium]="view() === 'bulk-reels'">
                      <span class="flex items-center gap-2.5 truncate">
                        <svg lucideVideo [size]="15" [strokeWidth]="1.6" class="opacity-70 shrink-0"></svg>
                        @if (!sidebarCollapsed()) { <span class="truncate">Bulk Reels</span> }
                      </span>
                      @if (!sidebarCollapsed()) { <svg lucideChevronRight [size]="13" [strokeWidth]="1.75" class="opacity-35 shrink-0"></svg> }
                    </button>
                  }

                  <button type="button" (click)="openCollection('reports-list')"
                          class="w-full h-8 px-2.5 rounded-[7px] flex items-center justify-between gap-2 cursor-pointer km-row-btn"
                          [class.km-tile]="view() === 'reports-list'"
                          [class.font-medium]="view() === 'reports-list'">
                    <span class="flex items-center gap-2.5 truncate">
                      <svg lucideFileText [size]="15" [strokeWidth]="1.6" class="opacity-70 shrink-0"></svg>
                      @if (!sidebarCollapsed()) { <span class="truncate">Reports</span> }
                    </span>
                    @if (!sidebarCollapsed()) { <svg lucideChevronRight [size]="13" [strokeWidth]="1.75" class="opacity-35 shrink-0"></svg> }
                  </button>
                </div>

                <!-- Organization / Collaborate Group -->
                <div class="space-y-0.5">
                  @if (!sidebarCollapsed()) {
                    <div class="px-2.5 pb-1 text-[11.5px] km-subtle">
                      {{ isOrgManager() ? 'Organization' : 'Collaborate' }}
                    </div>
                  }

                  <button type="button" (click)="openRequestsDrawer()"
                          class="w-full h-8 px-2.5 rounded-[7px] flex items-center justify-between gap-2 cursor-pointer km-row-btn">
                    <span class="flex items-center gap-2.5 truncate">
                      <svg lucideGitFork [size]="15" [strokeWidth]="1.6" class="opacity-70 shrink-0"></svg>
                      @if (!sidebarCollapsed()) { <span class="truncate">Collaborations</span> }
                    </span>
                    @if (!sidebarCollapsed()) {
                      @if (pendingCount() > 0) {
                        <span class="w-1.5 h-1.5 rounded-full km-dot shrink-0"></span>
                      } @else {
                        <svg lucideChevronRight [size]="13" [strokeWidth]="1.75" class="opacity-35 shrink-0"></svg>
                      }
                    }
                  </button>

                  @if (isOrgManager()) {
                    <button type="button" (click)="openModal('settings')"
                            class="w-full h-8 px-2.5 rounded-[7px] flex items-center justify-between gap-2 cursor-pointer km-row-btn">
                      <span class="flex items-center gap-2.5 truncate">
                        <svg lucideSettings [size]="15" [strokeWidth]="1.6" class="opacity-70 shrink-0"></svg>
                        @if (!sidebarCollapsed()) { <span class="truncate">Settings</span> }
                      </span>
                      @if (!sidebarCollapsed()) { <svg lucideChevronRight [size]="13" [strokeWidth]="1.75" class="opacity-35 shrink-0"></svg> }
                    </button>
                  }
                </div>
              </nav>
            </div>

            <!-- Quiet Bottom-Left Collapse Toggle ONLY -->
            <div class="h-11 px-3 border-t km-border flex items-center">
              <button type="button" (click)="sidebarCollapsed.set(!sidebarCollapsed())"
                      class="w-7 h-7 rounded-[6px] flex items-center justify-center opacity-55 hover:opacity-100 cursor-pointer transition-opacity"
                      title="Toggle sidebar">
                <svg lucidePanelLeft [size]="16" [strokeWidth]="1.6"></svg>
              </button>
            </div>
          </aside>

          <!-- ================= MOBILE SLIDE-OVER SIDEBAR (< md) ================= -->
          @if (mobileNavOpen()) {
            <div class="fixed inset-0 z-50 md:hidden bg-black/35 flex km-backdrop-in" (click)="mobileNavOpen.set(false)">
              <aside class="w-[264px] max-w-[82vw] h-full border-r km-border km-bg flex flex-col justify-between select-none km-drawer-left-in"
                     (click)="$event.stopPropagation()">
                <div>
                  <div class="h-12 px-4 border-b km-border flex items-center justify-between gap-2">
                    <button type="button" (click)="mobileNavOpen.set(false); goHome()" class="flex items-center gap-2.5 min-w-0 cursor-pointer">
                      <app-converge-mark [size]="20" />
                      <span class="text-[13.5px] font-medium truncate">{{ boot.workspace?.name }}</span>
                    </button>
                    <button type="button" (click)="mobileNavOpen.set(false)" class="w-8 h-8 rounded-[7px] flex items-center justify-center opacity-70 hover:opacity-100 cursor-pointer" aria-label="Close navigation">
                      <svg lucideX [size]="16" [strokeWidth]="1.75"></svg>
                    </button>
                  </div>
                  <div class="p-3 space-y-4 text-[13.5px]">
                    <div class="space-y-1">
                      <button type="button" (click)="mobileNavOpen.set(false); goHome()"
                              class="w-full h-10 px-3 rounded-[8px] flex items-center gap-2.5 cursor-pointer km-row-btn"
                              [class.km-tile]="view() === 'home'" [class.font-medium]="view() === 'home'">
                        <svg lucideHouse [size]="16" [strokeWidth]="1.65"></svg>
                        <span>{{ isOrgManager() ? 'Account home' : 'Category home' }}</span>
                      </button>
                    </div>
                    <div class="space-y-1">
                      <div class="px-3 pb-1 text-[11.5px] km-subtle">{{ isOrgManager() ? 'Manage' : primaryCategoryLabel() }}</div>
                      @if (isOrgManager()) {
                        <button type="button" (click)="mobileNavOpen.set(false); openCollection('categories-list')"
                                class="w-full h-10 px-3 rounded-[8px] flex items-center justify-between cursor-pointer km-row-btn"
                                [class.km-tile]="view() === 'categories-list' || view() === 'category-detail'">
                          <span class="flex items-center gap-2.5"><svg lucideFolder [size]="16" [strokeWidth]="1.65"></svg><span>Categories</span></span>
                          <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-40"></svg>
                        </button>
                      }
                      <button type="button" (click)="mobileNavOpen.set(false); openCollection('campaigns-list')"
                              class="w-full h-10 px-3 rounded-[8px] flex items-center justify-between cursor-pointer km-row-btn"
                              [class.km-tile]="view() === 'campaigns-list' || view() === 'campaign-detail'">
                        <span class="flex items-center gap-2.5"><svg lucideMegaphone [size]="16" [strokeWidth]="1.65"></svg><span>Campaigns</span></span>
                        <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-40"></svg>
                      </button>
                      <button type="button" (click)="mobileNavOpen.set(false); openCollection('creators-list')"
                              class="w-full h-10 px-3 rounded-[8px] flex items-center justify-between cursor-pointer km-row-btn"
                              [class.km-tile]="view() === 'creators-list' || view() === 'creator-detail'">
                        <span class="flex items-center gap-2.5"><svg lucideUsers [size]="16" [strokeWidth]="1.65"></svg><span>Creators</span></span>
                        <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-40"></svg>
                      </button>
                      @if (isBrandManager()) {
                        <button type="button" (click)="mobileNavOpen.set(false); openCollection('bulk-reels')"
                                class="w-full h-10 px-3 rounded-[8px] flex items-center justify-between cursor-pointer km-row-btn"
                                [class.km-tile]="view() === 'bulk-reels'">
                          <span class="flex items-center gap-2.5"><svg lucideVideo [size]="16" [strokeWidth]="1.65"></svg><span>Bulk Reels</span></span>
                          <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-40"></svg>
                        </button>
                      }
                      <button type="button" (click)="mobileNavOpen.set(false); openCollection('reports-list')"
                              class="w-full h-10 px-3 rounded-[8px] flex items-center justify-between cursor-pointer km-row-btn"
                              [class.km-tile]="view() === 'reports-list'">
                        <span class="flex items-center gap-2.5"><svg lucideFileText [size]="16" [strokeWidth]="1.65"></svg><span>Reports</span></span>
                        <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-40"></svg>
                      </button>
                    </div>
                    <div class="space-y-1">
                      <div class="px-3 pb-1 text-[11.5px] km-subtle">{{ isOrgManager() ? 'Organization' : 'Collaborate' }}</div>
                      <button type="button" (click)="mobileNavOpen.set(false); openRequestsDrawer()"
                              class="w-full h-10 px-3 rounded-[8px] flex items-center justify-between cursor-pointer km-row-btn">
                        <span class="flex items-center gap-2.5"><svg lucideGitFork [size]="16" [strokeWidth]="1.65"></svg><span>Collaborations</span></span>
                        @if (pendingCount() > 0) { <span class="w-1.5 h-1.5 rounded-full km-dot"></span> }
                      </button>
                      @if (isOrgManager()) {
                        <button type="button" (click)="mobileNavOpen.set(false); openModal('settings')"
                                class="w-full h-10 px-3 rounded-[8px] flex items-center gap-2.5 cursor-pointer km-row-btn">
                          <svg lucideSettings [size]="16" [strokeWidth]="1.65"></svg><span>Settings</span>
                        </button>
                      }
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          }

          <!-- ================= RIGHT WORKSPACE COLUMN ================= -->
          <div class="flex-1 min-w-0 flex flex-col">
            <!-- 48px Top Utility Bar -->
            <header class="sticky top-0 z-30 h-12 px-3 sm:px-5 border-b km-border km-bg flex items-center justify-between gap-2 sm:gap-4">
              <!-- Mobile Menu + Breadcrumb -->
              <div class="flex items-center gap-1.5 text-[13px] min-w-0">
                <button type="button" (click)="mobileNavOpen.set(true)"
                        class="md:hidden h-8 w-8 rounded-[7px] flex items-center justify-center cursor-pointer km-row-btn shrink-0"
                        aria-label="Open navigation">
                  <svg lucideMenu [size]="17" [strokeWidth]="1.75"></svg>
                </button>
                <button type="button" (click)="goHome()" class="md:hidden flex items-center mr-1 shrink-0 cursor-pointer">
                  <app-converge-mark [size]="18" />
                </button>

                @if (view() !== 'home') {
                  <button type="button" (click)="goHome()" class="hidden sm:inline opacity-60 hover:opacity-100 cursor-pointer shrink-0">
                    {{ isOrgManager() ? 'Account home' : primaryCategoryLabel() }}
                  </button>

                  @if (breadcrumbParent(); as parent) {
                    <span class="hidden sm:inline opacity-35">/</span>
                    <button type="button" (click)="navigateBreadcrumbParent()" class="hidden sm:inline opacity-60 hover:opacity-100 cursor-pointer truncate max-w-[160px]">
                      {{ parent }}
                    </button>
                  }

                  <span class="hidden sm:inline opacity-35">/</span>
                  <span class="font-medium truncate">{{ breadcrumbCurrent() }}</span>
                }
              </div>

              <!-- Right Controls: Requests · Support · Account Dropdown -->
              <div class="flex items-center gap-1 text-[13px] shrink-0">
                <button type="button" (click)="openRequestsDrawer()"
                        class="relative h-8 px-2.5 rounded-[7px] flex items-center gap-1.5 cursor-pointer km-row-btn">
                  <svg lucideBell [size]="15" [strokeWidth]="1.65" class="opacity-70"></svg>
                  <span class="hidden sm:inline opacity-85">Requests</span>
                  @if (pendingCount() > 0) {
                    <span class="w-1.5 h-1.5 rounded-full km-dot"></span>
                  }
                </button>

                <a href="mailto:hello@converge.app?subject=Converge%20Support"
                   class="h-8 px-2.5 rounded-[7px] flex items-center gap-1.5 cursor-pointer km-row-btn opacity-80 hover:opacity-100">
                  <svg lucideCircleQuestionMark [size]="15" [strokeWidth]="1.65" class="opacity-70"></svg>
                  <span class="hidden sm:inline">Support</span>
                </a>

                <!-- Account Button + Exact Cloudflare Flyout Dropdown -->
                <div class="relative" #acctMenuHost>
                  <button type="button" (click)="toggleAcctMenu($event)"
                          class="h-8 w-8 rounded-[7px] flex items-center justify-center cursor-pointer km-row-btn"
                          aria-label="Account menu">
                    <svg lucideUser [size]="16" [strokeWidth]="1.65" class="opacity-80"></svg>
                  </button>

                  @if (acctMenuOpen()) {
                    <div class="absolute right-0 mt-1.5 w-[244px] max-w-[calc(100vw-24px)] rounded-[8px] border km-border-med km-bg km-shadow py-1 z-50 text-[13.5px] km-modal-in">
                      <div class="px-4 py-2.5 border-b km-border truncate font-normal">
                        {{ boot.user.email }}
                      </div>

                      <div class="py-1 px-1.5 border-b km-border space-y-0.5">
                        @if (isOrgManager()) {
                          <button type="button" (click)="acctMenuOpen.set(false); openModal('settings')"
                                  class="w-full px-2.5 py-2 rounded-[7px] text-left cursor-pointer km-row-btn">
                            Settings
                          </button>
                        }

                        <!-- Appearance: inline accordion on phones, left-flying submenu on >= sm -->
                        <div class="relative" (mouseenter)="appearanceOpen.set(true)" (mouseleave)="appearanceOpen.set(false)">
                          <button type="button" (click)="toggleAppearance($event)"
                                  class="w-full px-2.5 py-2 rounded-[7px] text-left flex items-center justify-between cursor-pointer km-row-btn">
                            <span>Appearance</span>
                            <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-55 transition-transform" [class.rotate-90]="appearanceOpen()"></svg>
                          </button>

                          @if (appearanceOpen()) {
                            <div class="mt-1 sm:mt-0 sm:absolute sm:right-full sm:-top-1.5 sm:w-[156px] rounded-[8px] sm:rounded-[8px] border km-border-med km-bg sm:km-shadow py-1 px-1.5 z-50 text-[13px] sm:text-[13.5px]">
                              <button type="button" (click)="selectTheme('light')"
                                      class="w-full px-2.5 py-1.5 rounded-[7px] text-left flex items-center justify-between cursor-pointer km-row-btn">
                                <span>Light mode</span>
                                @if (themePref() === 'light') { <svg lucideCheck [size]="14" [strokeWidth]="2"></svg> }
                              </button>
                              <button type="button" (click)="selectTheme('dark')"
                                      class="w-full px-2.5 py-1.5 rounded-[7px] text-left flex items-center justify-between cursor-pointer km-row-btn">
                                <span>Dark mode</span>
                                @if (themePref() === 'dark') { <svg lucideCheck [size]="14" [strokeWidth]="2"></svg> }
                              </button>
                              <button type="button" (click)="selectTheme('system')"
                                      class="w-full px-2.5 py-1.5 rounded-[7px] text-left flex items-center justify-between cursor-pointer km-row-btn">
                                <span>System</span>
                                @if (themePref() === 'system') { <svg lucideCheck [size]="14" [strokeWidth]="2"></svg> }
                              </button>
                            </div>
                          }
                        </div>
                      </div>

                      <div class="py-1 px-1.5 border-b km-border">
                        <button type="button" (click)="copyAccountId()"
                                class="w-full px-2.5 py-2 rounded-[7px] text-left cursor-pointer km-row-btn">
                          {{ copiedId() ? 'Copied account ID' : 'Copy account ID' }}
                        </button>
                      </div>

                      <div class="py-1 px-1.5">
                        <button type="button" (click)="logout()"
                                class="w-full px-2.5 py-2 rounded-[7px] text-left text-cv-danger-ink cursor-pointer km-row-btn">
                          Log out
                        </button>
                      </div>
                    </div>
                  }
                </div>
              </div>
            </header>

            <!-- Quiet Toast Banner -->
            @if (noticeToast() || errorToast()) {
              <div class="px-6 pt-3 flex justify-center">
                <div class="max-w-[780px] w-full px-3.5 py-2 rounded-[8px] border text-[12.5px] flex items-center justify-between gap-3 km-fade"
                     [ngClass]="errorToast() ? 'border-cv-danger-ink/30 text-cv-danger-ink' : 'km-border-med km-tile km-text'">
                  <span>{{ errorToast() || noticeToast() }}</span>
                  <button type="button" (click)="clearToasts()" class="opacity-60 hover:opacity-100 cursor-pointer">
                    <svg lucideX [size]="14" [strokeWidth]="1.75"></svg>
                  </button>
                </div>
              </div>
            }

            <!-- ================= MAIN STAGE ================= -->
            <main class="flex-1 min-w-0 px-4 sm:px-8 lg:px-10 py-6 sm:py-10 flex flex-col items-center">
              @if (stageLoading()) {
                <div class="w-full max-w-[920px] space-y-6">
                  <div class="flex items-center justify-between gap-4">
                    <div class="space-y-2"><div class="km-skeleton h-6 w-48"></div><div class="km-skeleton h-3.5 w-36"></div></div>
                    <div class="km-skeleton h-8 w-28"></div>
                  </div>
                  <div class="space-y-2.5 pt-2">
                    <div class="km-skeleton h-14 rounded-[8px]"></div>
                    <div class="km-skeleton h-14 rounded-[8px]"></div>
                    <div class="km-skeleton h-14 rounded-[8px]"></div>
                  </div>
                </div>
              } @else {

                <!-- ==================== STEP 1: HOME ==================== -->
                @if (view() === 'home' && overview(); as ov) {
                  <div class="w-full max-w-[780px] pt-6 sm:pt-12 space-y-9 km-fade">
                    <!-- Centered Headline + Double-Bezel Command Search -->
                    <div class="text-center space-y-5">
                      <h1 class="text-[26px] font-semibold tracking-[-0.025em]">
                        {{ isOrgManager() ? ov.workspace.name : primaryCategoryLabel() }}
                      </h1>

                      <div class="relative max-w-[680px] mx-auto">
                        <div class="p-1 rounded-[8px] km-tile">
                          <div class="km-search-shell h-11 px-3.5 rounded-[8px] border flex items-center gap-2.5">
                            <svg lucideSearch [size]="16" [strokeWidth]="1.65" class="opacity-45 shrink-0"></svg>
                            <input #heroSearchInput type="text" [(ngModel)]="searchTerm"
                                   placeholder="Search categories, campaigns, or creators"
                                   class="w-full bg-transparent outline-none text-[14px] km-text" />
                            <div class="hidden sm:flex items-center gap-1 shrink-0 text-[11px] km-subtle">
                              <kbd class="px-1.5 py-0.5 rounded border km-border-med km-tile font-sans">Ctrl</kbd>
                              <kbd class="px-1.5 py-0.5 rounded border km-border-med km-tile font-sans">K</kbd>
                            </div>
                          </div>
                        </div>

                        @if (searchTerm.trim().length > 0) {
                          <div class="absolute left-0 right-0 mt-1.5 rounded-[8px] border km-border-med km-bg km-shadow overflow-hidden z-40 text-left">
                            @if (searchHits().length === 0) {
                              <div class="px-4 py-3 text-[13px] km-muted">No matches for "{{ searchTerm.trim() }}"</div>
                            } @else {
                              @for (hit of searchHits(); track hit.kind + hit.id) {
                                <button type="button" (click)="openSearchHit(hit)"
                                        class="w-full px-4 py-2.5 text-left flex items-center justify-between text-[13px] cursor-pointer km-row-btn">
                                  <span class="font-medium truncate">{{ hit.label }}</span>
                                  <span class="text-[12px] km-muted shrink-0 ml-3 tabular-nums">{{ hit.sub }}</span>
                                </button>
                              }
                            }
                          </div>
                        }
                      </div>
                    </div>

                    <!-- 3-Column Cloudflare Home Modules -->
                    <div class="grid grid-cols-1 md:grid-cols-3 2xl:grid-cols-4 gap-7 pt-2">
                      <!-- Column 1: Categories (ORG_MANAGER) or Campaigns (CATEGORY_MANAGER) -->
                      <div class="space-y-2.5">
                        <div class="flex items-center justify-between text-[13px]">
                          <button type="button" (click)="openCollection(isOrgManager() ? 'categories-list' : 'campaigns-list')"
                                  class="inline-flex items-center gap-1 font-medium cursor-pointer hover:opacity-75">
                            <span>{{ isOrgManager() ? 'Categories' : 'Campaigns' }}</span>
                            <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-45"></svg>
                          </button>
                          <svg lucideEllipsis [size]="14" [strokeWidth]="1.75" class="opacity-35"></svg>
                        </div>

                        <div class="space-y-1.5">
                          @if (isOrgManager()) {
                            @for (cat of activeCategories().slice(0, 3); track cat.id) {
                              <button type="button" (click)="openCategory(cat.id)"
                                      class="w-full px-3.5 py-3 rounded-[8px] text-left flex items-center justify-between gap-2 cursor-pointer km-tile-btn">
                                <span class="text-[13px] font-medium truncate">{{ cat.name }}</span>
                                <span class="text-[12px] tabular-nums shrink-0 km-muted" [title]="fmtNum(cat.attributedViews)">{{ fmtCompactNum(cat.attributedViews) }}</span>
                              </button>
                            }
                            <button type="button" (click)="openModal('add-category')"
                                    class="w-full h-11 px-3.5 rounded-[8px] flex items-center justify-center gap-2 text-[13px] km-muted cursor-pointer km-tile-btn">
                              <svg lucidePlus [size]="14" [strokeWidth]="1.75"></svg>
                              <span>Add a category</span>
                            </button>
                          } @else {
                            @for (camp of ov.campaigns.slice(0, 3); track camp.id) {
                              <button type="button" (click)="openCampaign(camp.id)"
                                      class="w-full px-3.5 py-3 rounded-[8px] text-left flex items-center justify-between gap-2 cursor-pointer km-tile-btn">
                                <span class="text-[13px] font-medium truncate">{{ camp.name }}</span>
                                <span class="text-[12px] tabular-nums shrink-0 km-muted" [title]="fmtNum(camp.totalViews)">{{ fmtCompactNum(camp.totalViews) }}</span>
                              </button>
                            }
                            @if (activeAssignedCategories().length > 0) {
                              <button type="button" (click)="openModal('add-campaign')"
                                      class="w-full h-11 px-3.5 rounded-[8px] flex items-center justify-center gap-2 text-[13px] km-muted cursor-pointer km-tile-btn">
                                <svg lucidePlus [size]="14" [strokeWidth]="1.75"></svg>
                                <span>New campaign</span>
                              </button>
                            }
                          }
                        </div>
                      </div>

                      <!-- Column 2: Active Campaigns (ORG_MANAGER) or Creators (CATEGORY_MANAGER) -->
                      <div class="space-y-2.5">
                        <div class="flex items-center justify-between text-[13px]">
                          <button type="button" (click)="openCollection(isOrgManager() ? 'campaigns-list' : 'creators-list')"
                                  class="inline-flex items-center gap-1 font-medium cursor-pointer hover:opacity-75">
                            <span>{{ isOrgManager() ? 'Active campaigns' : 'Creators' }}</span>
                            <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-45"></svg>
                          </button>
                          <svg lucideEllipsis [size]="14" [strokeWidth]="1.75" class="opacity-35"></svg>
                        </div>

                        <div class="space-y-1.5">
                          @if (isOrgManager()) {
                            @for (camp of ov.campaigns.slice(0, 2); track camp.id) {
                              <button type="button" (click)="openCampaign(camp.id)"
                                      class="w-full px-3.5 py-3 rounded-[8px] text-left flex items-center justify-between gap-2 cursor-pointer km-tile-btn">
                                <span class="text-[13px] font-medium truncate">{{ camp.name }}</span>
                                <span class="text-[12px] tabular-nums shrink-0 km-muted" [title]="fmtNum(camp.totalViews)">{{ fmtCompactNum(camp.totalViews) }}</span>
                              </button>
                            }
                            <div class="px-3.5 py-3 rounded-[8px] km-tile flex items-center justify-between text-[12.5px] tabular-nums km-muted">
                              <span>Total views</span>
                              <span class="font-medium km-text" [title]="fmtNum(ov.totals.totalViews)">{{ fmtCompactNum(ov.totals.totalViews) }}</span>
                            </div>
                          } @else {
                            @for (cr of ov.creators.slice(0, 3); track cr.id) {
                              <button type="button" (click)="openCreator(cr.id)"
                                      class="w-full px-3.5 py-3 rounded-[8px] text-left flex items-center justify-between gap-2 cursor-pointer km-tile-btn">
                                <span class="text-[13px] font-medium truncate">{{ cr.displayName }}</span>
                                <span class="text-[12px] tabular-nums shrink-0 km-muted" [title]="fmtNum(cr.totalViews)">{{ fmtCompactNum(cr.totalViews) }}</span>
                              </button>
                            }
                            <button type="button" (click)="openModal('add-creator')"
                                    class="w-full h-11 px-3.5 rounded-[8px] flex items-center justify-center gap-2 text-[13px] km-muted cursor-pointer km-tile-btn">
                              <svg lucidePlus [size]="14" [strokeWidth]="1.75"></svg>
                              <span>Add a creator</span>
                            </button>
                          }
                        </div>
                      </div>

                      @if (isOrgManager()) {
                        <!-- Workspace managers need a direct route to creator records too. -->
                        <div class="space-y-2.5">
                          <div class="flex items-center justify-between text-[13px]">
                            <button type="button" (click)="openCollection('creators-list')" class="inline-flex items-center gap-1 font-medium cursor-pointer hover:opacity-75">
                              <span>Creators</span><svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-45"></svg>
                            </button>
                          </div>
                          <div class="space-y-1.5">
                            @for (cr of ov.creators.slice(0, 3); track cr.id) {
                              <button type="button" (click)="openCreator(cr.id)" class="w-full px-3.5 py-3 rounded-[8px] text-left flex items-center justify-between gap-2 cursor-pointer km-tile-btn">
                                <span class="text-[13px] font-medium truncate">{{ cr.displayName }}</span>
                                <span class="text-[12px] tabular-nums shrink-0 km-muted" [title]="fmtNum(cr.totalViews)">{{ fmtCompactNum(cr.totalViews) }}</span>
                              </button>
                            }
                            @if (ov.creators.length === 0) { <p class="px-3.5 py-3 text-[12px] km-muted">No creators yet.</p> }
                            @if (canCreateCreator()) {
                              <button type="button" (click)="openModal('add-creator')"
                                      class="w-full h-11 px-3.5 rounded-[8px] flex items-center justify-center gap-2 text-[13px] km-muted cursor-pointer km-tile-btn">
                                <svg lucidePlus [size]="14" [strokeWidth]="1.75"></svg>
                                <span>Add a creator</span>
                              </button>
                            }
                          </div>
                        </div>
                      }

                      <!-- Column 3: Recents -->
                      <div class="space-y-2.5">
                        <div class="text-[13px] font-medium">
                          <span>Recent activity</span>
                        </div>

                        <div class="space-y-1">
                          @if (recentItems().length === 0) {
                            <p class="py-3 text-[12px] km-muted">Items you add will appear here.</p>
                          } @else {
                            @for (rec of recentItems().slice(0, 3); track rec.kind + rec.id) {
                              <button type="button" (click)="openSearchHit(rec)"
                                      class="w-full px-2.5 py-2 rounded-[8px] text-left cursor-pointer km-row-btn transition-colors">
                                <span class="block text-[10px] font-medium uppercase tracking-[0.08em] km-subtle">
                                  {{ rec.kind === 'deliverable' ? 'Post' : rec.kind }}
                                </span>
                                <span class="mt-0.5 block truncate text-[12.5px] font-medium leading-5">{{ rec.label }}</span>
                                <span class="block truncate text-[11px] leading-4 km-muted">{{ rec.sub }}</span>
                              </button>
                            }
                          }
                        </div>
                      </div>
                    </div>
                  </div>
                }

                <!-- ==================== STEP 2: COLLECTION LISTS ==================== -->
                @if (view() === 'categories-list' && overview(); as ov) {
                  <div class="w-full max-w-[920px] space-y-6 km-fade">
                    <div class="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h1 class="text-[22px] font-semibold tracking-[-0.02em]">Categories</h1>
                        <p class="text-[13px] km-muted mt-0.5">{{ activeCategories().length }} active categor{{ activeCategories().length === 1 ? 'y' : 'ies' }} across {{ ov.workspace.name }}@if (archivedCategories().length > 0) { <span> · {{ archivedCategories().length }} archived</span> }</p>
                      </div>
                      @if (isOrgManager()) {
                        <button type="button" (click)="openModal('add-category')"
                                class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer transition-colors">
                          Add category
                        </button>
                      }
                    </div>

                    <div class="divide-y border-t border-b km-border">
                      @if (activeCategories().length === 0) {
                        <div class="py-12 text-center text-[13px] km-muted">No active categories. Add a category or restore one from the archived section.</div>
                      } @else {
                        @for (cat of activeCategories(); track cat.id) {
                          <button type="button" (click)="openCategory(cat.id)"
                                  class="w-full py-3.5 px-2 flex items-center justify-between gap-4 text-left cursor-pointer km-row-btn km-border">
                            <div class="min-w-0">
                              <div class="text-[13.5px] font-medium truncate">{{ cat.name }}</div>
                              <div class="text-[12px] km-muted mt-0.5 truncate">
                                {{ cat.managers.length > 0 ? cat.managers[0].name + ' · ' + cat.managers[0].email : 'No manager assigned' }}
                              </div>
                            </div>
                            <div class="flex items-center gap-6 shrink-0 tabular-nums text-[13px]">
                              <div class="text-right hidden sm:block">
                                <div class="font-medium">{{ cat.campaignsCount }}</div>
                                <div class="text-[11.5px] km-muted">campaigns</div>
                              </div>
                              <div class="text-right">
                                <div class="font-medium">{{ fmtNum(cat.attributedViews) }}</div>
                                <div class="text-[11.5px] km-muted">views</div>
                              </div>
                              <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-35"></svg>
                            </div>
                          </button>
                        }
                      }
                    </div>
                    @if (archivedCategories().length > 0) {
                      <details class="border rounded-[8px] km-border">
                        <summary class="px-4 py-3 text-[13px] font-medium cursor-pointer km-row-btn rounded-[8px]">
                          Archived categories <span class="ml-1 km-muted">({{ archivedCategories().length }})</span>
                        </summary>
                        <div class="px-4 pb-2">
                          @for (cat of archivedCategories(); track cat.id) {
                            <button type="button" (click)="openCategory(cat.id)"
                                    class="w-full py-3 flex items-center justify-between gap-4 text-left cursor-pointer km-row-btn border-t km-border">
                              <div class="min-w-0">
                                <div class="text-[13.5px] font-medium truncate">{{ cat.name }}</div>
                                <div class="text-[12px] km-muted mt-0.5 truncate">
                                  {{ cat.managers.length > 0 ? cat.managers[0].name + ' · ' + cat.managers[0].email : 'No manager assigned' }}
                                </div>
                              </div>
                              <span class="text-[11px] uppercase tracking-wide km-muted shrink-0">Archived</span>
                            </button>
                          }
                        </div>
                      </details>
                    }
                  </div>
                }

                @if (view() === 'campaigns-list' && overview(); as ov) {
                  <div class="w-full max-w-[920px] space-y-6 km-fade">
                    <div class="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h1 class="text-[22px] font-semibold tracking-[-0.02em]">Campaigns</h1>
                        <p class="text-[13px] km-muted mt-0.5">{{ ov.campaigns.length }} active &amp; shared campaign{{ ov.campaigns.length === 1 ? '' : 's' }}</p>
                      </div>
                      <div class="flex items-center gap-2">
                        <button type="button" (click)="downloadCsv()"
                                class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer km-row-btn">
                          Download CSV
                        </button>
                        @if (activeAssignedCategories().length > 0) {
                          <button type="button" (click)="openModal('add-campaign')"
                                  class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer transition-colors">
                            New campaign
                          </button>
                        }
                      </div>
                    </div>

                    <div class="divide-y border-t border-b km-border">
                      @if (ov.campaigns.length === 0) {
                        <div>
                          <app-workspace-empty-state kind="campaigns" title="No campaigns yet" description="Organize creator work and deliverables into a campaign." [actionLabel]="activeAssignedCategories().length > 0 ? 'Create campaign' : ''" (action)="openModal('add-campaign')" />
                          @if (activeAssignedCategories().length === 0 && isOrgManager()) {
                            <div class="text-center pb-6">
                            <p class="mt-2 text-[12px] km-muted">An active category is required before setting up a campaign.</p>
                            <button type="button" (click)="openCollection('categories-list')"
                                    class="mt-3 h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer transition-colors">
                              Manage categories
                            </button>
                            </div>
                          }
                        </div>
                      } @else {
                        @for (camp of ov.campaigns; track camp.id) {
                          <button type="button" (click)="openCampaign(camp.id)"
                                  class="w-full py-3.5 px-2 flex items-center justify-between gap-4 text-left cursor-pointer km-row-btn km-border">
                            <div class="min-w-0">
                              <div class="text-[13.5px] font-medium truncate">{{ camp.name }}</div>
                              <div class="text-[12px] km-muted mt-0.5 truncate">
                                {{ (camp.categories && camp.categories.length ? camp.categories.join(', ') : 'Workspace') }}
                                @if (camp.deliverablesCount !== undefined) { · {{ camp.deliverablesCount }} deliverable{{ camp.deliverablesCount === 1 ? '' : 's' }} }
                              </div>
                            </div>
                            <div class="flex items-center gap-6 shrink-0 tabular-nums text-[13px]">
                              <div class="text-right">
                                <div class="font-medium">{{ fmtNum(camp.totalViews) }}</div>
                                <div class="text-[11.5px] km-muted">views</div>
                              </div>
                              <div class="text-right hidden sm:block">
                                <div class="font-medium">{{ fmtPct(camp.engagementRatePct) }}</div>
                                <div class="text-[11.5px] km-muted">engagement</div>
                              </div>
                              <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-35"></svg>
                            </div>
                          </button>
                        }
                      }
                    </div>
                  </div>
                }

                @if (view() === 'creators-list' && overview(); as ov) {
                  <div class="w-full max-w-[920px] space-y-6 km-fade">
                    <div class="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h1 class="text-[22px] font-semibold tracking-[-0.02em]">Creators</h1>
                        <p class="text-[13px] km-muted mt-0.5">{{ ov.creators.length }} creator{{ ov.creators.length === 1 ? '' : 's' }} tracked across campaigns and standalone posts</p>
                      </div>
                      @if (canCreateCreator()) {
                        <button type="button" (click)="openModal('add-creator')"
                                class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer transition-colors">
                          Add creator
                        </button>
                      }
                    </div>

                    <div class="divide-y border-t border-b km-border">
                      @if (ov.creators.length === 0) {
                        <app-workspace-empty-state kind="creators" title="No creators yet" description="Add a creator to track their posts and keep their social profiles together." [actionLabel]="canCreateCreator() ? 'Add creator' : ''" (action)="openModal('add-creator')" />
                      } @else {
                        @for (cr of ov.creators; track cr.id) {
                          <button type="button" (click)="openCreator(cr.id)"
                                  class="w-full py-3.5 px-2 flex items-center justify-between gap-4 text-left cursor-pointer km-row-btn km-border">
                            <div class="min-w-0">
                              <div class="text-[13.5px] font-medium truncate">{{ cr.displayName }}</div>
                              <div class="text-[12px] km-muted mt-0.5 truncate">
                                {{ cr.categoryName || 'Category' }} · {{ cr.deliverablesCount }} deliverable{{ cr.deliverablesCount === 1 ? '' : 's' }}
                              </div>
                            </div>
                            <div class="flex items-center gap-6 shrink-0 tabular-nums text-[13px]">
                              <div class="text-right">
                                <div class="font-medium" [title]="fmtNum(cr.totalViews)">{{ fmtCompactNum(cr.totalViews) }}</div>
                                <div class="text-[11.5px] km-muted">views</div>
                              </div>
                              <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-35"></svg>
                            </div>
                          </button>
                        }
                      }
                    </div>
                  </div>
                }

                @if (view() === 'bulk-reels') {
                  <app-bulk-reels-import
                    [workspaceId]="bootstrap()?.workspace?.id || ''"
                    [activeCategories]="activeCategories()"
                    [creators]="overview()?.creators || []"
                    (imported)="onBulkReelsImported()" />
                }

                @if (view() === 'reports-list') {
                  <div class="w-full max-w-[920px] space-y-6 km-fade">
                    <div class="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h1 class="text-[22px] font-semibold tracking-[-0.02em]">Reports</h1>
                        <p class="text-[13px] km-muted mt-0.5">Shareable live report links and CSV exports.</p>
                      </div>
                      <div class="flex items-center gap-2">
                        <button type="button" (click)="downloadCsv()"
                                class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer km-row-btn inline-flex items-center gap-1.5">
                          <svg lucideDownload [size]="14" [strokeWidth]="1.7"></svg>
                          <span>Export workspace CSV</span>
                        </button>
                        <button type="button" (click)="openModal('create-report')"
                                class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer transition-colors">
                          Create share link
                        </button>
                      </div>
                    </div>

                    <div class="divide-y border-t border-b km-border">
                      @if (reports().length === 0) {
                        <app-workspace-empty-state kind="reports" title="No shared reports yet" description="Create a link to share selected campaign results with your team or partners." actionLabel="Create share link" (action)="openModal('create-report')" />
                      } @else {
                        @for (rep of reports(); track rep.id) {
                          <div class="py-3.5 px-2 flex items-center justify-between gap-4 km-border">
                            <div class="min-w-0">
                              <div class="text-[13.5px] font-medium truncate">{{ rep.title }}</div>
                              <div class="text-[12px] km-muted mt-0.5">
                                {{ rep.campaignId ? 'Campaign report' : 'Workspace report' }} · Created {{ rep.createdAt | date:'MMM d, y' }}
                              </div>
                            </div>
                            <div class="flex items-center gap-2 shrink-0">
                              <button type="button" (click)="downloadReportCsv(rep.id, rep.title)"
                                      [attr.aria-label]="'Export ' + rep.title + ' as CSV'"
                                      class="h-8 px-2.5 rounded-[7px] border km-border-med text-[12.5px] cursor-pointer km-row-btn inline-flex items-center gap-1.5">
                                <svg lucideDownload [size]="13" [strokeWidth]="1.7"></svg>
                                <span>CSV</span>
                              </button>
                              <button type="button" (click)="copyReportLink(rep.publicToken)"
                                      class="h-8 px-2.5 rounded-[7px] border km-border-med text-[12.5px] cursor-pointer km-row-btn inline-flex items-center gap-1.5">
                                <svg lucideCopy [size]="13" [strokeWidth]="1.7"></svg>
                                <span>Copy link</span>
                              </button>
                              <a [href]="'/report/' + rep.publicToken" target="_blank" rel="noopener noreferrer"
                                 class="h-8 px-2.5 rounded-[7px] border km-border-med text-[12.5px] cursor-pointer km-row-btn inline-flex items-center gap-1.5">
                                <svg lucideExternalLink [size]="13" [strokeWidth]="1.7"></svg>
                                <span>Open</span>
                              </a>
                            </div>
                          </div>
                        }
                      }
                    </div>
                  </div>
                }

                <!-- ==================== STEP 2: CATEGORY DETAIL ==================== -->
                @if (view() === 'category-detail' && categoryDetail(); as cd) {
                  <div class="w-full max-w-[920px] space-y-6 km-fade">
                    <div class="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div class="flex items-center gap-2.5">
                          <h1 class="text-[22px] font-semibold tracking-[-0.02em]">{{ cd.category.name }}</h1>
                          @if (cd.category.status === 'ARCHIVED') { <span class="px-2 py-0.5 rounded-full border km-border-med text-[10px] uppercase tracking-wide km-muted">Archived</span> }
                        </div>
                        <p class="text-[13px] km-muted mt-0.5">
                          @if (cd.managers.length > 0) {
                            {{ cd.managers[0].name }} · {{ cd.managers[0].email }}
                          } @else {
                            No category manager assigned yet
                          }
                        </p>
                      </div>
                      <div class="flex items-center gap-2">
                        <button type="button" (click)="downloadCsv()"
                                class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer km-row-btn">
                          Download report
                        </button>
                        @if (cd.canManageStructure) {
                          <button type="button" (click)="openArchiveCategory()"
                                  class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer km-row-btn">
                            {{ cd.category.status === 'ARCHIVED' ? 'Restore' : 'Archive' }}
                          </button>
                          <button type="button" (click)="openDeleteCategory()"
                                  class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] text-cv-danger-ink hover:bg-cv-danger-bg cursor-pointer">
                            Delete
                          </button>
                          <button type="button" (click)="openModal('invite-manager')"
                                  class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer transition-colors">
                            Invite manager
                          </button>
                        }
                      </div>
                    </div>

                    <!-- Quiet Horizontal Tabs -->
                    <div class="flex items-center gap-5 border-b km-border text-[13px] overflow-x-auto no-scrollbar">
                      @for (tab of ['campaigns', 'creators', 'deliverables', 'managers']; track tab) {
                        <button type="button" (click)="step2Tab.set(tab)"
                                class="pb-2.5 border-b-[1.5px] cursor-pointer transition-colors whitespace-nowrap shrink-0"
                                [style.border-color]="step2Tab() === tab ? 'var(--km-text)' : 'transparent'"
                                [class.km-text]="step2Tab() === tab"
                                [class.font-medium]="step2Tab() === tab"
                                [class.km-muted]="step2Tab() !== tab">
                          {{ tab | titlecase }}
                        </button>
                      }
                    </div>

                    @if (step2Tab() === 'campaigns') {
                      <div class="divide-y border-t border-b km-border">
                        @if (cd.campaigns.length === 0) {
                          <div class="py-10 text-center text-[13px] km-muted">No campaigns in this category yet.</div>
                        } @else {
                          @for (camp of cd.campaigns; track camp.id) {
                            <button type="button" (click)="openCampaign(camp.id)"
                                    class="w-full py-3.5 px-2 flex items-center justify-between gap-4 text-left cursor-pointer km-row-btn km-border">
                              <div class="min-w-0">
                                <div class="text-[13.5px] font-medium truncate">{{ camp.name }}</div>
                                <div class="text-[12px] km-muted mt-0.5">{{ camp.deliverablesCount }} deliverable{{ camp.deliverablesCount === 1 ? '' : 's' }}</div>
                              </div>
                              <div class="flex items-center gap-6 shrink-0 tabular-nums text-[13px]">
                                <div class="text-right">
                                  <div class="font-medium">{{ fmtNum(camp.totalViews) }}</div>
                                  <div class="text-[11.5px] km-muted">views</div>
                                </div>
                                <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-35"></svg>
                              </div>
                            </button>
                          }
                        }
                      </div>
                    } @else if (step2Tab() === 'creators') {
                      <div class="divide-y border-t border-b km-border">
                        @if (cd.creators.length === 0) {
                          <div class="py-10 text-center text-[13px] km-muted">No creators in this category yet.</div>
                        } @else {
                          @for (cr of cd.creators; track cr.id) {
                            <button type="button" (click)="openCreator(cr.id)"
                                    class="w-full py-3.5 px-2 flex items-center justify-between gap-4 text-left cursor-pointer km-row-btn km-border">
                              <div class="min-w-0">
                                <div class="text-[13.5px] font-medium truncate">{{ cr.displayName }}</div>
                                <div class="text-[12px] km-muted mt-0.5">{{ cr.deliverablesCount }} deliverable{{ cr.deliverablesCount === 1 ? '' : 's' }}</div>
                              </div>
                              <div class="flex items-center gap-4 shrink-0 tabular-nums text-[13px]">
                                <span class="font-medium">{{ fmtNum(cr.totalViews) }} views</span>
                                <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-35"></svg>
                              </div>
                            </button>
                          }
                        }
                      </div>
                    } @else if (step2Tab() === 'deliverables') {
                      <div class="divide-y border-t border-b km-border">
                        @if (cd.deliverables.length === 0) {
                          <div class="py-10 text-center text-[13px] km-muted">No deliverables in this category yet.</div>
                        } @else {
                          @for (d of cd.deliverables; track d.id) {
                            <button type="button" (click)="openDeliverable(d.id)"
                                    class="w-full py-3.5 px-2 flex items-center justify-between gap-4 text-left cursor-pointer km-row-btn km-border">
                              <div class="min-w-0">
                                <div class="text-[13.5px] font-medium truncate">{{ d.title || 'Tracked post' }}</div>
                                <div class="text-[12px] km-muted mt-0.5">{{ d.creatorName || 'Creator' }} · {{ fmtPlatform(d.platform) }}</div>
                              </div>
                              <div class="flex items-center gap-6 shrink-0 tabular-nums text-[13px]">
                                <div class="text-right">
                                  <div class="font-medium">{{ fmtMetric(d.viewsCount) }}</div>
                                  <div class="text-[11.5px] km-muted">views</div>
                                </div>
                                <div class="text-right hidden sm:block">
                                  <div class="font-medium">{{ fmtPct(d.engagementRatePct) }}</div>
                                  <div class="text-[11.5px] km-muted">engagement</div>
                                </div>
                                <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-35"></svg>
                              </div>
                            </button>
                          }
                        }
                      </div>
                    } @else {
                      <!-- Managers Tab -->
                      <div class="space-y-4">
                        <div class="divide-y border-t border-b km-border">
                          @if (cd.managers.length === 0 && cd.pendingManagerInvites.length === 0) {
                            <div class="py-10 text-center text-[13px] km-muted">No category managers assigned yet.</div>
                          }
                          @for (mgr of cd.managers; track mgr.memberId) {
                            <div class="py-3.5 px-2 flex items-center justify-between gap-4 km-border">
                              <div>
                                <div class="text-[13.5px] font-medium">{{ mgr.name }}</div>
                                <div class="text-[12px] km-muted">{{ mgr.email }}</div>
                              </div>
                              @if (cd.canManageStructure) {
                                <button type="button" (click)="removeManager(cd.category.id, mgr.memberId)"
                                        class="h-7 px-2.5 rounded-[6px] border km-border-med text-[12px] km-muted hover:text-cv-danger-ink cursor-pointer">
                                  Remove
                                </button>
                              }
                            </div>
                          }
                          @for (inv of cd.pendingManagerInvites; track inv.id) {
                            <div class="py-3.5 px-2 flex items-center justify-between gap-4 km-border">
                              <div>
                                <div class="text-[13.5px] font-medium">{{ inv.targetEmail }}</div>
                                <div class="text-[12px] km-muted">Invitation pending acceptance</div>
                              </div>
                              @if (cd.canManageStructure) {
                                <button type="button" (click)="cancelRequest(inv.id)"
                                        class="h-7 px-2.5 rounded-[6px] border km-border-med text-[12px] km-muted cursor-pointer">
                                  Cancel
                                </button>
                              }
                            </div>
                          }
                        </div>
                      </div>
                    }
                  </div>
                }

                <!-- ==================== STEP 2: CAMPAIGN DETAIL ==================== -->
                @if (view() === 'campaign-detail' && campaignDetail(); as camp) {
                  <div class="w-full max-w-[920px] space-y-6 km-fade">
                    <div class="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h1 class="text-[22px] font-semibold tracking-[-0.02em]">{{ camp.campaign.name }}</h1>
                        <p class="text-[13px] km-muted mt-0.5">
                          {{ campCategoryLine(camp) }} · {{ fmtNum(camp.totals.totalViews) }} views
                        </p>
                      </div>
                      <div class="flex flex-wrap items-center gap-2">
                        <button type="button" (click)="downloadCsv(camp.campaign.id)"
                                class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer km-row-btn">
                          Download report
                        </button>
                        <button type="button" (click)="openReportForCampaign(camp)"
                                class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer km-row-btn">
                          Share link
                        </button>
                        @if (camp.canWrite) {
                          <button type="button" (click)="openCollabFor('CAMPAIGN', camp.campaign.id, camp.campaign.name)"
                                  class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer km-row-btn">
                            Collaborate
                          </button>
                          <button type="button" (click)="openAddDeliverable(camp.campaign.id, camp.campaign.owningCategoryId)"
                                  class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer transition-colors">
                            Add deliverable
                          </button>
                        }
                      </div>
                    </div>

                    <div class="flex items-center gap-5 border-b km-border text-[13px] overflow-x-auto no-scrollbar">
                      @for (tab of ['deliverables', 'creators', 'collaborations']; track tab) {
                        <button type="button" (click)="step2Tab.set(tab)"
                                class="pb-2.5 border-b-[1.5px] cursor-pointer transition-colors whitespace-nowrap shrink-0"
                                [style.border-color]="step2Tab() === tab ? 'var(--km-text)' : 'transparent'"
                                [class.km-text]="step2Tab() === tab"
                                [class.font-medium]="step2Tab() === tab"
                                [class.km-muted]="step2Tab() !== tab">
                          {{ tab | titlecase }}
                        </button>
                      }
                    </div>

                    @if (step2Tab() === 'deliverables') {
                      <div class="divide-y border-t border-b km-border">
                        @if (camp.deliverables.length === 0) {
                          <app-workspace-empty-state kind="deliverables" title="No deliverables yet" description="Add a public post to start tracking this campaign." [actionLabel]="camp.canWrite ? 'Add deliverable' : ''" (action)="openAddDeliverable(camp.campaign.id, camp.campaign.owningCategoryId)" />
                        } @else {
                          @for (d of camp.deliverables; track d.id) {
                            <button type="button" (click)="openDeliverable(d.id)"
                                    class="w-full py-3.5 px-2 flex items-center justify-between gap-4 text-left cursor-pointer km-row-btn km-border">
                              <div class="min-w-0">
                                <div class="text-[13.5px] font-medium truncate">{{ d.title || 'Tracked post' }}</div>
                                <div class="text-[12px] km-muted mt-0.5">{{ d.creatorName || 'Creator' }} · {{ fmtPlatform(d.platform) }}</div>
                              </div>
                              <div class="flex items-center gap-6 shrink-0 tabular-nums text-[13px]">
                                <div class="text-right">
                                  <div class="font-medium">{{ fmtMetric(d.viewsCount) }}</div>
                                  <div class="text-[11.5px] km-muted">views</div>
                                </div>
                                <div class="text-right hidden sm:block">
                                  <div class="font-medium">{{ fmtPct(d.engagementRatePct) }}</div>
                                  <div class="text-[11.5px] km-muted">engagement</div>
                                </div>
                                <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-35"></svg>
                              </div>
                            </button>
                          }
                        }
                      </div>
                    } @else if (step2Tab() === 'creators') {
                      <div class="divide-y border-t border-b km-border">
                        @if (camp.creators.length === 0) {
                          <div class="py-10 text-center text-[13px] km-muted">No creators linked to this campaign yet.</div>
                        } @else {
                          @for (cr of camp.creators; track cr.id) {
                            <button type="button" (click)="openCreator(cr.id)"
                                    class="w-full py-3.5 px-2 flex items-center justify-between gap-4 text-left cursor-pointer km-row-btn km-border">
                              <div class="text-[13.5px] font-medium">{{ cr.displayName }}</div>
                              <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-35"></svg>
                            </button>
                          }
                        }
                      </div>
                    } @else {
                      <div class="divide-y border-t border-b km-border">
                        @if (camp.collaborators.length === 0) {
                          <div class="py-10 text-center text-[13px] km-muted">No active collaborators on this campaign.</div>
                        } @else {
                          @for (col of camp.collaborators; track col.id) {
                            <div class="py-3.5 px-2 flex items-center justify-between gap-4 km-border">
                              <div>
                                <div class="text-[13.5px] font-medium">{{ col.targetEmail }}</div>
                                <div class="text-[12px] km-muted">{{ col.permissionLevel | titlecase }} · Accepted</div>
                              </div>
                              @if (camp.canWrite) {
                                <button type="button" (click)="cancelRequest(col.id)"
                                        class="h-7 px-2.5 rounded-[6px] border km-border-med text-[12px] km-muted hover:text-cv-danger-ink cursor-pointer">
                                  Revoke
                                </button>
                              }
                            </div>
                          }
                        }
                      </div>
                    }
                  </div>
                }

                <!-- ==================== STEP 2: CREATOR DETAIL ==================== -->
                @if (view() === 'creator-detail' && creatorDetail(); as cd) {
                  <div class="w-full max-w-[920px] space-y-6 km-fade">
                    <div class="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h1 class="text-[22px] font-semibold tracking-[-0.02em]">{{ cd.creator.displayName }}</h1>
                        <div class="text-[13px] km-muted mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                          @for (account of cd.socialAccounts || []; track account.id) {
                            <span class="inline-flex items-center gap-1.5" [attr.aria-label]="fmtPlatform(account.platform) + ' ' + account.handle" [title]="fmtPlatform(account.platform) + ' ' + account.handle">
                              @if (account.platform === 'YOUTUBE') {
                                <svg viewBox="0 0 24 24" class="w-[15px] h-[15px] shrink-0" aria-hidden="true"><path fill="#FF0033" d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8Z"/><path fill="#fff" d="m9.6 15.6 6.3-3.6-6.3-3.6z"/></svg>
                              } @else {
                                <svg viewBox="0 0 24 24" class="w-[15px] h-[15px] shrink-0 text-[#C13584]" fill="none" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4.2" stroke="currentColor" stroke-width="1.8"/><circle cx="17.5" cy="6.7" r="1.1" fill="currentColor"/></svg>
                              }
                              <span>{{ account.handle }}</span>
                            </span>
                          }
                          @if (!cd.socialAccounts?.length) { <span>Creator</span> }
                          <span aria-hidden="true">·</span><span>{{ fmtNum(cd.totals.totalViews) }} views</span>
                        </div>
                      </div>
                      <div class="flex items-center gap-2">
                        @if (cd.canManageCreator) {
                          @if (availableSocialPlatforms(cd).length) {
                            <button type="button" (click)="openAddSocialAccount(cd)" class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer km-row-btn">Link platform</button>
                          }
                          <button type="button" (click)="openEditCreator(cd)" class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer km-row-btn">Edit creator</button>
                          <button type="button" (click)="openDeleteCreator()" class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer text-cv-danger-ink hover:bg-cv-danger-bg">Delete</button>
                        }
                        @if (cd.canWrite) {
                          <button type="button" (click)="openCollabFor('CREATOR', cd.creator.id, cd.creator.displayName)"
                                  class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer km-row-btn">
                            Collaborate
                          </button>
                        }
                        @if (cd.canAddDeliverables) {
                          <button type="button" (click)="openAddDeliverable(null, cd.creator.owningCategoryId, cd.creator.id)"
                                  class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer transition-colors">
                            Add deliverable
                          </button>
                        }
                      </div>
                    </div>

                    <div class="border-t border-b km-border">
                      @if (cd.deliverables.length === 0) {
                        <div class="py-12 text-center text-[13px] km-muted">No tracked deliverables for this creator yet.</div>
                      } @else {
                        <div class="hidden sm:grid grid-cols-[minmax(0,1fr)_132px_100px_16px] gap-4 px-3 py-2 text-[10px] uppercase tracking-wide km-muted border-b km-border">
                          <span>Deliverable</span><span>Platform</span><span class="text-right">Views</span><span></span>
                        </div>
                        @for (d of cd.deliverables; track d.id) {
                          <button type="button" (click)="openDeliverable(d.id)"
                                  class="w-full py-3.5 px-3 grid grid-cols-[minmax(0,1fr)_84px_16px] sm:grid-cols-[minmax(0,1fr)_132px_100px_16px] gap-3 sm:gap-4 items-center text-left cursor-pointer km-row-btn km-border">
                            <div class="min-w-0">
                              <div class="text-[13.5px] font-medium truncate">{{ d.title || 'Tracked post' }}</div>
                              <div class="text-[12px] km-muted mt-0.5">{{ d.campaignId ? 'Campaign deliverable' : 'Standalone' }}</div>
                            </div>
                            <span class="inline-flex w-8 h-8 items-center justify-center rounded-full border km-border-med" [attr.aria-label]="fmtPlatform(d.platform)" [title]="fmtPlatform(d.platform)">
                              @if (d.platform === 'YOUTUBE') {
                                <svg viewBox="0 0 24 24" class="w-[17px] h-[17px]" aria-hidden="true"><path fill="#FF0033" d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8Z"/><path fill="#fff" d="m9.6 15.6 6.3-3.6-6.3-3.6z"/></svg>
                              } @else {
                                <svg viewBox="0 0 24 24" class="w-[17px] h-[17px] text-[#C13584]" fill="none" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4.2" stroke="currentColor" stroke-width="1.8"/><circle cx="17.5" cy="6.7" r="1.1" fill="currentColor"/></svg>
                              }
                              <span class="sr-only">{{ fmtPlatform(d.platform) }}</span>
                            </span>
                            <div class="text-right tabular-nums text-[13px]">
                              <div class="font-medium">{{ fmtMetric(d.viewsCount) }}</div>
                              <div class="text-[11.5px] km-muted">views</div>
                            </div>
                            <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-35 justify-self-end"></svg>
                          </button>
                        }
                      }
                    </div>
                  </div>
                }

                <!-- ==================== STEP 3: DELIVERABLE DETAIL ==================== -->
                @if (view() === 'deliverable-detail' && deliverableDetail(); as d) {
                  <div class="w-full max-w-[820px] space-y-7 km-fade">
                    <div class="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h1 class="text-[22px] font-semibold tracking-[-0.02em]">{{ d.title || 'Tracked deliverable' }}</h1>
                        <p class="text-[13px] km-muted mt-0.5">
                          {{ d.creator?.displayName || d.creatorName || 'Creator' }} · {{ fmtPlatform(d.platform) }}
                          @if (d.publishedAt) { · {{ d.publishedAt | date:'MMM d, y' }} }
                        </p>
                      </div>
                      <div class="flex items-center gap-2">
                        <a [href]="d.canonicalUrl" target="_blank" rel="noopener noreferrer"
                           class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer km-row-btn inline-flex items-center gap-1.5">
                          <span>Open post</span>
                          <svg lucideExternalLink [size]="13" [strokeWidth]="1.7"></svg>
                        </a>
                        @if (d.canWrite) {
                          <button type="button" [disabled]="busy()" (click)="syncDeliverable(d.id)"
                                  class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer transition-colors inline-flex items-center gap-1.5 disabled:opacity-50">
                            <svg lucideRefreshCw [size]="13" [strokeWidth]="1.8"></svg>
                            <span>Refresh</span>
                          </button>
                          <button type="button" (click)="openDeleteDeliverable()"
                                  class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] text-cv-danger-ink hover:bg-cv-danger-bg cursor-pointer inline-flex items-center gap-1.5">
                            <svg lucideTrash2 [size]="13" [strokeWidth]="1.8"></svg>
                            <span>Delete</span>
                          </button>
                        }
                      </div>
                    </div>

                    <!-- 4 Quiet Metric Tiles (Null renders strictly as —) -->
                    @if (d.syncState === 'QUEUED' || d.syncState === 'SYNCING') {
                      <div class="flex items-start gap-3 rounded-[8px] border border-cv-accent/25 bg-cv-accent/5 px-4 py-3.5" role="status">
                        <svg lucideRefreshCw [size]="15" [strokeWidth]="1.8" class="mt-0.5 shrink-0 text-cv-accent animate-spin"></svg>
                        <div class="min-w-0">
                          <p class="text-[13px] font-medium">Fetching {{ d.platform === 'INSTAGRAM' ? 'Instagram' : 'YouTube' }} details</p>
                          <p class="text-[12px] km-muted mt-0.5">Available views, likes, comments, and post details will appear here when the platform responds. This page checks for the update automatically.</p>
                        </div>
                      </div>
                    } @else if (d.syncErrorDetail) {
                      <div class="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-cv-gold/30 bg-cv-gold/5 px-4 py-3.5" role="status">
                        <div class="min-w-0">
                          <p class="text-[13px] font-medium">{{ d.platform === 'INSTAGRAM' ? 'Instagram' : 'YouTube' }} details aren’t available yet</p>
                          <p class="text-[12px] km-muted mt-0.5">{{ d.syncErrorDetail }}</p>
                        </div>
                        @if (d.syncErrorCode === 'IG_HANDLE_REQUIRED' && d.creator?.id && d.canWrite) {
                          <button type="button" (click)="openCreator(d.creator.id)" class="h-8 px-3 rounded-[7px] border km-border-med text-[12px] font-medium cursor-pointer km-row-btn shrink-0">Link Instagram handle</button>
                        } @else if (d.canWrite) {
                          <button type="button" [disabled]="busy()" (click)="syncDeliverable(d.id)" class="h-8 px-3 rounded-[7px] border km-border-med text-[12px] font-medium cursor-pointer km-row-btn shrink-0 disabled:opacity-50">Try again</button>
                        }
                      </div>
                    }

                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                      <div class="p-4 rounded-[8px] km-tile">
                        <div class="text-[12px] km-muted">Views</div>
                        <div class="text-[22px] font-semibold mt-1 tracking-tight">{{ fmtMetric(d.viewsCount) }}</div>
                      </div>
                      <div class="p-4 rounded-[8px] km-tile">
                        <div class="text-[12px] km-muted">Likes</div>
                        <div class="text-[22px] font-semibold mt-1 tracking-tight">{{ fmtMetric(d.likesCount) }}</div>
                      </div>
                      <div class="p-4 rounded-[8px] km-tile">
                        <div class="text-[12px] km-muted">Comments</div>
                        <div class="text-[22px] font-semibold mt-1 tracking-tight">{{ fmtMetric(d.commentsCount) }}</div>
                      </div>
                      <div class="p-4 rounded-[8px] km-tile">
                        <div class="text-[12px] km-muted">Saves</div>
                        <div class="text-[22px] font-semibold mt-1 tracking-tight">{{ fmtMetric(d.savesCount) }}</div>
                      </div>
                    </div>

                    <!-- Caption & Required Tags Verification -->
                    <div class="p-5 rounded-[8px] border km-border space-y-2.5">
                      <div class="flex items-center justify-between text-[13px]">
                        <span class="font-medium">Caption</span>
                        @if (d.complianceStatus === 'PASS') {
                          <span class="text-[12px] text-cv-success-ink inline-flex items-center gap-1">
                            <svg lucideCircleCheck [size]="13" [strokeWidth]="1.8"></svg>
                            Required tags verified
                          </span>
                        } @else if (d.complianceStatus === 'REVIEW_LANGUAGE') {
                          <span class="text-[12px] text-cv-gold" title="Automated flag only; review the caption in context.">Language review recommended</span>
                          @if (d.complianceMissing && d.complianceMissing !== 'Language review') {
                            <span class="text-[12px] text-cv-gold">Also missing {{ d.complianceMissing.replace(', Language review', '') }}</span>
                          }
                        } @else if (d.complianceStatus === 'FAIL' || d.complianceStatus === 'MISSING_TAGS') {
                          <span class="text-[12px] text-cv-gold">Missing {{ d.complianceMissing || 'required campaign details' }}</span>
                        }
                      </div>
                      <p class="text-[13.5px] leading-relaxed km-muted whitespace-pre-line">
                        {{ d.caption || 'Caption will populate after the first refresh.' }}
                      </p>
                      @if (d.complianceStatus === 'REVIEW_LANGUAGE') {
                        <p class="text-[11px] leading-relaxed km-muted">Automated English-language check. Review the caption in context; it can miss other languages and altered spellings.</p>
                      }
                    </div>

                    <!-- Private Workspace Financials (Strictly hidden from external collaborators) -->
                    @if (d.financials || d.canWrite) {
                      <div class="p-5 rounded-[8px] border km-border flex flex-wrap items-center justify-between gap-4 tabular-nums">
                        <div class="space-y-0.5">
                          <div class="text-[13px] font-medium">Private creator fee</div>
                          <div class="text-[12.5px] km-muted">Visible only inside your workspace.</div>
                        </div>
                        <div class="flex items-center gap-4">
                          <div class="text-right">
                            <div class="text-[15px] font-semibold">
                              {{ d.financials?.creatorFee ? (d.financials!.currencyCode + ' ' + fmtNum(d.financials!.creatorFee)) : '—' }}
                            </div>
                          </div>
                          @if (d.canWrite) {
                            <button type="button" (click)="openFinancialsModal(d)"
                                    class="h-8 px-3 rounded-[7px] border km-border-med text-[12.5px] cursor-pointer km-row-btn">
                              Edit
                            </button>
                          }
                        </div>
                      </div>
                    }

                    <!-- Snapshot History -->
                    @if (d.snapshots && d.snapshots.length > 0) {
                      <div class="space-y-2.5">
                        <h2 class="text-[13px] font-medium">History</h2>
                        <div class="divide-y border-t border-b km-border tabular-nums text-[13px]">
                          @for (snap of d.snapshots; track snap.id) {
                            <div class="py-2.5 flex items-center justify-between gap-4 km-border">
                              <span class="km-muted">{{ snap.capturedAt | date:'MMM d, y · h:mm a' }}</span>
                              <div class="flex items-center gap-5">
                                <span>{{ fmtMetric(snap.viewsCount) }} views</span>
                                <span class="hidden sm:inline km-muted">{{ fmtMetric(snap.likesCount) }} likes</span>
                                <span class="km-muted">{{ fmtPct(snap.engagementRatePct) }}</span>
                              </div>
                            </div>
                          }
                        </div>
                      </div>
                    }
                  </div>
                }
              }
            </main>
          </div>
        }
      }

      <!-- ================= REQUESTS SLIDE-OVER DRAWER ================= -->
      @if (requestsOpen()) {
        <div class="fixed inset-0 z-50 bg-black/30 flex justify-end km-backdrop-in" (click)="requestsOpen.set(false)">
          <div class="w-full max-w-[410px] h-full border-l km-border km-bg p-5 sm:p-6 overflow-y-auto space-y-5 km-drawer-in"
               (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between pb-4 border-b km-border">
              <h2 class="text-[15px] font-semibold">Requests</h2>
              <button type="button" (click)="requestsOpen.set(false)"
                      class="w-7 h-7 rounded-[6px] flex items-center justify-center opacity-60 hover:opacity-100 cursor-pointer">
                <svg lucideX [size]="16" [strokeWidth]="1.75"></svg>
              </button>
            </div>

            <div class="flex items-center gap-4 border-b km-border text-[13px]">
              <button type="button" (click)="reqTab.set('incoming')"
                      class="pb-2 border-b-[1.5px] cursor-pointer"
                      [style.border-color]="reqTab() === 'incoming' ? 'var(--km-text)' : 'transparent'"
                      [class.font-medium]="reqTab() === 'incoming'"
                      [class.km-muted]="reqTab() !== 'incoming'">
                Incoming
              </button>
              <button type="button" (click)="reqTab.set('sent')"
                      class="pb-2 border-b-[1.5px] cursor-pointer"
                      [style.border-color]="reqTab() === 'sent' ? 'var(--km-text)' : 'transparent'"
                      [class.font-medium]="reqTab() === 'sent'"
                      [class.km-muted]="reqTab() !== 'sent'">
                Sent
              </button>
            </div>

            @if (requestsData(); as rd) {
              @if (reqTab() === 'incoming') {
                <div class="space-y-3">
                  @if (rd.incoming.length === 0) {
                    <p class="text-[13px] py-10 text-center km-muted">No incoming requests.</p>
                  } @else {
                    @for (req of rd.incoming; track req.id) {
                      <div class="p-3.5 rounded-[8px] km-tile space-y-2">
                        <div class="flex items-center justify-between gap-2 text-[13px]">
                          <span class="font-medium truncate">{{ req.invitedByEmail }}</span>
                          <span class="text-[12px] km-muted shrink-0">{{ req.invitingWorkspaceName }}</span>
                        </div>
                        <p class="text-[13px] km-muted">
                          {{ describeRequest(req) }}
                        </p>
                        @if (req.status === 'PENDING') {
                          <div class="flex items-center gap-2 pt-1">
                            <button type="button" [disabled]="busy()" (click)="respondInvite(req.id, 'ACCEPT')"
                                    class="h-8 px-3 rounded-[7px] text-[12.5px] font-medium km-primary-btn cursor-pointer transition-colors disabled:opacity-50">
                              Accept
                            </button>
                            <button type="button" [disabled]="busy()" (click)="respondInvite(req.id, 'DECLINE')"
                                    class="h-8 px-3 rounded-[7px] border km-border-med text-[12.5px] cursor-pointer km-row-btn disabled:opacity-50">
                              Decline
                            </button>
                          </div>
                        } @else {
                          <div class="text-[12px] km-subtle">{{ req.status | titlecase }}</div>
                        }
                      </div>
                    }
                  }
                </div>
              } @else {
                <div class="space-y-3">
                  @if (rd.sent.length === 0) {
                    <p class="text-[13px] py-10 text-center km-muted">No sent requests yet.</p>
                  } @else {
                    @for (req of rd.sent; track req.id) {
                      <div class="p-3.5 rounded-[8px] km-tile space-y-2">
                        <div class="flex items-center justify-between gap-2 text-[13px]">
                          <span class="font-medium truncate">{{ req.targetEmail }}</span>
                          <span class="text-[12px] km-muted shrink-0">{{ req.status | titlecase }}</span>
                        </div>
                        <p class="text-[12.5px] km-muted">{{ req.resourceLabel }}</p>
                        @if (req.status === 'PENDING' || req.status === 'ACCEPTED') {
                          <button type="button" [disabled]="busy()" (click)="cancelRequest(req.id)"
                                  class="h-7 px-2.5 rounded-[6px] border km-border-med text-[12px] km-muted hover:text-cv-danger-ink cursor-pointer">
                            {{ req.status === 'PENDING' ? 'Cancel invite' : 'Revoke access' }}
                          </button>
                        }
                      </div>
                    }
                  }
                </div>
              }
            }
          </div>
        </div>
      }

      <!-- ================= QUIET ACTION MODALS ================= -->
      @if (activeModal(); as modal) {
        <div [class]="modal === 'add-deliverable' ? 'fixed inset-0 z-50 km-bg flex items-stretch justify-stretch km-backdrop-in' : 'fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4 km-backdrop-in'" (click)="handleModalBackdropClick($event)">
          <div #workspaceDialog [class]="modal === 'add-deliverable' ? 'w-full h-full overflow-hidden km-bg flex flex-col' : 'w-full max-w-[440px] max-h-[90dvh] overflow-y-auto rounded-[8px] border km-border-med km-bg km-shadow p-5 sm:p-6 space-y-5 km-modal-in'"
               (click)="$event.stopPropagation()" role="dialog" aria-modal="true" tabindex="-1" [attr.aria-label]="modalTitle(modal)">

            @if (modal === 'add-category') {
              <div class="flex items-center justify-between">
                <h2 class="text-[15px] font-semibold">Add a category</h2>
                <button type="button" [disabled]="busy()" (click)="closeModal()" class="opacity-60 hover:opacity-100 cursor-pointer"><svg lucideX [size]="16"></svg></button>
              </div>
              <div class="space-y-3.5 text-[13px]">
                <label class="block space-y-1.5">
                  <span class="km-muted">Category name</span>
                  <input type="text" [(ngModel)]="catForm.name" placeholder="e.g. Skincare" class="w-full h-10 px-3 rounded-[8px] border km-input" />
                </label>
                <label class="block space-y-1.5">
                  <span class="km-muted">Category manager email (optional)</span>
                  <input type="email" [(ngModel)]="catForm.managerEmail" placeholder="priya@company.com" class="w-full h-10 px-3 rounded-[8px] border km-input" />
                </label>
              </div>
              <div class="flex justify-end gap-2 pt-1">
                <button type="button" [disabled]="busy()" (click)="closeModal()" class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer">Cancel</button>
                <button type="button" [disabled]="busy() || !catForm.name.trim()" (click)="submitCategory()"
                        class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer disabled:opacity-45">
                  Create
                </button>
              </div>
            }

            @if (modal === 'invite-manager') {
              <div class="flex items-center justify-between">
                <h2 class="text-[15px] font-semibold">Invite category manager</h2>
                <button type="button" [disabled]="busy()" (click)="closeModal()" class="opacity-60 hover:opacity-100 cursor-pointer"><svg lucideX [size]="16"></svg></button>
              </div>
              <div class="space-y-3 text-[13px]">
                <p class="km-muted">They will receive an invitation and gain access once they accept.</p>
                <input type="email" [(ngModel)]="inviteEmail" placeholder="manager@company.com" class="w-full h-10 px-3 rounded-[8px] border km-input" />
              </div>
              <div class="flex justify-end gap-2 pt-1">
                <button type="button" [disabled]="busy()" (click)="closeModal()" class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer">Cancel</button>
                <button type="button" [disabled]="busy() || !inviteEmail.trim()" (click)="submitInviteManager()"
                        class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer disabled:opacity-45">
                  Send invite
                </button>
              </div>
            }

            @if (modal === 'add-campaign') {
              <div class="flex items-center justify-between">
                <h2 class="text-[15px] font-semibold">New campaign</h2>
                <button type="button" [disabled]="busy()" (click)="closeModal()" class="opacity-60 hover:opacity-100 cursor-pointer"><svg lucideX [size]="16"></svg></button>
              </div>
              <div class="space-y-3.5 text-[13px]">
                <label class="block space-y-1.5">
                  <span class="km-muted">Campaign name</span>
                  <input type="text" [(ngModel)]="campForm.name" placeholder="e.g. Monsoon UV Drop" class="w-full h-10 px-3 rounded-[8px] border km-input" />
                </label>
                @if (activeAssignedCategories().length > 1) {
                  <label class="block space-y-1.5">
                    <span class="km-muted">Primary category</span>
                    <select [(ngModel)]="campForm.categoryId" class="w-full h-10 px-2.5 rounded-[8px] border km-input">
                      @for (c of activeAssignedCategories(); track c.id) {
                        <option [value]="c.id">{{ c.name }}</option>
                      }
                    </select>
                  </label>
                }
                <label class="block space-y-1.5">
                  <span class="km-muted">Required hashtags (comma-separated, optional)</span>
                  <input type="text" [(ngModel)]="campForm.requiredHashtags" placeholder="#BrandLaunch, #ad" class="w-full h-10 px-3 rounded-[8px] border km-input" />
                </label>
                <label class="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="campForm.requireDisclosure" />
                  <span class="km-muted">Require paid partnership / #ad disclosure</span>
                </label>
              </div>
              <div class="flex justify-end gap-2 pt-1">
                <button type="button" [disabled]="busy()" (click)="closeModal()" class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer">Cancel</button>
                <button type="button" [disabled]="busy() || !campForm.name.trim()" (click)="submitCampaign()"
                        class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer disabled:opacity-45">
                  Create campaign
                </button>
              </div>
            }

            @if (modal === 'add-creator') {
              <div class="flex items-center justify-between">
                <h2 class="text-[15px] font-semibold">Add creator</h2>
                <button type="button" [disabled]="busy()" (click)="closeModal()" class="opacity-60 hover:opacity-100 cursor-pointer"><svg lucideX [size]="16"></svg></button>
              </div>
              <div class="space-y-3.5 text-[13px]">
                @if (creatorCategories().length > 0) {
                  <label class="block space-y-1.5">
                    <span class="km-muted">Category</span>
                    <select [(ngModel)]="creatorCategoryId" class="w-full h-10 px-2.5 rounded-[8px] border km-input">
                      <option value="" disabled>Select a category</option>
                      @for (category of creatorCategories(); track category.id) {
                        <option [value]="category.id">{{ category.name }}</option>
                      }
                    </select>
                  </label>
                } @else {
                  <p class="km-muted">An active category is required to add a creator.</p>
                  @if (isBrandManager()) {
                    <button type="button" (click)="openModal('add-category')" class="h-8 px-3 rounded-[8px] border km-border-med cursor-pointer km-row-btn">Create category</button>
                  } @else {
                    <p class="km-muted">Ask your workspace manager to assign an active category.</p>
                  }
                }
                <label class="block space-y-1.5">
                  <span class="km-muted">Creator name</span>
                  <input type="text" [(ngModel)]="creatorForm.displayName" maxlength="160" placeholder="e.g. Meera Nair" class="w-full h-10 px-3 rounded-[8px] border km-input" />
                </label>
                <div class="grid grid-cols-2 gap-2.5">
                  <label class="block space-y-1.5">
                    <span class="km-muted">Instagram handle</span>
                    <input type="text" [(ngModel)]="creatorForm.instagramHandle" placeholder="@meera.skin" class="w-full h-10 px-3 rounded-[8px] border km-input" />
                  </label>
                  <label class="block space-y-1.5">
                    <span class="km-muted">YouTube handle</span>
                    <input type="text" [(ngModel)]="creatorForm.youtubeHandle" placeholder="@meeravlogs" class="w-full h-10 px-3 rounded-[8px] border km-input" />
                  </label>
                </div>
                <label class="block space-y-1.5">
                  <span class="km-muted">Contact email (optional)</span>
                  <input type="email" [(ngModel)]="creatorForm.contactEmail" placeholder="meera@studio.in" class="w-full h-10 px-3 rounded-[8px] border km-input" />
                </label>
              </div>
              <div class="flex justify-end gap-2 pt-1">
                <button type="button" [disabled]="busy()" (click)="closeModal()" class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer">Cancel</button>
                <button type="button" [disabled]="busy() || !creatorForm.displayName.trim() || !creatorCategoryId" (click)="submitCreator()"
                        class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer disabled:opacity-45">
                  Add creator
                </button>
              </div>
            }

            @if (modal === 'edit-creator') {
              <div class="flex items-center justify-between">
                <h2 class="text-[15px] font-semibold">Edit creator</h2>
                <button type="button" [disabled]="busy()" (click)="closeModal()" aria-label="Close" class="opacity-60 hover:opacity-100 cursor-pointer"><svg lucideX [size]="16"></svg></button>
              </div>
              <div class="space-y-3.5 text-[13px]">
                <label class="block space-y-1.5"><span class="km-muted">Creator name</span><input type="text" [(ngModel)]="creatorForm.displayName" maxlength="160" class="w-full h-10 px-3 rounded-[8px] border km-input" /></label>
                <label class="block space-y-1.5"><span class="km-muted">Management contact (optional)</span><input type="email" [(ngModel)]="creatorForm.contactEmail" placeholder="manager@creator.com" class="w-full h-10 px-3 rounded-[8px] border km-input" /></label>
              </div>
              <div class="flex justify-end gap-2 pt-1">
                <button type="button" [disabled]="busy()" (click)="closeModal()" class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer">Cancel</button>
                <button type="button" [disabled]="busy() || !creatorForm.displayName.trim()" (click)="submitCreatorEdit()" class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer disabled:opacity-45">Save changes</button>
              </div>
            }

            @if (modal === 'add-social-account') {
              <div class="flex items-center justify-between">
                <h2 class="text-[15px] font-semibold">Link a platform account</h2>
                <button type="button" [disabled]="busy()" (click)="closeModal()" aria-label="Close" class="opacity-60 hover:opacity-100 cursor-pointer"><svg lucideX [size]="16"></svg></button>
              </div>
              <p class="text-[12px] km-muted">Link another public profile so you can browse posts from both platforms when adding deliverables.</p>
              <div class="space-y-3.5 text-[13px]">
                <label class="block space-y-1.5"><span class="km-muted">Platform</span><select [(ngModel)]="socialAccountForm.platform" class="w-full h-10 px-3 rounded-[8px] border km-input">@for (platform of availableSocialPlatforms(); track platform) { <option [ngValue]="platform">{{ fmtPlatform(platform) }}</option> }</select></label>
                <label class="block space-y-1.5"><span class="km-muted">{{ socialAccountForm.platform === 'YOUTUBE' ? 'YouTube handle or channel URL' : 'Instagram handle or profile URL' }}</span><input type="text" [(ngModel)]="socialAccountForm.handle" [placeholder]="socialAccountForm.platform === 'YOUTUBE' ? '@channelname or youtube.com/@channelname' : '@creatorname or instagram.com/creatorname'" class="w-full h-10 px-3 rounded-[8px] border km-input" /><span class="text-[11px] km-muted">We verify that the public channel or profile is available before linking it.</span></label>
              </div>
              <div class="flex justify-end gap-2 pt-1">
                <button type="button" [disabled]="busy()" (click)="closeModal()" class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer">Cancel</button>
                @if (socialAccountError()) { <p class="mr-auto text-[12px] text-cv-danger-ink" role="alert">{{ socialAccountError() }}</p> }
                <button type="button" [disabled]="busy() || !socialAccountForm.handle.trim()" (click)="submitSocialAccount()" class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer disabled:opacity-45">{{ busy() ? 'Verifying…' : 'Verify & link' }}</button>
              </div>
            }

            @if (modal === 'delete-creator') {
              <div class="flex items-center justify-between"><h2 class="text-[15px] font-semibold">Delete creator?</h2><button type="button" [disabled]="busy()" (click)="closeModal()" aria-label="Close" class="opacity-60 hover:opacity-100 cursor-pointer"><svg lucideX [size]="16"></svg></button></div>
              <p class="text-[13px] km-muted">This permanently removes <span class="font-medium km-text">{{ creatorDetail()?.creator?.displayName }}</span>, its {{ creatorDetail()?.deliverables?.length || 0 }} tracked post{{ creatorDetail()?.deliverables?.length === 1 ? '' : 's' }}, saved metrics and reporting history, social accounts, and active sharing links. This cannot be undone.</p>
              @if (deleteCreatorError()) { <p class="text-[12px] text-cv-danger-ink" role="alert">{{ deleteCreatorError() }}</p> }
              <div class="flex justify-end gap-2"><button type="button" [disabled]="busy()" (click)="closeModal()" class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer">Cancel</button><button type="button" [disabled]="busy()" (click)="submitDeleteCreator()" class="h-8 px-3.5 rounded-[8px] border border-cv-danger-ink/30 bg-cv-danger-bg text-cv-danger-ink cursor-pointer disabled:opacity-45">{{ busy() ? 'Deleting...' : 'Delete creator and posts' }}</button></div>
            }

            @if (modal === 'delete-deliverable') {
              <div class="flex items-center justify-between"><h2 class="text-[15px] font-semibold">Delete this post?</h2><button type="button" [disabled]="busy()" (click)="closeModal()" aria-label="Close" class="opacity-60 hover:opacity-100 cursor-pointer"><svg lucideX [size]="16"></svg></button></div>
              <p class="text-[13px] km-muted">This permanently removes <span class="font-medium km-text">{{ deliverableDetail()?.title || 'this tracked post' }}</span>, its saved metrics and reporting history, and any private fee details from your workspace. This cannot be undone.</p>
              @if (deleteDeliverableError()) { <p class="text-[12px] text-cv-danger-ink" role="alert">{{ deleteDeliverableError() }}</p> }
              <div class="flex justify-end gap-2"><button type="button" [disabled]="busy()" (click)="closeModal()" class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer">Cancel</button><button type="button" [disabled]="busy()" (click)="submitDeleteDeliverable()" class="h-8 px-3.5 rounded-[8px] border border-cv-danger-ink/30 bg-cv-danger-bg text-cv-danger-ink cursor-pointer disabled:opacity-45">{{ busy() ? 'Deleting…' : 'Delete post' }}</button></div>
            }

            @if (modal === 'archive-category') {
              <div class="flex items-center justify-between"><h2 class="text-[15px] font-semibold">{{ categoryDetail()?.category?.status === 'ARCHIVED' ? 'Restore category?' : 'Archive category?' }}</h2><button type="button" [disabled]="busy()" (click)="closeModal()" aria-label="Close" class="opacity-60 hover:opacity-100 cursor-pointer"><svg lucideX [size]="16"></svg></button></div>
              <p class="text-[13px] km-muted">{{ categoryDetail()?.category?.status === 'ARCHIVED' ? 'Restoring makes this category available for new campaigns and creator work again.' : 'Archiving keeps the category and its history intact, while stopping new work from being assigned to it. You can restore it later.' }}</p>
              <div class="flex justify-end gap-2"><button type="button" [disabled]="busy()" (click)="closeModal()" class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer">Cancel</button><button type="button" [disabled]="busy()" (click)="submitArchiveCategory()" class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer disabled:opacity-45">{{ categoryDetail()?.category?.status === 'ARCHIVED' ? 'Restore category' : 'Archive category' }}</button></div>
            }

            @if (modal === 'delete-category') {
              <div class="flex items-center justify-between"><h2 class="text-[15px] font-semibold">Delete category?</h2><button type="button" [disabled]="busy()" (click)="closeModal()" aria-label="Close" class="opacity-60 hover:opacity-100 cursor-pointer"><svg lucideX [size]="16"></svg></button></div>
              <p class="text-[13px] km-muted">This permanently deletes <span class="font-medium km-text">{{ categoryDetail()?.category?.name }}</span> and its campaigns, creators, tracked posts, saved metrics, reports, and manager assignments. Content owned by another category is kept and unlinked from this category. Child categories are kept and moved to the workspace root. This cannot be undone. Archive this category instead to preserve its history.</p>
              @if (busy()) { <p class="text-[12px] km-muted" role="status" aria-live="polite">Removing the category and its linked content. This may take a moment.</p> }
              @if (deleteCategoryError()) { <p class="text-[12px] text-cv-danger-ink" role="alert">{{ deleteCategoryError() }}</p> }
              <div class="flex justify-end gap-2"><button type="button" [disabled]="busy()" (click)="closeModal()" class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer">Cancel</button><button type="button" [disabled]="busy()" (click)="submitDeleteCategory()" class="h-8 px-3.5 rounded-[8px] border border-cv-danger-ink/30 bg-cv-danger-bg text-cv-danger-ink cursor-pointer disabled:opacity-45">{{ busy() ? 'Removing content...' : 'Delete category and content' }}</button></div>
            }

            @if (modal === 'add-deliverable') {
              <header class="h-16 shrink-0 px-5 sm:px-8 border-b km-border flex items-center justify-between gap-4">
                <div class="flex items-center gap-4 min-w-0">
                  <button type="button" [disabled]="busy()" (click)="closeModal()" class="h-9 px-3 rounded-[6px] border km-border-med text-[12px] font-medium hover:bg-cv-control-hover flex items-center gap-2 shrink-0"><svg lucideX [size]="15"></svg> Close</button>
                  <div class="min-w-0"><h2 class="text-[16px] font-semibold">Add deliverables</h2><p class="text-[11px] km-muted truncate">Choose and add multiple creator posts in one step.</p></div>
                </div>
                <span class="hidden sm:block text-[11px] km-muted">{{ bootstrap()?.workspace?.name }}</span>
              </header>

              <main class="min-h-0 flex-1 grid grid-cols-1 grid-rows-[minmax(0,38dvh)_minmax(0,1fr)] lg:grid-cols-[320px_minmax(0,1fr)] lg:grid-rows-1 overflow-hidden">
                <aside class="border-b lg:border-b-0 lg:border-r km-border p-5 sm:p-6 space-y-5 overflow-y-auto">
                  <section class="space-y-2">
                    <div><h3 class="text-[12px] font-semibold">Post source</h3><p class="text-[11px] km-muted mt-0.5">Select the creator whose content you're tracking.</p></div>
                    <label class="block space-y-1.5">
                      <span class="text-[11px] km-muted">Creator</span>
                      <select [ngModel]="delivForm.creatorId" (ngModelChange)="onDeliverableCreatorChange($event)" class="w-full h-10 px-3 rounded-[6px] border km-input text-[13px]">
                        <option value="">Select creator…</option>
                        @for (cr of overview()?.creators || []; track cr.id) { <option [value]="cr.id">{{ cr.displayName }}</option> }
                      </select>
                    </label>
                  </section>

                  @if (delivForm.creatorId) {
                    <section class="space-y-2.5">
                      <div><h3 class="text-[12px] font-semibold">Platform</h3><p class="text-[11px] km-muted mt-0.5">Choose which linked account to browse.</p></div>
                      @if (deliverableAccounts().length) {
                        <div class="space-y-1.5">
                          @for (account of deliverableAccounts(); track account.platform) {
                            <button type="button" (click)="loadDeliverablePosts(account.platform)"
                                    [class]="postPlatform() === account.platform ? 'w-full h-10 px-3 rounded-[6px] border border-cv-accent bg-cv-accent/5 flex items-center justify-between text-[12px] font-medium' : 'w-full h-10 px-3 rounded-[6px] border km-border hover:bg-cv-control-hover flex items-center justify-between text-[12px] km-muted'">
                              <span>{{ account.platform === 'YOUTUBE' ? 'YouTube' : 'Instagram' }}</span>
                              <span class="text-[10px]">{{ account.handle }}</span>
                            </button>
                          }
                        </div>
                      } @else {
                        <div class="rounded-[6px] bg-cv-well p-3 text-[11px] km-muted">No social account is linked. Enter a public Instagram or YouTube post URL manually.</div>
                      }
                    </section>
                  }

                  @if (selectedCreatorPosts().length) {
                    <section class="rounded-[8px] border border-cv-accent/35 bg-cv-accent/5 p-3.5">
                      <p class="text-[12px] font-semibold">{{ selectedCreatorPosts().length }} post{{ selectedCreatorPosts().length === 1 ? '' : 's' }} selected</p>
                      <p class="text-[11px] km-muted mt-1">{{ selectedCreatorPosts()[0].title }}{{ selectedCreatorPosts().length > 1 ? ' and ' + (selectedCreatorPosts().length - 1) + ' more' : '' }}</p>
                      <button type="button" (click)="clearSelectedCreatorPosts()" class="mt-2 text-[11px] font-medium text-cv-accent hover:underline">Clear selection</button>
                    </section>
                  }

                  @if (manualDeliverableUrl() || !delivForm.creatorId || deliverableAccounts().length === 0) {
                    <label class="block space-y-1.5">
                      <span class="text-[11px] km-muted">Post URL</span>
                      <input type="url" [(ngModel)]="delivForm.url" (ngModelChange)="onManualDeliverableUrlChange($event)" placeholder="https://instagram.com/reel/..." class="w-full h-10 px-3 rounded-[6px] border km-input text-[12px]" />
                    </label>
                  } @else if (selectedCreatorPosts().length === 0) {
                    <button type="button" (click)="startManualDeliverableEntry()" class="text-[11px] text-cv-accent hover:underline text-left">Can't find a post? Enter its URL</button>
                  }

                  @if (selectedCreatorPosts().length <= 1) {
                    <label class="block space-y-1.5">
                      <span class="text-[11px] km-muted">Title (optional)</span>
                      <input type="text" [(ngModel)]="delivForm.title" placeholder="e.g. SPF 50 Texture Test" class="w-full h-10 px-3 rounded-[6px] border km-input text-[12px]" />
                    </label>
                  }
                  <label class="block space-y-1.5">
                    <span class="text-[11px] km-muted">{{ selectedCreatorPosts().length > 1 ? 'Private creator fee per post (optional)' : 'Private creator fee (optional)' }}</span>
                    <input type="number" [(ngModel)]="delivForm.creatorFee" placeholder="0" class="w-full h-10 px-3 rounded-[6px] border km-input text-[12px]" />
                    <span class="block text-[10px] km-muted">Visible only to your workspace.</span>
                  </label>
                </aside>

                <section class="min-h-0 flex flex-col overflow-hidden">
                  <div class="px-5 sm:px-7 py-4 border-b km-border flex flex-wrap items-center justify-between gap-3">
                    <div><h3 class="text-[14px] font-semibold">Recent posts</h3><p class="text-[11px] km-muted mt-0.5">Select as many posts as you need. Already tracked posts are disabled.</p></div>
                    @if (creatorPosts().length) {
                      <div class="flex items-center gap-3">
                        <span class="text-[11px] km-muted">{{ creatorPosts().length }} posts</span>
                        <button type="button" (click)="toggleSelectAllCreatorPosts()" class="h-8 px-3 rounded-[6px] border km-border-med text-[11px] font-medium hover:bg-cv-control-hover">
                          {{ allCreatorPostsSelected() ? 'Clear selection' : 'Select all available' }}
                        </button>
                      </div>
                    }
                  </div>

                  @if (!delivForm.creatorId) {
                    <div class="flex-1 flex flex-col items-center justify-center text-center px-6 py-12">
                      <div class="w-12 h-12 rounded-full bg-cv-well flex items-center justify-center text-cv-ink-muted"><svg lucideUsers [size]="20"></svg></div>
                      <h3 class="mt-4 text-[14px] font-semibold">Choose a creator to begin</h3>
                      <p class="mt-1 max-w-sm text-[12px] km-muted">We'll show their latest Instagram or YouTube posts here so you can add several at once.</p>
                    </div>
                  } @else if (deliverableAccounts().length && creatorPostsLoading()) {
                    <div class="flex-1 flex items-center justify-center gap-2 km-muted text-[13px]"><svg lucideRefreshCw [size]="16" class="animate-spin"></svg>Loading recent posts…</div>
                  } @else if (creatorPostsError()) {
                    <div class="flex-1 flex flex-col items-center justify-center text-center px-6 py-12"><h3 class="text-[14px] font-semibold">Posts couldn't be loaded</h3><p class="mt-1 text-[12px] km-muted max-w-lg">{{ creatorPostsError() }}</p><button type="button" (click)="retryDeliverablePosts()" class="mt-4 h-9 px-4 rounded-[6px] border km-border-med text-[12px] font-medium hover:bg-cv-control-hover">Try again</button></div>
                  } @else if (deliverableAccounts().length && creatorPosts().length === 0) {
                    <div class="flex-1 flex flex-col items-center justify-center text-center px-6 py-12"><div class="w-12 h-12 rounded-full bg-cv-well flex items-center justify-center text-cv-ink-muted"><svg lucideFileText [size]="20"></svg></div><h3 class="mt-4 text-[14px] font-semibold">No recent posts found</h3><p class="mt-1 max-w-md text-[12px] km-muted">This account returned no posts. You can still enter a post URL from the left panel.</p></div>
                  } @else if (creatorPosts().length) {
                    <div class="flex-1 min-h-0 overflow-y-auto p-5 sm:p-7">
                      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
                        @for (post of creatorPosts(); track post.url) {
                          <button type="button" [disabled]="post.tracked" [attr.aria-pressed]="isCreatorPostSelected(post)" (click)="selectDeliverablePost(post)"
                                  [class]="post.tracked ? 'group relative overflow-hidden rounded-[8px] border km-border bg-cv-card text-left opacity-60 cursor-not-allowed' : (isCreatorPostSelected(post) ? 'group relative overflow-hidden rounded-[8px] border border-cv-accent ring-2 ring-cv-accent/25 bg-cv-card text-left' : 'group relative overflow-hidden rounded-[8px] border km-border bg-cv-card hover:border-cv-border-bright hover:shadow-md text-left transition-all')">
                            <div class="relative aspect-[4/3] bg-cv-well overflow-hidden">
                              @if (post.thumbnailUrl) { <img [src]="post.thumbnailUrl" alt="" loading="lazy" class="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]" /> }
                              @else { <div class="w-full h-full flex items-center justify-center text-cv-ink-subtle"><svg lucideFileText [size]="24"></svg></div> }
                              <span class="absolute top-2.5 left-2.5 rounded-full bg-cv-canvas/90 backdrop-blur px-2.5 py-1 text-[10px] font-medium">{{ post.platform === 'YOUTUBE' ? 'YouTube' : 'Instagram' }} · {{ post.contentType === 'IG_REEL' ? 'Reel' : post.platform === 'YOUTUBE' ? 'Video' : 'Post' }}</span>
                              @if (post.tracked) { <span class="absolute top-2.5 right-2.5 rounded-full bg-cv-success-bg text-cv-success-ink px-2.5 py-1 text-[10px] font-semibold">Added</span> }
                              @else if (isCreatorPostSelected(post)) { <span class="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-cv-accent text-cv-on-accent flex items-center justify-center"><svg lucideCheck [size]="14"></svg></span> }
                            </div>
                            <div class="p-3.5 space-y-1.5">
                              <div class="text-[10px] km-muted">@if (post.publishedAt) { {{ post.publishedAt | date:'mediumDate' }} } @else { Recent post }</div>
                              <p class="text-[12px] font-semibold leading-snug line-clamp-2">{{ post.title }}</p>
                              @if (post.caption && post.title !== post.caption) { <p class="text-[11px] km-muted leading-relaxed line-clamp-2">{{ post.caption }}</p> }
                            </div>
                          </button>
                        }
                      </div>
                      <p class="mt-5 text-center text-[10px] km-muted">Showing up to 100 latest public posts available from this platform.</p>
                    </div>
                  } @else {
                    <div class="flex-1 flex flex-col items-center justify-center text-center px-6 py-12"><h3 class="text-[14px] font-semibold">Link a platform account</h3><p class="mt-1 max-w-md text-[12px] km-muted">There's no Instagram or YouTube account linked to this creator yet. You can still add a public post URL manually from the left panel.</p></div>
                  }
                </section>
              </main>

              <footer class="min-h-16 shrink-0 border-t km-border px-5 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
                <p class="text-[11px] km-muted">{{ selectedCreatorPosts().length ? selectedCreatorPosts().length + ' selected' : 'Choose posts to add them to this creator.' }} <span class="hidden sm:inline">· Up to 100 latest posts can be added at once.</span></p>
                <div class="flex items-center gap-2">
                  <button type="button" [disabled]="busy()" (click)="closeModal()" class="h-9 px-4 rounded-[6px] border km-border-med text-[12px] font-medium hover:bg-cv-control-hover">Cancel</button>
                  <button type="button" [disabled]="busy() || !delivForm.creatorId || (!selectedCreatorPosts().length && !delivForm.url.trim())" (click)="submitDeliverable()" class="h-9 px-4 rounded-[6px] text-[12px] font-semibold km-primary-btn cursor-pointer disabled:opacity-45">
                    {{ busy() ? 'Adding…' : selectedCreatorPosts().length ? 'Add ' + selectedCreatorPosts().length + ' deliverable' + (selectedCreatorPosts().length === 1 ? '' : 's') : 'Track post' }}
                  </button>
                </div>
              </footer>
            }

            @if (modal === 'invite-collab') {
              <div class="flex items-center justify-between">
                <h2 class="text-[15px] font-semibold">Collaborate on {{ collabForm.label }}</h2>
                <button type="button" [disabled]="busy()" (click)="closeModal()" class="opacity-60 hover:opacity-100 cursor-pointer"><svg lucideX [size]="16"></svg></button>
              </div>
              <div class="space-y-3.5 text-[13px]">
                <p class="km-muted">Enter the email of another category manager or partner agency. Access activates only after they accept.</p>
                <input type="email" [(ngModel)]="collabForm.targetEmail" placeholder="partner@agency.com" class="w-full h-10 px-3 rounded-[8px] border km-input" />
                <select [(ngModel)]="collabForm.permissionLevel" class="w-full h-10 px-2.5 rounded-[8px] border km-input">
                  <option value="COLLABORATE">Collaborate (can add &amp; refresh deliverables)</option>
                  <option value="VIEW">View only</option>
                </select>
              </div>
              <div class="flex justify-end gap-2 pt-1">
                <button type="button" [disabled]="busy()" (click)="closeModal()" class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer">Cancel</button>
                <button type="button" [disabled]="busy() || !collabForm.targetEmail.trim()" (click)="submitCollab()"
                        class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer disabled:opacity-45">
                  Send request
                </button>
              </div>
            }

            @if (modal === 'create-report') {
              <div class="flex items-center justify-between">
                <h2 class="text-[15px] font-semibold">Create shareable report</h2>
                <button type="button" [disabled]="busy()" (click)="closeModal()" class="opacity-60 hover:opacity-100 cursor-pointer"><svg lucideX [size]="16"></svg></button>
              </div>
              <div class="space-y-3.5 text-[13px]">
                <label class="block space-y-1.5">
                  <span class="km-muted">Report title</span>
                  <input type="text" [(ngModel)]="reportForm.title" placeholder="e.g. November Campaign Report" class="w-full h-10 px-3 rounded-[8px] border km-input" />
                </label>
                <p class="text-[12px] km-muted">Private creator fees are never included in shared report links.</p>
              </div>
              <div class="flex justify-end gap-2 pt-1">
                <button type="button" [disabled]="busy()" (click)="closeModal()" class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer">Cancel</button>
                <button type="button" [disabled]="busy() || !reportForm.title.trim()" (click)="submitReport()"
                        class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer disabled:opacity-45">
                  Create link
                </button>
              </div>
            }

            @if (modal === 'edit-financials') {
              <div class="flex items-center justify-between">
                <h2 class="text-[15px] font-semibold">Private creator fee</h2>
                <button type="button" [disabled]="busy()" (click)="closeModal()" class="opacity-60 hover:opacity-100 cursor-pointer"><svg lucideX [size]="16"></svg></button>
              </div>
              <div class="space-y-3.5 text-[13px]">
                <label class="block space-y-1.5">
                  <span class="km-muted">Creator fee</span>
                  <input type="number" [(ngModel)]="finForm.creatorFee" class="w-full h-10 px-3 rounded-[8px] border km-input" />
                </label>
                <label class="block space-y-1.5">
                  <span class="km-muted">Client bill amount (optional)</span>
                  <input type="number" [(ngModel)]="finForm.clientBillAmount" class="w-full h-10 px-3 rounded-[8px] border km-input" />
                </label>
              </div>
              <div class="flex justify-end gap-2 pt-1">
                <button type="button" [disabled]="busy()" (click)="closeModal()" class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer">Cancel</button>
                <button type="button" [disabled]="busy()" (click)="submitFinancials()"
                        class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer disabled:opacity-45">
                  Save
                </button>
              </div>
            }

            @if (modal === 'settings') {
              <div class="flex items-center justify-between">
                <h2 class="text-[15px] font-semibold">Workspace settings</h2>
                <button type="button" [disabled]="busy()" (click)="closeModal()" class="opacity-60 hover:opacity-100 cursor-pointer"><svg lucideX [size]="16"></svg></button>
              </div>
              <div class="space-y-3.5 text-[13px]">
                <label class="block space-y-1.5">
                  <span class="km-muted">Workspace name</span>
                  <input type="text" [(ngModel)]="settingsForm.name" class="w-full h-10 px-3 rounded-[8px] border km-input" />
                </label>
                <label class="block space-y-1.5">
                  <span class="km-muted">Currency</span>
                  <select [(ngModel)]="settingsForm.currencyCode" class="w-full h-10 px-2.5 rounded-[8px] border km-input">
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                    <option value="AED">AED</option>
                  </select>
                </label>
              </div>
              <div class="flex justify-end gap-2 pt-1">
                <button type="button" [disabled]="busy()" (click)="closeModal()" class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer">Cancel</button>
                <button type="button" [disabled]="busy() || !settingsForm.name.trim()" (click)="submitSettings()"
                        class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer disabled:opacity-45">
                  Save changes
                </button>
              </div>
            }
          </div>
        </div>
      }
      <app-confirm-modal
        [open]="showSignOutConfirm()"
        [title]="exitCtrl.promptVisible() ? 'Leave the workspace?' : 'Sign out of Converge?'"
        [message]="exitCtrl.promptVisible() ? 'You’re navigating away from Converge. Sign out to leave, or stay in the workspace to keep working.' : 'You will be returned to the sign-in screen.'"
        [confirmLabel]="exitCtrl.promptVisible() ? 'Sign out and leave' : 'Sign out'"
        [cancelLabel]="exitCtrl.promptVisible() ? 'Stay in workspace' : 'Cancel'"
        tone="primary"
        (confirm)="confirmSignOutModal()"
        (cancel)="cancelSignOutModal()">
      </app-confirm-modal>
    </div>
  `
})
export class WorkspaceComponent implements OnInit, OnDestroy, DashboardExitAware {
  private readonly api = inject(V2ApiService);
  private readonly auth = inject(AuthService);
  private readonly themeSvc = inject(ThemeService);
  private readonly router = inject(Router);

  @ViewChild('heroSearchInput') heroSearchInput?: ElementRef<HTMLInputElement>;
  @ViewChild('acctMenuHost') acctMenuHost?: ElementRef<HTMLElement>;
  @ViewChild('workspaceDialog') private workspaceDialog?: ElementRef<HTMLElement>;
  private previouslyFocused: HTMLElement | null = null;
  private pendingShareInboxRequestId: string | null = null;

  readonly bootLoading = signal(true);
  readonly stageLoading = signal(false);
  readonly revalidating = signal(false);
  readonly busy = signal(false);
  readonly mobileNavOpen = signal(false);
  readonly bootstrap = signal<V2Bootstrap | null>(null);
  readonly overview = signal<V2Overview | null>(null);
  readonly activeCategories = computed(() => (this.overview()?.categories ?? []).filter(category => category.status !== 'ARCHIVED'));
  readonly archivedCategories = computed(() => (this.overview()?.categories ?? []).filter(category => category.status === 'ARCHIVED'));
  readonly categoryDetail = signal<V2CategoryDetail | null>(null);
  readonly campaignDetail = signal<V2CampaignDetail | null>(null);
  readonly creatorDetail = signal<V2CreatorDetail | null>(null);
  readonly deliverableDetail = signal<V2DeliverableDetail | null>(null);
  readonly creatorPosts = signal<V2CreatorPost[]>([]);
  readonly creatorPostsLoading = signal(false);
  readonly creatorPostsError = signal('');
  readonly socialAccountError = signal('');
  readonly postPlatform = signal<'INSTAGRAM' | 'YOUTUBE' | ''>('');
  readonly selectedCreatorPosts = signal<V2CreatorPost[]>([]);
  readonly manualDeliverableUrl = signal(false);
  readonly reports = signal<V2SharedReport[]>([]);
  readonly requestsData = signal<V2RequestsEnvelope | null>(null);
  readonly exitCtrl = new DashboardExitController();
  readonly showSignOutConfirm = signal(false);
  private deliverablePollTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      if (this.activeModal()) {
        if (!this.previouslyFocused && typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
          this.previouslyFocused = document.activeElement;
        }
        setTimeout(() => {
          const dialog = this.workspaceDialog?.nativeElement;
          const first = dialog?.querySelector<HTMLElement>('input:not([disabled]), button:not([disabled]), [href], select:not([disabled]), textarea:not([disabled])');
          (first || dialog)?.focus();
        }, 0);
      } else if (this.previouslyFocused?.isConnected) {
        this.previouslyFocused.focus();
        this.previouslyFocused = null;
      }
    });
  }

  readonly view = signal<ViewMode>('home');
  readonly step2Tab = signal<string>('deliverables');
  readonly sidebarCollapsed = signal(false);
  readonly acctMenuOpen = signal(false);
  readonly appearanceOpen = signal(false);
  readonly requestsOpen = signal(false);
  readonly reqTab = signal<'incoming' | 'sent'>('incoming');
  readonly activeModal = signal<ModalKind>(null);
  readonly copiedId = signal(false);
  readonly noticeToast = signal('');
  readonly errorToast = signal('');
  readonly deleteDeliverableError = signal('');
  readonly deleteCreatorError = signal('');
  readonly deleteCategoryError = signal('');

  searchTerm = '';
  newWsName = '';
  newWsType: 'BRAND' | 'AGENCY' | null = null;
  inviteEmail = '';

  catForm = { name: '', managerEmail: '' };
  campForm = { name: '', categoryId: '', requiredHashtags: '', requireDisclosure: false };
  creatorForm = { displayName: '', instagramHandle: '', youtubeHandle: '', contactEmail: '' };
  creatorCategoryId = '';
  socialAccountForm: { platform: 'INSTAGRAM' | 'YOUTUBE'; handle: string } = { platform: 'YOUTUBE', handle: '' };
  delivForm: { url: string; creatorId: string; categoryId: string; campaignId: string | null; title: string; creatorFee: number | null } = {
    url: '', creatorId: '', categoryId: '', campaignId: null, title: '', creatorFee: null
  };
  private creatorPostsRequestId = 0;
  collabForm: { resourceType: 'CAMPAIGN' | 'CREATOR'; resourceId: string; label: string; targetEmail: string; permissionLevel: 'VIEW' | 'COLLABORATE' } = {
    resourceType: 'CAMPAIGN', resourceId: '', label: '', targetEmail: '', permissionLevel: 'COLLABORATE'
  };
  reportForm: { title: string; scopeType: 'WORKSPACE' | 'CAMPAIGN' | 'CATEGORY'; scopeId?: string } = {
    title: '', scopeType: 'WORKSPACE', scopeId: undefined
  };
  finForm: { deliverableId: string; creatorFee: number | null; clientBillAmount: number | null } = {
    deliverableId: '', creatorFee: null, clientBillAmount: null
  };
  settingsForm = { name: '', currencyCode: 'INR' };

  private lastParentView: { mode: ViewMode; id?: string; label: string } | null = null;
  private restoringWorkspaceHistory = false;

  readonly isDark = computed(() => this.themeSvc.theme() === 'dark');
  readonly themePref = computed(() => this.themeSvc.preference());
  readonly isOrgManager = computed(() => this.bootstrap()?.member?.role === 'ORG_MANAGER');
  readonly isBrandManager = computed(() => this.isOrgManager() && this.bootstrap()?.workspace?.type === 'BRAND');
  readonly assignedCategories = computed(() => this.bootstrap()?.assignedCategories || []);
  readonly activeAssignedCategories = computed(() => this.assignedCategories().filter(category => category.status !== 'ARCHIVED'));
  readonly canCreateCreator = computed(() => this.isBrandManager() || this.bootstrap()?.member?.role === 'CATEGORY_MANAGER');
  readonly creatorCategories = computed(() => this.isBrandManager() ? this.activeCategories() : this.activeAssignedCategories());
  readonly pendingCount = computed(() => {
    const rd = this.requestsData();
    if (rd) return rd.pendingIncomingCount;
    return this.bootstrap()?.pendingIncomingCount || 0;
  });

  readonly primaryCategoryLabel = computed(() => {
    const cats = this.assignedCategories();
    if (cats.length > 0) return cats[0].name;
    return this.bootstrap()?.workspace?.name || 'Workspace';
  });

  readonly breadcrumbParent = computed(() => {
    if (this.view() === 'deliverable-detail' && this.lastParentView) {
      return this.lastParentView.label;
    }
    return null;
  });

  readonly breadcrumbCurrent = computed(() => {
    switch (this.view()) {
      case 'categories-list': return 'Categories';
      case 'campaigns-list': return 'Campaigns';
      case 'creators-list': return 'Creators';
      case 'bulk-reels': return 'Bulk Reels';
      case 'reports-list': return 'Reports';
      case 'category-detail': return this.categoryDetail()?.category.name || 'Category';
      case 'campaign-detail': return this.campaignDetail()?.campaign.name || 'Campaign';
      case 'creator-detail': return this.creatorDetail()?.creator.displayName || 'Creator';
      case 'deliverable-detail': return this.deliverableDetail()?.title || 'Deliverable';
      default: return '';
    }
  });

  readonly searchHits = computed<SearchHit[]>(() => {
    const q = this.searchTerm.trim().toLowerCase();
    const ov = this.overview();
    if (!q || !ov) return [];
    const hits: SearchHit[] = [];
    for (const c of ov.categories) {
      if (c.name.toLowerCase().includes(q)) {
        hits.push({ kind: 'category', id: c.id, label: `Category / ${c.name}`, sub: this.fmtNum(c.attributedViews) + ' views' });
      }
    }
    for (const camp of ov.campaigns) {
      if (camp.name.toLowerCase().includes(q)) {
        hits.push({ kind: 'campaign', id: camp.id, label: `Campaign / ${camp.name}`, sub: this.fmtNum(camp.totalViews) + ' views' });
      }
    }
    for (const cr of ov.creators) {
      if (cr.displayName.toLowerCase().includes(q)) {
        hits.push({ kind: 'creator', id: cr.id, label: `Creator / ${cr.displayName}`, sub: this.fmtNum(cr.totalViews) + ' views' });
      }
    }
    for (const d of ov.recentDeliverables) {
      const hay = `${d.title || ''} ${d.creatorName || ''}`.toLowerCase();
      if (hay.includes(q)) {
        hits.push({ kind: 'deliverable', id: d.id, label: d.title || 'Deliverable', sub: this.fmtMetric(d.viewsCount) + ' views' });
      }
    }
    return hits.slice(0, 8);
  });

  readonly recentItems = computed<SearchHit[]>(() => {
    const ov = this.overview();
    if (!ov) return [];
    return (ov.recentActivity || []).map(item => ({
      kind: item.kind,
      id: item.id,
      label: item.label,
      sub: item.sub
    }));
  });

  ngOnInit(): void {
    this.loadBootstrap();
  }

  ngOnDestroy(): void {
    this.exitCtrl.destroy();
    this.stopDeliverablePolling();
  }

  @HostListener('window:converge-open-shared-reels', ['$event'])
  handleSharedReelsHandoff(event: Event): void {
    const requestId = (event as CustomEvent<{ requestId?: string }>).detail?.requestId;
    if (!requestId || !this.isBrandManager()) return;
    if (this.bootstrap()?.hasWorkspace && this.bootstrap()?.workspace) {
      this.openCollection('bulk-reels');
      window.focus();
      this.auth.acknowledgeShareInboxHandoff(requestId);
    } else {
      this.pendingShareInboxRequestId = requestId;
    }
  }

  private completePendingShareInboxHandoff(): void {
    const requestId = this.pendingShareInboxRequestId;
    if (!requestId || !this.isBrandManager() || !this.bootstrap()?.hasWorkspace) return;
    this.pendingShareInboxRequestId = null;
    this.openCollection('bulk-reels');
    window.focus();
    this.auth.acknowledgeShareInboxHandoff(requestId);
  }

  confirmDashboardExit(_nextUrl: string): Observable<boolean> {
    return this.exitCtrl.requestExit(() => this.showSignOutConfirm.set(true));
  }

  confirmSignOutModal(): void {
    if (this.exitCtrl.confirm(() => this.logout())) {
      this.showSignOutConfirm.set(false);
    }
  }

  cancelSignOutModal(): void {
    this.exitCtrl.cancel(() => this.showSignOutConfirm.set(false));
  }

  @HostListener('window:popstate', ['$event'])
  onWorkspaceHistoryPop(event: PopStateEvent): void {
    if (this.busy()) {
      window.history.forward();
      return;
    }
    if (this.activeModal()) this.activeModal.set(null);
    const saved = (event.state as { convergeWorkspaceView?: { mode?: ViewMode; id?: string } } | null)?.convergeWorkspaceView;
    if (!saved?.mode) return;
    this.restoringWorkspaceHistory = true;
    switch (saved.mode) {
      case 'home': this.goHome(false); break;
      case 'categories-list':
      case 'campaigns-list':
      case 'creators-list':
      case 'bulk-reels':
      case 'reports-list': this.openCollection(saved.mode, false); break;
      case 'category-detail': if (saved.id) this.openCategory(saved.id, false); break;
      case 'campaign-detail': if (saved.id) this.openCampaign(saved.id, false); break;
      case 'creator-detail': if (saved.id) this.openCreator(saved.id, false); break;
      case 'deliverable-detail': if (saved.id) this.openDeliverable(saved.id, false); break;
      default: this.goHome(false);
    }
    this.restoringWorkspaceHistory = false;
  }

  private currentViewId(mode = this.view()): string | undefined {
    switch (mode) {
      case 'category-detail': return this.categoryDetail()?.category.id;
      case 'campaign-detail': return this.campaignDetail()?.campaign.id;
      case 'creator-detail': return this.creatorDetail()?.creator.id;
      case 'deliverable-detail': return this.deliverableDetail()?.id;
      default: return undefined;
    }
  }

  private recordWorkspaceHistory(nextMode: ViewMode, nextId?: string, force = false): void {
    if (this.restoringWorkspaceHistory || typeof window === 'undefined') return;
    const currentMode = this.view();
    const currentId = this.currentViewId(currentMode);
    if (!force && currentMode === nextMode && currentId === nextId) return;

    const currentState = window.history.state && typeof window.history.state === 'object'
      ? window.history.state as Record<string, unknown>
      : {};
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const next = new URL(window.location.href);
    if (nextMode === 'home') {
      next.searchParams.delete('view');
      next.searchParams.delete('id');
    } else {
      next.searchParams.set('view', nextMode);
      if (nextId) next.searchParams.set('id', nextId);
      else next.searchParams.delete('id');
    }
    const nextUrl = `${next.pathname}${next.search}${next.hash}`;
    window.history.replaceState({
      ...currentState,
      convergeWorkspaceView: { mode: currentMode, id: currentId }
    }, '', currentUrl);
    window.history.pushState({
      ...currentState,
      convergeWorkspaceView: { mode: nextMode, id: nextId }
    }, '', nextUrl);
  }

  private initialWorkspaceViewRestored = false;

  private restoreWorkspaceViewFromUrl(): void {
    if (typeof window === 'undefined' || this.initialWorkspaceViewRestored) return;
    this.initialWorkspaceViewRestored = true;
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('view') as ViewMode | null;
    const id = params.get('id') || '';
    switch (mode) {
      case 'categories-list':
      case 'campaigns-list':
      case 'creators-list':
      case 'bulk-reels':
      case 'reports-list':
        this.openCollection(mode, false);
        break;
      case 'category-detail': if (id) this.openCategory(id, false); break;
      case 'campaign-detail': if (id) this.openCampaign(id, false); break;
      case 'creator-detail': if (id) this.openCreator(id, false); break;
      case 'deliverable-detail': if (id) this.openDeliverable(id, false); break;
      default: this.view.set('home');
    }
  }

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent): void {
    if (this.acctMenuOpen() && this.acctMenuHost && !this.acctMenuHost.nativeElement.contains(e.target as Node)) {
      this.acctMenuOpen.set(false);
      this.appearanceOpen.set(false);
    }
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(e: KeyboardEvent): void {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (this.activeModal()) return;
      this.focusSearch();
    } else if (e.key === 'Escape') {
      if (this.busy()) return;
      this.closeModal();
      this.requestsOpen.set(false);
      this.acctMenuOpen.set(false);
      this.mobileNavOpen.set(false);
    } else if (this.activeModal() && e.key === 'Tab') {
      this.trapWorkspaceDialogFocus(e);
    }
  }

  private trapWorkspaceDialogFocus(event: KeyboardEvent): void {
    const dialog = this.workspaceDialog?.nativeElement;
    if (!dialog) return;
    const items = Array.from(dialog.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(item => item.offsetParent !== null);
    if (items.length === 0) { event.preventDefault(); dialog.focus(); return; }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
      event.preventDefault(); first.focus();
    }
  }

  closeModal(): void {
    if (!this.busy()) this.activeModal.set(null);
  }

  modalTitle(modal: Exclude<ModalKind, null>): string {
    const titles: Record<Exclude<ModalKind, null>, string> = {
      'add-category': 'Add a category',
      'invite-manager': 'Invite category manager',
      'add-campaign': 'New campaign',
      'add-creator': 'Add creator',
      'edit-creator': 'Edit creator',
      'add-social-account': 'Link a platform account',
      'delete-creator': 'Delete creator',
      'delete-deliverable': 'Delete this post',
      'archive-category': 'Archive or restore category',
      'delete-category': 'Delete category and content',
      'add-deliverable': 'Add deliverables',
      'invite-collab': 'Invite collaborator',
      'create-report': 'Create report',
      'edit-financials': 'Edit financial details',
      settings: 'Workspace settings'
    };
    return titles[modal];
  }

  handleModalBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closeModal();
  }

  loadBootstrap(): void {
    const cachedBoot = this.api.peekBootstrap();
    if (cachedBoot) {
      this.bootstrap.set(cachedBoot);
      this.bootLoading.set(false);
      if (cachedBoot.hasWorkspace && cachedBoot.workspace) {
        const cachedOv = this.api.peekOverview(cachedBoot.workspace.id);
        if (cachedOv) this.overview.set(cachedOv);
        this.restoreWorkspaceViewFromUrl();
      }
      this.completePendingShareInboxHandoff();
      this.revalidating.set(true);
    } else {
      this.bootLoading.set(true);
    }

    this.api.getBootstrap().subscribe({
      next: boot => {
        this.bootstrap.set(boot);
        this.bootLoading.set(false);
        this.revalidating.set(false);
        if (boot.hasWorkspace && boot.workspace) {
          this.loadOverview(boot.workspace.id);
          this.refreshRequestsQuiet();
          this.restoreWorkspaceViewFromUrl();
        }
        this.completePendingShareInboxHandoff();
      },
      error: err => {
        this.bootLoading.set(false);
        this.revalidating.set(false);
        this.errorToast.set(this.errMsg(err, 'Unable to load workspace.'));
      }
    });
  }

  loadOverview(wsId: string): void {
    const cached = this.api.peekOverview(wsId);
    if (cached) {
      this.overview.set(cached);
    }
    this.revalidating.set(true);
    this.api.getOverview(wsId).subscribe({
      next: ov => {
        this.overview.set(ov);
        this.revalidating.set(false);
      },
      error: err => {
        this.revalidating.set(false);
        this.errorToast.set(this.errMsg(err, 'Unable to load overview.'));
      }
    });
  }

  refreshRequestsQuiet(): void {
    const cached = this.api.peekRequests();
    if (cached) this.requestsData.set(cached);
    this.api.listRequests().subscribe({
      next: rd => this.requestsData.set(rd),
      error: err => this.errorToast.set(this.errMsg(err, 'Could not refresh collaboration requests.'))
    });
  }

  goHome(recordHistory = true): void {
    if (recordHistory) this.recordWorkspaceHistory('home');
    this.view.set('home');
    this.searchTerm = '';
    this.lastParentView = null;
    const wsId = this.bootstrap()?.workspace?.id;
    if (wsId) this.loadOverview(wsId);
  }

  focusSearch(): void {
    if (this.view() !== 'home') {
      this.goHome();
    }
    setTimeout(() => this.heroSearchInput?.nativeElement?.focus(), 30);
  }

  openCollection(mode: 'categories-list' | 'campaigns-list' | 'creators-list' | 'bulk-reels' | 'reports-list', recordHistory = true): void {
    if (mode === 'bulk-reels' && !this.isBrandManager()) {
      this.goHome(recordHistory);
      return;
    }
    if (recordHistory) this.recordWorkspaceHistory(mode);
    this.view.set(mode);
    this.lastParentView = null;
    const wsId = this.bootstrap()?.workspace?.id;
    if (!wsId) return;
    if (mode === 'reports-list') {
      const cached = this.api.peekReports(wsId);
      if (cached) this.reports.set(cached);
      this.revalidating.set(true);
      this.api.listReports(wsId).subscribe({
        next: list => { this.reports.set(list); this.revalidating.set(false); },
        error: err => { this.revalidating.set(false); this.errorToast.set(this.errMsg(err, 'Could not load reports.')); }
      });
    } else {
      this.loadOverview(wsId);
    }
  }

  onBulkReelsImported(): void {
    const wsId = this.bootstrap()?.workspace?.id;
    if (wsId) this.loadOverview(wsId);
  }

  openCategory(catId: string, recordHistory = true): void {
    const wsId = this.bootstrap()?.workspace?.id;
    if (!wsId) return;
    if (recordHistory) this.recordWorkspaceHistory('category-detail', catId);
    const cached = this.api.peekCategory(wsId, catId);
    if (cached) {
      this.categoryDetail.set(cached);
      this.step2Tab.set('campaigns');
      this.view.set('category-detail');
      this.lastParentView = { mode: 'category-detail', id: catId, label: cached.category.name };
      this.revalidating.set(true);
    } else {
      this.stageLoading.set(true);
    }
    this.api.getCategoryDetail(wsId, catId).subscribe({
      next: detail => {
        this.categoryDetail.set(detail);
        if (!cached) this.step2Tab.set('campaigns');
        this.view.set('category-detail');
        this.lastParentView = { mode: 'category-detail', id: catId, label: detail.category.name };
        this.stageLoading.set(false);
        this.revalidating.set(false);
      },
      error: err => {
        this.stageLoading.set(false);
        this.revalidating.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not open category.'));
      }
    });
  }

  openCampaign(campId: string, recordHistory = true): void {
    const wsId = this.bootstrap()?.workspace?.id;
    if (!wsId) return;
    if (recordHistory) this.recordWorkspaceHistory('campaign-detail', campId);
    const cached = this.api.peekCampaign(wsId, campId);
    if (cached) {
      this.campaignDetail.set(cached);
      this.step2Tab.set('deliverables');
      this.view.set('campaign-detail');
      this.lastParentView = { mode: 'campaign-detail', id: campId, label: cached.campaign.name };
      this.revalidating.set(true);
    } else {
      this.stageLoading.set(true);
    }
    this.api.getCampaignDetail(wsId, campId).subscribe({
      next: detail => {
        this.campaignDetail.set(detail);
        if (!cached) this.step2Tab.set('deliverables');
        this.view.set('campaign-detail');
        this.lastParentView = { mode: 'campaign-detail', id: campId, label: detail.campaign.name };
        this.stageLoading.set(false);
        this.revalidating.set(false);
      },
      error: err => {
        this.stageLoading.set(false);
        this.revalidating.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not open campaign.'));
      }
    });
  }

  openCreator(creatorId: string, recordHistory = true): void {
    this.stopDeliverablePolling();
    const wsId = this.bootstrap()?.workspace?.id;
    if (!wsId) return;
    if (recordHistory) this.recordWorkspaceHistory('creator-detail', creatorId);
    const cached = this.api.peekCreator(wsId, creatorId);
    if (cached) {
      this.creatorDetail.set(cached);
      this.view.set('creator-detail');
      this.lastParentView = { mode: 'creator-detail', id: creatorId, label: cached.creator.displayName };
      this.revalidating.set(true);
    } else {
      this.stageLoading.set(true);
    }
    this.api.getCreatorDetail(wsId, creatorId).subscribe({
      next: detail => {
        this.creatorDetail.set(detail);
        this.view.set('creator-detail');
        this.lastParentView = { mode: 'creator-detail', id: creatorId, label: detail.creator.displayName };
        this.stageLoading.set(false);
        this.revalidating.set(false);
      },
      error: err => {
        this.stageLoading.set(false);
        this.revalidating.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not open creator.'));
      }
    });
  }

  openDeliverable(delivId: string, recordHistory = true): void {
    this.stopDeliverablePolling();
    const wsId = this.bootstrap()?.workspace?.id;
    if (!wsId) return;
    if (recordHistory) this.recordWorkspaceHistory('deliverable-detail', delivId);
    const cached = this.api.peekDeliverable(wsId, delivId);
    if (cached) {
      this.deliverableDetail.set(cached);
      this.view.set('deliverable-detail');
      this.revalidating.set(true);
      this.watchDeliverableSync(cached.id, cached.syncState);
    } else {
      this.stageLoading.set(true);
    }
    this.api.getDeliverableDetail(wsId, delivId).subscribe({
      next: detail => {
        this.deliverableDetail.set(detail);
        this.view.set('deliverable-detail');
        this.stageLoading.set(false);
        this.revalidating.set(false);
        this.watchDeliverableSync(detail.id, detail.syncState);
      },
      error: err => {
        this.stageLoading.set(false);
        this.revalidating.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not open deliverable.'));
      }
    });
  }

  private watchDeliverableSync(deliverableId: string, syncState?: string): void {
    this.stopDeliverablePolling();
    if (!['QUEUED', 'SYNCING'].includes((syncState || '').toUpperCase())) return;
    let attempts = 0;
    const maxAttempts = 20;
    const scheduleNext = () => {
      if (attempts >= maxAttempts) return;
      this.deliverablePollTimer = setTimeout(() => {
        this.deliverablePollTimer = null;
        if (this.view() !== 'deliverable-detail' || this.deliverableDetail()?.id !== deliverableId) return;
        const workspaceId = this.bootstrap()?.workspace?.id;
        if (!workspaceId) return;
        attempts++;
        this.api.getDeliverableDetail(workspaceId, deliverableId).subscribe({
          next: detail => {
            if (this.view() !== 'deliverable-detail' || this.deliverableDetail()?.id !== deliverableId) return;
            this.deliverableDetail.set(detail);
            if (['QUEUED', 'SYNCING'].includes((detail.syncState || '').toUpperCase())) scheduleNext();
          }
        });
      }, 4000);
    };
    scheduleNext();
  }

  private stopDeliverablePolling(): void {
    if (this.deliverablePollTimer !== null) {
      clearTimeout(this.deliverablePollTimer);
      this.deliverablePollTimer = null;
    }
  }

  navigateBreadcrumbParent(): void {
    if (!this.lastParentView) { this.goHome(); return; }
    const p = this.lastParentView;
    if (p.mode === 'category-detail' && p.id) this.openCategory(p.id);
    else if (p.mode === 'campaign-detail' && p.id) this.openCampaign(p.id);
    else if (p.mode === 'creator-detail' && p.id) this.openCreator(p.id);
    else this.goHome();
  }

  openSearchHit(hit: SearchHit): void {
    this.searchTerm = '';
    if (hit.kind === 'category') this.openCategory(hit.id);
    else if (hit.kind === 'campaign') this.openCampaign(hit.id);
    else if (hit.kind === 'creator') this.openCreator(hit.id);
    else this.openDeliverable(hit.id);
  }

  // --- Account & Appearance ---
  toggleAcctMenu(e: MouseEvent): void {
    e.stopPropagation();
    this.acctMenuOpen.update(v => !v);
    this.appearanceOpen.set(false);
  }

  toggleAppearance(e: MouseEvent): void {
    e.stopPropagation();
    const hoverMenu = typeof window !== 'undefined'
      && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (hoverMenu) {
      this.appearanceOpen.set(true);
    } else {
      this.appearanceOpen.update(open => !open);
    }
  }

  selectTheme(pref: ThemePreference): void {
    this.themeSvc.setTheme(pref);
    this.acctMenuOpen.set(false);
    this.appearanceOpen.set(false);
  }

  copyAccountId(): void {
    const id = this.bootstrap()?.workspace?.id || this.bootstrap()?.user.id || '';
    if (id && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(id).catch(() => {});
    }
    this.copiedId.set(true);
    setTimeout(() => {
      this.copiedId.set(false);
      this.acctMenuOpen.set(false);
    }, 900);
  }

  logout(): void {
    this.api.clearCache();
    this.auth.logout();
    this.router.navigate(['/auth']);
  }

  // --- Requests Drawer ---
  openRequestsDrawer(): void {
    const cached = this.api.peekRequests();
    if (cached) this.requestsData.set(cached);
    this.requestsOpen.set(true);
    this.api.listRequests().subscribe({
      next: rd => this.requestsData.set(rd),
      error: err => this.errorToast.set(this.errMsg(err, 'Could not load requests.'))
    });
  }

  respondInvite(requestId: string, action: 'ACCEPT' | 'DECLINE'): void {
    this.busy.set(true);
    this.api.respondToRequest(requestId, action).subscribe({
      next: () => {
        this.busy.set(false);
        this.noticeToast.set(action === 'ACCEPT' ? 'Invitation accepted.' : 'Invitation declined.');
        this.loadBootstrap();
        if (this.requestsOpen()) this.openRequestsDrawer();
      },
      error: err => {
        this.busy.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not respond to invitation.'));
      }
    });
  }

  cancelRequest(requestId: string): void {
    this.busy.set(true);
    this.api.cancelOrRevokeRequest(requestId).subscribe({
      next: () => {
        this.busy.set(false);
        this.noticeToast.set('Access updated.');
        this.refreshRequestsQuiet();
        if (this.view() === 'category-detail' && this.categoryDetail()) this.openCategory(this.categoryDetail()!.category.id);
        if (this.view() === 'campaign-detail' && this.campaignDetail()) this.openCampaign(this.campaignDetail()!.campaign.id);
      },
      error: err => {
        this.busy.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not update request.'));
      }
    });
  }

  createWorkspace(): void {
    if (!this.newWsName.trim() || !this.newWsType) return;
    this.busy.set(true);
    this.api.createWorkspace({ name: this.newWsName.trim(), type: this.newWsType }).subscribe({
      next: boot => {
        this.busy.set(false);
        this.bootstrap.set(boot);
        if (boot.workspace) this.loadOverview(boot.workspace.id);
      },
      error: err => {
        this.busy.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not create workspace.'));
      }
    });
  }

  // --- Modals ---
  openModal(kind: ModalKind): void {
    this.clearToasts();
    if (kind === 'add-category') {
      this.catForm = { name: '', managerEmail: '' };
    } else if (kind === 'invite-manager') {
      this.inviteEmail = '';
    } else if (kind === 'add-campaign') {
      const defCat = this.activeAssignedCategories()[0]?.id || '';
      this.campForm = { name: '', categoryId: defCat, requiredHashtags: '', requireDisclosure: false };
    } else if (kind === 'add-creator') {
      this.creatorForm = { displayName: '', instagramHandle: '', youtubeHandle: '', contactEmail: '' };
      const categories = this.creatorCategories();
      this.creatorCategoryId = categories.length === 1 ? categories[0].id : '';
    } else if (kind === 'edit-creator') {
      const creator = this.creatorDetail()?.creator;
      this.creatorForm = {
        displayName: creator?.displayName || '', instagramHandle: '', youtubeHandle: '',
        contactEmail: creator?.managementContact || creator?.contactEmail || ''
      };
    } else if (kind === 'create-report') {
      this.reportForm = { title: '', scopeType: 'WORKSPACE', scopeId: undefined };
    } else if (kind === 'settings') {
      const ws = this.bootstrap()?.workspace;
      this.settingsForm = { name: ws?.name || '', currencyCode: ws?.currencyCode || 'INR' };
    }
    this.activeModal.set(kind);
  }

  openAddDeliverable(campaignId: string | null, categoryId: string, presetCreatorId?: string): void {
    this.recordWorkspaceHistory(this.view(), this.currentViewId(), true);
    const fallbackCat = categoryId || this.assignedCategories()[0]?.id || '';
    this.delivForm = {
      url: '',
      creatorId: presetCreatorId || '',
      categoryId: fallbackCat,
      campaignId,
      title: '',
      creatorFee: null
    };
    this.creatorPosts.set([]);
    this.creatorPostsError.set('');
    this.creatorPostsLoading.set(false);
    this.selectedCreatorPosts.set([]);
    this.manualDeliverableUrl.set(false);
    const firstPlatform = this.deliverableAccounts(presetCreatorId)[0]?.platform;
    this.postPlatform.set(firstPlatform || '');
    this.activeModal.set('add-deliverable');
    if (presetCreatorId && firstPlatform) this.loadDeliverablePosts(firstPlatform);
  }

  deliverableAccounts(creatorId = this.delivForm.creatorId): { platform: 'INSTAGRAM' | 'YOUTUBE'; handle: string }[] {
    const creator = this.overview()?.creators.find(item => item.id === creatorId);
    const accounts = creator?.socialAccounts || [];
    return accounts.filter((account): account is { id: string; platform: 'INSTAGRAM' | 'YOUTUBE'; handle: string } =>
      (account.platform === 'INSTAGRAM' || account.platform === 'YOUTUBE') && !!account.handle
    ).map(account => ({ platform: account.platform, handle: account.handle }));
  }

  onDeliverableCreatorChange(creatorId: string): void {
    this.delivForm.creatorId = creatorId;
    this.delivForm.url = '';
    this.delivForm.title = '';
    this.selectedCreatorPosts.set([]);
    this.creatorPosts.set([]);
    this.creatorPostsError.set('');
    this.creatorPostsLoading.set(false);
    this.manualDeliverableUrl.set(false);
    const platform = this.deliverableAccounts(creatorId)[0]?.platform;
    this.postPlatform.set(platform || '');
    if (platform) this.loadDeliverablePosts(platform);
    else this.manualDeliverableUrl.set(true);
  }

  loadDeliverablePosts(platform: 'INSTAGRAM' | 'YOUTUBE'): void {
    const wsId = this.bootstrap()?.workspace?.id;
    const creatorId = this.delivForm.creatorId;
    if (!wsId || !creatorId || !this.deliverableAccounts(creatorId).some(account => account.platform === platform)) return;
    const requestId = ++this.creatorPostsRequestId;
    this.postPlatform.set(platform);
    this.creatorPosts.set([]);
    this.creatorPostsError.set('');
    this.creatorPostsLoading.set(true);
    this.selectedCreatorPosts.set([]);
    this.delivForm.url = '';
    this.delivForm.title = '';
    this.manualDeliverableUrl.set(false);
    this.api.getCreatorPosts(wsId, creatorId, platform).subscribe({
      next: posts => {
        if (requestId !== this.creatorPostsRequestId) return;
        this.creatorPosts.set(posts || []);
        this.creatorPostsLoading.set(false);
      },
      error: err => {
        if (requestId !== this.creatorPostsRequestId) return;
        this.creatorPostsLoading.set(false);
        this.creatorPostsError.set(this.errMsg(err, `Could not load ${platform === 'YOUTUBE' ? 'YouTube' : 'Instagram'} posts.`));
      }
    });
  }

  retryDeliverablePosts(): void {
    const platform = this.postPlatform();
    if (platform) this.loadDeliverablePosts(platform);
  }

  isCreatorPostSelected(post: V2CreatorPost): boolean {
    return this.selectedCreatorPosts().some(selected => selected.url === post.url);
  }

  allCreatorPostsSelected(): boolean {
    const available = this.creatorPosts().filter(post => !post.tracked);
    return available.length > 0 && available.every(post => this.isCreatorPostSelected(post));
  }

  toggleSelectAllCreatorPosts(): void {
    if (this.allCreatorPostsSelected()) {
      this.clearSelectedCreatorPosts();
      return;
    }
    const available = this.creatorPosts().filter(post => !post.tracked);
    this.selectedCreatorPosts.set(available);
    this.delivForm.url = available[0]?.url || '';
    this.delivForm.title = available[0]?.title || '';
    this.manualDeliverableUrl.set(false);
  }

  selectDeliverablePost(post: V2CreatorPost): void {
    if (post.tracked) return;
    this.selectedCreatorPosts.update(selected =>
      selected.some(item => item.url === post.url)
        ? selected.filter(item => item.url !== post.url)
        : [...selected, post]
    );
    const firstSelected = this.selectedCreatorPosts()[0];
    this.delivForm.url = firstSelected?.url || '';
    this.delivForm.title = firstSelected?.title || '';
    this.manualDeliverableUrl.set(false);
  }

  clearSelectedCreatorPosts(): void {
    this.selectedCreatorPosts.set([]);
    this.delivForm.url = '';
    this.delivForm.title = '';
  }

  startManualDeliverableEntry(): void {
    this.clearSelectedCreatorPosts();
    this.manualDeliverableUrl.set(true);
  }

  onManualDeliverableUrlChange(_url: string): void {
    this.clearSelectedCreatorPosts();
  }

  openCollabFor(resourceType: 'CAMPAIGN' | 'CREATOR', resourceId: string, label: string): void {
    this.collabForm = { resourceType, resourceId, label, targetEmail: '', permissionLevel: 'COLLABORATE' };
    this.activeModal.set('invite-collab');
  }

  openReportForCampaign(camp: V2CampaignDetail): void {
    this.reportForm = { title: camp.campaign.name + ' Report', scopeType: 'CAMPAIGN', scopeId: camp.campaign.id };
    this.activeModal.set('create-report');
  }

  openFinancialsModal(d: V2DeliverableDetail): void {
    this.finForm = {
      deliverableId: d.id,
      creatorFee: d.financials?.creatorFee ?? null,
      clientBillAmount: d.financials?.clientBillAmount ?? null
    };
    this.activeModal.set('edit-financials');
  }

  submitCategory(): void {
    const wsId = this.bootstrap()?.workspace?.id;
    if (!wsId || !this.catForm.name.trim()) return;
    this.busy.set(true);
    this.api.createCategory(wsId, {
      name: this.catForm.name.trim(),
      managerEmail: this.catForm.managerEmail.trim() || undefined
    }).subscribe({
      next: () => {
        this.busy.set(false);
        this.activeModal.set(null);
        this.noticeToast.set('Category created.');
        this.loadOverview(wsId);
      },
      error: err => {
        this.busy.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not create category.'));
      }
    });
  }

  openArchiveCategory(): void {
    this.activeModal.set('archive-category');
  }

  submitArchiveCategory(): void {
    const wsId = this.bootstrap()?.workspace?.id;
    const category = this.categoryDetail()?.category;
    if (!wsId || !category) return;
    const status = category.status === 'ARCHIVED' ? 'ACTIVE' : 'ARCHIVED';
    this.busy.set(true);
    this.api.updateCategory(wsId, category.id, { status }).subscribe({
      next: () => {
        this.busy.set(false);
        this.activeModal.set(null);
        this.noticeToast.set(status === 'ARCHIVED' ? 'Category archived.' : 'Category restored.');
        this.loadOverview(wsId);
        this.openCategory(category.id);
      },
      error: err => {
        this.busy.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not update category.'));
      }
    });
  }

  openDeleteCategory(): void {
    this.deleteCategoryError.set('');
    this.activeModal.set('delete-category');
  }

  submitDeleteCategory(): void {
    const wsId = this.bootstrap()?.workspace?.id;
    const category = this.categoryDetail()?.category;
    if (!wsId || !category) return;
    this.deleteCategoryError.set('');
    this.busy.set(true);
    this.api.deleteCategory(wsId, category.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.activeModal.set(null);
        this.categoryDetail.set(null);
        this.view.set('categories-list');
        this.loadOverview(wsId);
        this.noticeToast.set('Category and its owned content deleted.');
      },
      error: err => {
        this.busy.set(false);
        this.deleteCategoryError.set(this.errMsg(err, 'Could not delete this category.'));
      }
    });
  }

  submitInviteManager(): void {
    const wsId = this.bootstrap()?.workspace?.id;
    const catId = this.categoryDetail()?.category.id;
    if (!wsId || !catId || !this.inviteEmail.trim()) return;
    this.busy.set(true);
    this.api.inviteCategoryManager(wsId, catId, this.inviteEmail.trim()).subscribe({
      next: () => {
        this.busy.set(false);
        this.activeModal.set(null);
        this.noticeToast.set('Invitation sent.');
        this.openCategory(catId);
      },
      error: err => {
        this.busy.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not send invitation.'));
      }
    });
  }

  removeManager(catId: string, memberId: string): void {
    const wsId = this.bootstrap()?.workspace?.id;
    if (!wsId) return;
    this.busy.set(true);
    this.api.removeCategoryManager(wsId, catId, memberId).subscribe({
      next: () => {
        this.busy.set(false);
        this.noticeToast.set('Manager removed.');
        this.openCategory(catId);
      },
      error: err => {
        this.busy.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not remove manager.'));
      }
    });
  }

  submitCampaign(): void {
    const wsId = this.bootstrap()?.workspace?.id;
    const catId = this.campForm.categoryId || this.activeAssignedCategories()[0]?.id;
    if (!wsId || !catId || !this.campForm.name.trim()) return;
    this.busy.set(true);
    this.api.createCampaign(wsId, {
      name: this.campForm.name.trim(),
      categoryId: catId,
      requiredHashtags: this.campForm.requiredHashtags.trim() || undefined,
      requireDisclosure: this.campForm.requireDisclosure
    }).subscribe({
      next: detail => {
        this.busy.set(false);
        this.activeModal.set(null);
        this.loadOverview(wsId);
        this.campaignDetail.set(detail);
        this.view.set('campaign-detail');
      },
      error: err => {
        this.busy.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not create campaign.'));
      }
    });
  }

  submitCreator(): void {
    const wsId = this.bootstrap()?.workspace?.id;
    const catId = this.creatorCategoryId;
    if (!wsId || !catId || !this.canCreateCreator() || !this.creatorForm.displayName.trim()) return;
    this.busy.set(true);
    this.api.createCreator(wsId, {
      displayName: this.creatorForm.displayName.trim(),
      categoryId: catId,
      instagramHandle: this.creatorForm.instagramHandle.trim() || undefined,
      youtubeHandle: this.creatorForm.youtubeHandle.trim() || undefined,
      contactEmail: this.creatorForm.contactEmail.trim() || undefined
    }).subscribe({
      next: detail => {
        this.busy.set(false);
        this.activeModal.set(null);
        this.loadOverview(wsId);
        this.creatorDetail.set(detail);
        this.view.set('creator-detail');
      },
      error: err => {
        this.busy.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not add creator.'));
      }
    });
  }

  availableSocialPlatforms(cd = this.creatorDetail()): ('INSTAGRAM' | 'YOUTUBE')[] {
    const linked = new Set((cd?.socialAccounts || []).map(account => account.platform));
    return (['INSTAGRAM', 'YOUTUBE'] as const).filter(platform => !linked.has(platform));
  }

  openEditCreator(cd: V2CreatorDetail): void {
    this.creatorForm = {
      displayName: cd.creator.displayName,
      instagramHandle: '',
      youtubeHandle: '',
      contactEmail: cd.creator.managementContact || cd.creator.contactEmail || ''
    };
    this.clearToasts();
    this.activeModal.set('edit-creator');
  }

  openAddSocialAccount(cd: V2CreatorDetail): void {
    const platform = this.availableSocialPlatforms(cd)[0];
    if (!platform) return;
    this.socialAccountForm = { platform, handle: '' };
    this.socialAccountError.set('');
    this.clearToasts();
    this.activeModal.set('add-social-account');
  }

  openDeleteCreator(): void {
    this.deleteCreatorError.set('');
    this.clearToasts();
    this.activeModal.set('delete-creator');
  }

  openDeleteDeliverable(): void {
    this.deleteDeliverableError.set('');
    this.clearToasts();
    this.activeModal.set('delete-deliverable');
  }

  submitDeleteDeliverable(): void {
    const wsId = this.bootstrap()?.workspace?.id;
    const deliverable = this.deliverableDetail();
    if (!wsId || !deliverable?.id) return;
    this.deleteDeliverableError.set('');
    this.busy.set(true);
    this.api.deleteDeliverable(wsId, deliverable.id, deliverable.creatorId, deliverable.campaignId, deliverable.owningCategoryId).subscribe({
      next: () => {
        this.busy.set(false);
        this.activeModal.set(null);
        this.deliverableDetail.set(null);
        this.loadOverview(wsId);
        this.noticeToast.set('Post and its reporting history deleted.');
        const parent = this.lastParentView;
        if (parent?.mode === 'campaign-detail' && parent.id) this.openCampaign(parent.id);
        else if (parent?.mode === 'creator-detail' && parent.id) this.openCreator(parent.id);
        else if (deliverable.creatorId) this.openCreator(deliverable.creatorId);
        else this.goHome();
      },
      error: err => {
        this.busy.set(false);
        this.deleteDeliverableError.set(this.errMsg(err, 'Could not delete this post.'));
      }
    });
  }

  submitCreatorEdit(): void {
    const wsId = this.bootstrap()?.workspace?.id;
    const creatorId = this.creatorDetail()?.creator.id;
    if (!wsId || !creatorId || !this.creatorForm.displayName.trim()) return;
    this.busy.set(true);
    this.api.updateCreator(wsId, creatorId, {
      displayName: this.creatorForm.displayName.trim(),
      managementContact: this.creatorForm.contactEmail.trim() || undefined
    }).subscribe({
      next: detail => {
        this.busy.set(false);
        this.activeModal.set(null);
        this.creatorDetail.set(detail);
        this.loadOverview(wsId);
        this.noticeToast.set('Creator details updated.');
      },
      error: err => {
        this.busy.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not update creator.'));
      }
    });
  }

  submitSocialAccount(): void {
    const wsId = this.bootstrap()?.workspace?.id;
    const creatorId = this.creatorDetail()?.creator.id;
    if (!wsId || !creatorId || !this.socialAccountForm.handle.trim()) return;
    this.socialAccountError.set('');
    this.busy.set(true);
    this.api.addSocialAccount(wsId, creatorId, {
      platform: this.socialAccountForm.platform,
      handle: this.socialAccountForm.handle.trim()
    }).subscribe({
      next: () => this.api.getCreatorDetail(wsId, creatorId).subscribe({
        next: detail => {
          this.busy.set(false);
          this.activeModal.set(null);
          this.creatorDetail.set(detail);
          this.loadOverview(wsId);
          this.noticeToast.set(`${this.fmtPlatform(this.socialAccountForm.platform)} account linked.`);
        },
        error: err => {
          this.busy.set(false);
          this.errorToast.set(this.errMsg(err, 'Account linked, but creator details could not be refreshed.'));
        }
      }),
      error: err => {
        this.busy.set(false);
        this.socialAccountError.set(this.errMsg(err, 'Could not verify this social account.'));
      }
    });
  }

  submitDeleteCreator(): void {
    const wsId = this.bootstrap()?.workspace?.id;
    const creatorId = this.creatorDetail()?.creator.id;
    if (!wsId || !creatorId) return;
    this.deleteCreatorError.set('');
    this.busy.set(true);
    this.api.deleteCreator(wsId, creatorId).subscribe({
      next: () => {
        this.busy.set(false);
        this.activeModal.set(null);
        this.creatorDetail.set(null);
        this.view.set('creators-list');
        this.loadOverview(wsId);
        this.noticeToast.set('Creator deleted.');
      },
      error: err => {
        this.busy.set(false);
        this.deleteCreatorError.set(this.errMsg(err, 'Could not delete creator.'));
      }
    });
  }

  submitDeliverable(): void {
    const wsId = this.bootstrap()?.workspace?.id;
    if (!wsId || !this.delivForm.creatorId) return;
    const selectedPosts = this.selectedCreatorPosts();
    if (!selectedPosts.length && !this.delivForm.url.trim()) return;
    this.busy.set(true);
    if (selectedPosts.length) {
      this.api.addDeliverables(wsId, {
        creatorId: this.delivForm.creatorId,
        categoryId: this.delivForm.categoryId || this.assignedCategories()[0]?.id || '',
        campaignId: this.delivForm.campaignId,
        creatorFee: this.delivForm.creatorFee,
        posts: selectedPosts.map(post => ({
          url: post.url,
          title: selectedPosts.length === 1 ? (this.delivForm.title.trim() || post.title || undefined) : (post.title || undefined)
        }))
      }).subscribe({
        next: added => {
          this.busy.set(false);
          this.activeModal.set(null);
          this.noticeToast.set(`${added.length} post${added.length === 1 ? '' : 's'} added and queued for metrics refresh.`);
          this.loadOverview(wsId);
          if (this.delivForm.campaignId) this.openCampaign(this.delivForm.campaignId);
          else if (this.view() === 'creator-detail' && this.creatorDetail()?.creator.id === this.delivForm.creatorId) {
            this.openCreator(this.delivForm.creatorId);
          }
        },
        error: err => {
          this.busy.set(false);
          this.errorToast.set(this.errMsg(err, 'Could not add the selected posts. No posts were added.'));
        }
      });
      return;
    }

    this.api.addDeliverable(wsId, {
      url: this.delivForm.url.trim(),
      creatorId: this.delivForm.creatorId,
      categoryId: this.delivForm.categoryId || this.assignedCategories()[0]?.id || '',
      campaignId: this.delivForm.campaignId,
      title: this.delivForm.title.trim() || undefined,
      creatorFee: this.delivForm.creatorFee
    }).subscribe({
      next: added => {
        this.busy.set(false);
        this.activeModal.set(null);
        this.noticeToast.set('Deliverable added and queued for metrics refresh.');
        this.loadOverview(wsId);
        this.openDeliverable(added.id);
      },
      error: err => {
        this.busy.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not add deliverable.'));
      }
    });
  }

  syncDeliverable(delivId: string): void {
    const wsId = this.bootstrap()?.workspace?.id;
    if (!wsId) return;
    this.busy.set(true);
    this.api.syncDeliverable(wsId, delivId).subscribe({
      next: detail => {
        this.busy.set(false);
        this.deliverableDetail.set(detail);
        this.noticeToast.set('Refresh queued.');
        this.watchDeliverableSync(detail.id, detail.syncState);
      },
      error: err => {
        this.busy.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not refresh deliverable.'));
      }
    });
  }

  submitCollab(): void {
    const wsId = this.bootstrap()?.workspace?.id;
    if (!wsId || !this.collabForm.targetEmail.trim()) return;
    this.busy.set(true);
    this.api.sendCollaboration(wsId, {
      resourceType: this.collabForm.resourceType,
      resourceId: this.collabForm.resourceId,
      targetEmail: this.collabForm.targetEmail.trim(),
      permissionLevel: this.collabForm.permissionLevel
    }).subscribe({
      next: () => {
        this.busy.set(false);
        this.activeModal.set(null);
        this.noticeToast.set('Collaboration request sent.');
        this.refreshRequestsQuiet();
      },
      error: err => {
        this.busy.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not send collaboration request.'));
      }
    });
  }

  submitReport(): void {
    const wsId = this.bootstrap()?.workspace?.id;
    if (!wsId || !this.reportForm.title.trim()) return;
    this.busy.set(true);
    this.api.createReport(wsId, {
      title: this.reportForm.title.trim(),
      campaignId: this.reportForm.scopeId
    }).subscribe({
      next: rep => {
        this.busy.set(false);
        this.activeModal.set(null);
        this.copyReportLink(rep.publicToken);
        if (this.view() === 'reports-list') this.openCollection('reports-list');
      },
      error: err => {
        this.busy.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not create report link.'));
      }
    });
  }

  submitFinancials(): void {
    const wsId = this.bootstrap()?.workspace?.id;
    if (!wsId || !this.finForm.deliverableId) return;
    this.busy.set(true);
    this.api.upsertFinancials(wsId, this.finForm.deliverableId, {
      creatorFee: this.finForm.creatorFee,
      clientBillAmount: this.finForm.clientBillAmount
    }).subscribe({
      next: () => {
        this.busy.set(false);
        this.activeModal.set(null);
        this.openDeliverable(this.finForm.deliverableId);
      },
      error: err => {
        this.busy.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not save creator fee.'));
      }
    });
  }

  submitSettings(): void {
    const wsId = this.bootstrap()?.workspace?.id;
    if (!wsId || !this.settingsForm.name.trim()) return;
    this.busy.set(true);
    this.api.updateWorkspace(wsId, {
      name: this.settingsForm.name.trim(),
      currencyCode: this.settingsForm.currencyCode
    }).subscribe({
      next: () => {
        this.busy.set(false);
        this.activeModal.set(null);
        this.noticeToast.set('Workspace updated.');
        this.loadBootstrap();
      },
      error: err => {
        this.busy.set(false);
        this.errorToast.set(this.errMsg(err, 'Could not update workspace.'));
      }
    });
  }

  downloadCsv(campaignId?: string): void {
    const wsId = this.bootstrap()?.workspace?.id;
    if (!wsId) return;
    this.api.downloadCsv(wsId, campaignId).subscribe({
      next: blob => {
        this.saveCsvBlob(blob, 'converge-report.csv');
      },
      error: err => this.errorToast.set(this.errMsg(err, 'Could not download CSV.'))
    });
  }

  downloadReportCsv(reportId: string, title: string): void {
    const wsId = this.bootstrap()?.workspace?.id;
    if (!wsId) return;
    this.api.downloadReportCsv(wsId, reportId).subscribe({
      next: blob => {
        const slug = (title || 'report').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'report';
        this.saveCsvBlob(blob, `converge-${slug}.csv`);
      },
      error: err => this.errorToast.set(this.errMsg(err, 'Could not download this report as CSV.'))
    });
  }

  private saveCsvBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async copyReportLink(token: string): Promise<void> {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const link = `${origin}/report/${token}`;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(link);
      this.noticeToast.set('Shareable report link copied.');
    } catch {
      this.errorToast.set(`Could not copy automatically. Copy this report link: ${link}`);
    }
  }

  // --- Formatting Helpers ---
  fmtNum(v?: number | null): string {
    if (v === null || v === undefined) return '—';
    return Math.round(v).toLocaleString('en-US');
  }

  fmtCompactNum(v?: number | null): string {
    if (v === null || v === undefined) return '—';
    return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(Math.round(v));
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

  fmtPlatform(p?: string): string {
    if (!p) return '';
    return p.toUpperCase() === 'YOUTUBE' ? 'YouTube' : 'Instagram';
  }

  campCategoryLine(camp: V2CampaignDetail): string {
    if (!camp.categories || camp.categories.length === 0) return 'Campaign';
    return camp.categories.map(c => c.name).join(', ');
  }

  describeRequest(req: V2CollaborationRequest): string {
    if (req.requestType === 'CATEGORY_MANAGER_ASSIGN') {
      return `Invited you to manage ${req.resourceLabel}`;
    }
    return `Invited you to collaborate on ${req.resourceLabel}`;
  }

  clearToasts(): void {
    this.noticeToast.set('');
    this.errorToast.set('');
  }

  private errMsg(err: any, fallback: string): string {
    return err?.error?.error || err?.message || fallback;
  }
}
