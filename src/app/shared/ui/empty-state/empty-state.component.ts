import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="empty-state" [attr.aria-busy]="loading()">
      <p class="empty-title">{{ title() }}</p>
      @if (description()) {
        <p class="empty-desc">{{ description() }}</p>
      }
      <ng-content />
    </div>
  `,
  styles: `
    .empty-state {
      text-align: center;
      padding: 2.5rem 1.5rem;
      border: 1px dashed var(--color-border-strong);
      border-radius: var(--radius-lg);
      background: var(--color-surface-subtle);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.5rem;
    }

    .empty-title {
      margin: 0;
      font-size: 0.98rem;
      font-weight: 600;
      color: var(--color-text);
    }

    .empty-desc {
      margin: 0;
      max-width: 440px;
      font-size: 0.87rem;
      color: var(--color-text-muted);
    }
  `,
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly description = input<string | undefined>(undefined);
  readonly loading = input(false);
}
