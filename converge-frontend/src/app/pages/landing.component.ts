import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, afterNextRender, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight, LucideChevronLeft, LucideChevronRight, LucideMenu, LucideMoon, LucideSun, LucideX } from '@lucide/angular';
import { AuthService } from '../services/auth.service';
import { SeoService } from '../services/seo.service';
import { ThemeService } from '../services/theme.service';
import { ConvergeMarkComponent } from '../components/converge-mark.component';
import { CampaignPreviewComponent } from '../components/campaign-preview.component';

@Component({
  selector: 'app-landing',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ConvergeMarkComponent, CampaignPreviewComponent, LucideArrowRight, LucideChevronLeft, LucideChevronRight, LucideMenu, LucideMoon, LucideSun, LucideX],
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.css', './landing-hero.css', './landing-editorial.css']
})
export class LandingComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);
  private readonly seo = inject(SeoService);
  readonly menuOpen = signal(false);
  readonly activeSlide = signal(0);
  readonly slides = [
    { image: '/landing/creator-studio.webp', title: 'Studio shoot', alt: 'A creator films a skincare product in a sunlit studio' },
    { image: '/landing/citrus-story.webp', title: 'Citrus story', alt: 'A creator styles a citrus drink for a campaign photograph' },
    { image: '/landing/city-field-notes.webp', title: 'City field notes', alt: 'A creator with a camera on a city rooftop' }
  ];
  readonly faqs = [
    { question: 'What does a creator need to share?', answer: 'A public Instagram or YouTube post link is enough to add a deliverable. Additional metrics depend on the platform and the permissions available to your workspace.' },
    { question: 'Can teams share only selected work?', answer: 'Yes. Teams can share selected campaign deliverables and reports while keeping internal workspace details private.' },
    { question: 'Can I export campaign results?', answer: 'Reports can be exported as CSV. You can also share a report link when your workspace permissions allow it.' }
  ];

  constructor() {
    afterNextRender(() => {
      const id = window.location.hash.slice(1);
      if (['product', 'workflow', 'teams'].includes(id)) {
        document.getElementById(id)?.scrollIntoView({ block: 'start' });
      }
    });
  }

  goToSection(event: Event, id: string): void {
    event.preventDefault();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    const url = new URL(window.location.href);
    url.hash = id;
    window.history.replaceState(window.history.state, '', url);
    this.menuOpen.set(false);
  }

  moveSlide(direction: number): void {
    this.activeSlide.update(index => (index + direction + this.slides.length) % this.slides.length);
  }

  dashboardRoute(): string {
    return this.auth.dashboardRoute();
  }

  ngOnInit(): void {
    const siteUrl = this.seo.getSiteUrl();
    const description = 'Track creator posts, follow available campaign metrics, and share selected results with your team in Converge.';
    this.seo.update({ title: 'Converge · Creator Campaign Workspace', description, path: '/' });
    this.seo.setJsonLd('app', {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'Converge',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      url: siteUrl + '/',
      description,
      image: siteUrl + '/og-converge.png'
    });
    this.seo.setJsonLd('faq', {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: this.faqs.map(item => ({
        '@type': 'Question', name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer }
      }))
    });
  }

  ngOnDestroy(): void {
    this.seo.clearJsonLd('app');
    this.seo.clearJsonLd('faq');
  }
}