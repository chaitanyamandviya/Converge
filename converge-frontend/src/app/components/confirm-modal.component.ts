import { Component, ElementRef, HostListener, ViewChild, effect, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-confirm-modal',
  standalone: true,
  imports: [CommonModule],
  styles: [`
    .km-modal {
      font-family: "DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: var(--cv-card);
      color: var(--cv-ink);
      border-color: var(--cv-border);
      box-shadow: 0 12px 32px var(--cv-shadow-ink);
    }
    .km-muted { color: var(--cv-ink-muted); }
    .km-cancel {
      border-color: var(--cv-border-strong);
      color: var(--cv-ink);
    }
    .km-cancel:hover { background: var(--cv-control-hover); }
    .km-primary {
      background: var(--cv-accent);
      color: var(--cv-on-accent);
    }
    .km-primary:hover { background: var(--cv-accent-hover); }
  `],
  template: `
    @if (open()) {
        <div class="fixed inset-0 z-50 bg-cv-backdrop flex items-center justify-center p-4" (click)="!busy() && cancel.emit()">
        <div #dialog class="km-modal rounded-[8px] max-w-[400px] w-full p-6 border space-y-4" role="alertdialog" aria-modal="true" [attr.aria-label]="title()" tabindex="-1"
             (click)="$event.stopPropagation()">
          <div class="space-y-1.5">
            <h3 class="text-[15px] font-semibold tracking-[-0.01em]">{{ title() }}</h3>
            <p class="text-[13px] km-muted leading-relaxed">{{ message() }}</p>
          </div>
          <div class="flex items-center justify-end gap-2 pt-1">
            <button
              #cancelButton
              type="button"
              (click)="cancel.emit()"
              [disabled]="busy()"
              class="km-cancel h-9 px-3.5 rounded-[6px] border text-[13px] cursor-pointer transition-colors disabled:opacity-50">
              {{ cancelLabel() }}
            </button>
            <button
              type="button"
              (click)="confirm.emit()"
              [disabled]="busy()"
              class="h-9 px-3.5 rounded-[6px] text-[13px] font-medium cursor-pointer transition-colors disabled:opacity-55"
              [ngClass]="tone() === 'danger' ? 'bg-cv-red hover:opacity-85 text-white' : 'km-primary'">
              {{ busy() ? busyLabel() : confirmLabel() }}
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class ConfirmModalComponent {
  @ViewChild('dialog') private dialog?: ElementRef<HTMLElement>;
  @ViewChild('cancelButton') private cancelButton?: ElementRef<HTMLButtonElement>;
  private previouslyFocused: HTMLElement | null = null;

  open = input(false);
  title = input('Confirm action');
  message = input('');
  confirmLabel = input('Confirm');
  busyLabel = input('Working…');
  cancelLabel = input('Cancel');
  tone = input<'danger' | 'primary'>('primary');
  busy = input(false);

  confirm = output<void>();
  cancel = output<void>();

  constructor() {
    effect(() => {
      if (this.open()) {
        this.previouslyFocused = typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
        if (typeof document !== 'undefined') setTimeout(() => this.cancelButton?.nativeElement.focus(), 0);
      } else if (this.previouslyFocused?.isConnected) {
        this.previouslyFocused.focus();
        this.previouslyFocused = null;
      }
    });
  }

  @HostListener('document:keydown', ['$event'])
  onDialogKeydown(event: KeyboardEvent): void {
    if (!this.open()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (!this.busy()) this.cancel.emit();
      return;
    }
    if (event.key !== 'Tab') return;

    const dialog = this.dialog?.nativeElement;
    if (!dialog) return;
    const items = Array.from(dialog.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(item => item.offsetParent !== null);
    if (items.length === 0) {
      event.preventDefault();
      dialog.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  }
}
