import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { ApiError, PriorAuthRequest } from '../../../shared/models';
import { DisplayDatePipe, LocalTimestampPipe } from '../../../shared/pipes';
import { PersonaService, PriorAuthApiService } from '../../../shared/services';
import {
  AlertBannerComponent,
  EmptyStateComponent,
  PageHeaderComponent,
  ProcedureTableComponent,
  StatusBadgeComponent,
} from '../../../shared/ui';

@Component({
  selector: 'app-provider-request-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PageHeaderComponent,
    StatusBadgeComponent,
    ProcedureTableComponent,
    AlertBannerComponent,
    EmptyStateComponent,
    DisplayDatePipe,
    LocalTimestampPipe,
  ],
  template: `
    <div class="stack-lg">
      <app-page-header
        [title]="request() ? request()!.requestNumber : 'Authorization Request'"
        [subtitle]="request() ? 'Patient: ' + request()!.patientName : undefined"
        backRoute="/provider/requests"
        backLabel="Back to Clinic Requests"
      >
        @if (request(); as req) {
          <app-status-badge [status]="req.status" />
        }
      </app-page-header>

      @if (loading()) {
        <app-empty-state title="Loading request details..." [loading]="true" />
      } @else if (errorMessage(); as error) {
        <app-alert-banner tone="error" title="Unable to view request" [message]="error" />
      } @else if (request(); as req) {
        <section class="card stack-md" aria-label="Request summary">
          <div class="card-header">
            <h2>Request Overview</h2>
            <span class="mono uuid-label">UUID: {{ req.id }}</span>
          </div>

          <dl class="meta-grid">
            <div class="meta-item">
              <dt>Patient</dt>
              <dd>{{ req.patientName }}</dd>
            </div>
            <div class="meta-item">
              <dt>Submitting Clinic</dt>
              <dd>{{ req.clinicName }} ({{ req.clinicTimezone }})</dd>
            </div>
            <div class="meta-item">
              <dt>Primary ICD-10</dt>
              <dd class="mono">{{ req.primaryDiagnosisCode }}</dd>
            </div>
            <div class="meta-item">
              <dt>Planned Date of Service</dt>
              <dd>{{ req.plannedDateOfService | displayDate }}</dd>
            </div>
            <div class="meta-item">
              <dt>Submitted At</dt>
              <dd>{{ req.submittedAt | localTimestamp }}</dd>
            </div>
            @if (req.decidedAt) {
              <div class="meta-item">
                <dt>Decision Finalized</dt>
                <dd>{{ req.decidedAt | localTimestamp }}</dd>
              </div>
            }
          </dl>

          @if (req.clinicalNote) {
            <div class="clinical-note-box">
              <span class="note-label">Clinical Note</span>
              <p>{{ req.clinicalNote }}</p>
            </div>
          }
        </section>

        <section class="card stack-md" aria-label="Requested procedures and outcomes">
          <div class="card-header">
            <h2>Requested Procedures &amp; Outcomes</h2>
          </div>
          <app-procedure-table [procedures]="req.procedures" [showDenialReason]="true" />
        </section>
      }
    </div>
  `,
  styles: `
    .uuid-label {
      font-size: 0.76rem;
      color: var(--color-text-muted);
    }

    .clinical-note-box {
      background: var(--color-surface-subtle);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: 0.9rem 1rem;

      p {
        margin: 0.3rem 0 0;
        font-size: 0.9rem;
        color: var(--color-text-secondary);
      }
    }

    .note-label {
      font-size: 0.74rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--color-text-muted);
    }
  `,
})
export class ProviderRequestDetailComponent {
  readonly id = input.required<string>();

  private readonly personaService = inject(PersonaService);
  private readonly api = inject(PriorAuthApiService);

  protected readonly request = signal<PriorAuthRequest | null>(null);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);

  constructor() {
    effect(() => {
      const requestId = this.id();
      const persona = this.personaService.activePersona();
      this.api.stateVersion();
      if (persona.role === 'PROVIDER_OFFICE' && requestId) {
        void this.load(persona, requestId);
      }
    });
  }

  private async load(
    persona: ReturnType<PersonaService['activePersona']>,
    requestId: string,
  ): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const record = await this.api.getProviderRequestById(persona, requestId);
      this.request.set(record);
    } catch (err) {
      this.request.set(null);
      this.errorMessage.set(
        err instanceof ApiError ? err.message : 'Unable to load authorization request.',
      );
    } finally {
      this.loading.set(false);
    }
  }
}
