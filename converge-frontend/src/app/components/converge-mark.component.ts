import { Component, input } from '@angular/core';

@Component({
  selector: 'app-converge-mark',
  standalone: true,
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 46 48" fill="none" aria-hidden="true" class="shrink-0 block">
      <text x="1" y="39" fill="currentColor" font-family="DM Sans, Arial, sans-serif" font-size="43" font-weight="700" letter-spacing="-2.5">C</text>
      <circle cx="38" cy="36.5" r="4.25" fill="var(--cv-accent, #e44d2e)"/>
    </svg>
  `
})
export class ConvergeMarkComponent {
  size = input<number>(15);
}
