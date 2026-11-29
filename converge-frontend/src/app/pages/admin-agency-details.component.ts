import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Agency, ApiService, Brand } from '../services/api.service';
import { AuthService } from '../services/auth.service';
import { SeoService } from '../services/seo.service';
import { AppHeaderComponent } from '../components/app-header.component';
import { AppFooterComponent } from '../components/app-footer.component';
import { ThemeToggleComponent } from '../components/theme-toggle.component';
import { ConfirmModalComponent } from '../components/confirm-modal.component';

@Component({
  selector: 'app-admin-agency-details',
  standalone: true,
  imports: [CommonModule, FormsModule, AppHeaderComponent, AppFooterComponent, ThemeToggleComponent, ConfirmModalComponent],
  template: `
    <div class="bg-cv-canvas text-cv-ink font-body antialiased min-h-screen flex flex-col">
      <app-header [elevated]="true" brandLink="/admin">
        <div header-right class="flex items-center gap-2.5 shrink-0">
          <app-theme-toggle />
          <button type="button" (click)="goBack()"
                  class="h-8.5 px-3.5 rounded-[4px] bg-cv-control hover:bg-cv-control-hover border border-cv-border text-xs font-semibold text-cv-ink cursor-pointer transition-colors">
            ← Back to Registry
          </button>
        </div>
      </app-header>

      <main class="flex-1 w-full max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-10 py-6">
        @if (loading()) {
          <div class="py-20 text-center text-sm text-cv-ink-muted">Loading standalone agency details...</div>
        } @else if (agency(); as ag) {
          <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 mb-6 border-b border-cv-border">
            <div>
              <div class="flex items-center gap-2 mb-1.5">
                <span class="px-2 py-0.5 rounded-[3px] bg-[#5738af] text-[#fff6e8] text-[10px] font-bold uppercase tracking-wider">STANDALONE AGENCY</span>
                <span class="text-xs font-mono text-cv-ink-muted">{{ ag.code }}</span>
                <span class="px-2 py-0.5 rounded-[3px] text-[10px] font-bold uppercase"
                      [ngClass]="ag.status === 'DRAFT' ? 'bg-[#fabf29] text-[#111111]' : 'bg-[#007656] text-[#fff6e8]'">
                  {{ ag.status }}
                </span>
              </div>
              <h1 class="font-headline uppercase text-3xl sm:text-4xl font-bold text-cv-ink leading-none">{{ ag.name }}</h1>
            </div>
            <div class="flex items-center gap-2">
              @if (ag.status === 'DRAFT') {
                <button type="button" (click)="activateAgency()" [disabled]="saving()"
                        class="h-9 px-4 rounded-[4px] bg-[#007656] hover:bg-[#008e68] text-[#fff6e8] text-xs font-semibold cursor-pointer">
                  Activate Workspace
                </button>
              }
              <button type="button" (click)="showDeleteConfirm.set(true)"
                      class="h-9 px-4 rounded-[4px] bg-cv-danger-bg border border-[#ff5c5c]/40 text-cv-danger-ink text-xs font-semibold cursor-pointer">
                Delete Agency
              </button>
            </div>
          </div>

          @if (banner(); as msg) {
            <div class="mb-4 px-3.5 py-2.5 rounded-[4px] border text-xs font-medium"
                 [ngClass]="msg.type === 'error' ? 'bg-cv-danger-bg border-[#ff5c5c]/40 text-cv-danger-ink' : 'bg-cv-success-bg border-[#007656] text-cv-success-ink'">
              {{ msg.text }}
            </div>
          }

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section class="lg:col-span-7 bg-cv-card rounded-[6px] border border-cv-border p-5">
              <h2 class="font-headline uppercase text-xl font-bold mb-4 pb-2.5 border-b border-cv-border-soft">AGENCY PROFILE &amp; MANAGER</h2>
              <form (ngSubmit)="saveDetails()" class="space-y-3.5">
                <div>
                  <label class="block text-xs font-medium text-cv-ink mb-1">Agency organization name</label>
                  <input [(ngModel)]="form.name" name="name" class="w-full h-10 px-3 rounded-[4px] bg-cv-well border border-cv-border text-sm text-cv-ink outline-none focus:border-[#5738af]"/>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label class="block text-xs font-medium text-cv-ink mb-1">Manager name</label>
                    <input [(ngModel)]="form.contactName" name="contactName" class="w-full h-10 px-3 rounded-[4px] bg-cv-well border border-cv-border text-sm text-cv-ink outline-none focus:border-[#5738af]"/>
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-cv-ink mb-1">Manager email</label>
                    <input [(ngModel)]="form.contactEmail" name="contactEmail" type="email" class="w-full h-10 px-3 rounded-[4px] bg-cv-well border border-cv-border text-sm text-cv-ink outline-none focus:border-[#5738af]"/>
                  </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label class="block text-xs font-medium text-cv-ink mb-1">Contact number</label>
                    <input [(ngModel)]="form.contactNumber" name="contactNumber" class="w-full h-10 px-3 rounded-[4px] bg-cv-well border border-cv-border text-sm text-cv-ink outline-none focus:border-[#5738af]"/>
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-cv-ink mb-1">Region</label>
                    <input [(ngModel)]="form.region" name="region" class="w-full h-10 px-3 rounded-[4px] bg-cv-well border border-cv-border text-sm text-cv-ink outline-none focus:border-[#5738af]"/>
                  </div>
                </div>
                <div>
                  <label class="block text-xs font-medium text-cv-ink mb-1">Role / specialty badge</label>
                  <input [(ngModel)]="form.roleBadge" name="roleBadge" class="w-full h-10 px-3 rounded-[4px] bg-cv-well border border-cv-border text-sm text-cv-ink outline-none focus:border-[#5738af]"/>
                </div>
                <div class="pt-3 border-t border-cv-border-soft flex justify-end">
                  <button type="submit" [disabled]="saving()"
                          class="h-10 px-6 rounded-[4px] bg-[#5738af] hover:bg-[#6b49c9] text-[#fff6e8] font-headline uppercase tracking-[0.03em] text-lg font-bold cursor-pointer disabled:opacity-60">
                    {{ saving() ? 'SAVING...' : 'SAVE CHANGES' }}
                  </button>
                </div>
              </form>
            </section>

            <section class="lg:col-span-5 bg-cv-card rounded-[6px] border border-cv-border p-5 space-y-4">
              <h2 class="font-headline uppercase text-xl font-bold pb-2.5 border-b border-cv-border-soft">WORKSPACE SNAPSHOT</h2>
              <div class="grid grid-cols-2 gap-3 tabular-nums">
                <div class="p-3 rounded-[4px] bg-cv-well border border-cv-border">
                  <span class="block text-[11px] text-cv-ink-muted">Roster Creators</span>
                  <span class="font-headline text-2xl font-bold">{{ stats().totalCreators }}</span>
                </div>
                <div class="p-3 rounded-[4px] bg-cv-well border border-cv-border">
                  <span class="block text-[11px] text-cv-ink-muted">Tracked Reels</span>
                  <span class="font-headline text-2xl font-bold">{{ stats().totalReels }}</span>
                </div>
                <div class="p-3 rounded-[4px] bg-cv-well border border-cv-border col-span-2">
                  <span class="block text-[11px] text-cv-ink-muted">Connected Partner Brands</span>
                  <span class="font-headline text-2xl font-bold text-[#5738af]">{{ connectedBrands().length }}</span>
                </div>
              </div>
              @if (connectedBrands().length > 0) {
                <div class="space-y-2 pt-2">
                  <div class="text-xs font-semibold text-cv-ink-muted uppercase tracking-wider">Active Brand Partnerships</div>
                  @for (b of connectedBrands(); track b.id) {
                    <div class="px-3 py-2 rounded-[4px] bg-cv-well border border-cv-border flex items-center justify-between text-xs">
                      <span class="font-semibold text-cv-ink">{{ b.name }}</span>
                      <span class="font-mono text-cv-ink-muted">{{ b.code }}</span>
                    </div>
                  }
                </div>
              }
            </section>
          </div>
        } @else {
          <div class="py-20 text-center text-sm text-cv-ink-muted">Agency workspace not found.</div>
        }
      </main>

      <app-confirm-modal
        [open]="showDeleteConfirm()"
        title="Delete standalone agency?"
        message="This removes the agency workspace, its roster, and revokes all active brand collaborations."
        confirmLabel="Delete Agency"
        cancelLabel="Cancel"
        tone="danger"
        (confirm)="confirmDelete()"
        (cancel)="showDeleteConfirm.set(false)">
      </app-confirm-modal>

      <app-footer></app-footer>
    </div>
  `
})
export class AdminAgencyDetailsComponent implements OnInit {
  loading = signal(true);
  saving = signal(false);
  agency = signal<Agency | null>(null);
  connectedBrands = signal<Brand[]>([]);
  stats = signal({ totalCreators: 0, totalReels: 0 });
  banner = signal<{ type: 'error' | 'success'; text: string } | null>(null);
  showDeleteConfirm = signal(false);

