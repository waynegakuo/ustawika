import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <div class="page-header">
      <div class="header-copy">
        @if (backRoute()) {
          <a class="back-link" [routerLink]="backRoute()">
            <span aria-hidden="true">&larr;</span>
            <span>{{ backLabel() }}</span>
          </a>
        }
        <h1>{{ title() }}</h1>
        @if (subtitle()) {
          <p class="subtitle">{{ subtitle() }}</p>
        }
      </div>
      <div class="header-actions">
        <ng-content />
      </div>
    </div>
  `,
  styles: `
    .page-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
      margin-bottom: 1.25rem;
    }

    .header-copy {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      max-width: 680px;

      h1 {
        margin: 0;
        font-size: 1.55rem;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: var(--color-ink);
        line-height: 1.2;
      }
    }

    .subtitle {
      margin: 0;
      font-size: 0.89rem;
      color: var(--color-text-muted);
    }

    .back-link {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      font-size: 0.83rem;
      font-weight: 600;
      color: var(--color-text-secondary);
      margin-bottom: 0.2rem;

      &:hover {
        color: var(--color-primary);
      }
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      flex-wrap: wrap;
    }
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string | undefined>(undefined);
  readonly backRoute = input<string | undefined>(undefined);
  readonly backLabel = input('Back');
}
