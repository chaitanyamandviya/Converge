import { Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ConvergeMarkComponent } from './converge-mark.component';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterLink, ConvergeMarkComponent],
  template: `
    <header
      class="sticky top-0 inset-x-0 z-40 shrink-0 w-full backdrop-blur-md transition-all duration-200 border-b"
      [ngClass]="elevated()
        ? 'bg-cv-canvas/95 border-cv-border'
        : 'bg-cv-canvas/85 border-transparent'">
      <div class="h-[var(--ui-header-height)] w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4">
        <div class="flex items-center gap-4 min-w-0">
          <a [routerLink]="brandLink()" class="flex items-center gap-2.5 shrink-0 group text-cv-ink">
            <app-converge-mark [size]="30" class="transition-transform duration-300 group-hover:-rotate-6" />
          </a>
          <ng-content select="[header-left]"></ng-content>
        </div>

        <div class="flex items-center gap-3 sm:gap-5 shrink-0">
          <ng-content select="[header-right]"></ng-content>
        </div>
      </div>
    </header>
  `
})
export class AppHeaderComponent {
  brandLink = input<string>('/');
  elevated = input<boolean>(false);
}
