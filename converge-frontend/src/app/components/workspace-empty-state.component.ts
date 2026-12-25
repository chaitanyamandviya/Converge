import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { LucideFileText, LucideMegaphone, LucidePlus, LucideUsers, LucideVideo } from '@lucide/angular';

@Component({
  selector: 'app-workspace-empty-state',
  standalone: true,
  imports: [LucideFileText, LucideMegaphone, LucidePlus, LucideUsers, LucideVideo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="workspace-empty-state">
      <span class="workspace-empty-icon" aria-hidden="true">
        @switch (kind) {
          @case ('creators') { <svg lucideUsers [size]="21" [strokeWidth]="1.7"></svg> }
          @case ('campaigns') { <svg lucideMegaphone [size]="21" [strokeWidth]="1.7"></svg> }
          @case ('deliverables') { <svg lucideVideo [size]="21" [strokeWidth]="1.7"></svg> }
          @case ('reports') { <svg lucideFileText [size]="21" [strokeWidth]="1.7"></svg> }
        }
      </span>
      <h2>{{ title }}</h2>
      <p>{{ description }}</p>
      @if (actionLabel) {
        <button type="button" class="workspace-empty-action" (click)="action.emit()">
          <svg lucidePlus [size]="15" [strokeWidth]="1.8" aria-hidden="true"></svg>{{ actionLabel }}
        </button>
      }
    </div>
  `
})
export class WorkspaceEmptyStateComponent {
  @Input({ required: true }) kind!: 'creators' | 'campaigns' | 'deliverables' | 'reports';
  @Input({ required: true }) title = '';
  @Input({ required: true }) description = '';
  @Input() actionLabel = '';
  @Output() action = new EventEmitter<void>();
}
