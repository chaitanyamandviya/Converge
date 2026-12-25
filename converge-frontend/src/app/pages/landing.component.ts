import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight, LucideBriefcaseBusiness, LucideFileText, LucideLink2, LucideMenu, LucideMoon, LucideSun, LucideUsers, LucideX } from '@lucide/angular';
import { AuthService } from '../services/auth.service';
import { SeoService } from '../services/seo.service';
import { ThemeService } from '../services/theme.service';
import { ConvergeMarkComponent } from '../components/converge-mark.component';
import { CampaignPreviewComponent } from '../components/campaign-preview.component';
import { CampaignSceneComponent } from '../components/campaign-scene.component';

interface FaqItem { id: string; question: string; answer: string; }

@Component({
  selector: 'app-landing',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ConvergeMarkComponent, CampaignPreviewComponent, CampaignSceneComponent, LucideArrowRight, LucideBriefcaseBusiness, LucideFileText, LucideLink2, LucideMenu, LucideMoon, LucideSun, LucideUsers, LucideX],
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.css', './landing-sections.css']
})
export class LandingComponent implements OnInit, OnDestroy {
  readonly menuOpen = signal(false);
  readonly workflowStep = signal(0);
  readonly steps = [
    { id: 'add', title: 'Add posts', description: 'Bring public Instagram and YouTube links into the right campaign and keep creator details with each deliverable.' },
    { id: 'track', title: 'Track performance', description: 'Follow available views and interactions in a shared campaign view, with the latest sync status in context.' },
    { id: 'share', title: 'Share results', description: 'Create a focused recap for partners and keep internal workspace details private.' }
  ];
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
