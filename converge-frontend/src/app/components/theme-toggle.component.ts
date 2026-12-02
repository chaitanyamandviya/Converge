import { Component, inject } from '@angular/core';
import { ThemeService } from '../services/theme.service';
import { LucideMoon, LucideSun } from '@lucide/angular';

@Component({
  selector: 'app-theme-toggle',
  standalone: true,
  imports: [LucideMoon, LucideSun],
  template: `
    <button
      type="button"
      (click)="themeService.toggle()"
      [attr.aria-label]="themeService.theme() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
      [title]="themeService.theme() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
      class="h-9 px-2.5 sm:px-3 rounded-[6px] bg-cv-control hover:bg-cv-control-hover border border-cv-border-strong text-cv-ink inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors shrink-0">
      @if (themeService.theme() === 'dark') {
        <svg lucideSun [size]="15" [strokeWidth]="1.8" class="text-cv-gold shrink-0" aria-hidden="true"></svg>
        <span class="hidden sm:inline">Light</span>
      } @else {
        <svg lucideMoon [size]="15" [strokeWidth]="1.8" class="text-cv-accent shrink-0" aria-hidden="true"></svg>
        <span class="hidden sm:inline">Dark</span>
      }
    </button>
  `
})
export class ThemeToggleComponent {
  readonly themeService = inject(ThemeService);
}
