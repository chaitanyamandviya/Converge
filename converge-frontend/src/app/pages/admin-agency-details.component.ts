import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { LucideX } from '@lucide/angular';
import { AdminBreadcrumb, AdminKumoShellComponent } from '../components/admin-kumo-shell.component';
import { ConfirmModalComponent } from '../components/confirm-modal.component';
import { Agency, ApiService, Brand } from '../services/api.service';
import { AuthService } from '../services/auth.service';
import { SeoService } from '../services/seo.service';

@Component({
  selector: 'app-admin-agency-details',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, AdminKumoShellComponent, ConfirmModalComponent, LucideX],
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
      activeNav="agencies"
      [breadcrumbs]="breadcrumbs()"
      (signOutRequest)="logout()">

      @if (loading()) {
        <div class="w-full max-w-[920px] space-y-6">
          <div class="space-y-2"><div class="km-skeleton h-6 w-48"></div><div class="km-skeleton h-3.5 w-32"></div></div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div class="km-skeleton h-20 rounded-[8px]"></div>
            <div class="km-skeleton h-20 rounded-[8px]"></div>
            <div class="km-skeleton h-20 rounded-[8px]"></div>
          </div>
          <div class="km-skeleton h-64 rounded-[8px]"></div>
        </div>
      } @else if (agency(); as ag) {
        <div class="w-full max-w-[920px] space-y-7 km-fade">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 class="text-[22px] font-semibold tracking-[-0.02em]">{{ ag.name }}</h1>
              <p class="text-[13px] km-muted mt-0.5">
                {{ ag.status === 'DRAFT' ? 'Draft' : 'Active' }} · {{ ag.code }}
              </p>
            </div>
            <div class="flex items-center gap-2">
              @if (ag.status === 'DRAFT') {
                <button type="button" (click)="activateAgency()" [disabled]="saving()"
                        class="h-8 px-3.5 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer disabled:opacity-50">
                  Activate
                </button>
              }
              <button type="button" (click)="showDeleteConfirm.set(true)"
                      class="h-8 px-3 rounded-[8px] border km-border-med text-[13px] text-cv-danger-ink cursor-pointer km-row-btn">
                Delete
              </button>
            </div>
          </div>

          @if (banner(); as msg) {
            <div class="px-3.5 py-2.5 rounded-[8px] border text-[12.5px] flex items-center justify-between gap-3"
                 [ngClass]="msg.type === 'error' ? 'border-cv-danger-ink/30 text-cv-danger-ink' : 'km-border-med km-tile km-text'">
              <span>{{ msg.text }}</span>
              <button type="button" (click)="banner.set(null)" class="opacity-60 hover:opacity-100 cursor-pointer">
                <svg lucideX [size]="14" [strokeWidth]="1.75"></svg>
              </button>
            </div>
          }

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
            <div class="p-4 rounded-[8px] km-tile">
              <div class="text-[12px] km-muted">Creators</div>
              <div class="text-[22px] font-semibold mt-1 tracking-tight">{{ stats().totalCreators }}</div>
            </div>
            <div class="p-4 rounded-[8px] km-tile">
              <div class="text-[12px] km-muted">Deliverables</div>
              <div class="text-[22px] font-semibold mt-1 tracking-tight">{{ stats().totalReels }}</div>
            </div>
            <div class="p-4 rounded-[8px] km-tile">
              <div class="text-[12px] km-muted">Partner brands</div>
              <div class="text-[22px] font-semibold mt-1 tracking-tight">{{ connectedBrands().length }}</div>
            </div>
          </div>

          <form (ngSubmit)="saveDetails()" class="p-6 rounded-[8px] border km-border space-y-4 text-[13px]">
            <h2 class="text-[14px] font-medium">Profile &amp; manager</h2>

            <label class="block space-y-1.5">
              <span class="km-muted">Agency name</span>
              <input [(ngModel)]="form.name" name="name" class="w-full h-10 px-3 rounded-[6px] border km-input" />
            </label>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label class="block space-y-1.5">
                <span class="km-muted">Manager name</span>
                <input [(ngModel)]="form.contactName" name="contactName" class="w-full h-10 px-3 rounded-[6px] border km-input" />
              </label>
              <label class="block space-y-1.5">
                <span class="km-muted">Manager email</span>
                <input [(ngModel)]="form.contactEmail" name="contactEmail" type="email" class="w-full h-10 px-3 rounded-[6px] border km-input" />
              </label>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label class="block space-y-1.5">
                <span class="km-muted">Contact number</span>
                <input [(ngModel)]="form.contactNumber" name="contactNumber" class="w-full h-10 px-3 rounded-[6px] border km-input" />
              </label>
              <label class="block space-y-1.5">
                <span class="km-muted">Region</span>
                <input [(ngModel)]="form.region" name="region" class="w-full h-10 px-3 rounded-[6px] border km-input" />
              </label>
            </div>

            <label class="block space-y-1.5">
              <span class="km-muted">Specialty</span>
              <input [(ngModel)]="form.roleBadge" name="roleBadge" class="w-full h-10 px-3 rounded-[6px] border km-input" />
            </label>

            <div class="pt-2 flex justify-end">
              <button type="submit" [disabled]="saving()"
                      class="h-8 px-4 rounded-[8px] text-[13px] font-medium km-primary-btn cursor-pointer disabled:opacity-50">
                {{ saving() ? 'Saving…' : 'Save changes' }}
              </button>
            </div>
          </form>

          @if (connectedBrands().length > 0) {
            <div class="space-y-2.5">
              <h2 class="text-[13px] font-medium">Partner brands</h2>
              <div class="divide-y border-t border-b km-border">
                @for (b of connectedBrands(); track b.id) {
                  <div class="py-3 px-1 flex items-center justify-between text-[13px] km-border">
                    <span class="font-medium">{{ b.name }}</span>
                    <span class="km-muted">{{ b.code }}</span>
                  </div>
                }
              </div>
            </div>
          }
        </div>
      } @else {
        <div class="w-full max-w-[460px] mx-auto my-16 p-7 rounded-[8px] border km-border text-center space-y-3">
          <h1 class="text-[18px] font-semibold">{{ loadError() ? 'Could not load this agency' : 'Agency workspace not found' }}</h1>
          <p class="text-[13px] km-muted">{{ loadError() || 'This workspace may have been removed or you may not have access.' }}</p>
          @if (loadError()) {
            <button type="button" (click)="load()" class="h-9 px-4 rounded-[6px] border km-border-med text-[13px]">Try again</button>
          }
        </div>
      }

      <app-confirm-modal
        [open]="showDeleteConfirm()"
        title="Delete agency workspace?"
        message="This removes the agency workspace and revokes its active brand collaborations."
        confirmLabel="Delete agency"
        [busy]="deleting()"
        busyLabel="Deleting…"
        cancelLabel="Cancel"
        tone="danger"
        (confirm)="confirmDelete()"
        (cancel)="showDeleteConfirm.set(false)">
      </app-confirm-modal>
    </app-admin-kumo-shell>
  `
})
export class AdminAgencyDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly seo = inject(SeoService);

  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly deleting = signal(false);
  readonly saving = signal(false);
  readonly agency = signal<Agency | null>(null);
  readonly connectedBrands = signal<Brand[]>([]);
  readonly stats = signal({ totalCreators: 0, totalReels: 0 });
  readonly banner = signal<{ type: 'error' | 'success'; text: string } | null>(null);
  readonly showDeleteConfirm = signal(false);

  readonly breadcrumbs = computed<AdminBreadcrumb[]>(() => [
    { label: 'Account home', route: ['/admin'] },
    { label: 'Agencies', route: ['/admin/agencies'] },
    { label: this.agency()?.name || 'Agency' }
  ]);

  form = { name: '', contactName: '', contactEmail: '', contactNumber: '', region: '', roleBadge: '' };
  private agencyId = '';

  ngOnInit(): void {
    this.seo.update({
      title: 'Agency Details | Converge Admin',
      description: 'Internal agency workspace management.',
      path: '/admin/agencies',
      robots: 'noindex, nofollow'
    });
    this.agencyId = this.route.snapshot.paramMap.get('id') || '';
    if (!this.agencyId) {
      this.loading.set(false);
      return;
    }
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.api.getAgencyOverview(this.agencyId).subscribe({
      next: res => {
        this.agency.set(res.agency);
        this.connectedBrands.set(res.connectedBrands || []);
        this.stats.set({ totalCreators: res.stats?.totalCreators || 0, totalReels: res.stats?.totalReels || 0 });
        this.form = {
          name: res.agency.name || '',
          contactName: res.agency.contactName || '',
          contactEmail: res.agency.contactEmail || '',
          contactNumber: res.agency.contactNumber || '',
          region: res.agency.region || '',
          roleBadge: res.agency.roleBadge || ''
        };
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.loadError.set(err?.error?.error || 'Check your connection and try again.');
      }
    });
  }

  saveDetails(): void {
    this.saving.set(true);
    this.banner.set(null);
    this.api.updateStandaloneAgency(this.agencyId, this.form).subscribe({
      next: updated => {
        this.agency.set(updated);
        this.saving.set(false);
        this.banner.set({ type: 'success', text: 'Agency details updated.' });
      },
      error: err => {
        this.saving.set(false);
        this.banner.set({ type: 'error', text: err?.error?.error || 'Could not save agency details.' });
      }
    });
  }

  activateAgency(): void {
    this.saving.set(true);
    this.api.updateStandaloneAgency(this.agencyId, { status: 'ACTIVE' }).subscribe({
      next: updated => {
        this.agency.set(updated);
        this.saving.set(false);
        this.banner.set({ type: 'success', text: 'Agency activated.' });
      },
      error: err => {
        this.saving.set(false);
        this.banner.set({ type: 'error', text: err?.error?.error || 'Could not activate agency.' });
      }
    });
  }

  confirmDelete(): void {
    if (this.deleting()) return;
    this.deleting.set(true);
    this.api.deleteStandaloneAgency(this.agencyId).subscribe({
      next: () => this.router.navigate(['/admin/agencies']),
      error: err => {
        this.deleting.set(false);
        this.showDeleteConfirm.set(false);
        this.banner.set({ type: 'error', text: err?.error?.error || 'Could not delete agency.' });
      }
    });
  }

  logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/auth', { replaceUrl: true });
  }
}
