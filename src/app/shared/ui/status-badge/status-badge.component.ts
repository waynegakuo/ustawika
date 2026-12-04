import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AuditEventType, ProcedureDecisionStatus, RequestStatus } from '../../models';

export type BadgeStatus =
  | RequestStatus
  | ProcedureDecisionStatus
  | AuditEventType
  | 'CONFLICT'
  | 'HIGH_UNITS';

interface BadgePresentation {
  label: string;
  tone: 'success' | 'danger' | 'warning' | 'info' | 'neutral' | 'partial';
  icon: 'check' | 'x' | 'clock' | 'partial' | 'alert' | 'user' | 'swap' | 'send';
}

const BADGE_MAP: Record<BadgeStatus, BadgePresentation> = {
  UNASSIGNED: { label: 'Unassigned', tone: 'neutral', icon: 'clock' },
  CLAIMED: { label: 'Claimed', tone: 'warning', icon: 'user' },
  APPROVED: { label: 'Approved', tone: 'success', icon: 'check' },
  DENIED: { label: 'Denied', tone: 'danger', icon: 'x' },
  PARTIALLY_APPROVED: { label: 'Partially Approved', tone: 'partial', icon: 'partial' },
  PENDING: { label: 'Pending', tone: 'neutral', icon: 'clock' },
  CONFLICT: { label: 'Conflict of Interest: Treating Provider', tone: 'danger', icon: 'alert' },
  HIGH_UNITS: { label: 'High Units (>30)', tone: 'warning', icon: 'alert' },
  SUBMITTED: { label: 'Submitted', tone: 'info', icon: 'send' },
  REASSIGNED: { label: 'Reassigned', tone: 'partial', icon: 'swap' },
  DECIDED: { label: 'Decided', tone: 'success', icon: 'check' },
};

/**
 * WCAG 2.1 AA status indicator pairing semantic color, icon, and clear text label (NFR-4).
 */
@Component({
  selector: 'app-status-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="badge" [class]="'badge badge--' + presentation().tone">
      <svg
        class="badge-icon"
        viewBox="0 0 16 16"
        width="13"
        height="13"
        fill="none"
        aria-hidden="true"
      >
        @switch (presentation().icon) {
          @case ('check') {
            <path
              d="M3.5 8.5L6.5 11.5L12.5 4.5"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          }
          @case ('x') {
            <path
              d="M4.5 4.5L11.5 11.5M11.5 4.5L4.5 11.5"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
            />
          }
          @case ('clock') {
            <circle cx="8" cy="8" r="5.5" stroke="currentColor" stroke-width="1.5" />
            <path d="M8 5v3.2l2.1 1.3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
          }
          @case ('partial') {
            <circle cx="8" cy="8" r="5.5" stroke="currentColor" stroke-width="1.5" />
            <path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor" />
          }
          @case ('alert') {
            <path
              d="M8 2.3L14 13H2L8 2.3Z"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linejoin="round"
            />
            <path d="M8 6.2v3.2M8 11.2h.01" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
          }
          @case ('user') {
            <circle cx="8" cy="5.5" r="2.5" stroke="currentColor" stroke-width="1.5" />
            <path
              d="M3.2 13c.7-2.2 2.5-3.3 4.8-3.3s4.1 1.1 4.8 3.3"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            />
          }
          @case ('swap') {
            <path
              d="M3 6h10l-2.5-2.5M13 10H3l2.5 2.5"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          }
          @case ('send') {
            <path
              d="M2.5 8L13.5 3L10.5 13.5L7.5 9.2L2.5 8Z"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
          }
        }
      </svg>
      <span>{{ customLabel() || presentation().label }}</span>
    </span>
  `,
  styles: `
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      padding: 0.24rem 0.65rem;
      border-radius: var(--radius-pill);
      font-size: 0.77rem;
      font-weight: 600;
      line-height: 1.25;
      border: 1px solid transparent;
      white-space: nowrap;
    }

    .badge-icon {
      flex-shrink: 0;
    }

    .badge--success {
      background: var(--color-success-bg);
      color: var(--color-success-text);
      border-color: var(--color-success-border);
    }

    .badge--danger {
      background: var(--color-danger-bg);
      color: var(--color-danger-text);
      border-color: var(--color-danger-border);
    }

    .badge--warning {
      background: var(--color-warning-bg);
      color: var(--color-warning-text);
      border-color: var(--color-warning-border);
    }

    .badge--info {
      background: var(--color-info-bg);
      color: var(--color-info-text);
      border-color: var(--color-info-border);
    }

    .badge--neutral {
      background: var(--color-neutral-bg);
      color: var(--color-neutral-text);
      border-color: var(--color-neutral-border);
    }

    .badge--partial {
      background: var(--color-partial-bg);
      color: var(--color-partial-text);
      border-color: var(--color-partial-border);
    }
  `,
})
export class StatusBadgeComponent {
  readonly status = input.required<BadgeStatus>();
  readonly customLabel = input<string | undefined>(undefined);

  protected readonly presentation = computed(() => BADGE_MAP[this.status()]);
}
