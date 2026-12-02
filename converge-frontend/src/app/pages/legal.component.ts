import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { combineLatest } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { SeoService } from '../services/seo.service';
import { AppHeaderComponent } from '../components/app-header.component';
import { AppFooterComponent } from '../components/app-footer.component';
import { ThemeToggleComponent } from '../components/theme-toggle.component';
import { LucideArrowLeft, LucideCheck, LucideCopy, LucideExternalLink, LucidePrinter } from '@lucide/angular';

@Component({
  selector: 'app-legal',
  standalone: true,
  imports: [CommonModule, RouterLink, AppHeaderComponent, AppFooterComponent, ThemeToggleComponent, LucideArrowLeft, LucideCheck, LucideCopy, LucideExternalLink, LucidePrinter],
  template: `
    <div class="legal-page bg-cv-canvas font-body text-cv-ink min-h-screen flex flex-col overflow-x-clip selection:bg-cv-accent/25 selection:text-cv-ink">
      <app-header [elevated]="true">
        <div header-right class="flex items-center gap-2 shrink-0">
          <a routerLink="/" class="legal-home-link inline-flex items-center gap-2 h-9 text-cv-ink-muted text-xs font-medium transition-colors whitespace-nowrap group"><svg lucideArrowLeft [size]="15" [strokeWidth]="1.8" class="transition-transform duration-200 group-hover:-translate-x-0.5" aria-hidden="true"></svg><span>Back to home</span></a>
          <app-theme-toggle />
          @if (auth.isAuthenticated()) {
            <a [routerLink]="auth.currentUser()?.role === 'SYSTEM_ADMIN' ? '/admin' : '/workspace'" class="legal-header-cta inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[6px] text-xs font-semibold transition-colors whitespace-nowrap">{{ auth.currentUser()?.role === 'SYSTEM_ADMIN' ? 'Admin' : 'Workspace' }}<svg lucideExternalLink [size]="14" [strokeWidth]="1.8" aria-hidden="true"></svg></a>
          } @else {
            <a routerLink="/auth" [queryParams]="{mode: 'signin'}" class="inline-flex items-center justify-center h-9 px-3 text-xs font-medium text-cv-ink-muted hover:text-cv-ink transition-colors whitespace-nowrap">Sign in</a>
            <a routerLink="/auth" [queryParams]="{mode: 'signup'}" class="legal-header-cta inline-flex items-center justify-center h-9 px-3.5 rounded-[6px] text-xs font-semibold transition-colors whitespace-nowrap">Get started</a>
          }
        </div>
      </app-header>
      <main class="legal-main flex-1 w-full mx-auto px-5 sm:px-8">
        <nav aria-label="Breadcrumb" class="legal-breadcrumb text-xs text-cv-ink-muted"><a routerLink="/" class="hover:text-cv-accent transition-colors">Home</a><span aria-hidden="true">/</span><span class="text-cv-ink" aria-current="page">{{ activeTab() === 'privacy' ? 'Privacy policy' : 'Terms of service' }}</span></nav>
        <header class="legal-heading"><div><p class="legal-kicker">LEGAL DOCUMENTS</p><h1>{{ activeTab() === 'privacy' ? 'Privacy policy' : 'Terms of service' }}</h1></div><p class="legal-intro">Plain language on how Converge handles account access, campaign information, reports, and your workspace.</p></header>
        <div class="legal-toolbar">
          <nav aria-label="Legal documents" class="legal-tabs"><a routerLink="/privacy" [class.active]="activeTab() === 'privacy'">Privacy</a><a routerLink="/terms" [class.active]="activeTab() === 'terms'">Terms</a></nav>
          <div class="legal-actions">
            <button type="button" (click)="printDoc()" aria-label="Print this page" class="legal-action"><svg lucidePrinter [size]="15" [strokeWidth]="1.8" aria-hidden="true"></svg><span>Print</span></button>
            <button type="button" (click)="copyLink()" [attr.aria-label]="copied() ? 'Link copied' : 'Copy link'" class="legal-action">@if(copied()){<svg lucideCheck [size]="15" [strokeWidth]="1.8" aria-hidden="true"></svg><span>Copied</span>}@else{<svg lucideCopy [size]="15" [strokeWidth]="1.8" aria-hidden="true"></svg><span>Copy link</span>}</button>
          </div>
        </div>
        @if (copyError()) { <p class="mt-2 text-xs text-cv-ink-muted" role="status" aria-live="polite">{{ copyError() }}</p> }
        <div class="legal-layout">
          <aside class="legal-toc" aria-label="Sections in this document"><p>IN THIS DOCUMENT</p>
            @for (item of currentSections(); track item.id; let i = $index) { <button type="button" (click)="scrollToSection(item.id)" [class.active]="activeSectionId() === item.id"><span>0{{ i + 1 }}</span><span>{{ item.title }}</span></button> }
          </aside>
          <article class="legal-document">
            @for (item of currentSections(); track item.id; let i = $index) { <section [id]="item.id" class="legal-section scroll-mt-24"><span>0{{ i + 1 }}</span><div><h2>{{ item.title }}</h2><p>{{ item.body }}</p></div></section> }
          </article>
        </div>
      </main>
      <app-footer [showHomeLink]="true"></app-footer>
    </div>
  `
})
export class LegalComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly seo = inject(SeoService);

  activeTab = signal<'privacy' | 'terms'>('privacy');
  activeSectionId = signal<string>('p1');
  copied = signal(false);
  copyError = signal('');

  privacySections = [
    { id: 'p1', title: 'Account access', body: "Workspace users sign in to Converge to access campaign data. A public post link does not require the creator to share an Instagram password. If an account connection is enabled, the account owner authorizes it through the platform's OAuth flow." },
    { id: 'p2', title: 'Platform data and syncs', body: 'Converge retrieves supported post information from connected platform APIs. The fields available, update timing, and historical coverage depend on the platform and permissions. A report reflects the latest successful sync shown in the workspace; it may be delayed or incomplete.' },
    { id: 'p3', title: 'Workspace sharing', body: "Campaign details are organized by workspace. Users with permission can create shareable reports; review each report's scope and sharing settings before distributing its link." },
    { id: 'p4', title: 'Workspace records', body: "Converge stores user, workspace, campaign, deliverable, and sync records to operate the service. Workspace access controls determine who can view and share campaign data. Review a report's sharing settings before distributing its link." }
  ];

  termsSections = [
    { id: 't1', title: 'Use of the service', body: 'Use Converge only when you are authorized to manage the workspace and the campaign information you add or share. You are responsible for having the necessary rights and permissions for submitted content.' },
    { id: 't2', title: 'Platform rules and misuse', body: 'Do not bypass rate limits, access private data without authorization, or use the service for automated collection that violates applicable law or platform terms.' },
    { id: 't3', title: 'Reports and source data', body: 'Reports display data returned by supported platforms at the time of a sync. Platforms may change, delay, limit, or remove data; Converge does not independently verify every metric or guarantee that a report is complete or current.' },
    { id: 't4', title: 'Availability', body: 'Service availability and sync timing can be affected by network conditions and third-party platform APIs. The workspace shows sync status when available; no uptime or refresh-time guarantee is stated here.' },
    { id: 't5', title: 'Campaign and caption checks', body: 'Automated checks compare available captions with workspace rules and flag some potentially inappropriate language for review. They can miss context, languages, altered spellings, and legal requirements. These checks are not legal advice and do not certify that a campaign or advertisement complies with applicable law. Review content before publication.' }
  ];

  constructor(private route: ActivatedRoute) {}

  ngOnInit(): void {
    combineLatest([this.route.data, this.route.queryParams]).subscribe(([data, params]) => {
      const routeTab = data['legalTab'];
      const queryTab = params['tab'];
      const resolved: 'privacy' | 'terms' =
        routeTab === 'terms' || routeTab === 'privacy'
          ? routeTab
          : queryTab === 'terms'
            ? 'terms'
            : 'privacy';
      this.applyTab(resolved);
    });
  }

  ngOnDestroy(): void {
    this.seo.clearJsonLd('breadcrumb');
  }

  private applyTab(tab: 'privacy' | 'terms') {
    this.activeTab.set(tab);
    this.activeSectionId.set(tab === 'privacy' ? 'p1' : 't1');

    if (tab === 'privacy') {
      this.seo.update({
        title: 'Privacy Policy | Converge',
        description: 'How workspace access, platform data syncs, and shareable reports work in Converge.',
        path: '/privacy'
      });
    } else {
      this.seo.update({
        title: 'Terms of Service | Converge',
        description: 'Terms for using Converge workspaces, platform data, and shareable campaign reports.',
        path: '/terms'
      });
    }

    this.seo.setJsonLd('breadcrumb', {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: this.seo.buildCanonicalUrl('/')
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: tab === 'privacy' ? 'Privacy Policy' : 'Terms of Service',
          item: this.seo.buildCanonicalUrl(tab === 'privacy' ? '/privacy' : '/terms')
        }
      ]
    });
  }

  scrollToSection(id: string) {
    this.activeSectionId.set(id);
    if (typeof document !== 'undefined') {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  currentSections() {
    return this.activeTab() === 'privacy' ? this.privacySections : this.termsSections;
  }

  printDoc() {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  async copyLink() {
    this.copyError.set('');
    try {
      if (typeof window === 'undefined' || typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        throw new Error('Clipboard is unavailable');
      }
      await navigator.clipboard.writeText(window.location.href);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      this.copied.set(false);
      this.copyError.set('Could not copy automatically. Copy the page address from your browser.');
    }
  }
}
