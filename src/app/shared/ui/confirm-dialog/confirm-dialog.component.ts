import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';

/**
 * Reusable accessible confirmation modal built on native HTML <dialog>.
 * Used for the >30 units soft guardrail (FR-2.5) and Reset Demo Data (FR-1.3).
 */
@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialogEl
      class="confirm-dialog"
      [attr.aria-labelledby]="titleId"
      (cancel)="onNativeCancel($event)"
    >
      <div class="dialog-inner">
        <div class="dialog-header">
          <h2 [id]="titleId">{{ title() }}</h2>
        </div>

        <div class="dialog-content">
          @if (description()) {
            <p class="dialog-desc">{{ description() }}</p>
          }
          <ng-content />
        </div>

        <div class="dialog-actions">
          <button type="button" class="btn btn-secondary" (click)="cancelled.emit()">
            {{ cancelLabel() }}
          </button>
          <button
            type="button"
            class="btn"
            [class.btn-danger]="tone() === 'danger'"
            [class.btn-primary]="tone() !== 'danger'"
            (click)="confirmed.emit()"
          >
            {{ confirmLabel() }}
          </button>
        </div>
      </div>
    </dialog>
  `,
  styles: `
    .confirm-dialog {
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      padding: 0;
      width: min(490px, calc(100vw - 2rem));
      box-shadow: var(--shadow-lg);
      background: var(--color-surface);
      color: var(--color-text);

      &::backdrop {
        background: rgb(15 27 51 / 0.44);
        backdrop-filter: blur(2px);
      }
    }

    .dialog-inner {
      padding: 1.4rem 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .dialog-header h2 {
      margin: 0;
      font-size: 1.1rem;
      font-weight: 700;
      color: var(--color-text);
    }

    .dialog-desc {
      margin: 0 0 0.6rem;
      color: var(--color-text-secondary);
      font-size: 0.9rem;
    }

    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.65rem;
      padding-top: 0.4rem;
    }
  `,
})
export class ConfirmDialogComponent {
  readonly open = input.required<boolean>();
  readonly title = input.required<string>();
  readonly description = input<string | undefined>(undefined);
  readonly confirmLabel = input('Confirm');
  readonly cancelLabel = input('Cancel');
  readonly tone = input<'primary' | 'danger'>('primary');

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  protected readonly titleId = `dialog-title-${Math.random().toString(36).slice(2, 8)}`;
  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('dialogEl');

  constructor() {
    effect(() => {
      const isOpen = this.open();
      const el = this.dialogRef()?.nativeElement;
      if (!el) {
        return;
      }

      if (isOpen && !el.open) {
        if (typeof el.showModal === 'function') {
          el.showModal();
        } else {
          el.setAttribute('open', '');
        }
      } else if (!isOpen && el.open) {
        if (typeof el.close === 'function') {
          el.close();
        } else {
          el.removeAttribute('open');
        }
      }
    });
  }

  protected onNativeCancel(event: Event): void {
    event.preventDefault();
    this.cancelled.emit();
  }
}
