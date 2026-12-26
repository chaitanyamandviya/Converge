import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AccountPersona, AuthService } from '../services/auth.service';
import { SeoService } from '../services/seo.service';
import { AppHeaderComponent } from '../components/app-header.component';
import { AppFooterComponent } from '../components/app-footer.component';
import { ThemeToggleComponent } from '../components/theme-toggle.component';

@Component({
  selector: 'app-onboarding',
  standalone: true,
  imports: [CommonModule, FormsModule, AppHeaderComponent, AppFooterComponent, ThemeToggleComponent],
  template: `
    <div class="min-h-screen flex flex-col bg-cv-canvas font-body text-cv-ink">
      <app-header [elevated]="true">
        <div header-right class="flex items-center gap-4">
          <app-theme-toggle />
          <span class="text-sm text-cv-ink-muted">{{ auth.currentUser()?.name }}</span>
        </div>
      </app-header>

      <main class="flex-1 w-full flex items-center justify-center px-4 py-12 sm:px-6">
        <section class="w-full max-w-[560px] rounded-[8px] border border-cv-border bg-cv-card p-6 shadow-[0_8px_28px_var(--cv-shadow-ink)] sm:p-8" aria-labelledby="onboarding-title">
          <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-cv-ink-muted">One last step</p>
          <h1 id="onboarding-title" class="mt-3 text-[28px] font-semibold tracking-[-0.025em] sm:text-[30px]">Set up your workspace.</h1>
          <p class="mt-3 max-w-lg text-sm leading-relaxed text-cv-ink-muted">Choose the manager access you need. We’ll use it to prepare the right workspace for your account.</p>

          <fieldset class="mt-7 grid gap-3 sm:grid-cols-2">
            <legend class="mb-2 text-xs font-medium text-cv-ink-muted">Choose manager access</legend>
            <label class="relative flex min-h-[108px] cursor-pointer items-start gap-3 rounded-[6px] border p-4 transition-colors focus-within:ring-2 focus-within:ring-cv-accent"
              [ngClass]="accountType() === 'BRAND' ? 'border-cv-accent bg-cv-accent/10' : 'border-cv-border bg-cv-well hover:border-cv-border-strong'">
              <input type="radio" name="manager-access" value="BRAND" [checked]="accountType() === 'BRAND'" (change)="accountType.set('BRAND')" class="mt-0.5 accent-cv-accent" />
              <span>
                <span class="block text-sm font-semibold">Brand manager</span>
                <span class="mt-1 block text-xs leading-relaxed text-cv-ink-muted">Manage campaigns and creator performance for your organization.</span>
              </span>
            </label>
            <label class="relative flex min-h-[108px] cursor-pointer items-start gap-3 rounded-[6px] border p-4 transition-colors focus-within:ring-2 focus-within:ring-cv-accent"
              [ngClass]="accountType() === 'AGENCY' ? 'border-cv-accent bg-cv-accent/10' : 'border-cv-border bg-cv-well hover:border-cv-border-strong'">
              <input type="radio" name="manager-access" value="AGENCY" [checked]="accountType() === 'AGENCY'" (change)="accountType.set('AGENCY')" class="mt-0.5 accent-cv-accent" />
              <span>
                <span class="block text-sm font-semibold">Agency manager</span>
                <span class="mt-1 block text-xs leading-relaxed text-cv-ink-muted">Coordinate creators, deliverables, and client reporting.</span>
              </span>
            </label>
          </fieldset>

          <form class="mt-6" (ngSubmit)="submit()" novalidate>
            <label for="workspace-name" class="mb-2 block text-xs font-semibold">Workspace name</label>
            <input id="workspace-name" name="workspaceName" [ngModel]="workspaceName()" (ngModelChange)="workspaceName.set($event)" autocomplete="organization"
              [placeholder]="accountType() === 'BRAND' ? 'Your organization name' : 'Your agency name'"
              class="h-10 w-full rounded-[6px] border border-cv-border bg-cv-well px-3 text-sm text-cv-ink outline-none transition focus:border-cv-accent" />
            @if (error()) {
              <p class="mt-2 text-sm text-cv-danger-ink" role="alert">{{ error() }}</p>
            }
            <button type="submit" [disabled]="loading()"
              class="ui-button-primary mt-5 h-10 w-full rounded-[6px] bg-cv-accent px-5 text-sm font-semibold text-cv-on-accent transition hover:bg-cv-accent-hover disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2">
              {{ loading() ? 'Setting up…' : 'Create workspace' }}
            </button>
          </form>
        </section>
      </main>

      <app-footer></app-footer>
    </div>
  `
})
export class OnboardingComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly seo = inject(SeoService);
  readonly accountType = signal<AccountPersona | null>(null);
  readonly workspaceName = signal('');
  readonly loading = signal(false);
  readonly error = signal('');

  constructor() {
    this.seo.update({
      title: 'Set Up Your Workspace | Converge',
      description: 'Choose your manager access and create your Converge workspace.',
      path: '/onboarding'
    });
  }

  submit(): void {
    this.error.set('');
    const type = this.accountType();
    const name = this.workspaceName().trim();
    if (!type) {
      this.error.set('Choose the manager access you need to continue.');
      return;
    }
    if (name.length < 2 || name.length > 120) {
      this.error.set('Enter a workspace name between 2 and 120 characters.');
      return;
    }

    this.loading.set(true);
    this.auth.completeOnboarding(type, name).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigateByUrl(this.auth.dashboardRoute(), { replaceUrl: true });
      },
      error: err => {
        this.loading.set(false);
        this.error.set(err?.error?.error || 'Workspace setup failed. Please try again.');
      }
    });
  }
}
