import { Component, computed, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  Campaign,
  CampaignShareRecord,
  CampaignSummary,
  Creator,
  PartnerLinkRecord,
  ReelDeliverable
} from '../services/api.service';

export interface ShareCampaignPayload {
  campaignId: string;
  partnerId: string;
  includeSpend: boolean;
}

export interface ContributeCampaignPayload {
  campaignId: string;
  creatorId: string;
  deliverableIds: string[];
  expectedReels: number;
  includeSpend: boolean;
  quotedCost: number | null;
}

@Component({
  selector: 'app-share-campaign-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if (open() && campaign(); as camp) {
      <div class="fixed inset-0 z-50 bg-cv-backdrop backdrop-blur-xs flex items-center justify-center p-4 animate-pop-in" (click)="close.emit()">
        <div class="bg-cv-card rounded-[6px] max-w-xl w-full p-5 sm:p-6 border border-cv-border-strong shadow-[0_16px_48px_var(--cv-shadow-ink)] max-h-[90vh] flex flex-col gap-4"
             (click)="$event.stopPropagation()">
          <div class="flex items-start justify-between gap-3 pb-3 border-b border-cv-border shrink-0">
            <div>
              <h3 class="font-headline uppercase text-2xl font-bold text-cv-ink tracking-[0.02em] leading-none">
                {{ mode() === 'contribute' ? 'CONTRIBUTE TO SHARED CAMPAIGN' : 'SHARE CAMPAIGN WITH PARTNER' }}
              </h3>
              <p class="text-xs text-cv-ink-muted mt-1">{{ camp.name }}</p>
            </div>
            <button type="button" (click)="close.emit()" class="w-8 h-8 rounded-[4px] hover:bg-cv-hover-pill flex items-center justify-center text-cv-ink-muted hover:text-cv-ink cursor-pointer shrink-0">✕</button>
          </div>

          <div class="overflow-y-auto pr-1 space-y-4 text-xs">
            @if (errorMsg()) {
              <div class="px-3.5 py-2.5 rounded-[4px] bg-cv-danger-bg border border-[#ff5c5c]/40 text-cv-danger-ink font-medium">
                {{ errorMsg() }}
              </div>
            }

            @if (mode() === 'share') {
              @if (connectedPartners().length === 0) {
                <div class="p-5 rounded-[4px] bg-cv-well border border-dashed border-cv-border text-center text-cv-ink-muted">
                  Connect with a partner {{ workspaceType() === 'AGENCY' ? 'Brand' : 'Agency' }} first to share campaigns.
                </div>
              } @else {
                <form (ngSubmit)="submitShare(camp.id)" class="p-4 rounded-[4px] bg-cv-well border border-cv-border space-y-3">
                  <div>
                    <label class="block font-medium text-cv-ink mb-1">
                      Select connected {{ workspaceType() === 'AGENCY' ? 'Brand' : 'Agency' }}
                    </label>
                    <select [ngModel]="partnerId()" (ngModelChange)="partnerId.set($event)" name="partnerId" required
                            class="w-full h-9 px-2.5 rounded-[4px] bg-cv-card border border-cv-border-strong text-xs text-cv-ink outline-none focus:border-cv-accent">
                      <option value="">Choose partner...</option>
                      @for (p of connectedPartners(); track p.id) {
                        @if (p.partnerId) {
                          <option [value]="p.partnerId">{{ p.partnerName }} ({{ p.partnerCode || p.partnerEmail }})</option>
                        }
                      }
                    </select>
                  </div>
                  <p class="text-[11px] text-cv-ink-muted">
                    @if (workspaceType() === 'BRAND') {
                      Partner agency can view this campaign brief/hashtags and contribute their own creators &amp; Reels (your direct creators and other agencies stay strictly hidden).
                    } @else {
                      Partner brand receives live read-only visibility into this campaign's creators, Reels, and performance.
                    }
                  </p>
                  <label class="flex items-center gap-2 cursor-pointer select-none">
                    <input type="checkbox" [ngModel]="includeSpend()" (ngModelChange)="includeSpend.set(!!$event)" name="includeSpend"
                           class="h-4 w-4 accent-cv-accent cursor-pointer"/>
                    <span class="text-cv-ink font-medium">Include campaign budget / spend figures</span>
                  </label>
                  <div class="flex justify-end">
                    <button type="submit" [disabled]="busy() || !partnerId()"
                            class="h-9 px-5 rounded-[4px] bg-cv-accent hover:bg-cv-accent-hover text-[#fff6e8] font-headline uppercase tracking-[0.03em] text-base font-bold cursor-pointer disabled:opacity-50">
                      {{ busy() ? 'SHARING...' : 'SHARE CAMPAIGN ↗' }}
                    </button>
                  </div>
                </form>
              }

              @if (existingShares().length > 0) {
                <div class="space-y-2">
                  <div class="font-headline uppercase text-sm font-bold text-cv-ink">CURRENTLY SHARED WITH</div>
                  @for (s of existingShares(); track s.id) {
                    <div class="p-3 rounded-[4px] bg-cv-well border border-cv-border flex items-center justify-between gap-2">
                      <div>
                        <span class="font-semibold text-cv-ink">{{ s.partnerName }}</span>
                        <span class="block text-[11px] text-cv-ink-muted">
                          {{ s.canContribute ? 'Can contribute agency creators & Reels' : 'Live view only' }} • Spend {{ s.includeSpend ? 'Visible' : 'Hidden' }}
                        </span>
                      </div>
                      <button type="button" (click)="revokeShare.emit({ campaignId: camp.id, shareId: s.id })" [disabled]="busy()"
                              class="h-7.5 px-3 rounded-[4px] bg-cv-danger-bg border border-[#ff5c5c]/40 text-cv-danger-ink text-[11px] font-semibold cursor-pointer">
                        Revoke
                      </button>
                    </div>
                  }
                </div>
              }
            } @else {
              <!-- Agency Contribute Mode -->
              <form (ngSubmit)="submitContribute(camp.id)" class="space-y-3.5">
                <div>
                  <label class="block font-medium text-cv-ink mb-1">Select creator from your agency roster</label>
                  <select [ngModel]="creatorId()" (ngModelChange)="onCreatorChange($event)" name="creatorId" required
                          class="w-full h-9 px-2.5 rounded-[4px] bg-cv-well border border-cv-border-strong text-xs text-cv-ink outline-none focus:border-cv-accent">
                    <option value="">Select agency creator...</option>
                    @for (c of ownedCreators(); track c.id) {
                      <option [value]="c.id">{{ c.name }} ({{ c.handle }})</option>
                    }
                  </select>
                </div>

                @if (creatorId() && creatorDeliverables().length > 0) {
                  <div class="p-3 rounded-[4px] bg-cv-well border border-cv-border space-y-1.5 max-h-36 overflow-y-auto">
                    <div class="text-[11px] font-medium text-cv-ink-muted mb-1">Select specific Reels (leave unchecked to share all live Reels for this creator)</div>
                    @for (r of creatorDeliverables(); track r.id) {
                      <label class="flex items-center justify-between gap-2 p-1 rounded hover:bg-cv-hover-subtle cursor-pointer">
                        <span class="flex items-center gap-2 min-w-0">
                          <input type="checkbox" [checked]="selectedDeliverableIds().has(r.id)" (change)="toggleDeliverable(r.id)"
                                 class="h-4 w-4 accent-cv-accent cursor-pointer"/>
                          <span class="truncate text-cv-ink">{{ r.title }}</span>
                        </span>
                        <span class="text-[11px] text-cv-ink-muted tabular-nums">{{ r.viewsCount | number }} views</span>
                      </label>
                    }
                  </div>
                }

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="block font-medium text-cv-ink mb-1">Expected Reels</label>
                    <input [ngModel]="expectedReels()" (ngModelChange)="expectedReels.set($event)" name="expectedReels"
                           type="number" min="1" class="w-full h-9 px-3 rounded-[4px] bg-cv-well border border-cv-border text-xs text-cv-ink"/>
                  </div>
                  <div>
                    <label class="block font-medium text-cv-ink mb-1">Brand-facing quote (optional)</label>
                    <input [ngModel]="quotedCost()" (ngModelChange)="quotedCost.set($event)" name="quotedCost"
                           type="number" min="0" placeholder="Custom fee if sharing spend"
                           class="w-full h-9 px-3 rounded-[4px] bg-cv-well border border-cv-border text-xs text-cv-ink"/>
                  </div>
                </div>

                <label class="flex items-center gap-2 cursor-pointer select-none">
                  <input type="checkbox" [ngModel]="includeSpend()" (ngModelChange)="includeSpend.set(!!$event)" name="contribIncludeSpend"
                         class="h-4 w-4 accent-cv-accent cursor-pointer"/>
                  <span class="text-cv-ink font-medium">Share cost / quoted fee with the Brand</span>
                </label>

                <div class="flex justify-end pt-2">
                  <button type="submit" [disabled]="busy() || !creatorId()"
                          class="h-10 px-6 rounded-[4px] bg-cv-accent hover:bg-cv-accent-hover text-[#fff6e8] font-headline uppercase tracking-[0.03em] text-base font-bold cursor-pointer disabled:opacity-50">
                    {{ busy() ? 'SUBMITTING...' : 'CONTRIBUTE TO CAMPAIGN ↗' }}
                  </button>
                </div>
              </form>
            }
          </div>
        </div>
      </div>
    }
  `
})
export class ShareCampaignModalComponent {
  open = input<boolean>(false);
  mode = input<'share' | 'contribute'>('share');
  workspaceType = input<'BRAND' | 'AGENCY'>('BRAND');
  campaign = input<Campaign | CampaignSummary | null>(null);
  connectedPartners = input<PartnerLinkRecord[]>([]);
  existingShares = input<CampaignShareRecord[]>([]);
  ownedCreators = input<Creator[]>([]);
  allDeliverables = input<ReelDeliverable[]>([]);
  busy = input<boolean>(false);
  errorMsg = input<string>('');

  close = output<void>();
  shareCampaign = output<ShareCampaignPayload>();
  revokeShare = output<{ campaignId: string; shareId: string }>();
  contribute = output<ContributeCampaignPayload>();

  partnerId = signal('');
  includeSpend = signal(false);
  creatorId = signal('');
  selectedDeliverableIds = signal<Set<string>>(new Set());
  expectedReels = signal('1');
  quotedCost = signal('');

  creatorDeliverables = computed(() => {
    const cid = this.creatorId();
    if (!cid) return [];
    return this.allDeliverables().filter(r => r.creatorId === cid);
  });

  onCreatorChange(cid: string) {
    this.creatorId.set(cid);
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

  submitShare(campaignId: string) {
    if (!this.partnerId() || this.busy()) return;
    this.shareCampaign.emit({
      campaignId,
      partnerId: this.partnerId(),
      includeSpend: this.includeSpend()
    });
    this.partnerId.set('');
  }

  submitContribute(campaignId: string) {
    if (!this.creatorId() || this.busy()) return;
    const rawQ = String(this.quotedCost() || '').trim();
    const quoted = rawQ && Number(rawQ) > 0 ? Number(rawQ) : null;
    this.contribute.emit({
      campaignId,
      creatorId: this.creatorId(),
      deliverableIds: Array.from(this.selectedDeliverableIds()),
      expectedReels: Math.max(1, Number(this.expectedReels()) || 1),
      includeSpend: this.includeSpend(),
      quotedCost: quoted
    });
    this.creatorId.set('');
    this.selectedDeliverableIds.set(new Set());
    this.quotedCost.set('');
  }
}
