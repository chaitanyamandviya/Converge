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
          <a routerLink="/" class="text-sm text-cv-ink-muted hover:text-cv-ink transition-colors">Back to home</a>
        </div>
      </app-header>

      <main class="flex-1 flex items-center justify-center px-5 py-16 sm:px-8">
        <section class="w-full max-w-[680px] py-8 sm:py-12" aria-labelledby="not-found-title">
          <p class="text-[12px] font-semibold tracking-[0.12em] text-cv-accent">PAGE NOT FOUND <span class="mx-2 text-cv-ink-subtle">/</span> 404</p>
          <h1 id="not-found-title" class="mt-5 text-[38px] font-semibold leading-[1.12] tracking-[-0.035em] sm:text-[48px]">This page is not here.</h1>
          <p class="mt-4 max-w-[520px] text-[15px] leading-7 text-cv-ink-muted">
            The address may be out of date, or the page may have moved. Return to Converge or sign in to continue to your workspace.
          </p>
          <div class="mt-7 flex flex-wrap items-center gap-3">
            <a routerLink="/" class="inline-flex h-10 items-center rounded-[6px] bg-cv-accent px-4 text-[13px] font-semibold text-cv-on-accent transition-colors hover:bg-cv-accent-hover">Back to Converge</a>
            <a routerLink="/auth" class="inline-flex h-10 items-center rounded-[6px] border border-cv-border-strong bg-cv-control px-4 text-[13px] font-medium text-cv-ink transition-colors hover:bg-cv-control-hover">Sign in</a>
          </div>
          <nav aria-label="Helpful links" class="mt-10 flex items-center gap-5 border-t border-cv-border-soft pt-5 text-xs text-cv-ink-muted">
            <a routerLink="/privacy" class="hover:text-cv-ink underline">Privacy Policy</a>
            <a routerLink="/terms" class="hover:text-cv-ink underline">Terms of Service</a>
          </nav>
        </section>
      </main>

      <app-footer [showHomeLink]="true"></app-footer>
    </div>
  `
})
export class NotFoundComponent implements OnInit {
  private readonly seo = inject(SeoService);

  ngOnInit(): void {
    this.seo.update({
      title: 'Page Not Found (404) | Converge',
      description: 'The requested page could not be found on Converge.',
      path: '/404',
      robots: 'noindex, nofollow'
    });
  }
}
