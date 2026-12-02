import { CommonModule } from '@angular/common';
import { Component, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ConvergeMarkComponent } from '../components/converge-mark.component';
import { AuthService } from '../services/auth.service';
import { enqueueSharedReels, extractInstagramShareItems } from '../utils/reel-share-queue';

@Component({
  selector: 'app-share-target',
  standalone: true,
  imports: [CommonModule, RouterLink, ConvergeMarkComponent],
  styles: [`
    :host { display: block; min-height: 100vh; font-family: "DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    .share-card { background: var(--cv-card); border-color: var(--cv-border-soft); box-shadow: 0 12px 36px var(--cv-shadow-ink); }
  `],
  template: `
    <div class="min-h-screen bg-cv-canvas text-cv-ink flex flex-col">
      <header class="h-14 px-5 sm:px-8 border-b border-cv-border-soft flex items-center">
        <a routerLink="/" class="inline-flex items-center gap-2.5 text-cv-ink no-underline">
          <app-converge-mark [size]="21" />
          <span class="text-[14px] font-semibold tracking-[-0.02em]">Converge</span>
        </a>
      </header>
      <main class="flex-1 px-4 py-12 sm:py-20 flex justify-center items-start">
        <section class="share-card w-full max-w-[480px] border rounded-[10px] p-6 sm:p-8 space-y-6">
          <div class="space-y-2">
            <p class="text-[11px] font-semibold uppercase tracking-[0.12em] text-cv-ink-subtle">Instagram share inbox</p>
            <h1 class="text-[22px] font-semibold tracking-[-0.025em]">{{ captured() ? 'Reel saved to Converge' : 'Share a Reel to Converge' }}</h1>
            @if (captured()) {
              <p class="text-[13px] text-cv-ink-muted leading-relaxed">
                {{ addedCount() ? addedCount() + ' new Reel' + (addedCount() === 1 ? '' : 's') + ' added' : 'That Reel is already in your inbox' }}.
                {{ totalCount() }} waiting for review.
              </p>
            } @else {
              <p class="text-[13px] text-cv-ink-muted leading-relaxed">Choose Converge in Instagram’s share menu to collect Reels here. Share several, then review and import them together.</p>
            }
          </div>

          @if (errorMessage()) {
            <div class="rounded-[7px] border border-cv-danger-ink/25 bg-cv-danger-bg px-3.5 py-3 text-[12.5px] text-cv-danger-ink" role="alert">{{ errorMessage() }}</div>
          }
          @if (captured()) {
            <div class="rounded-[7px] bg-cv-control px-3.5 py-3 text-[12px] text-cv-ink-muted leading-relaxed">
              Links are saved on this device until you import or clear them. Instagram may share only a Reel code; you can save it now and identify the creator later. A public @handle is needed before Instagram metrics can be fetched.
            </div>
            @if (handoffStatus() === 'checking') {
              <p class="text-[12px] text-cv-ink-muted" role="status">Looking for your signed-in Converge workspace…</p>
            } @else if (handoffStatus() === 'opened') {
              <p class="text-[12px] text-cv-ink-muted" role="status">Your signed-in Converge workspace has the shared links. Switch back to it to review them.</p>
            } @else if (handoffStatus() === 'available') {
              <p class="text-[12px] text-cv-ink-muted" role="status">Converge appears to be open on this device. Return to that tab, or retry the handoff.</p>
            } @else if (!authenticated()) {
              <p class="text-[12px] text-cv-ink-muted" role="status">No signed-in Converge workspace responded. Sign in here only if you don’t already have a workspace open.</p>
            }
          }
          <div class="flex flex-wrap items-center gap-2.5">
            @if (captured()) {
              <button type="button" (click)="openInbox()" [disabled]="handoffStatus() === 'checking'" class="h-9 px-4 rounded-[7px] bg-cv-accent hover:bg-cv-accent-hover text-cv-on-accent text-[13px] font-medium cursor-pointer disabled:opacity-55">
                {{ authenticated() ? 'Review shared Reels' : handoffStatus() === 'opened' ? 'Shared links sent' : handoffStatus() === 'available' ? 'Retry signed-in workspace' : 'Find my workspace' }}
              </button>
              @if (!authenticated() && handoffStatus() === 'available') {
                <button type="button" (click)="signInHere()" class="h-9 px-3.5 text-[12px] text-cv-ink-muted hover:text-cv-ink cursor-pointer">Sign in here instead</button>
              }
            }
            <a routerLink="/" class="h-9 px-3.5 rounded-[7px] border border-cv-border-strong text-cv-ink-muted hover:text-cv-ink hover:bg-cv-control inline-flex items-center text-[13px] no-underline">
              Back to Converge
            </a>
          </div>
        </section>
      </main>
    </div>
  `
})
export class ShareTargetComponent implements OnInit {
  readonly captured = signal(false);
  readonly addedCount = signal(0);
  readonly totalCount = signal(0);
  readonly errorMessage = signal('');
  readonly authenticated = signal(false);
  readonly handoffStatus = signal<'idle' | 'checking' | 'opened' | 'available' | 'none'>('idle');

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly auth: AuthService
  ) {}

  ngOnInit(): void {
    this.authenticated.set(this.auth.isAuthenticated());
    const params = this.route.snapshot.queryParamMap;
    const sharedValues = ['url', 'text', 'title'].map(key => params.get(key) || '').filter(Boolean);
    if (sharedValues.length) {
      const reels = extractInstagramShareItems(sharedValues);
      if (!reels.length) {
        this.errorMessage.set('Converge could not find a public Instagram Reel link in the shared content.');
      } else {
        const result = enqueueSharedReels(reels);
        this.addedCount.set(result.added);
        this.totalCount.set(result.total);
        this.captured.set(true);
        if (!this.authenticated()) void this.requestHandoff();
      }
      this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
    }
  }

  openInbox(): void {
    if (this.authenticated()) {
      this.router.navigate(['/workspace'], { queryParams: { view: 'bulk-reels' } });
      return;
    }
    if (this.handoffStatus() === 'opened') return;
    void this.requestHandoff(true);
  }

  signInHere(): void {
    this.router.navigate(['/auth'], {
      queryParams: { mode: 'signin', returnUrl: '/workspace?view=bulk-reels' }
    });
  }

  private async requestHandoff(allowSignIn = false): Promise<void> {
    this.handoffStatus.set('checking');
    const result = await this.auth.requestShareInboxHandoff();
    this.handoffStatus.set(result);
    if (result === 'none' && allowSignIn) {
      this.signInHere();
    }
  }
}
