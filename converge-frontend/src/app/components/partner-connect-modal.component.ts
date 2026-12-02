import { Component, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PartnerLinkRecord, PartnerLinksBundle } from '../services/api.service';

export interface InvitePartnerPayload {
  partnerIdentifier: string;
  partnerName?: string;
  roleBadge?: string;
  scopeDescription?: string;
}

@Component({
  selector: 'app-partner-connect-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-50 bg-cv-backdrop backdrop-blur-xs flex items-center justify-center p-4 animate-pop-in" (click)="close.emit()">
        <div class="bg-cv-card rounded-[6px] max-w-2xl w-full p-5 sm:p-6 border border-cv-border-strong shadow-[6px_6px_0px_var(--cv-accent)] max-h-[90vh] flex flex-col gap-4"
             (click)="$event.stopPropagation()">
          <div class="flex items-start justify-between gap-3 pb-3 border-b border-cv-border shrink-0">
            <div>
              <div class="flex items-center gap-2 mb-1">
                <span class="px-2 py-0.5 rounded-[3px] text-[10px] font-bold uppercase tracking-wider"
                      [ngClass]="workspaceType() === 'AGENCY' ? 'bg-cv-accent text-[#fff6e8]' : 'bg-cv-accent text-[#fff6e8]'">
                  {{ workspaceType() === 'AGENCY' ? 'PARTNER BRANDS' : 'PARTNER AGENCIES' }}
                </span>
                @if (workspaceCode()) {
                  <button type="button" (click)="copyCode.emit(workspaceCode())"
                          class="px-2 py-0.5 rounded-[3px] bg-cv-well border border-cv-border text-[10px] font-mono text-cv-ink hover:border-cv-accent cursor-pointer"
                          title="Copy your workspace code to share with partners">
                    Your Code: {{ workspaceCode() }} ⧉
                  </button>
                }
              </div>
              <h3 class="font-headline uppercase text-2xl font-bold text-cv-ink tracking-[0.02em] leading-none">
                COLLABORATION CONNECTIONS
              </h3>
              <p class="text-xs text-cv-ink-muted mt-1">
                Connect with independent {{ workspaceType() === 'AGENCY' ? 'brands' : 'agencies' }} by email or workspace code to collaborate on campaigns or share live creator deliverables.
              </p>
            </div>
            <button type="button" (click)="close.emit()" class="w-8 h-8 rounded-[4px] hover:bg-cv-hover-pill flex items-center justify-center text-cv-ink-muted hover:text-cv-ink cursor-pointer shrink-0">✕</button>
          </div>

          <div class="overflow-y-auto pr-1 space-y-5 text-xs">
            @if (errorMsg()) {
              <div class="px-3.5 py-2.5 rounded-[4px] bg-cv-danger-bg border border-[#ff5c5c]/40 text-cv-danger-ink font-medium">
                {{ errorMsg() }}
              </div>
            }

            <!-- Invite Partner Form -->
            <form (ngSubmit)="submitInvite()" class="p-4 rounded-[5px] bg-cv-well border border-cv-border space-y-3">
              <div class="font-headline uppercase text-sm font-bold tracking-wider text-cv-ink">
                INVITE {{ workspaceType() === 'AGENCY' ? 'A BRAND' : 'AN AGENCY' }}
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label class="block text-[11px] font-medium text-cv-ink-muted mb-1">
                    {{ workspaceType() === 'AGENCY' ? 'Brand email or BRD-XXXXX code' : 'Agency email or AGY-XXXXX code' }}
                  </label>
                  <input [ngModel]="identifier()" (ngModelChange)="identifier.set($event)" name="partnerIdentifier" required
                         [placeholder]="workspaceType() === 'AGENCY' ? 'brand@company.com or BRD-12345' : 'ops@agency.com or AGY-12345'"
                         class="w-full h-9 px-3 rounded-[4px] bg-cv-card border border-cv-border-strong text-xs text-cv-ink outline-none focus:border-cv-accent"/>
                </div>
                <div>
                  <label class="block text-[11px] font-medium text-cv-ink-muted mb-1">Scope / note (optional)</label>
                  <input [ngModel]="scopeDescription()" (ngModelChange)="scopeDescription.set($event)" name="scopeDescription"
                         placeholder="e.g. Q4 Festive Reels & Creator Roster"
                         class="w-full h-9 px-3 rounded-[4px] bg-cv-card border border-cv-border text-xs text-cv-ink outline-none focus:border-cv-accent"/>
                </div>
              </div>
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] text-cv-ink-muted">If not on Converge yet, we'll email them an invite link.</span>
                <button type="submit" [disabled]="busy() || !identifier().trim()"
                        class="h-8.5 px-4 rounded-[4px] bg-cv-accent hover:bg-cv-accent-hover text-[#fff6e8] font-headline uppercase tracking-[0.04em] text-sm font-bold cursor-pointer disabled:opacity-50 transition-colors">
                  {{ busy() ? 'SENDING...' : 'SEND INVITE ↗' }}
                </button>
              </div>
            </form>

            <!-- Incoming Requests -->
            @if ((links()?.incomingRequests?.length || 0) > 0) {
              <div class="space-y-2">
                <div class="font-headline uppercase text-sm font-bold tracking-wider text-cv-accent">
                  INCOMING REQUESTS ({{ links()!.incomingRequests.length }})
                </div>
                @for (req of links()!.incomingRequests; track req.id) {
                  <div class="p-3 rounded-[4px] bg-cv-well border border-cv-accent/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div class="min-w-0">
                      <div class="flex items-center gap-2">
                        <span class="font-semibold text-cv-ink text-sm truncate">{{ req.partnerName }}</span>
                        @if (req.partnerCode) {
                          <span class="text-[10px] font-mono text-cv-ink-muted">{{ req.partnerCode }}</span>
                        }
                      </div>
                      <p class="text-[11px] text-cv-ink-muted truncate">{{ req.partnerEmail }} {{ req.scopeDescription ? '• ' + req.scopeDescription : '' }}</p>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                      <button type="button" (click)="accept.emit(req)" [disabled]="busy()"
                              class="h-8 px-3.5 rounded-[4px] bg-cv-accent hover:bg-cv-accent-hover text-cv-on-accent text-xs font-semibold cursor-pointer">
                        Accept
                      </button>
                      <button type="button" (click)="decline.emit(req)" [disabled]="busy()"
                              class="h-8 px-3 rounded-[4px] bg-cv-control hover:bg-cv-control-hover border border-cv-border text-cv-ink-muted text-xs font-medium cursor-pointer">
                        Decline
                      </button>
                    </div>
                  </div>
                }
              </div>
            }

            <!-- Connected Partners -->
            <div class="space-y-2">
              <div class="font-headline uppercase text-sm font-bold tracking-wider text-cv-ink">
                CONNECTED {{ workspaceType() === 'AGENCY' ? 'BRANDS' : 'AGENCIES' }} ({{ links()?.connected?.length || 0 }})
              </div>
              @if ((links()?.connected?.length || 0) === 0) {
                <div class="p-5 rounded-[4px] bg-cv-well border border-dashed border-cv-border text-center text-cv-ink-muted">
                  No connected partners yet. Both Brands and Agencies operate completely solo until you choose to connect.
                </div>
              } @else {
                @for (conn of links()!.connected; track conn.id) {
                  <div class="p-3 rounded-[4px] bg-cv-well border border-cv-border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div class="min-w-0">
                      <div class="flex items-center gap-2">
                        <span class="w-2 h-2 rounded-full bg-cv-green shrink-0"></span>
                        <span class="font-semibold text-cv-ink text-sm truncate">{{ conn.partnerName }}</span>
                        @if (conn.partnerCode) {
                          <span class="text-[10px] font-mono text-cv-ink-muted">{{ conn.partnerCode }}</span>
                        }
                      </div>
                      <p class="text-[11px] text-cv-ink-muted truncate mt-0.5">{{ conn.partnerEmail }} • {{ conn.roleBadge }}</p>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                      <button type="button" (click)="disconnect.emit(conn)" [disabled]="busy()"
                              class="h-8 px-3 rounded-[4px] bg-cv-danger-bg hover:bg-cv-danger-hover border border-[#ff5c5c]/40 text-cv-danger-ink text-xs font-semibold cursor-pointer">
                        Disconnect
                      </button>
                    </div>
                  </div>
                }
              }
            </div>

            <!-- Outgoing Pending Invites -->
            @if ((links()?.outgoingRequests?.length || 0) > 0) {
              <div class="space-y-2">
                <div class="font-headline uppercase text-sm font-bold tracking-wider text-cv-ink-muted">
                  PENDING SENT INVITES ({{ links()!.outgoingRequests.length }})
                </div>
                @for (out of links()!.outgoingRequests; track out.id) {
                  <div class="p-3 rounded-[4px] bg-cv-well border border-cv-border flex items-center justify-between gap-2.5">
                    <div class="min-w-0">
                      <span class="font-medium text-cv-ink truncate block">{{ out.partnerName || out.invitedEmail }}</span>
                      <span class="text-[11px] text-cv-ink-muted">{{ out.partnerEmail }} • Waiting for acceptance</span>
                    </div>
                    <button type="button" (click)="decline.emit(out)" [disabled]="busy()"
                            class="h-7.5 px-3 rounded-[4px] bg-cv-control hover:bg-cv-control-hover border border-cv-border text-cv-ink-muted text-[11px] font-medium cursor-pointer shrink-0">
                      Cancel
                    </button>
                  </div>
                }
              </div>
            }
          </div>
        </div>
      </div>
    }
  `
})
export class PartnerConnectModalComponent {
  open = input<boolean>(false);
  workspaceType = input<'BRAND' | 'AGENCY'>('BRAND');
  workspaceCode = input<string>('');
  links = input<PartnerLinksBundle | null>(null);
  busy = input<boolean>(false);
  errorMsg = input<string>('');

  close = output<void>();
  copyCode = output<string>();
  invite = output<InvitePartnerPayload>();
  accept = output<PartnerLinkRecord>();
  decline = output<PartnerLinkRecord>();
  disconnect = output<PartnerLinkRecord>();

  identifier = signal('');
  scopeDescription = signal('');

  submitInvite() {
    const id = this.identifier().trim();
    if (!id || this.busy()) return;
    this.invite.emit({
      partnerIdentifier: id,
      scopeDescription: this.scopeDescription().trim()
    });
    this.identifier.set('');
    this.scopeDescription.set('');
  }
}
