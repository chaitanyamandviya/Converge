import { Component, OnChanges, SimpleChanges, computed, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Campaign, CampaignSummary } from '../services/api.service';
import { resolveCurrencySymbol } from '../utils/campaign-analytics';

export interface CampaignFormPayload {
  name: string;
  externalClientName?: string;
  status: 'ACTIVE' | 'PLANNING' | 'COMPLETED' | 'DRAFT';
  budgetAmount: number | null;
  targetViewsGoal: number | null;
  startDate: string | null;
  endDate: string | null;
  briefNotes: string;
  requiredHashtags: string;
  requireDisclosure: boolean;
}

@Component({
  selector: 'app-campaign-form-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-50 bg-cv-backdrop backdrop-blur-xs flex items-center justify-center p-4 animate-pop-in" (click)="close.emit()">
        <div class="bg-cv-card rounded-[6px] max-w-xl w-full p-5 sm:p-6 border border-cv-border-strong shadow-[0_16px_48px_var(--cv-shadow-ink)] max-h-[90vh] flex flex-col gap-4"
             (click)="$event.stopPropagation()">
          <div class="flex items-start justify-between gap-3 pb-3 border-b border-cv-border shrink-0">
            <div>
              <h3 class="font-headline uppercase text-2xl font-bold text-cv-ink tracking-[0.02em] leading-none">
                {{ campaign() ? 'EDIT CAMPAIGN' : 'NEW CAMPAIGN' }}
              </h3>
              <p class="text-xs text-cv-ink-muted mt-1">
                {{ campaign() ? 'Update budget, target views, timeline, or brief details.' : 'Create a campaign workspace to group creators, budgets, and Reels.' }}
              </p>
            </div>
            <button type="button" (click)="close.emit()" class="w-8 h-8 rounded-[4px] hover:bg-cv-hover-pill flex items-center justify-center text-cv-ink-muted hover:text-cv-ink cursor-pointer shrink-0">✕</button>
          </div>

          <form (ngSubmit)="submitForm()" class="overflow-y-auto pr-1 space-y-4 text-xs">
            @if (localError() || errorMsg()) {
              <div class="px-3.5 py-2.5 rounded-[4px] bg-cv-danger-bg border border-[#ff5c5c]/40 text-cv-danger-ink font-medium">
                {{ localError() || errorMsg() }}
              </div>
            }

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="sm:col-span-2">
                <label class="block font-medium text-cv-ink mb-1">Campaign Name</label>
                <input [ngModel]="name()" (ngModelChange)="name.set($event); localError.set('')" name="campName"
                       placeholder="e.g. Diwali Hero Launch" required
                       class="w-full h-10 px-3 rounded-[4px] bg-cv-well border border-cv-border-strong text-sm text-cv-ink placeholder:text-cv-ink-subtle focus:border-cv-accent focus:outline-none"/>
              </div>
              <div>
                <label class="block font-medium text-cv-ink mb-1">Status</label>
                <select [ngModel]="status()" (ngModelChange)="status.set($event)" name="campStatus"
                        class="w-full h-10 px-2.5 rounded-[4px] bg-cv-well border border-cv-border-strong text-xs text-cv-ink focus:border-cv-accent focus:outline-none">
                  <option value="ACTIVE">Active</option>
                  <option value="PLANNING">Planning</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="DRAFT">Draft (Private)</option>
                </select>
              </div>
            </div>

            @if (workspaceType() === 'AGENCY') {
              <div>
                <label class="block font-medium text-cv-ink mb-1">Client / Brand Label <span class="text-cv-ink-subtle font-normal">(optional for standalone agency campaigns)</span></label>
                <input [ngModel]="externalClientName()" (ngModelChange)="externalClientName.set($event)" name="externalClientName"
                       placeholder="e.g. Unlinked External Client Name"
                       class="w-full h-10 px-3 rounded-[4px] bg-cv-well border border-cv-border text-sm text-cv-ink placeholder:text-cv-ink-subtle focus:border-cv-accent focus:outline-none"/>
              </div>
            }

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-medium text-cv-ink mb-1">Planned Budget ({{ currencySymbol() }})</label>
                <input [ngModel]="budgetAmount()" (ngModelChange)="budgetAmount.set($event)" name="campBudget"
                       type="number" min="0" step="500" placeholder="e.g. 250000"
                       class="w-full h-10 px-3 rounded-[4px] bg-cv-well border border-cv-border text-sm text-cv-ink placeholder:text-cv-ink-subtle tabular-nums focus:border-cv-accent focus:outline-none"/>
              </div>
              <div>
                <label class="block font-medium text-cv-ink mb-1">Views Milestone Goal</label>
                <input [ngModel]="targetViewsGoal()" (ngModelChange)="targetViewsGoal.set($event)" name="campGoal"
                       type="number" min="0" step="10000" placeholder="e.g. 1500000"
                       class="w-full h-10 px-3 rounded-[4px] bg-cv-well border border-cv-border text-sm text-cv-ink placeholder:text-cv-ink-subtle tabular-nums focus:border-cv-accent focus:outline-none"/>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-medium text-cv-ink mb-1">Start Date (optional)</label>
                <input [ngModel]="startDate()" (ngModelChange)="startDate.set($event); localError.set('')" name="campStart"
                       type="date"
                       class="w-full h-10 px-3 rounded-[4px] bg-cv-well border border-cv-border text-xs text-cv-ink focus:border-cv-accent focus:outline-none"/>
              </div>
              <div>
                <label class="block font-medium text-cv-ink mb-1">End Date (optional)</label>
                <input [ngModel]="endDate()" (ngModelChange)="endDate.set($event); localError.set('')" name="campEnd"
                       type="date"
                       class="w-full h-10 px-3 rounded-[4px] bg-cv-well border border-cv-border text-xs text-cv-ink focus:border-cv-accent focus:outline-none"/>
              </div>
            </div>

            <div>
              <label class="block font-medium text-cv-ink mb-1">Campaign Brief &amp; Deliverable Notes</label>
              <textarea [ngModel]="briefNotes()" (ngModelChange)="briefNotes.set($event)" name="campBrief" rows="3"
                        placeholder="Key product talking points, CTA tags, deliverable format (e.g. 1x 45s Reel + link in bio)..."
                        class="w-full p-3 rounded-[4px] bg-cv-well border border-cv-border text-xs text-cv-ink placeholder:text-cv-ink-subtle focus:border-cv-accent focus:outline-none leading-relaxed"></textarea>
            </div>

            <div class="p-3 rounded-[4px] bg-cv-well/70 border border-cv-border space-y-2.5">
              <div>
                <label class="block font-medium text-cv-ink mb-1">Required Campaign Hashtags <span class="text-cv-ink-subtle font-normal">(optional compliance check)</span></label>
                <input type="text" [ngModel]="requiredHashtags()" (ngModelChange)="requiredHashtags.set($event)" name="campReqTags"
                       placeholder="e.g. #SummerDrop, #BrandIndia"
                       class="w-full h-9 px-3 rounded-[4px] bg-cv-surface border border-cv-border text-xs text-cv-ink placeholder:text-cv-ink-subtle focus:border-cv-accent focus:outline-none">
                <p class="mt-1 text-[10px] text-cv-ink-subtle">Reels linked to this campaign will be verified automatically against these caption hashtags.</p>
              </div>
              <label class="flex items-start gap-2.5 cursor-pointer select-none pt-0.5">
                <input type="checkbox" [ngModel]="requireDisclosure()" (ngModelChange)="requireDisclosure.set(!!$event)" name="campReqDisc"
                       class="mt-0.5 h-4 w-4 accent-cv-accent rounded-[3px] cursor-pointer">
                <span class="text-[11px] text-cv-ink leading-snug">
                  <span class="font-medium">Require #ad / #paidpartnership disclosure (ASCI)</span>
                  <span class="block text-[10px] text-cv-ink-subtle">Flags campaign Reels missing <code class="text-cv-ink">#ad</code>, <code class="text-cv-ink">#paidpartnership</code>, <code class="text-cv-ink">#sponsored</code>, or <code class="text-cv-ink">#collab</code>.</span>
                </span>
              </label>
            </div>

            <div class="pt-3 border-t border-cv-border flex items-center justify-end gap-2.5">
              <button type="button" (click)="close.emit()" class="h-10 px-4 rounded-[4px] bg-cv-control hover:bg-cv-control-hover border border-cv-border-strong text-xs font-medium text-cv-ink-muted hover:text-cv-ink cursor-pointer transition-colors">
                Cancel
              </button>
              <button type="submit" [disabled]="busy()"
                      class="h-10 px-5 rounded-[4px] bg-cv-accent hover:bg-cv-accent-hover text-[#fff6e8] font-headline uppercase tracking-[0.03em] text-base font-bold cursor-pointer disabled:opacity-50 transition-colors">
                {{ busy() ? 'SAVING...' : (campaign() ? 'SAVE CAMPAIGN' : 'CREATE CAMPAIGN ↗') }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `
})
export class CampaignFormModalComponent implements OnChanges {
  open = input<boolean>(false);
  workspaceType = input<'BRAND' | 'AGENCY'>('BRAND');
  campaign = input<Campaign | CampaignSummary | null>(null);
  currency = input<string>('INR');
  busy = input<boolean>(false);
  errorMsg = input<string>('');

  close = output<void>();
  save = output<CampaignFormPayload>();

  name = signal('');
  externalClientName = signal('');
  status = signal<'ACTIVE' | 'PLANNING' | 'COMPLETED' | 'DRAFT'>('ACTIVE');
  budgetAmount = signal('');
  targetViewsGoal = signal('');
  startDate = signal('');
  endDate = signal('');
  briefNotes = signal('');
  requiredHashtags = signal('');
  requireDisclosure = signal(false);
  localError = signal('');

  currencySymbol = computed(() => resolveCurrencySymbol(this.currency()));

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['open'] || changes['campaign']) {
      if (this.open()) {
        const c = this.campaign();
        this.localError.set('');
        this.name.set(c?.name || '');
        this.externalClientName.set(c?.externalClientName || '');
        this.status.set((c?.status as any) || 'ACTIVE');
        this.budgetAmount.set(c?.budgetAmount && c.budgetAmount > 0 ? String(c.budgetAmount) : '');
        this.targetViewsGoal.set(c?.targetViewsGoal && c.targetViewsGoal > 0 ? String(c.targetViewsGoal) : '');
        this.startDate.set(c?.startDate || '');
        this.endDate.set(c?.endDate || '');
        this.briefNotes.set(c?.briefNotes || '');
        this.requiredHashtags.set(c?.requiredHashtags || '');
        this.requireDisclosure.set(!!c?.requireDisclosure);
      }
    }
  }

  submitForm(): void {
    if (this.busy()) return;
    const trimmedName = this.name().trim();
    if (trimmedName.length < 2) {
      this.localError.set('Campaign name must be at least 2 characters.');
      return;
    }
    const sd = this.startDate().trim() || null;
    const ed = this.endDate().trim() || null;
    if (sd && ed && ed < sd) {
      this.localError.set('End date cannot be earlier than start date.');
      return;
    }
    const rawBudget = String(this.budgetAmount() || '').trim();
    const budgetVal = rawBudget && Number(rawBudget) > 0 ? Number(rawBudget) : null;
    const rawGoal = String(this.targetViewsGoal() || '').trim();
    const goalVal = rawGoal && Number(rawGoal) > 0 ? Math.round(Number(rawGoal)) : null;

    this.save.emit({
      name: trimmedName,
      externalClientName: this.externalClientName().trim(),
      status: this.status(),
      budgetAmount: budgetVal,
      targetViewsGoal: goalVal,
      startDate: sd,
      endDate: ed,
      briefNotes: this.briefNotes().trim(),
      requiredHashtags: this.requiredHashtags().trim(),
      requireDisclosure: this.requireDisclosure()
    });
  }
}
