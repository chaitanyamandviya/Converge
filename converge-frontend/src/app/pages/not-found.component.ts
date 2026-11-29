import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AppHeaderComponent } from '../components/app-header.component';
import { AppFooterComponent } from '../components/app-footer.component';
import { ThemeToggleComponent } from '../components/theme-toggle.component';
import { SeoService } from '../services/seo.service';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [CommonModule, RouterLink, AppHeaderComponent, AppFooterComponent, ThemeToggleComponent],
  template: `
    <div class="bg-cv-canvas text-cv-ink font-body min-h-screen flex flex-col">
      <app-header [elevated]="true">
        <div header-right class="flex items-center gap-3">
          <app-theme-toggle />
          <a routerLink="/" class="text-sm text-cv-ink-muted hover:text-cv-ink transition-colors">← Back to home</a>
        </div>
      </app-header>

      <main class="flex-1 flex items-center justify-center px-4 py-12">
        <div class="w-full max-w-lg bg-cv-card rounded-[8px] border border-cv-border-strong shadow-[6px_6px_0px_#f54e26] p-7 sm:p-9 text-center space-y-4">
          <span class="inline-block px-3 py-1 rounded-[4px] bg-[#5738af] text-[#fff6e8] font-headline uppercase text-sm font-bold tracking-wider">
            ERROR 404
          </span>
          <h1 class="font-headline uppercase text-4xl sm:text-5xl font-bold text-cv-ink leading-none">
            PAGE NOT <span class="text-[#f54e26]">FOUND</span>
          </h1>
          <p class="text-sm text-cv-ink-muted leading-relaxed">
            The page you requested does not exist or may have moved. Head back to the Converge homepage or sign in to your brand or agency workspace.
          </p>
          <div class="pt-2 flex flex-wrap items-center justify-center gap-3">
            <a routerLink="/"
               class="h-10 px-6 rounded-[4px] bg-[#f54e26] hover:bg-[#ff643e] text-[#111111] border-2 border-[#111111] shadow-[3px_3px_0px_var(--cv-shadow-ink)] font-headline uppercase tracking-[0.03em] text-lg font-bold inline-flex items-center">
              GO TO HOME ↗
            </a>
            <a routerLink="/auth"
               class="h-10 px-5 rounded-[4px] bg-cv-control hover:bg-cv-control-hover border border-cv-border-strong text-xs font-semibold text-cv-ink inline-flex items-center">
              Sign In / Create Account
            </a>
          </div>
          <nav aria-label="Helpful links" class="pt-4 border-t border-cv-border-soft flex items-center justify-center gap-5 text-xs text-cv-ink-muted">
            <a routerLink="/privacy" class="hover:text-cv-ink underline">Privacy Policy</a>
            <a routerLink="/terms" class="hover:text-cv-ink underline">Terms of Service</a>
          </nav>
        </div>
      </main>

      <app-footer [showHomeLink]="true"></app-footer>
    </div>
  `
})
export class NotFoundComponent implements OnInit {
  private readonly seo = inject(SeoService);

  ngOnInit(): void {
    this.seo.update({
      title: 'Page Not Found (404) — Converge',
      description: 'The requested page could not be found on Converge.',
      path: '/404',
      robots: 'noindex, nofollow'
    });
  }
}
