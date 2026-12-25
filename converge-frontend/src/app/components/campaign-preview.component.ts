import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { LucideArrowLeft, LucideArrowRight, LucideFileText, LucideLayers } from '@lucide/angular';

type PreviewTab = 'overview' | 'posts' | 'report';

@Component({
  selector: 'app-campaign-preview',
  standalone: true,
  imports: [LucideArrowLeft, LucideArrowRight, LucideFileText, LucideLayers],
  templateUrl: './campaign-preview.component.html',
  styleUrls: ['./campaign-preview.component.css', './campaign-preview-details.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CampaignPreviewComponent {
  readonly tab = signal<PreviewTab>('overview');
  readonly period = signal<'7d' | '30d'>('30d');
  readonly selectedPost = signal<number | null>(null);
  readonly reportAudience = signal<'partner' | 'internal'>('partner');
  readonly tabs: { id: PreviewTab; label: string }[] = [
    { id: 'overview', label: 'Overview' }, { id: 'posts', label: 'Posts' }, { id: 'report', label: 'Report' }
  ];
  readonly posts = [
    { title: 'Studio shoot', platform: 'Instagram', image: '/landing/creator-studio.webp', creator: 'Maya Chen', views: 482000, interactions: 25600 },
    { title: 'Citrus story', platform: 'Instagram', image: '/landing/citrus-story.webp', creator: 'Alex Rivera', views: 416000, interactions: 23100 },
    { title: 'City field notes', platform: 'YouTube', image: '/landing/city-field-notes.webp', creator: 'Sam Lee', views: 342000, interactions: 19700 }
  ];
  readonly currentPost = computed(() => {
    const index = this.selectedPost();
    return index === null ? null : this.posts[index] ?? null;
  });
  readonly sample = computed(() => this.period() === '30d' ? {
    views: '1.24M', interactions: '68.4K',
    path: 'M0 132 C35 130 52 112 83 115 S120 102 149 106 S190 89 220 93 S258 74 289 80 S331 61 359 66 S400 47 429 53 S471 36 502 40 S541 23 571 28 S613 12 645 16 S685 6 720 7',
    ticks: ['Jun 1', 'Jun 8', 'Jun 15', 'Jun 22', 'Jun 30']
  } : {
    views: '284K', interactions: '15.7K',
    path: 'M0 140 C35 134 48 122 78 127 S120 108 150 112 S191 96 220 101 S260 79 291 84 S330 64 360 70 S404 56 431 61 S466 40 501 47 S540 31 570 36 S615 20 645 23 S686 10 720 12',
    ticks: ['Mon', 'Tue', 'Wed', 'Fri', 'Sun']
  });

  setTab(tab: PreviewTab): void {
    this.tab.set(tab);
    this.selectedPost.set(null);
  }

  openPost(index: number): void {
    this.selectedPost.set(index);
    this.tab.set('posts');
  }

  formatCount(value: number): string {
    return new Intl.NumberFormat('en-US').format(value);
  }
}