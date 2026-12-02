import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LucideArrowLeftRight, LucideBriefcaseBusiness, LucideChartLine, LucideFileText, LucideLink2, LucideMoon, LucideSun, LucideUsers } from '@lucide/angular';
import { AuthService } from '../services/auth.service';
import { SeoService } from '../services/seo.service';
import { ThemeService } from '../services/theme.service';
import { ConvergeMarkComponent } from '../components/converge-mark.component';

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

@Component({
  selector: 'app-landing',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterLink, ConvergeMarkComponent, LucideArrowLeftRight, LucideBriefcaseBusiness, LucideChartLine, LucideFileText, LucideLink2, LucideMoon, LucideSun, LucideUsers],
  template: `
    <div class="story-landing min-h-screen overflow-x-clip">
        <header class="story-nav"><a routerLink="/" class="story-brand" aria-label="Converge home"><app-converge-mark [size]="38" aria-hidden="true"></app-converge-mark></a><nav aria-label="Page sections"><a href="#story" (click)="scrollTo('story', $event)">The problem</a><a href="#how" (click)="scrollTo('how', $event)">How it works</a><a href="#together" (click)="scrollTo('together', $event)">For teams</a></nav><div class="story-nav-actions"><button type="button" class="story-theme-toggle" (click)="theme.toggle()" [attr.aria-label]="theme.theme() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'" [title]="theme.theme() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'">@if(theme.theme() === 'dark'){<svg lucideSun [size]="17" [strokeWidth]="1.8" aria-hidden="true"></svg>}@else{<svg lucideMoon [size]="17" [strokeWidth]="1.8" aria-hidden="true"></svg>}</button>@if(auth.isAuthenticated()){<a [routerLink]="dashboardRoute()" class="story-login">{{ dashboardRoute() === '/onboarding' ? 'Continue setup' : 'Open workspace' }}</a>}@else{<a routerLink="/auth" class="story-login">Sign in</a><a routerLink="/auth" [queryParams]="{mode:'signup'}" class="story-nav-cta">Get started</a>}</div></header>
          <section class="story-hero">
            <div class="story-hero-copy"><h1>Every post has a story.<br><em>Bring it together.</em></h1><p class="story-lede">A creator posts. The numbers move. The team needs answers. Converge turns scattered links and stale screenshots into one live campaign everyone can trust.</p><div class="story-hero-actions">@if(auth.isAuthenticated()){<a [routerLink]="dashboardRoute()" class="story-primary">{{ dashboardRoute() === '/onboarding' ? 'Continue setup' : 'Open your workspace' }}</a>}@else{<a routerLink="/auth" [queryParams]="{mode:'signup'}" class="story-primary">Create your account</a>}</div><p class="story-note"><span>Public post links</span><i aria-hidden="true"></i><span>Campaign metrics in one view</span></p><a class="story-text-link" href="#story" (click)="scrollTo('story', $event)">See how it comes together</a></div>
<div class="story-hero-art" aria-label="Campaign illustration showing creator posts coming together in a shared live report"><img src="/converge-campaign-flow.svg" alt="A creator's public post and campaign metrics flow into one report shared with the team."><span class="art-index">POST LINK · LIVE METRICS · SHARED REPORT</span></div>
          </section>

          <section id="story" class="problem-story"><div class="problem-copy"><p class="story-kicker">THE OLD WAY</p><h2>A post goes live.<br>Then the follow-ups begin.</h2><p>One creator sends a screenshot. Another forgets. Views change while the spreadsheet stays still. The agency makes a report, the brand asks for an update, and someone starts reconciling numbers again.</p><p class="problem-punch">The campaign is moving.<br><b>The story is scattered.</b></p></div><div class="inbox-illustration" role="img" aria-label="Screenshots and update requests scattered across messages and a campaign spreadsheet"><div class="inbox-note note-a"><span>CREATOR · 10:42</span><b>Here's the screenshot!</b><div class="fake-thumb"><i></i><i></i><i></i></div></div><div class="inbox-note note-b"><span>TEAM · 11:06</span><b>Is this the latest view count?</b><div class="fake-skeleton"></div></div><div class="inbox-sheet"><div>Campaign tracker <span>···</span></div><section><i></i><i></i><i></i></section><section><i></i><i></i><i></i></section><section><i></i><i></i><i></i></section><small>3 versions · 2 channels · 1 Friday deadline</small></div></div></section>

          <section class="turning-point"><div class="turning-point-inner"><div class="signal-illustration" aria-label="A public post becomes performance data and then a campaign recap"><div class="signal-node signal-post"><span class="signal-icon"><svg lucideLink2 [size]="19" [strokeWidth]="1.7" aria-hidden="true"></svg></span><b>Post link</b><small>Added once</small></div><span class="signal-line"></span><div class="signal-node signal-metrics"><span class="signal-icon"><svg lucideChartLine [size]="19" [strokeWidth]="1.7" aria-hidden="true"></svg></span><b>Live metrics</b><small>Kept current</small></div><span class="signal-line"></span><div class="signal-node signal-report"><span class="signal-icon"><svg lucideFileText [size]="19" [strokeWidth]="1.7" aria-hidden="true"></svg></span><b>Clear recap</b><small>Ready to share</small></div></div><div><p class="story-kicker">FROM SCATTERED TO SHARED</p><h2>One link becomes<br>the shared source of truth.</h2><p>Add a public Instagram or YouTube post. Converge keeps the deliverable, available performance, campaign context, and report together as the story unfolds.</p></div></div></section>

          <section class="campaign-flow-story" aria-labelledby="campaign-flow-title">
            <div class="campaign-flow-copy">
              <p class="story-kicker">THE WHOLE CAMPAIGN, CONNECTED</p>
              <h2 id="campaign-flow-title">Every post.<br>One clear picture.</h2>
              <p>Bring Instagram and YouTube deliverables together under one campaign. See who posted, what is live, and how the results are moving without stitching updates together by hand.</p>
            </div>
            <div class="campaign-flow-art" role="img" aria-label="Multiple creator posts from Instagram and YouTube connect into one campaign dashboard with consolidated performance">
              <svg class="flow-connectors" viewBox="0 0 720 390" preserveAspectRatio="none" aria-hidden="true">
                <path d="M250 112C320 112 311 164 387 164M250 282C320 282 311 226 387 226" />
                <path class="flow-trace" d="M250 112C320 112 311 164 387 164M250 282C320 282 311 226 387 226" />
                <circle cx="250" cy="112" r="4"/><circle cx="250" cy="282" r="4"/><circle cx="387" cy="164" r="4"/><circle cx="387" cy="226" r="4"/>
              </svg>
              <div class="flow-post flow-post-one"><span class="flow-platform">INSTAGRAM · REEL</span><b>Summer launch teaser</b><small><i></i> Maya Chen · Published</small></div>
              <div class="flow-post flow-post-two"><span class="flow-platform">YOUTUBE · SHORT</span><b>First look, behind the scenes</b><small><i></i> Arjun Mehta · Published</small></div>
              <div class="flow-campaign-card">
                <div class="flow-card-top"><span><i></i> CAMPAIGN</span><small>LIVE OVERVIEW</small></div>
                <div class="flow-campaign-name">Autumn in good light</div>
                <div class="flow-campaign-meta">8 deliverables <span>·</span> 4 creators</div>
                <div class="flow-chart"><div><strong>1.24M</strong><small>total views</small></div><svg viewBox="0 0 220 70" preserveAspectRatio="none" aria-hidden="true"><path d="M2 60C25 57 28 45 49 49s23-16 44-10 22-15 43-11 22-12 40-9 23-10 42-14"/><path class="flow-area" d="M2 60C25 57 28 45 49 49s23-16 44-10 22-15 43-11 22-12 40-9 23-10 42-14v67H2Z"/></svg></div>
                <div class="flow-card-bottom"><span>Updated today</span><span class="flow-live"><i></i> IN SYNC</span></div>
              </div>
              <span class="flow-art-caption">POSTS IN · CAMPAIGN IN FOCUS</span>
            </div>
          </section>

          <section id="how" class="story-steps"><div class="steps-heading"><div><p class="story-kicker">FROM POST TO PROOF</p><h2>A calmer campaign, in three steps.</h2></div><p class="steps-intro">From the first creator post to the client-ready recap, every detail stays connected.</p></div><div class="steps-grid">
            <article class="step-card"><div class="step-art step-link-art"><div class="step-number">01</div><div class="link-card"><span class="platform-dot"><svg lucideLink2 [size]="17" [strokeWidth]="1.8" aria-hidden="true"></svg></span><div><b>New post link</b><small>instagram.com/reel/?</small></div><span class="link-status">Added</span></div><div class="floating-label">CREATOR ADDED</div></div><h3>Bring the work in</h3><p>Add creators, campaigns, and public post links. Keep requirements next to each deliverable.</p></article>
            <article class="step-card"><div class="step-art step-chart-art"><div class="step-number">02</div><div class="mini-dash"><div class="mini-dash-head"><b>Post performance</b><span class="sync-status"><i></i>Updated today</span></div><strong>148,204</strong><small>Views · latest sync</small><svg viewBox="0 0 250 76" preserveAspectRatio="none"><path d="M0 66C21 62 25 50 45 55s24-17 43-12 21-17 39-9 22-10 39-12 22-12 37-9 27-9 47-11"/></svg></div><div class="floating-label">METRICS WITH CONTEXT</div></div><h3>Watch the story grow</h3><p>See the platform data that's available, with a clear status when a refresh is needed.</p></article>
            <article class="step-card"><div class="step-art step-report-art"><div class="step-number">03</div><div class="report-sheet"><div class="report-mark"><img src="/converge-mark.svg" alt=""></div><b>Campaign recap</b><small>Autumn in good light</small><div class="report-bars"><i></i><i></i><i></i><i></i><i></i></div><div class="report-total"><span>TOTAL VIEWS</span><b>846.2K</b></div></div><div class="floating-label">READY TO SHARE</div></div><h3>Share the clear version</h3><p>Give clients a focused report, while internal agency fees remain private to their workspace.</p></article>
          </div></section>

          <section id="together" class="teams-story"><div class="teams-copy"><p class="story-kicker">BUILT FOR BOTH SIDES</p><h2>One partnership.<br>Clear boundaries.</h2><p>Brands and agencies can work from the same campaign view without exposing unrelated work or private costs. Each team keeps its own workspace and shares only what belongs in the partnership.</p><a routerLink="/privacy">How workspace privacy works</a></div><div class="teams-art" role="img" aria-label="A brand and an agency share campaign outcomes while keeping creator fees and other clients private"><svg class="team-art-lines" viewBox="0 0 640 300" preserveAspectRatio="none" aria-hidden="true"><path d="M110 95C185 18 265 28 320 104M530 95C455 18 375 28 320 104M112 204C185 278 256 264 320 196M528 204C455 278 384 264 320 196"/><circle cx="320" cy="150" r="68"/><circle cx="320" cy="150" r="91" stroke-dasharray="2 8"/></svg><div class="team-orbit team-agency"><div class="team-orbit-head"><span class="team-orbit-glyph"><svg lucideBriefcaseBusiness [size]="20" [strokeWidth]="1.6" aria-hidden="true"></svg></span><span class="team-orbit-title"><b>Agency workspace</b><small>Creator operations</small></span></div><div class="team-data"><span>Creator fees</span><b class="team-private">Private</b></div><div class="team-data"><span>Other clients</span><b class="team-private">Private</b></div></div><div class="team-connection"><span class="team-connection-glyph"><svg lucideArrowLeftRight [size]="18" [strokeWidth]="1.7" aria-hidden="true"></svg></span><b>Selected work</b><small>Shared by both teams</small></div><div class="team-orbit team-brand"><div class="team-orbit-head"><span class="team-orbit-glyph"><svg lucideUsers [size]="20" [strokeWidth]="1.6" aria-hidden="true"></svg></span><span class="team-orbit-title"><b>Brand workspace</b><small>Campaign outcomes</small></span></div><div class="team-data"><span>Deliverables</span><b class="team-shared">Shared</b></div><div class="team-data"><span>Performance</span><b class="team-shared">Shared</b></div></div></div></section>

          <section class="story-cta"><p class="story-kicker">LESS RECONCILING. MORE RUNNING THE CAMPAIGN.</p><h2>Bring every campaign<br>back into focus.</h2><div class="story-hero-actions">@if(auth.isAuthenticated()){<a [routerLink]="dashboardRoute()" class="story-primary">{{ dashboardRoute() === '/onboarding' ? 'Continue setup' : 'Open your workspace' }}</a>}@else{<a routerLink="/auth" [queryParams]="{mode:'signup'}" class="story-primary">Get started</a>}</div></section>
          <section id="faq" class="story-faq"><div><p class="story-kicker">GOOD TO KNOW</p><h2>Questions, answered.</h2></div><div>@for (item of faqItems; track item.id) { <details><summary>{{ item.question }}<span>+</span></summary><p>{{ item.answer }}</p></details> }</div></section>
          <footer class="story-footer"><a routerLink="/" aria-label="Converge"><app-converge-mark [size]="34" aria-hidden="true"></app-converge-mark></a><div><a routerLink="/privacy">Privacy</a><a routerLink="/terms">Terms</a><a routerLink="/auth">Sign in</a></div><span>© 2026 Converge</span></footer>
    </div>
  `
})
export class LandingComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);
  private readonly seo = inject(SeoService);

  readonly faqItems: FaqItem[] = [
    {
      id: 'no-passwords',
      question: 'What does a creator need to share?',
      answer: 'For a public post, just the link. Creators do not give Converge their social media password or need to install an app. If a manager enables optional Instagram authorization for additional insights, the creator approves it on Instagram. The team signs in to Converge to manage its workspace.'
    },
    {
      id: 'platforms',
      question: 'Which social platforms does Converge support?',
      answer: 'Track public Instagram posts and YouTube videos in one workspace. Available metrics depend on what each platform makes accessible.'
    },
    {
      id: 'standalone-workspaces',
      question: 'Can a brand or agency use Converge solo?',
      answer: 'Yes. Each team can start with its own workspace and link up later to share selected campaigns or live deliverables.'
    },
    {
      id: 'cost-privacy',
      question: 'Do shared deliverables expose agency creator fees?',
      answer: 'No. Internal agency fees stay hidden by default on shared deliverables while partner brands see live performance and compliance.'
    },
    {
      id: 'exports-reports',
      question: 'How do we share campaign results with clients?',
      answer: 'Export a clean CSV, print an executive PDF recap, or send a live unlisted report link with optional spend visibility.'
    }
  ];

  ngOnInit(): void {
    const siteUrl = this.seo.getSiteUrl();
    const description = 'Keep creator campaign links, available post metrics, and client-ready recaps together in one workspace. Share campaign work without exposing private internal costs.';

    this.seo.update({
      title: 'Converge · Creator Campaign Workspace',
      description,
      path: '/'
    });

    this.seo.setJsonLd('app', {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Organization',
          '@id': `${siteUrl}/#organization`,
          name: 'Converge',
          url: `${siteUrl}/`,
          logo: `${siteUrl}/converge-logo.svg`,
          founder: {
            '@type': 'Person',
            '@id': `${siteUrl}/#founder`,
            name: 'Chaitanya Mandviya',
            jobTitle: 'Founder & Product Engineer',
            worksFor: { '@id': `${siteUrl}/#organization` }
          }
        },
        {
          '@type': 'WebSite',
          '@id': `${siteUrl}/#website`,
          name: 'Converge',
          url: `${siteUrl}/`,
          publisher: { '@id': `${siteUrl}/#organization` }
        },
        {
          '@type': 'SoftwareApplication',
          '@id': `${siteUrl}/#software`,
          name: 'Converge',
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web',
          url: `${siteUrl}/`,
          description,
          image: `${siteUrl}/og-converge.png`,
          author: { '@id': `${siteUrl}/#founder` },
          publisher: { '@id': `${siteUrl}/#organization` },
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD'
          }
        }
      ]
    });

    this.seo.setJsonLd('faq', {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: this.faqItems.map(item => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer
        }
      }))
    });
  }

  ngOnDestroy(): void {
    this.seo.clearJsonLd('app');
    this.seo.clearJsonLd('faq');
  }

  dashboardRoute(): string {
    return this.auth.dashboardRoute();
  }

  scrollTo(sectionId: string, event?: Event): void {
    event?.preventDefault();
    if (typeof document !== 'undefined') {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
