import { Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LucideX } from '@lucide/angular';
import { Agency } from '../services/api.service';

@Component({
  selector: 'app-agency-details-modal',
  standalone: true,
  imports: [CommonModule, LucideX],
  template: `
    @if (agency(); as ag) {
      <div class="fixed inset-0 z-50 bg-cv-backdrop backdrop-blur-xs flex items-center justify-center p-4 animate-pop-in" (click)="close.emit()">
        <div class="bg-cv-card rounded-[8px] max-w-lg w-full p-6 border border-cv-border shadow-[0_12px_32px_var(--cv-shadow-ink)] space-y-5" (click)="$event.stopPropagation()">
          <div class="flex items-start justify-between gap-3 pb-4 border-b border-cv-border-soft">
            <div class="flex items-center gap-3.5 min-w-0">
              <div class="w-11 h-11 rounded-[8px] bg-cv-surface text-cv-ink font-semibold text-base flex items-center justify-center shrink-0">
                {{ ag.monogram }}
              </div>
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <h3 class="text-[17px] font-semibold text-cv-ink tracking-[-0.02em] truncate leading-tight">{{ ag.name }}</h3>
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-medium"
                        [ngClass]="ag.status === 'DRAFT' ? 'bg-cv-gold/15 text-cv-gold' : 'bg-cv-success-bg text-cv-success-ink'">
                    {{ ag.status === 'DRAFT' ? 'Draft' : 'Connected' }}
                  </span>
                </div>
                <p class="text-[13px] text-cv-ink-muted mt-1">{{ ag.handle }} · {{ ag.roleBadge || 'Partner Agency' }}</p>
              </div>
            </div>
            <button type="button" (click)="close.emit()" aria-label="Close dialog" class="w-8 h-8 rounded-[6px] hover:bg-cv-hover-pill flex items-center justify-center text-cv-ink-muted hover:text-cv-ink cursor-pointer shrink-0">
              <svg lucideX [size]="16" [strokeWidth]="1.8"></svg>
            </button>
          </div>

          <div class="bg-cv-well rounded-[6px] border border-cv-border divide-y divide-cv-divide-soft">
            <div class="px-4 py-2.5 flex items-center justify-between">
              <span class="text-[13px] font-medium text-cv-ink-muted">Agency manager</span>
              @if (ag.connectedAt) {
                <span class="text-[11px] text-cv-ink-muted">Added {{ ag.connectedAt | date:'MMM d, y' }}</span>
              }
            </div>
            <div class="px-4 py-3 flex items-center justify-between gap-3 text-[13px]">
              <span class="text-cv-ink-muted">Manager name</span>
              <span class="font-medium text-cv-ink truncate">{{ ag.contactName || 'Not set' }}</span>
            </div>
            <div class="px-4 py-3 flex items-center justify-between gap-3 text-[13px]">
              <span class="text-cv-ink-muted">Manager email</span>
              @if (ag.contactEmail) {
                <a [href]="'mailto:' + ag.contactEmail" class="font-medium text-cv-ink hover:text-cv-accent truncate transition-colors">{{ ag.contactEmail }}</a>
              } @else {
                <span class="text-cv-ink-subtle">Not set</span>
              }
            </div>
            <div class="px-4 py-3 flex items-center justify-between gap-3 text-[13px]">
              <span class="text-cv-ink-muted">Contact number</span>
              @if (ag.contactNumber) {
                <a [href]="'tel:' + ag.contactNumber" class="font-medium text-cv-ink hover:text-cv-accent tabular-nums transition-colors">{{ ag.contactNumber }}</a>
              } @else {
                <span class="text-cv-ink-subtle">Not set</span>
              }
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3 tabular-nums">
            <div class="px-4 py-3 rounded-[6px] bg-cv-well border border-cv-border-soft">
              <span class="text-[11px] text-cv-ink-muted block">Linked creators</span>
              <span class="text-2xl font-semibold text-cv-ink leading-tight">{{ ag.creatorsCount }}</span>
            </div>
            <div class="px-4 py-3 rounded-[6px] bg-cv-well border border-cv-border-soft">
              <span class="text-[11px] text-cv-ink-muted block">Tracked posts</span>
              <span class="text-2xl font-semibold text-cv-green leading-tight">{{ ag.auditedReelsCount }}</span>
            </div>
          </div>

          @if (ag.scopeDescription) {
            <p class="text-[13px] text-cv-ink-muted leading-relaxed">{{ ag.scopeDescription }}</p>
          }

          <div class="pt-4 border-t border-cv-border-soft flex flex-wrap items-center justify-between gap-2.5">
            @if (canManage()) {
              <button type="button" (click)="remove.emit(ag)"
                      class="h-9 px-3.5 rounded-[6px] bg-cv-danger-bg hover:bg-cv-danger-hover border border-cv-danger-ink/30 text-cv-danger-ink text-[13px] font-medium cursor-pointer transition-colors">
                Remove agency
              </button>
            } @else {
              <span></span>
            }

            <div class="flex flex-wrap items-center gap-2">
              @if (showFilterCreators()) {
                <button type="button" (click)="filterCreators.emit(ag)"
                        class="h-9 px-3.5 rounded-[6px] bg-cv-control hover:bg-cv-control-hover border border-cv-border text-[13px] font-medium text-cv-ink cursor-pointer transition-colors">
                  View creators
                </button>
              }
              @if (canManage()) {
                @if (ag.status === 'DRAFT') {
                  <button type="button" (click)="activate.emit(ag)"
                          class="h-9 px-3.5 rounded-[6px] bg-cv-accent hover:bg-cv-accent-hover text-cv-on-accent text-[13px] font-semibold cursor-pointer transition-colors">
                    Activate
                  </button>
                }
                <button type="button" (click)="edit.emit(ag)"
                        class="h-9 px-4 rounded-[6px] bg-cv-control hover:bg-cv-control-hover border border-cv-border text-cv-ink text-[13px] font-medium cursor-pointer transition-colors">
                  Edit agency
                </button>
              } @else {
                <button type="button" (click)="close.emit()"
                        class="h-9 px-4 rounded-[6px] bg-cv-control hover:bg-cv-control-hover border border-cv-border text-cv-ink text-[13px] font-medium cursor-pointer transition-colors">
                  Close
                </button>
              }
            </div>
          </div>
        </div>
      </div>
    }
  `
})
export class AgencyDetailsModalComponent {
  agency = input<Agency | null>(null);
  showFilterCreators = input<boolean>(false);
  canManage = input<boolean>(true);

  close = output<void>();
  edit = output<Agency>();
  activate = output<Agency>();
  filterCreators = output<Agency>();
  remove = output<Agency>();
}
