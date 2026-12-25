import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { ConvergeMarkComponent } from './converge-mark.component';
import { LucideChartLine, LucideFileText, LucideUsers } from '@lucide/angular';

@Component({
  selector: 'app-campaign-preview',
  standalone: true,
  imports: [ConvergeMarkComponent, LucideChartLine, LucideFileText, LucideUsers],
  templateUrl: './campaign-preview.component.html',
  styleUrl: './campaign-preview.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CampaignPreviewComponent {
  readonly period = signal<'7d' | '30d'>('30d');
  readonly sample = computed(() => this.period() === '30d' ? {
    views: '1.24M', interactions: '68.4K', posts: '8',
    path: 'M0 135 C35 134 42 118 73 121 S111 101 142 106 S179 91 210 97 S252 70 281 76 S322 64 352 67 S392 44 426 51 S463 35 494 39 S535 21 565 27 S609 12 640 15 S682 5 720 6',
    area: 'M0 135 C35 134 42 118 73 121 S111 101 142 106 S179 91 210 97 S252 70 281 76 S322 64 352 67 S392 44 426 51 S463 35 494 39 S535 21 565 27 S609 12 640 15 S682 5 720 6 L720 160 H0Z',
    ticks: ['Jun 1', 'Jun 8', 'Jun 15', 'Jun 22', 'Jun 30']
  } : {
    views: '284K', interactions: '15.7K', posts: '4',
    path: 'M0 143 C35 138 46 129 75 132 S117 105 150 110 S190 98 220 103 S257 78 290 85 S329 64 360 70 S402 59 430 61 S465 42 500 47 S539 32 570 36 S612 20 645 23 S685 10 720 12',
    area: 'M0 143 C35 138 46 129 75 132 S117 105 150 110 S190 98 220 103 S257 78 290 85 S329 64 360 70 S402 59 430 61 S465 42 500 47 S539 32 570 36 S612 20 645 23 S685 10 720 12 L720 160 H0Z',
    ticks: ['Mon', 'Tue', 'Wed', 'Fri', 'Sun']
  });
}
