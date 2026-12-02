import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, EventEmitter, HostListener, Input, Output, ViewChild, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  LucideBuilding2,
  LucideCheck,
  LucideChevronRight,
  LucideChevronsUpDown,
  LucideCircleQuestionMark,
  LucideHouse,
  LucideMenu,
  LucidePanelLeft,
  LucideSearch,
  LucideUser,
  LucideUsers,
  LucideX
} from '@lucide/angular';
import { AuthService } from '../services/auth.service';
import { ConvergeMarkComponent } from './converge-mark.component';
import { ThemePreference, ThemeService } from '../services/theme.service';

export interface AdminBreadcrumb {
  label: string;
  route?: string[];
  queryParams?: Record<string, string>;
}

@Component({
  selector: 'app-admin-kumo-shell',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ConvergeMarkComponent,
    LucideHouse,
    LucideBuilding2,
    LucideUsers,
    LucideSearch,
    LucideChevronRight,
    LucideChevronsUpDown,
    LucidePanelLeft,
    LucideCircleQuestionMark,
    LucideUser,
    LucideCheck,
    LucideMenu,
    LucideX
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
    .km-row-btn { transition: background-color 140ms ease; }
    .km-row-btn:hover { background: var(--km-hover); }
    .km-border { border-color: var(--km-border); }
    .km-border-med { border-color: var(--km-border-med); }
    .km-subtle { color: var(--km-subtle); }
    .km-shadow { box-shadow: var(--km-shadow); }
  `],
  template: `
    <div class="kumo-shell min-h-screen flex overflow-x-clip" [class.kumo-dark]="isDark()">
      @if (revalidating) {
        <div class="km-topbar-progress" aria-hidden="true"></div>
      }

      <!-- Desktop Collapsible Sidebar (hidden below md, silky width transition) -->
      <aside class="hidden md:flex shrink-0 border-r km-border km-bg flex-col justify-between select-none transition-[width] duration-200 ease-out"
             [style.width.px]="collapsed() ? 60 : 232">
        <div>
          <div class="h-12 px-3.5 border-b km-border flex items-center justify-between gap-2">
            <button type="button" (click)="goNav('home')" class="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1 text-left">
              <span class="flex items-center justify-center shrink-0"><app-converge-mark [size]="20" /></span>
              @if (!collapsed()) {
                <span class="text-[13px] font-medium truncate">Converge Admin</span>
              }
            </button>
            @if (!collapsed()) {
              <svg lucideChevronsUpDown [size]="14" [strokeWidth]="1.75" class="opacity-40 shrink-0"></svg>
            }
          </div>

          @if (!collapsed()) {
            <div class="px-3 pt-3 pb-2">
              <button type="button" (click)="searchClick.emit()"
                      class="w-full h-8 px-2.5 rounded-[8px] border km-border-med km-bg flex items-center justify-between gap-2 text-[12.5px] cursor-pointer km-row-btn">
                <span class="flex items-center gap-2 opacity-55 truncate">
                  <svg lucideSearch [size]="13" [strokeWidth]="1.75" class="shrink-0"></svg>
                  <span>Quick search…</span>
                </span>
                <span class="text-[11px] opacity-40 shrink-0">Ctrl K</span>
              </button>
            </div>
          }

          <nav class="px-2.5 pb-4 pt-1 space-y-4 text-[13px]">
            <div class="space-y-0.5">
              <button type="button" (click)="goNav('home')"
                      class="w-full h-8 px-2.5 rounded-[7px] flex items-center justify-between gap-2 cursor-pointer km-row-btn"
                      [class.km-tile]="activeNav === 'home'"
                      [class.font-medium]="activeNav === 'home'">
                <span class="flex items-center gap-2.5 truncate">
                  <svg lucideHouse [size]="15" [strokeWidth]="1.6" [class.opacity-65]="activeNav !== 'home'" class="shrink-0"></svg>
                  @if (!collapsed()) { <span class="truncate">Account home</span> }
                </span>
              </button>
            </div>

            <div class="space-y-0.5">
              @if (!collapsed()) {
                <div class="px-2.5 pb-1 text-[11.5px] km-subtle">Workspaces</div>
              }
              <button type="button" (click)="goNav('brands')"
                      class="w-full h-8 px-2.5 rounded-[7px] flex items-center justify-between gap-2 cursor-pointer km-row-btn"
                      [class.km-tile]="activeNav === 'brands'"
                      [class.font-medium]="activeNav === 'brands'">
                <span class="flex items-center gap-2.5 truncate">
                  <svg lucideBuilding2 [size]="15" [strokeWidth]="1.6" class="opacity-70 shrink-0"></svg>
                  @if (!collapsed()) { <span class="truncate">Brands</span> }
                </span>
                @if (!collapsed()) { <svg lucideChevronRight [size]="13" [strokeWidth]="1.75" class="opacity-35 shrink-0"></svg> }
              </button>

              <button type="button" (click)="goNav('agencies')"
                      class="w-full h-8 px-2.5 rounded-[7px] flex items-center justify-between gap-2 cursor-pointer km-row-btn"
                      [class.km-tile]="activeNav === 'agencies'"
                      [class.font-medium]="activeNav === 'agencies'">
                <span class="flex items-center gap-2.5 truncate">
                  <svg lucideUsers [size]="15" [strokeWidth]="1.6" class="opacity-70 shrink-0"></svg>
                  @if (!collapsed()) { <span class="truncate">Agencies</span> }
                </span>
                @if (!collapsed()) { <svg lucideChevronRight [size]="13" [strokeWidth]="1.75" class="opacity-35 shrink-0"></svg> }
              </button>
            </div>
          </nav>
        </div>

        <div class="h-11 px-3 border-t km-border flex items-center">
          <button type="button" (click)="collapsed.set(!collapsed())"
                  class="w-7 h-7 rounded-[6px] flex items-center justify-center opacity-55 hover:opacity-100 cursor-pointer transition-opacity"
                  title="Toggle sidebar">
            <svg lucidePanelLeft [size]="16" [strokeWidth]="1.6"></svg>
          </button>
        </div>
      </aside>

      <!-- Mobile Slide-Over Sidebar Drawer (< md) -->
      @if (mobileNavOpen()) {
        <div class="fixed inset-0 z-50 md:hidden bg-black/35 flex km-backdrop-in" (click)="mobileNavOpen.set(false)">
          <aside class="w-[264px] max-w-[82vw] h-full border-r km-border km-bg flex flex-col justify-between select-none km-drawer-left-in"
                 (click)="$event.stopPropagation()">
            <div>
              <div class="h-12 px-4 border-b km-border flex items-center justify-between gap-2">
                <button type="button" (click)="goNavMobile('home')" class="flex items-center gap-2.5 min-w-0 cursor-pointer">
                  <app-converge-mark [size]="20" />
                  <span class="text-[13.5px] font-medium truncate">Converge Admin</span>
                </button>
                <button type="button" (click)="mobileNavOpen.set(false)"
                        class="w-8 h-8 rounded-[7px] flex items-center justify-center opacity-70 hover:opacity-100 cursor-pointer"
                        aria-label="Close navigation">
                  <svg lucideX [size]="16" [strokeWidth]="1.75"></svg>
                </button>
              </div>

              <div class="p-3 space-y-4 text-[13.5px]">
                <div class="space-y-1">
                  <button type="button" (click)="goNavMobile('home')"
                          class="w-full h-10 px-3 rounded-[8px] flex items-center gap-2.5 cursor-pointer km-row-btn"
                          [class.km-tile]="activeNav === 'home'"
                          [class.font-medium]="activeNav === 'home'">
                    <svg lucideHouse [size]="16" [strokeWidth]="1.65" class="shrink-0"></svg>
                    <span>Account home</span>
                  </button>
                </div>

                <div class="space-y-1">
                  <div class="px-3 pb-1 text-[11.5px] km-subtle">Workspaces</div>
                  <button type="button" (click)="goNavMobile('brands')"
                          class="w-full h-10 px-3 rounded-[8px] flex items-center justify-between cursor-pointer km-row-btn"
                          [class.km-tile]="activeNav === 'brands'"
                          [class.font-medium]="activeNav === 'brands'">
                    <span class="flex items-center gap-2.5">
                      <svg lucideBuilding2 [size]="16" [strokeWidth]="1.65" class="opacity-75 shrink-0"></svg>
                      <span>Brands</span>
                    </span>
                    <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-40"></svg>
                  </button>
                  <button type="button" (click)="goNavMobile('agencies')"
                          class="w-full h-10 px-3 rounded-[8px] flex items-center justify-between cursor-pointer km-row-btn"
                          [class.km-tile]="activeNav === 'agencies'"
                          [class.font-medium]="activeNav === 'agencies'">
                    <span class="flex items-center gap-2.5">
                      <svg lucideUsers [size]="16" [strokeWidth]="1.65" class="opacity-75 shrink-0"></svg>
                      <span>Agencies</span>
                    </span>
                    <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-40"></svg>
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      }

      <!-- Right Column -->
      <div class="flex-1 min-w-0 flex flex-col">
        <header class="sticky top-0 z-30 h-12 px-3 sm:px-5 border-b km-border km-bg flex items-center justify-between gap-2 sm:gap-4">
          <div class="flex items-center gap-1.5 text-[13px] min-w-0">
            <!-- Mobile Menu Trigger -->
            <button type="button" (click)="mobileNavOpen.set(true)"
                    class="md:hidden h-8 w-8 rounded-[7px] flex items-center justify-center cursor-pointer km-row-btn shrink-0 mr-0.5"
                    aria-label="Open navigation">
              <svg lucideMenu [size]="17" [strokeWidth]="1.75"></svg>
            </button>
            <button type="button" (click)="goNav('home')" class="md:hidden flex items-center gap-2 mr-1 shrink-0 cursor-pointer">
              <app-converge-mark [size]="18" />
            </button>

            @for (bc of breadcrumbs; track bc.label; let last = $last) {
              @if (!last) {
                <button type="button" (click)="navigateBreadcrumb(bc)"
                        class="hidden sm:inline opacity-60 hover:opacity-100 cursor-pointer truncate max-w-[160px]">
                  {{ bc.label }}
                </button>
                <span class="hidden sm:inline opacity-35">/</span>
              } @else {
                <span class="font-medium truncate">{{ bc.label }}</span>
              }
            }
          </div>

          <div class="flex items-center gap-1 text-[13px] shrink-0">
            <a href="mailto:hello@converge.app?subject=Converge%20Support"
               class="h-8 px-2 sm:px-2.5 rounded-[7px] flex items-center gap-1.5 cursor-pointer km-row-btn opacity-80 hover:opacity-100">
              <svg lucideCircleQuestionMark [size]="15" [strokeWidth]="1.65" class="opacity-70"></svg>
              <span class="hidden sm:inline">Support</span>
            </a>

            <div class="relative" #acctMenuHost>
              <button type="button" (click)="toggleMenu($event)"
                      class="h-8 w-8 rounded-[7px] flex items-center justify-center cursor-pointer km-row-btn"
                      aria-label="Account menu">
                <svg lucideUser [size]="16" [strokeWidth]="1.65" class="opacity-80"></svg>
              </button>

              @if (menuOpen()) {
                <div class="absolute right-0 mt-1.5 w-[244px] max-w-[calc(100vw-24px)] rounded-[8px] border km-border-med km-bg km-shadow py-1 z-50 text-[13.5px] km-modal-in">
                  <div class="px-4 py-2.5 border-b km-border truncate font-normal">
                    {{ adminEmail() }}
                  </div>

                  <div class="py-1 px-1.5 border-b km-border space-y-0.5">
                    <div class="relative" (mouseenter)="appearanceOpen.set(true)" (mouseleave)="appearanceOpen.set(false)">
                      <button type="button" (click)="appearanceOpen.set(!appearanceOpen())"
                              class="w-full px-2.5 py-2 rounded-[7px] text-left flex items-center justify-between cursor-pointer km-row-btn">
                        <span>Appearance</span>
                        <svg lucideChevronRight [size]="14" [strokeWidth]="1.75" class="opacity-55 transition-transform"
                             [class.rotate-90]="appearanceOpen()"></svg>
                      </button>

                      @if (appearanceOpen()) {
                        <!-- Inline accordion on phones; left-flying submenu on >= sm -->
                        <div class="mt-1 sm:mt-0 sm:absolute sm:right-[calc(100%+6px)] sm:-top-1.5 sm:w-[156px] rounded-[8px] sm:rounded-[8px] border km-border-med km-bg sm:km-shadow py-1 px-1.5 z-50 text-[13px] sm:text-[13.5px]">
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
                    <button type="button" (click)="menuOpen.set(false); signOutRequest.emit()"
                            class="w-full px-2.5 py-2 rounded-[7px] text-left text-cv-danger-ink cursor-pointer km-row-btn">
                      Log out
                    </button>
                  </div>
                </div>
              }
            </div>
          </div>
        </header>

        <main class="flex-1 min-w-0 px-4 sm:px-8 lg:px-10 py-6 sm:py-10 flex flex-col items-center">
          <ng-content></ng-content>
        </main>
      </div>
    </div>
  `
})
export class AdminKumoShellComponent {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly themeSvc = inject(ThemeService);

  @Input() activeNav: 'home' | 'brands' | 'agencies' = 'home';
  @Input() breadcrumbs: AdminBreadcrumb[] = [];
  @Input() revalidating = false;

  @Output() navSelect = new EventEmitter<'home' | 'brands' | 'agencies'>();
  @Output() searchClick = new EventEmitter<void>();
  @Output() signOutRequest = new EventEmitter<void>();

  @ViewChild('acctMenuHost') acctMenuHost?: ElementRef<HTMLElement>;

  readonly collapsed = signal(false);
  readonly mobileNavOpen = signal(false);
  readonly menuOpen = signal(false);
  readonly appearanceOpen = signal(false);
  readonly copiedId = signal(false);

  readonly isDark = computed(() => this.themeSvc.theme() === 'dark');
  readonly themePref = computed(() => this.themeSvc.preference());
  readonly adminEmail = computed(() => this.auth.currentUser()?.email || 'admin@converge.app');

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent): void {
    if (this.menuOpen() && this.acctMenuHost && !this.acctMenuHost.nativeElement.contains(e.target as Node)) {
      this.menuOpen.set(false);
      this.appearanceOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEsc(): void {
    this.mobileNavOpen.set(false);
    this.menuOpen.set(false);
    this.appearanceOpen.set(false);
  }

  toggleMenu(e: MouseEvent): void {
    e.stopPropagation();
    this.menuOpen.update(v => !v);
    this.appearanceOpen.set(false);
  }

  selectTheme(pref: ThemePreference): void {
    this.themeSvc.setTheme(pref);
    this.menuOpen.set(false);
    this.appearanceOpen.set(false);
  }

  copyAccountId(): void {
    const id = this.auth.currentUser()?.id || 'admin';
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(id).catch(() => {});
    }
    this.copiedId.set(true);
    setTimeout(() => {
      this.copiedId.set(false);
      this.menuOpen.set(false);
    }, 900);
  }

  goNavMobile(target: 'home' | 'brands' | 'agencies'): void {
    this.mobileNavOpen.set(false);
    this.goNav(target);
  }

  goNav(target: 'home' | 'brands' | 'agencies'): void {
    if (this.navSelect.observed) {
      this.navSelect.emit(target);
      return;
    }
    if (target === 'agencies') {
      this.router.navigate(['/admin/agencies']);
    } else if (target === 'brands') {
      this.router.navigate(['/admin/brands']);
    } else {
      this.router.navigate(['/admin']);
    }
  }

  navigateBreadcrumb(bc: AdminBreadcrumb): void {
    if (bc.route) {
      this.router.navigate(bc.route, bc.queryParams ? { queryParams: bc.queryParams } : undefined);
    }
  }
}
