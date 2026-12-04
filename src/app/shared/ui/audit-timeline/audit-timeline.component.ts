import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { getRoleDefinition } from '../../../core/config/role-registry';
import { AuditEvent, RoleKey } from '../../models';
import { LocalTimestampPipe } from '../../pipes';
import { StatusBadgeComponent } from '../status-badge/status-badge.component';

/**
 * Immutable chronological Compliance Audit Timeline (FR-5.3).
 * Shared by Reviewer, Operations Admin, and future Compliance Auditor views.
 */
@Component({
  selector: 'app-audit-timeline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StatusBadgeComponent, LocalTimestampPipe],
  template: `
    <section class="card" aria-labelledby="audit-timeline-heading">
      <div class="card-header">
        <h2 id="audit-timeline-heading">Immutable Compliance Audit Trail</h2>
        <span class="entry-count">{{ events().length }} {{ events().length === 1 ? 'event' : 'events' }}</span>
      </div>

      <ol class="timeline">
        @for (event of events(); track event.id) {
          <li class="timeline-item">
            <div class="timeline-rail" aria-hidden="true">
              <span class="timeline-dot"></span>
            </div>
            <div class="timeline-body">
              <div class="timeline-top">
                <app-status-badge [status]="event.eventType" />
                <time class="timeline-time" [attr.datetime]="event.timestamp">
                  {{ event.timestamp | localTimestamp }}
                </time>
              </div>
              <p class="timeline-meta">{{ event.metadata }}</p>
              <div class="timeline-actor">
                <strong>{{ event.actorName }}</strong>
                <span class="actor-role">{{ getRoleLabel(event.actorRole) }}</span>
                <span class="actor-id mono">ID: {{ event.actorId }}</span>
              </div>
            </div>
          </li>
        }
      </ol>
    </section>
  `,
  styles: `
    .entry-count {
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--color-text-muted);
      background: var(--color-surface-muted);
      padding: 0.2rem 0.6rem;
      border-radius: var(--radius-pill);
    }

    .timeline {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
    }

    .timeline-item {
      display: grid;
      grid-template-columns: 20px 1fr;
      gap: 0.85rem;
      padding-bottom: 1.15rem;

      &:last-child {
        padding-bottom: 0;

        .timeline-rail::after {
          display: none;
        }
      }
    }

    .timeline-rail {
      position: relative;
      display: flex;
      justify-content: center;

      &::after {
        content: '';
        position: absolute;
        top: 16px;
        bottom: -4px;
        width: 2px;
        background: var(--color-border);
      }
    }

    .timeline-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--color-primary);
      border: 2px solid var(--color-primary-soft);
      margin-top: 5px;
      position: relative;
      z-index: 1;
    }

    .timeline-body {
      background: var(--color-surface-subtle);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: 0.8rem 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
    }

    .timeline-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      flex-wrap: wrap;
    }

    .timeline-time {
      font-size: 0.79rem;
      color: var(--color-text-muted);
      font-weight: 500;
    }

    .timeline-meta {
      margin: 0;
      font-size: 0.89rem;
      color: var(--color-text);
    }

    .timeline-actor {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
      font-size: 0.79rem;
      color: var(--color-text-secondary);
    }

    .actor-role {
      padding: 0.1rem 0.48rem;
      border-radius: var(--radius-pill);
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      font-weight: 600;
      font-size: 0.73rem;
    }

    .actor-id {
      color: var(--color-text-muted);
    }
  `,
})
export class AuditTimelineComponent {
  readonly events = input.required<readonly AuditEvent[]>();

  protected getRoleLabel(role: RoleKey): string {
    return getRoleDefinition(role).label;
  }
}
