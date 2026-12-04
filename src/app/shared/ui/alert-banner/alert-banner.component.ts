import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type AlertTone = 'error' | 'warning' | 'success' | 'info';

/**
 * Accessible alert banner announcing validation errors and state updates
 * with aria-live="polite" and semantic icon + text (NFR-4).
 */
@Component({
  selector: 'app-alert-banner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="alert"
      [class]="'alert alert--' + tone()"
      [attr.role]="tone() === 'error' ? 'alert' : 'status'"
      aria-live="polite"
      aria-atomic="true"
    >
      <div class="alert-body">
        @if (title()) {
          <strong class="alert-title">{{ title() }}</strong>
        }
        @if (message()) {
          <p class="alert-message">{{ message() }}</p>
        }
        <ng-content />
      </div>
    </div>
  `,
  styles: `
    .alert {
      border-radius: var(--radius-md);
      border: 1px solid transparent;
      padding: 0.9rem 1.1rem;
      font-size: 0.88rem;
      line-height: 1.45;
    }

    .alert-body {
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
    }

    .alert-title {
      font-weight: 700;
    }

    .alert-message {
      margin: 0;
    }

    .alert--error {
      background: var(--color-danger-bg);
      border-color: var(--color-danger-border);
      color: var(--color-danger-text);
    }

    .alert--warning {
      background: var(--color-warning-bg);
      border-color: var(--color-warning-border);
      color: var(--color-warning-text);
    }

    .alert--success {
      background: var(--color-success-bg);
      border-color: var(--color-success-border);
      color: var(--color-success-text);
    }

    .alert--info {
      background: var(--color-info-bg);
      border-color: var(--color-info-border);
      color: var(--color-info-text);
    }
  `,
})
export class AlertBannerComponent {
  readonly tone = input<AlertTone>('info');
  readonly title = input<string | undefined>(undefined);
  readonly message = input<string | undefined>(undefined);
}