  form = {
    name: '',
    contactName: '',
    contactEmail: '',
    contactNumber: '',
    region: '',
    roleBadge: ''
  };

  private agencyId = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private api: ApiService,
    public auth: AuthService,
    private seo: SeoService
  ) {}

  ngOnInit(): void {
    this.seo.update({
      title: 'Agency Details | Converge Admin',
      description: 'Internal standalone agency workspace management view.',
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

  load() {
    this.loading.set(true);
    this.api.getAgencyOverview(this.agencyId).subscribe({
      next: (res) => {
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
      error: () => {
        this.loading.set(false);
      }
    });
  }

  saveDetails() {
    this.saving.set(true);
    this.banner.set(null);
    this.api.updateStandaloneAgency(this.agencyId, this.form).subscribe({
      next: (updated) => {
        this.agency.set(updated);
        this.saving.set(false);
        this.banner.set({ type: 'success', text: 'Agency details updated successfully.' });
      },
      error: (err) => {
        this.saving.set(false);
        this.banner.set({ type: 'error', text: err?.error?.error || 'Could not save agency details.' });
      }
    });
  }

  activateAgency() {
    this.saving.set(true);
    this.api.updateStandaloneAgency(this.agencyId, { status: 'ACTIVE' }).subscribe({
      next: (updated) => {
        this.agency.set(updated);
        this.saving.set(false);
        this.banner.set({ type: 'success', text: 'Agency workspace is now ACTIVE.' });
      },
      error: (err) => {
        this.saving.set(false);
        this.banner.set({ type: 'error', text: err?.error?.error || 'Could not activate agency.' });
      }
    });
  }

  confirmDelete() {
    this.api.deleteStandaloneAgency(this.agencyId).subscribe({
      next: () => this.router.navigate(['/admin/agencies']),
      error: (err) => {
        this.showDeleteConfirm.set(false);
        this.banner.set({ type: 'error', text: err?.error?.error || 'Could not delete agency.' });
      }
    });
  }

  goBack() {
    this.router.navigate(['/admin/agencies']);
  }
}
