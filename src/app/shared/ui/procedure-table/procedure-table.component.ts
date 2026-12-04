import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MemberProcedureDTO, ProcedureLineItem } from '../../models';
import { StatusBadgeComponent } from '../status-badge/status-badge.component';

/**
 * Shared procedure line-item table.
 * Accepts either full ProcedureLineItem[] (Provider/Reviewer/Admin)
 * or strictly redacted MemberProcedureDTO[] (Member).
 */
@Component({
  selector: 'app-procedure-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StatusBadgeComponent],
  template: `
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th scope="col">CPT / HCPCS Code</th>
            <th scope="col">Requested Units</th>
            <th scope="col">Status</th>
            @if (showDenialReason()) {
              <th scope="col">Clinical Denial Reason</th>
            }
          </tr>
        </thead>
        <tbody>
          @for (proc of procedures(); track proc.id) {
            <tr>
              <td>
                <span class="code-chip mono">{{ proc.code }}</span>
              </td>
              <td>{{ proc.requestedUnits }}</td>
              <td>
                <app-status-badge [status]="proc.status" />
              </td>
              @if (showDenialReason()) {
                <td class="reason-cell">
                  @if (getDenialReason(proc); as reason) {
                    <span class="denial-text">{{ reason }}</span>
                  } @else {
                    <span class="muted">—</span>
                  }
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .code-chip {
      display: inline-block;
      padding: 0.16rem 0.5rem;
      border-radius: var(--radius-xs);
      background: var(--color-surface-muted);
      color: var(--color-ink);
      font-weight: 600;
    }

    .reason-cell {
      max-width: 420px;
    }

    .denial-text {
      color: var(--color-danger-text);
      font-size: 0.86rem;
    }

    .muted {
      color: var(--color-text-muted);
    }
  `,
})
export class ProcedureTableComponent {
  readonly procedures = input.required<readonly (ProcedureLineItem | MemberProcedureDTO)[]>();
  readonly showDenialReason = input(true);

  protected getDenialReason(proc: ProcedureLineItem | MemberProcedureDTO): string | undefined {
    return 'denialReason' in proc ? proc.denialReason : undefined;
  }
}
