import { Component, computed, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  CampaignSummary,
  Creator,
  DeliverableShareRecord,
  DeliverableSharesBundle,
  PartnerLinkRecord,
  ReelDeliverable
} from '../services/api.service';

export interface CreateDeliverableSharePayload {
  targetId: string;
  shareScope: 'CREATOR' | 'DELIVERABLE';
  creatorId: string;
  deliverableIds: string[];
  includeSpend: boolean;
  quotedCost: number | null;
}

@Component({
  selector: 'app-share-deliverables-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-50 bg-cv-backdrop backdrop-blur-xs flex items-center justify-center p-4 animate-pop-in" (click)="close.emit()">
        <div class="bg-cv-card rounded-[6px] max-w-2xl w-full p-5 sm:p-6 border border-cv-border-strong shadow-[0_16px_48px_var(--cv-shadow-ink)] max-h-[90vh] flex flex-col gap-4"
             (click)="$event.stopPropagation()">
          <div class="flex items-start justify-between gap-3 pb-3 border-b border-cv-border shrink-0">
            <div>
              <h3 class="font-headline uppercase text-2xl font-bold text-cv-ink tracking-[0.02em] leading-none">
                SHARE CREATOR DELIVERABLES
              </h3>
              <p class="text-xs text-cv-ink-muted mt-1">
                Share live-synced Creators or specific Reel deliverables directly with connected partners without sharing your full workspace.
              </p>
            </div>
            <button type="button" (click)="close.emit()" class="w-8 h-8 rounded-[4px] hover:bg-cv-hover-pill flex items-center justify-center text-cv-ink-muted hover:text-cv-ink cursor-pointer shrink-0">✕</button>
          </div>

          <!-- Inner Tabs -->
          <div class="flex items-center gap-1.5 p-1 rounded-[4px] bg-cv-well border border-cv-border shrink-0 text-xs">
            <button type="button" (click)="activeTab.set('new')"
                    class="flex-1 h-8 rounded-[3px] font-semibold cursor-pointer transition-colors"
                    [ngClass]="activeTab() === 'new' ? 'bg-cv-ink text-cv-ink-inverse' : 'text-cv-ink-muted hover:text-cv-ink'">
              Share New
            </button>
            <button type="button" (click)="activeTab.set('outgoing')"
                    class="flex-1 h-8 rounded-[3px] font-semibold cursor-pointer transition-colors"
                    [ngClass]="activeTab() === 'outgoing' ? 'bg-cv-ink text-cv-ink-inverse' : 'text-cv-ink-muted hover:text-cv-ink'">
              Shared by Me ({{ shares()?.outgoing?.length || 0 }})
            </button>
            <button type="button" (click)="activeTab.set('incoming')"
                    class="flex-1 h-8 rounded-[3px] font-semibold cursor-pointer transition-colors"
                    [ngClass]="activeTab() === 'incoming' ? 'bg-cv-ink text-cv-ink-inverse' : 'text-cv-ink-muted hover:text-cv-ink'">
              Shared With Me ({{ shares()?.incoming?.length || 0 }})
            </button>
          </div>

          <div class="overflow-y-auto pr-1 space-y-4 text-xs">
            @if (errorMsg()) {
              <div class="px-3.5 py-2.5 rounded-[4px] bg-cv-danger-bg border border-[#ff5c5c]/40 text-cv-danger-ink font-medium">
                {{ errorMsg() }}
              </div>
            }

            @if (activeTab() === 'new') {
              @if (connectedPartners().length === 0) {
                <div class="p-6 rounded-[4px] bg-cv-well border border-dashed border-cv-border text-center space-y-2">
                  <p class="font-semibold text-cv-ink">No connected partners yet</p>
                  <p class="text-cv-ink-muted">Connect with a partner {{ workspaceType() === 'AGENCY' ? 'Brand' : 'Agency' }} first via the Partners button to share live deliverables.</p>
                </div>
              } @else if (ownedCreators().length === 0) {
                <div class="p-6 rounded-[4px] bg-cv-well border border-dashed border-cv-border text-center text-cv-ink-muted">
                  Add at least one creator to your roster before sharing deliverables.
                </div>
              } @else {
                <form (ngSubmit)="submitShare()" class="space-y-3.5">
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label class="block font-medium text-cv-ink mb-1">
                        Connected {{ workspaceType() === 'AGENCY' ? 'Brand' : 'Agency' }}
                      </label>
                      <select [ngModel]="selectedPartnerId()" (ngModelChange)="selectedPartnerId.set($event)" name="partnerId" required
                              class="w-full h-9 px-2.5 rounded-[4px] bg-cv-well border border-cv-border-strong text-xs text-cv-ink outline-none focus:border-cv-accent focus:ring-2 focus:ring-cv-accent/20">
                        <option value="">Select partner...</option>
                        @for (p of connectedPartners(); track p.id) {
                          @if (p.partnerId) {
                            <option [value]="p.partnerId">{{ p.partnerName }} ({{ p.partnerCode || p.partnerEmail }})</option>
                          }
                        }
                      </select>
                    </div>
                    <div>
                      <label class="block font-medium text-cv-ink mb-1">Creator to share</label>
                      <select [ngModel]="selectedCreatorId()" (ngModelChange)="onCreatorChange($event)" name="creatorId" required
                              class="w-full h-9 px-2.5 rounded-[4px] bg-cv-well border border-cv-border-strong text-xs text-cv-ink outline-none focus:border-cv-accent focus:ring-2 focus:ring-cv-accent/20">
                        <option value="">Select creator...</option>
                        @for (c of ownedCreators(); track c.id) {
                          <option [value]="c.id">{{ c.name }} ({{ c.handle }})</option>
                        }
                      </select>
                    </div>
                  </div>

                  <!-- Scope Toggle -->
                  <div class="grid grid-cols-2 gap-2">
                    <button type="button" (click)="shareScope.set('CREATOR')"
                            class="p-2.5 rounded-[4px] border text-left cursor-pointer transition-colors"
                            [ngClass]="shareScope() === 'CREATOR' ? 'bg-cv-accent/10 border-cv-accent text-cv-ink' : 'bg-cv-well border-cv-border text-cv-ink-muted'">
                      <div class="font-semibold">All Live Reels of Creator</div>
                      <div class="text-[11px] opacity-80">New Reels synced for this creator appear live</div>
                    </button>
                    <button type="button" (click)="shareScope.set('DELIVERABLE')"
                            class="p-2.5 rounded-[4px] border text-left cursor-pointer transition-colors"
                            [ngClass]="shareScope() === 'DELIVERABLE' ? 'bg-cv-accent/10 border-cv-accent text-cv-ink' : 'bg-cv-well border-cv-border text-cv-ink-muted'">
                      <div class="font-semibold">Pick Specific Reels</div>
                      <div class="text-[11px] opacity-80">Choose individual deliverables only</div>
                    </button>
                  </div>

                  @if (shareScope() === 'DELIVERABLE' && selectedCreatorId()) {
                    <div class="p-3 rounded-[4px] bg-cv-well border border-cv-border space-y-2 max-h-40 overflow-y-auto">
                      @if (creatorDeliverables().length === 0) {
                        <div class="text-cv-ink-muted text-center py-2">No tracked Reels for this creator yet.</div>
                      } @else {
                        @for (r of creatorDeliverables(); track r.id) {
                          <label class="flex items-center justify-between gap-2 p-1.5 rounded hover:bg-cv-hover-subtle cursor-pointer">
                            <span class="flex items-center gap-2 min-w-0">
                              <input type="checkbox" [checked]="selectedDeliverableIds().has(r.id)"
                                     (change)="toggleDeliverable(r.id)"
                                     class="h-4 w-4 accent-cv-accent cursor-pointer"/>
                              <span class="truncate text-cv-ink font-medium">{{ r.title }}</span>
                            </span>
                            <span class="text-[11px] text-cv-ink-muted tabular-nums shrink-0">{{ r.viewsCount | number }} views</span>
                          </label>
                        }
                      }
                    </div>
                  }

                  <!-- Spend Privacy Controls -->
                  <div class="p-3 rounded-[4px] bg-cv-well border border-cv-border space-y-2.5">
                    <label class="flex items-start gap-2.5 cursor-pointer select-none">
                      <input type="checkbox" [ngModel]="includeSpend()" (ngModelChange)="includeSpend.set(!!$event)" name="includeSpend"
                             class="mt-0.5 h-4 w-4 accent-cv-accent cursor-pointer"/>
                      <span>
                        <span class="font-semibold text-cv-ink block">Show creator cost / spend to partner</span>
                        <span class="text-[11px] text-cv-ink-muted">Leave unchecked to keep your internal creator payouts completely private.</span>
                      </span>
                    </label>
                    @if (includeSpend()) {
                      <div>
                        <label class="block text-[11px] font-medium text-cv-ink-muted mb-1">Optional custom quoted fee for partner (overrides internal cost)</label>
                        <input [ngModel]="quotedCost()" (ngModelChange)="quotedCost.set($event)" name="quotedCost"
                               type="number" min="0" placeholder="Leave blank to use creator's default rate"
                               class="w-full h-9 px-3 rounded-[4px] bg-cv-card border border-cv-border text-xs text-cv-ink tabular-nums outline-none focus:border-cv-accent focus:ring-2 focus:ring-cv-accent/20"/>
                      </div>
                    }
                  </div>

                  <div class="flex justify-end pt-2">
                    <button type="submit" [disabled]="busy() || !canSubmit()"
                            class="h-10 px-6 rounded-[4px] bg-cv-accent hover:bg-cv-accent-hover text-cv-on-accent font-headline text-base font-semibold cursor-pointer disabled:opacity-50 transition-colors">
                      {{ busy() ? 'SHARING...' : 'SHARE LIVE ↗' }}
                    </button>
                  </div>
                </form>
              }
            } @else if (activeTab() === 'outgoing') {
              @if ((shares()?.outgoing?.length || 0) === 0) {
                <div class="p-6 rounded-[4px] bg-cv-well border border-dashed border-cv-border text-center text-cv-ink-muted">
                  You haven't shared any creators or deliverables yet.
                </div>
              } @else {
                <div class="space-y-2">
                  @for (s of shares()!.outgoing; track s.id) {
                    <div class="p-3 rounded-[4px] bg-cv-well border border-cv-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div class="min-w-0">
                        <div class="flex items-center gap-2 flex-wrap">
                          <span class="px-1.5 py-0.5 rounded-[3px] text-[10px] font-bold uppercase bg-cv-success-bg text-cv-success-ink">
                            {{ s.shareScope === 'CREATOR' ? 'ALL REELS' : 'SINGLE REEL' }}
                          </span>
                          <span class="font-semibold text-cv-ink">{{ s.creatorHandle || s.creatorName }}</span>
                          <span class="text-cv-ink-muted">→ {{ s.targetName }}</span>
                        </div>
                        <p class="text-[11px] text-cv-ink-muted mt-0.5 truncate">
                          {{ s.deliverableTitle ? s.deliverableTitle + ' • ' : '' }}
                          Spend: {{ s.includeSpend ? (s.quotedCost ? ('Custom Quote ' + s.quotedCost) : 'Shared') : 'Hidden' }}
                        </p>
                      </div>
                      <button type="button" (click)="revoke.emit(s)" [disabled]="busy()"
                              class="h-7.5 px-3 rounded-[4px] bg-cv-danger-bg border border-[#ff5c5c]/40 text-cv-danger-ink text-[11px] font-semibold cursor-pointer shrink-0">
                        Revoke
                      </button>
                    </div>
                  }
                </div>
              }
            } @else {
              @if ((shares()?.incoming?.length || 0) === 0) {
                <div class="p-6 rounded-[4px] bg-cv-well border border-dashed border-cv-border text-center text-cv-ink-muted">
                  No deliverables have been shared with your workspace yet.
                </div>
              } @else {
                <div class="space-y-2">
                  @for (s of shares()!.incoming; track s.id) {
                    <div class="p-3 rounded-[4px] bg-cv-well border border-cv-border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div class="min-w-0">
                        <div class="flex items-center gap-2 flex-wrap">
                          <span class="px-1.5 py-0.5 rounded-[3px] text-[10px] font-bold uppercase bg-cv-accent/10 text-cv-accent">
                            SHARED BY {{ s.sourceOwnerName }}
                          </span>
                          <span class="font-semibold text-cv-ink">{{ s.creatorHandle || s.creatorName }}</span>
                        </div>
                        <p class="text-[11px] text-cv-ink-muted mt-0.5 truncate">
                          {{ s.deliverableTitle || 'All live deliverables' }} • Spend: {{ s.includeSpend ? 'Visible' : 'Private' }}
                        </p>
                      </div>
                      <div class="flex items-center gap-2 shrink-0">
                        <select [ngModel]="s.targetCampaignId || ''"
                                (ngModelChange)="tagCampaign.emit({ shareId: s.id, targetCampaignId: $event || null })"
                                class="h-8 px-2 rounded-[4px] bg-cv-card border border-cv-border text-[11px] text-cv-ink outline-none focus:border-cv-accent">
                          <option value="">No local campaign tag</option>
                          @for (c of ownedCampaigns(); track c.id) {
                            <option [value]="c.id">Tag: {{ c.name }}</option>
                          }
                        </select>
                      </div>
                    </div>
                  }
                </div>
              }
            }
          </div>
        </div>
      </div>
    }
  `
})
export class ShareDeliverablesModalComponent {
  open = input<boolean>(false);
  workspaceType = input<'BRAND' | 'AGENCY'>('BRAND');
  connectedPartners = input<PartnerLinkRecord[]>([]);
  ownedCreators = input<Creator[]>([]);
  allDeliverables = input<ReelDeliverable[]>([]);
  ownedCampaigns = input<CampaignSummary[]>([]);
  shares = input<DeliverableSharesBundle | null>(null);
  busy = input<boolean>(false);
  errorMsg = input<string>('');

  close = output<void>();
  createShare = output<CreateDeliverableSharePayload>();
  revoke = output<DeliverableShareRecord>();
  tagCampaign = output<{ shareId: string; targetCampaignId: string | null }>();

  activeTab = signal<'new' | 'outgoing' | 'incoming'>('new');
  selectedPartnerId = signal('');
  selectedCreatorId = signal('');
  shareScope = signal<'CREATOR' | 'DELIVERABLE'>('CREATOR');
  selectedDeliverableIds = signal<Set<string>>(new Set());
  includeSpend = signal(false);
  quotedCost = signal('');

  creatorDeliverables = computed(() => {
    const cid = this.selectedCreatorId();
    if (!cid) return [];
    return this.allDeliverables().filter(r => r.creatorId === cid);
  });

  canSubmit = computed(() => {
    if (!this.selectedPartnerId() || !this.selectedCreatorId()) return false;
    if (this.shareScope() === 'DELIVERABLE') {
      return this.selectedDeliverableIds().size > 0;
    }
    return true;
  });

  onCreatorChange(cid: string) {
    this.selectedCreatorId.set(cid);
    this.selectedDeliverableIds.set(new Set());
  }

  toggleDeliverable(id: string) {
    this.selectedDeliverableIds.update(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  submitShare() {
    if (!this.canSubmit() || this.busy()) return;
    const rawQ = String(this.quotedCost() || '').trim();
    const quoted = rawQ && Number(rawQ) > 0 ? Number(rawQ) : null;
    this.createShare.emit({
      targetId: this.selectedPartnerId(),
      shareScope: this.shareScope(),
      creatorId: this.selectedCreatorId(),
      deliverableIds: Array.from(this.selectedDeliverableIds()),
      includeSpend: this.includeSpend(),
      quotedCost: quoted
    });
    this.selectedDeliverableIds.set(new Set());
    this.quotedCost.set('');
  }
}
