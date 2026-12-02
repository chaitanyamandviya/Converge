import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import {
  LucideChevronRight,
  LucideClock,
  LucideEllipsis,
  LucidePlus,
  LucideSearch,
  LucideX
} from '@lucide/angular';
import { AdminBreadcrumb, AdminKumoShellComponent } from '../components/admin-kumo-shell.component';
import { ConfirmModalComponent } from '../components/confirm-modal.component';
import {
  CountryPickerComponent,
  enforcePhoneKeydown,
  findCountryByIso,
  validatePhoneDigits
} from '../components/country-picker.component';
import { Agency, ApiService, Brand } from '../services/api.service';
import { DashboardExitAware, DashboardExitController } from '../services/auth.guard';
import { AuthService } from '../services/auth.service';
import { SeoService } from '../services/seo.service';

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

interface AdminSearchHit {
  kind: 'brand' | 'agency';
  id: string;
  label: string;
  sub: string;
}

@Component({
  selector: 'app-admin-onboarding',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    AdminKumoShellComponent,
    ConfirmModalComponent,
    CountryPickerComponent,
    LucideSearch,
    LucideChevronRight,
    LucidePlus,
    LucideEllipsis,
    LucideClock,
    LucideX
  ],
  styles: [`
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
    @keyframes kmFade {
      from { opacity: 0; transform: translateY(3px); }
      to { opacity: 1; transform: translateY(0); }
    }
  `],
  template: `
    <app-admin-kumo-shell
      [activeNav]="viewMode()"
      [breadcrumbs]="breadcrumbs()"
      (navSelect)="onNavSelect($event)"
      (searchClick)="focusSearch()"
      (signOutRequest)="showSignOutConfirm.set(true)">

      @if (banner(); as msg) {
        <div class="w-full max-w-[920px] mb-6 px-3.5 py-2.5 rounded-[8px] border text-[12.5px] flex items-center justify-between gap-3 km-fade"
             [ngClass]="msg.type === 'error' ? 'border-cv-danger-ink/30 text-cv-danger-ink' : 'km-border-med km-tile km-text'">
          <span>{{ msg.text }}</span>
          <button type="button" (click)="banner.set(null)" class="opacity-60 hover:opacity-100 cursor-pointer">
            <svg lucideX [size]="14" [strokeWidth]="1.75"></svg>
          </button>
        </div>
      }

      <!-- ==================== STEP 1: ADMIN HOME ==================== -->
      @if (viewMode() === 'home') {
        <div class="w-full max-w-[780px] pt-6 sm:pt-12 space-y-9 km-fade">
          <div class="text-center space-y-5">
            <h1 class="text-[26px] font-semibold tracking-[-0.025em]">Converge Admin</h1>

            <div class="relative max-w-[680px] mx-auto">
              <div class="p-1 rounded-[8px] km-tile">
                <div class="km-search-shell h-11 px-3.5 rounded-[8px] border flex items-center gap-2.5">
                  <svg lucideSearch [size]="16" [strokeWidth]="1.65" class="opacity-45 shrink-0"></svg>
                  <input #heroSearchInput type="text" [(ngModel)]="searchQuery" (ngModelChange)="searchSignal.set($event)"
                         placeholder="Search brands, agencies, or manager emails"
                         class="w-full bg-transparent outline-none text-[14px] km-text" />
                  <div class="hidden sm:flex items-center gap-1 shrink-0 text-[11px] km-subtle">
                    <kbd class="px-1.5 py-0.5 rounded border km-border-med km-tile font-sans">Ctrl</kbd>
                    <kbd class="px-1.5 py-0.5 rounded border km-border-med km-tile font-sans">K</kbd>
                  </div>
                </div>
              </div>

              @if (searchSignal().trim().length > 0) {
                <div class="absolute left-0 right-0 mt-1.5 rounded-[8px] border km-border-med km-bg km-shadow overflow-hidden z-40 text-left">
                  @if (searchHits().length === 0) {
                    <div class="px-4 py-3 text-[13px] km-muted">No matches for "{{ searchSignal().trim() }}"</div>
                  } @else {
                    @for (hit of searchHits(); track hit.kind + hit.id) {
                      <button type="button" (click)="openHit(hit)"
                              class="w-full px-4 py-2.5 text-left flex items-center justify-between text-[13px] cursor-pointer km-row-btn">
                        <span class="font-medium truncate">{{ hit.label }}</span>
                        <span class="text-[12px] km-muted shrink-0 ml-3">{{ hit.sub }}</span>
                      </button>
                    }
                  }
                </div>
              }
            </div>
          </div>

          <!-- 3-Column Cloudflare Home Grid -->
          <div class="grid grid-cols-1 md:grid-cols-3 gap-7 pt-2">
            <!-- Column 1: Brands -->
            <div class="space-y-2.5">
              <div class="flex items-center justify-between text-[13px]">
                <button type="button" (click)="onNavSelect('brands')"
                        class="inline-flex items-center gap-1 font-medium cursor-pointer hover:opacity-75">
                  <span>Brands</span>
                  <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-45"></svg>
                </button>
                <svg lucideEllipsis [size]="14" [strokeWidth]="1.75" class="opacity-35"></svg>
              </div>
              <div class="space-y-1.5">
                @if (brandsLoading() && brands().length === 0) {
                  <p class="px-1 py-2 text-[12px] km-muted" role="status">Loading brands…</p>
                } @else if (brandsLoadError() && brands().length === 0) {
                  <div class="px-1 py-2 text-[12px] text-cv-danger-ink" role="alert">
                    {{ brandsLoadError() }}
                    <button type="button" (click)="loadBrands()" class="ml-2 underline underline-offset-2">Try again</button>
                  </div>
                } @else {
                  @for (b of brands().slice(0, 3); track b.id) {
                    <button type="button" (click)="openBrand(b.id)"
                            class="w-full px-3.5 py-3 rounded-[8px] text-left flex items-center justify-between gap-2 cursor-pointer km-tile-btn">
                      <span class="text-[13px] font-medium truncate">{{ b.name }}</span>
                      <span class="text-[12px] shrink-0 km-muted">{{ b.status === 'DRAFT' ? 'Draft' : 'Active' }}</span>
                    </button>
                  }
                }
                <button type="button" (click)="openCreateModal('BRANDS')"
                        class="w-full h-11 px-3.5 rounded-[8px] flex items-center justify-center gap-2 text-[13px] km-muted cursor-pointer km-tile-btn">
                  <svg lucidePlus [size]="14" [strokeWidth]="1.75"></svg>
                  <span>Add a brand</span>
                </button>
              </div>
            </div>

            <!-- Column 2: Agencies -->
            <div class="space-y-2.5">
              <div class="flex items-center justify-between text-[13px]">
                <button type="button" (click)="onNavSelect('agencies')"
                        class="inline-flex items-center gap-1 font-medium cursor-pointer hover:opacity-75">
                  <span>Agencies</span>
                  <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-45"></svg>
                </button>
                <svg lucideEllipsis [size]="14" [strokeWidth]="1.75" class="opacity-35"></svg>
              </div>
              <div class="space-y-1.5">
                @if (agenciesLoading() && agencies().length === 0) {
                  <p class="px-1 py-2 text-[12px] km-muted" role="status">Loading agencies…</p>
                } @else if (agenciesLoadError() && agencies().length === 0) {
                  <div class="px-1 py-2 text-[12px] text-cv-danger-ink" role="alert">
                    {{ agenciesLoadError() }}
                    <button type="button" (click)="loadAgencies()" class="ml-2 underline underline-offset-2">Try again</button>
                  </div>
                } @else {
                  @for (a of agencies().slice(0, 3); track a.id) {
                    <button type="button" (click)="openAgency(a.id)"
                            class="w-full px-3.5 py-3 rounded-[8px] text-left flex items-center justify-between gap-2 cursor-pointer km-tile-btn">
                      <span class="text-[13px] font-medium truncate">{{ a.name }}</span>
                      <span class="text-[12px] shrink-0 km-muted">{{ a.status === 'DRAFT' ? 'Draft' : 'Active' }}</span>
                    </button>
                  }
                }
                <button type="button" (click)="openCreateModal('AGENCIES')"
                        class="w-full h-11 px-3.5 rounded-[8px] flex items-center justify-center gap-2 text-[13px] km-muted cursor-pointer km-tile-btn">
                  <svg lucidePlus [size]="14" [strokeWidth]="1.75"></svg>
                  <span>Add an agency</span>
                </button>
              </div>
            </div>

            <!-- Column 3: Recents -->
            <div class="space-y-2.5">
              <div class="flex items-center justify-between text-[13px]">
                <span class="font-medium">Recents</span>
                <svg lucideEllipsis [size]="14" [strokeWidth]="1.75" class="opacity-35"></svg>
              </div>
              <div class="divide-y km-border">
                @if (recentWorkspaces().length === 0) {
                  <p class="py-3 text-[12.5px] km-muted">Recently created workspaces will appear here.</p>
                } @else {
                  @for (rec of recentWorkspaces(); track rec.kind + rec.id) {
                    <button type="button" (click)="openHit(rec)"
                            class="w-full py-2.5 flex items-center justify-between gap-2 text-left text-[13px] cursor-pointer hover:opacity-75 transition-opacity km-border">
                      <span class="flex items-center gap-2 min-w-0 truncate">
                        <svg lucideClock [size]="14" [strokeWidth]="1.6" class="opacity-45 shrink-0"></svg>
                        <span class="truncate">
                          <span class="km-muted">{{ rec.kind === 'brand' ? 'Brands' : 'Agencies' }} / </span>
                          <span class="font-medium">{{ rec.label }}</span>
                        </span>
                      </span>
                      <svg lucideChevronRight [size]="13" [strokeWidth]="1.75" class="opacity-35 shrink-0"></svg>
                    </button>
                  }
                }
              </div>
            </div>
          </div>
        </div>
      }

      <!-- ==================== STEP 2: BRANDS LIST ==================== -->
      @if (viewMode() === 'brands') {
        <div class="w-full max-w-[920px] space-y-6 km-fade">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 class="text-[22px] font-semibold tracking-[-0.02em]">Brands</h1>
              <p class="text-[13px] km-muted mt-0.5 tabular-nums">
                {{ activeCount() }} active · {{ draftCount() }} draft · {{ brands().length }} total
              </p>
            </div>
            <button type="button" (click)="openCreateModal('BRANDS')"
                    class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer">
              Add brand
            </button>
          </div>

          <div class="relative max-w-[360px]">
            <div class="km-search-shell h-9 px-3 rounded-[8px] border flex items-center gap-2">
              <svg lucideSearch [size]="14" [strokeWidth]="1.7" class="opacity-45 shrink-0"></svg>
              <input #listSearchInput type="text" [(ngModel)]="searchQuery" (ngModelChange)="searchSignal.set($event)"
                     placeholder="Filter brands…"
                     class="w-full bg-transparent outline-none text-[13px] km-text" />
            </div>
          </div>

          <div class="divide-y border-t border-b km-border">
            @if ((brandsLoading() || brandsLoadError()) && brands().length > 0) {
              <p class="px-2 py-2 text-[12px] km-muted" role="status">
                {{ brandsLoading() ? 'Refreshing brands…' : 'Could not refresh. Showing the last loaded brand list.' }}
              </p>
            }
            @if (brandsLoading() && brands().length === 0) {
              <div class="py-12 text-center text-[13px] km-muted" role="status">Loading brands…</div>
            } @else if (brandsLoadError() && brands().length === 0) {
              <div class="py-12 text-center text-[13px] text-cv-danger-ink" role="alert">
                <p>{{ brandsLoadError() }}</p>
                <button type="button" (click)="loadBrands()" class="mt-2 underline underline-offset-2">Try again</button>
              </div>
            } @else if (filteredBrands().length === 0) {
              <div class="py-12 text-center text-[13px] km-muted">{{ searchSignal().trim() ? 'No brands match this search.' : 'No brand workspaces yet.' }}</div>
            } @else {
              @for (b of filteredBrands(); track b.id) {
                <button type="button" (click)="openBrand(b.id)"
                        class="w-full py-3.5 px-2 flex items-center justify-between gap-4 text-left cursor-pointer km-row-btn km-border">
                  <div class="min-w-0">
                    <div class="text-[13.5px] font-medium truncate">{{ b.name }}</div>
                    <div class="text-[12px] km-muted mt-0.5 truncate">
                      {{ b.managerName || 'Unassigned' }} @if (b.managerEmail) { · {{ b.managerEmail }} }
                    </div>
                  </div>
                  <div class="flex items-center gap-5 shrink-0 text-[12.5px]">
                    <span class="km-muted">{{ b.status === 'DRAFT' ? 'Draft' : 'Active' }}</span>
                    <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-35"></svg>
                  </div>
                </button>
              }
            }
          </div>
        </div>
      }

      <!-- ==================== STEP 2: AGENCIES LIST ==================== -->
      @if (viewMode() === 'agencies') {
        <div class="w-full max-w-[920px] space-y-6 km-fade">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 class="text-[22px] font-semibold tracking-[-0.02em]">Agencies</h1>
              <p class="text-[13px] km-muted mt-0.5 tabular-nums">
                {{ activeAgencyCount() }} active · {{ draftAgencyCount() }} draft · {{ agencies().length }} total
              </p>
            </div>
            <button type="button" (click)="openCreateModal('AGENCIES')"
                    class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer">
              Add agency
            </button>
          </div>

          <div class="relative max-w-[360px]">
            <div class="km-search-shell h-9 px-3 rounded-[8px] border flex items-center gap-2">
              <svg lucideSearch [size]="14" [strokeWidth]="1.7" class="opacity-45 shrink-0"></svg>
              <input #listSearchInput type="text" [(ngModel)]="searchQuery" (ngModelChange)="searchSignal.set($event)"
                     placeholder="Filter agencies…"
                     class="w-full bg-transparent outline-none text-[13px] km-text" />
            </div>
          </div>

          <div class="divide-y border-t border-b km-border">
            @if ((agenciesLoading() || agenciesLoadError()) && agencies().length > 0) {
              <p class="px-2 py-2 text-[12px] km-muted" role="status">
                {{ agenciesLoading() ? 'Refreshing agencies…' : 'Could not refresh. Showing the last loaded agency list.' }}
              </p>
            }
            @if (agenciesLoading() && agencies().length === 0) {
              <div class="py-12 text-center text-[13px] km-muted" role="status">Loading agencies…</div>
            } @else if (agenciesLoadError() && agencies().length === 0) {
              <div class="py-12 text-center text-[13px] text-cv-danger-ink" role="alert">
                <p>{{ agenciesLoadError() }}</p>
                <button type="button" (click)="loadAgencies()" class="mt-2 underline underline-offset-2">Try again</button>
              </div>
            } @else if (filteredAgencies().length === 0) {
              <div class="py-12 text-center text-[13px] km-muted">{{ searchSignal().trim() ? 'No agencies match this search.' : 'No agency workspaces yet.' }}</div>
            } @else {
              @for (a of filteredAgencies(); track a.id) {
                <button type="button" (click)="openAgency(a.id)"
                        class="w-full py-3.5 px-2 flex items-center justify-between gap-4 text-left cursor-pointer km-row-btn km-border">
                  <div class="min-w-0">
                    <div class="text-[13.5px] font-medium truncate">{{ a.name }}</div>
                    <div class="text-[12px] km-muted mt-0.5 truncate">
                      {{ a.contactName || 'Unassigned' }} @if (a.contactEmail) { · {{ a.contactEmail }} }
                    </div>
                  </div>
                  <div class="flex items-center gap-5 shrink-0 text-[12.5px]">
                    <span class="km-muted">{{ a.status === 'DRAFT' ? 'Draft' : 'Active' }}</span>
                    <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-35"></svg>
                  </div>
                </button>
              }
            }
          </div>
        </div>
      }

      <!-- ==================== CREATE WORKSPACE MODAL ==================== -->
      @if (createModalOpen()) {
        <div class="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4 km-backdrop-in" (click)="handleCreateBackdropClick($event)">
          <div class="w-full max-w-[460px] max-h-[90dvh] overflow-y-auto rounded-[8px] border km-border-med km-bg km-shadow p-5 sm:p-6 space-y-5 km-modal-in"
               #createDialog role="dialog" aria-modal="true" aria-labelledby="create-workspace-title" tabindex="-1" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between">
              <h2 id="create-workspace-title" class="text-[15px] font-semibold">
                {{ activeRegistry() === 'BRANDS' ? 'Add a brand workspace' : 'Add an agency workspace' }}
              </h2>
              <button type="button" [disabled]="submitting()" (click)="closeCreateModal()" aria-label="Close dialog" class="opacity-60 hover:opacity-100 cursor-pointer disabled:opacity-40">
                <svg lucideX [size]="16" [strokeWidth]="1.75"></svg>
              </button>
            </div>

            <div class="space-y-3.5 text-[13px]">
              <label class="block space-y-1.5">
                <span class="km-muted">{{ activeRegistry() === 'BRANDS' ? 'Brand name' : 'Agency name' }}</span>
                <input type="text" [ngModel]="brandName()" (ngModelChange)="onSimpleChange(brandName, $event)"
                       (blur)="brandTouched.set(true)" placeholder="e.g. Aura Botanics"
                       class="w-full h-10 px-3 rounded-[6px] border km-input" />
                @if (brandTouched() && orgError()) {
                  <span class="text-[12px] text-cv-danger-ink">{{ orgError() }}</span>
                }
              </label>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label class="block space-y-1.5">
                  <span class="km-muted">Manager name</span>
                  <input type="text" [ngModel]="managerName()" (ngModelChange)="onManagerNameInput($event)"
                         (blur)="managerNameTouched.set(true)" placeholder="Full name"
                         class="w-full h-10 px-3 rounded-[6px] border km-input" />
                  @if (managerNameTouched() && managerNameError()) {
                    <span class="text-[12px] text-cv-danger-ink">{{ managerNameError() }}</span>
                  }
                </label>

                <label class="block space-y-1.5">
                  <span class="km-muted">Manager email</span>
                  <input type="email" [ngModel]="managerEmail()" (ngModelChange)="onManagerEmailChange($event)"
                         (blur)="emailTouched.set(true)" placeholder="name@company.com"
                         class="w-full h-10 px-3 rounded-[6px] border km-input" />
                  @if (emailTouched() && emailError()) {
                    <span class="text-[12px] text-cv-danger-ink">{{ emailError() }}</span>
                  }
                </label>
              </div>

              <div class="space-y-1.5">
                <span class="km-muted block">Contact number</span>
                <div class="flex items-center gap-2">
                  <app-country-picker [iso]="countryIso()" (isoChange)="onCountryChange($event)"></app-country-picker>
                  <input type="tel" [value]="phoneLocal()" (keydown)="onPhoneKeydown($event)" (input)="onPhoneInput($event)"
                         (blur)="phoneTouched.set(true)" placeholder="Phone number"
                         class="flex-1 h-10 px-3 rounded-[6px] border km-input" />
                </div>
                @if (phoneTouched() && phoneError()) {
                  <span class="text-[12px] text-cv-danger-ink">{{ phoneError() }}</span>
                }
              </div>

              @if (activeRegistry() === 'AGENCIES') {
                <div class="grid grid-cols-2 gap-3">
                  <label class="block space-y-1.5">
                    <span class="km-muted">Region</span>
                    <input type="text" [ngModel]="agencyRegion()" (ngModelChange)="agencyRegion.set($event)"
                           class="w-full h-10 px-3 rounded-[6px] border km-input" />
                  </label>
                  <label class="block space-y-1.5">
                    <span class="km-muted">Specialty</span>
                    <input type="text" [ngModel]="agencyRoleBadge()" (ngModelChange)="agencyRoleBadge.set($event)"
                           class="w-full h-10 px-3 rounded-[6px] border km-input" />
                  </label>
                </div>
              }
            </div>

            <div class="flex items-center justify-end gap-2 pt-2">
              <button type="button" [disabled]="submitting()" (click)="submitCurrent('DRAFT')"
                      class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] cursor-pointer km-row-btn disabled:opacity-50">
                Save draft
              </button>
              <button type="button" [disabled]="submitting()" (click)="submitCurrent('ACTIVE')"
                      class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer disabled:opacity-50">
                {{ submitting() ? 'Creating…' : 'Create & activate' }}
              </button>
            </div>
          </div>
        </div>
      }

      <app-confirm-modal
        [open]="showSignOutConfirm()"
        [title]="exitCtrl.promptVisible() ? 'Sign out and leave Admin?' : 'Sign out of Admin?'"
        [message]="exitCtrl.promptVisible() ? 'Returning to the home page will sign you out of your current session.' : 'You will be returned to the sign-in screen.'"
        confirmLabel="Sign out"
        [cancelLabel]="exitCtrl.promptVisible() ? 'Stay here' : 'Cancel'"
        tone="primary"
        (confirm)="confirmSignOutModal()"
        (cancel)="cancelSignOutModal()">
      </app-confirm-modal>
    </app-admin-kumo-shell>
  `
})
export class AdminOnboardingComponent implements OnInit, OnDestroy, DashboardExitAware {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoService);

  @ViewChild('heroSearchInput') heroSearchInput?: ElementRef<HTMLInputElement>;
  @ViewChild('listSearchInput') listSearchInput?: ElementRef<HTMLInputElement>;
  @ViewChild('createDialog') private createDialog?: ElementRef<HTMLElement>;
  private previouslyFocused: HTMLElement | null = null;

  readonly exitCtrl = new DashboardExitController();
  readonly viewMode = signal<'home' | 'brands' | 'agencies'>('home');
  readonly activeRegistry = signal<'BRANDS' | 'AGENCIES'>('BRANDS');
  readonly createModalOpen = signal(false);
  readonly brandsLoading = signal(false);
  readonly agenciesLoading = signal(false);
  readonly brandsLoadError = signal('');
  readonly agenciesLoadError = signal('');

  readonly brands = signal<Brand[]>([]);
  readonly agencies = signal<Agency[]>([]);
  readonly searchSignal = signal('');
  searchQuery = '';

  readonly brandName = signal('');
  readonly managerName = signal('');
  readonly managerEmail = signal('');
  readonly countryIso = signal('IN');
  readonly phoneLocal = signal('');
  readonly agencyRoleBadge = signal('Talent & Creator Agency');
  readonly agencyRegion = signal('India');

  readonly brandTouched = signal(false);
  readonly managerNameTouched = signal(false);
  readonly emailTouched = signal(false);
  readonly phoneTouched = signal(false);

  readonly submitting = signal(false);
  readonly banner = signal<{ type: 'error' | 'success'; text: string } | null>(null);
  readonly showSignOutConfirm = signal(false);

  private currentAdminEmail = computed(() => (this.auth.currentUser()?.email || '').trim().toLowerCase());
  readonly selectedCountry = computed(() => findCountryByIso(this.countryIso()));

  readonly breadcrumbs = computed<AdminBreadcrumb[]>(() => {
    const mode = this.viewMode();
    if (mode === 'brands') return [{ label: 'Account home', route: ['/admin'] }, { label: 'Brands' }];
    if (mode === 'agencies') return [{ label: 'Account home', route: ['/admin'] }, { label: 'Agencies' }];
    return [];
  });

  readonly orgDuplicate = computed(() => {
    const v = this.brandName().trim().toLowerCase();
    if (v.length < 2) return false;
    return this.activeRegistry() === 'BRANDS'
      ? this.brands().some(b => b.name.trim().toLowerCase() === v)
      : this.agencies().some(a => a.name.trim().toLowerCase() === v);
  });

  readonly orgError = computed(() => {
    const v = this.brandName().trim();
    if (!v) return 'Required';
    if (v.length < 2) return 'Min 2 characters';
    if (this.orgDuplicate()) return 'Already exists';
    return '';
  });

  readonly managerNameError = computed(() => {
    const v = this.managerName().trim();
    if (!v) return 'Required';
    if (v.length < 2) return 'Min 2 characters';
    return '';
  });

  readonly emailError = computed(() => {
    const v = this.managerEmail().trim();
    if (!v) return 'Required';
    if (!EMAIL_REGEX.test(v)) return 'Invalid email';
    if (this.currentAdminEmail() && v.toLowerCase() === this.currentAdminEmail()) return 'Admin email not allowed';
    return '';
  });

  readonly phoneError = computed(() => validatePhoneDigits(this.countryIso(), this.phoneLocal(), true));

  readonly activeCount = computed(() => this.brands().filter(b => b.status === 'ACTIVE').length);
  readonly draftCount = computed(() => this.brands().filter(b => b.status === 'DRAFT').length);
  readonly activeAgencyCount = computed(() => this.agencies().filter(a => a.status !== 'DRAFT').length);
  readonly draftAgencyCount = computed(() => this.agencies().filter(a => a.status === 'DRAFT').length);

  readonly filteredBrands = computed(() => {
    const q = this.searchSignal().trim().toLowerCase();
    return this.brands().filter(b =>
      !q ||
      b.name.toLowerCase().includes(q) ||
      (b.code || '').toLowerCase().includes(q) ||
      (b.managerName || '').toLowerCase().includes(q) ||
      (b.managerEmail || '').toLowerCase().includes(q)
    );
  });

  readonly filteredAgencies = computed(() => {
    const q = this.searchSignal().trim().toLowerCase();
    return this.agencies().filter(a =>
      !q ||
      a.name.toLowerCase().includes(q) ||
      (a.code || '').toLowerCase().includes(q) ||
      (a.contactName || '').toLowerCase().includes(q) ||
      (a.contactEmail || '').toLowerCase().includes(q)
    );
  });

  readonly searchHits = computed<AdminSearchHit[]>(() => {
    const q = this.searchSignal().trim().toLowerCase();
    if (!q) return [];
    const hits: AdminSearchHit[] = [];
    for (const b of this.filteredBrands().slice(0, 4)) {
      hits.push({ kind: 'brand', id: b.id, label: `Brand / ${b.name}`, sub: b.managerEmail || b.status });
    }
    for (const a of this.filteredAgencies().slice(0, 4)) {
      hits.push({ kind: 'agency', id: a.id, label: `Agency / ${a.name}`, sub: a.contactEmail || a.status });
    }
    return hits;
  });

  readonly recentWorkspaces = computed<AdminSearchHit[]>(() => {
    const items: AdminSearchHit[] = [];
    for (const b of this.brands().slice(0, 2)) {
      items.push({ kind: 'brand', id: b.id, label: b.name, sub: b.status });
    }
    for (const a of this.agencies().slice(0, 2)) {
      items.push({ kind: 'agency', id: a.id, label: a.name, sub: a.status });
    }
    return items.slice(0, 4);
  });

  @HostListener('document:keydown', ['$event'])
  onKeydown(e: KeyboardEvent): void {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (this.createModalOpen()) return;
      this.focusSearch();
    } else if (this.createModalOpen() && e.key === 'Escape') {
      e.preventDefault();
      this.closeCreateModal();
    } else if (this.createModalOpen() && e.key === 'Tab') {
      this.trapCreateDialogFocus(e);
    }
  }

  ngOnInit(): void {
    this.seo.update({
      title: 'Admin | Converge',
      description: 'Internal workspace administration for Converge.',
      path: '/admin',
      robots: 'noindex, nofollow'
    });
    const url = this.router.url || '';
    if (url.includes('/admin/agencies')) {
      this.viewMode.set('agencies');
      this.activeRegistry.set('AGENCIES');
    } else if (url.includes('/admin/brands')) {
      this.viewMode.set('brands');
      this.activeRegistry.set('BRANDS');
    }
    this.route.queryParams.subscribe(p => {
      if (String(p['tab'] || '').toUpperCase() === 'AGENCIES') {
        this.viewMode.set('agencies');
        this.activeRegistry.set('AGENCIES');
      }
    });
    this.loadBrands();
    this.loadAgencies();
  }

  onNavSelect(target: 'home' | 'brands' | 'agencies'): void {
    this.viewMode.set(target);
    this.searchQuery = '';
    this.searchSignal.set('');
    if (target === 'agencies') this.activeRegistry.set('AGENCIES');
    if (target === 'brands') this.activeRegistry.set('BRANDS');
  }

  focusSearch(): void {
    setTimeout(() => {
      (this.heroSearchInput || this.listSearchInput)?.nativeElement?.focus();
    }, 20);
  }

  openCreateModal(registry: 'BRANDS' | 'AGENCIES'): void {
    this.previouslyFocused = typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    this.activeRegistry.set(registry);
    this.resetForm();
    this.banner.set(null);
    this.createModalOpen.set(true);
    setTimeout(() => this.createDialog?.nativeElement.querySelector<HTMLElement>('input, button')?.focus(), 0);
  }

  loadBrands(): void {
    this.brandsLoading.set(true);
    this.brandsLoadError.set('');
    this.api.listBrands().subscribe({
      next: data => { this.brands.set(data); this.brandsLoading.set(false); },
      error: () => { this.brandsLoading.set(false); this.brandsLoadError.set('Could not load brands.'); }
    });
  }

  loadAgencies(): void {
    this.agenciesLoading.set(true);
    this.agenciesLoadError.set('');
    this.api.listStandaloneAgencies().subscribe({
      next: data => { this.agencies.set(data); this.agenciesLoading.set(false); },
      error: () => { this.agenciesLoading.set(false); this.agenciesLoadError.set('Could not load agencies.'); }
    });
  }

  handleCreateBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closeCreateModal();
  }

  closeCreateModal(): void {
    if (this.submitting()) return;
    this.createModalOpen.set(false);
    if (this.previouslyFocused?.isConnected) this.previouslyFocused.focus();
    this.previouslyFocused = null;
  }

  private trapCreateDialogFocus(event: KeyboardEvent): void {
    const dialog = this.createDialog?.nativeElement;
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

  onSimpleChange(target: { set: (val: string) => void }, val: string): void {
    target.set(val);
    if (this.banner()?.type === 'error') this.banner.set(null);
  }

  onManagerNameInput(val: string): void {
    this.managerName.set(val);
    if (this.banner()?.type === 'error') this.banner.set(null);
  }

  onManagerEmailChange(email: string): void {
    this.managerEmail.set(email);
    if (this.banner()?.type === 'error') this.banner.set(null);
  }

  onCountryChange(iso: string): void {
    this.countryIso.set(iso);
    const max = this.selectedCountry().maxDigits;
    const trimmed = this.phoneLocal().replace(/\D/g, '').slice(0, max);
    this.phoneLocal.set(trimmed);
    if (trimmed) this.phoneTouched.set(true);
  }

  onPhoneKeydown(event: KeyboardEvent): void {
    enforcePhoneKeydown(event, this.phoneLocal(), this.selectedCountry().maxDigits);
  }

  onPhoneInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const max = this.selectedCountry().maxDigits;
    const digitsOnly = input.value.replace(/\D/g, '').slice(0, max);
    if (input.value !== digitsOnly) input.value = digitsOnly;
    this.phoneLocal.set(digitsOnly);
  }

  submitCurrent(status: 'ACTIVE' | 'DRAFT'): void {
    this.banner.set(null);
    this.brandTouched.set(true);
    this.managerNameTouched.set(true);
    this.emailTouched.set(true);
    if (status === 'ACTIVE') this.phoneTouched.set(true);

    const phoneInvalid = (status === 'ACTIVE' && !!this.phoneError()) || (this.phoneLocal().trim().length > 0 && !!this.phoneError());
    if (this.orgError() || this.managerNameError() || this.emailError() || phoneInvalid) {
      return;
    }

    const rawPhone = this.phoneLocal().replace(/\D/g, '');
    const formattedPhone = rawPhone ? `${this.selectedCountry().dial} ${rawPhone}` : '';
    this.submitting.set(true);

    if (this.activeRegistry() === 'BRANDS') {
      this.api.provisionBrand({
        name: this.brandName().trim(),
        managerName: this.managerName().trim(),
        managerEmail: this.managerEmail().trim(),
        contactNumber: formattedPhone,
        status
      }).subscribe({
        next: created => {
          this.submitting.set(false);
          this.closeCreateModal();
          this.resetForm();
          this.loadBrands();
          this.banner.set({ type: 'success', text: `Brand "${created.name}" created.` });
        },
        error: err => {
          this.submitting.set(false);
          this.banner.set({ type: 'error', text: err?.error?.error || 'Could not create brand workspace.' });
        }
      });
    } else {
      this.api.createStandaloneAgency({
        name: this.brandName().trim(),
        contactName: this.managerName().trim(),
        contactEmail: this.managerEmail().trim(),
        contactNumber: formattedPhone,
        roleBadge: this.agencyRoleBadge().trim() || 'Talent & Creator Agency',
        region: this.agencyRegion().trim() || 'India',
        status
      }).subscribe({
        next: created => {
          this.submitting.set(false);
          this.closeCreateModal();
          this.resetForm();
          this.loadAgencies();
          this.banner.set({ type: 'success', text: `Agency "${created.name}" created.` });
        },
        error: err => {
          this.submitting.set(false);
          this.banner.set({ type: 'error', text: err?.error?.error || 'Could not create agency workspace.' });
        }
      });
    }
  }

  private resetForm(): void {
    this.brandName.set('');
    this.managerName.set('');
    this.managerEmail.set('');
    this.phoneLocal.set('');
    this.brandTouched.set(false);
    this.managerNameTouched.set(false);
    this.emailTouched.set(false);
    this.phoneTouched.set(false);
  }

  openHit(hit: AdminSearchHit): void {
    this.searchQuery = '';
    this.searchSignal.set('');
    if (hit.kind === 'brand') this.openBrand(hit.id);
    else this.openAgency(hit.id);
  }

  openBrand(id: string): void {
    this.router.navigate(['/admin/brands', id]);
  }

  openAgency(id: string): void {
    this.router.navigate(['/admin/agencies', id]);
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
