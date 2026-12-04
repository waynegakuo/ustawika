import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiError, Persona, PriorAuthRequest } from '../../../shared/models';
import { DisplayDatePipe, LocalTimestampPipe } from '../../../shared/pipes';
import { PersonaService, PriorAuthApiService } from '../../../shared/services';
import {
  AlertBannerComponent,
  AuditTimelineComponent,
  EmptyStateComponent,
  PageHeaderComponent,
  ProcedureTableComponent,
  StatusBadgeComponent,
} from '../../../shared/ui';

interface ReassignOption {
  reviewer: Persona;
  isCurrentAssignee: boolean;
  hasConflict: boolean;
  disabled: boolean;
  labelSuffix: string;
}

@Component({
  selector: 'app-ops-request-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    PageHeaderComponent,
    StatusBadgeComponent,
    AlertBannerComponent,
    EmptyStateComponent,
    ProcedureTableComponent,
    AuditTimelineComponent,
    DisplayDatePipe,
    LocalTimestampPipe,
  ],
  templateUrl: './ops-request-detail.component.html',
  styleUrl: './ops-request-detail.component.scss',
})
export class OpsRequestDetailComponent {
  readonly id = input.required<string>();

  private readonly personaService = inject(PersonaService);
  private readonly api = inject(PriorAuthApiService);

  protected readonly request = signal<PriorAuthRequest | null>(null);
  protected readonly loading = signal(true);
  protected readonly reassigning = signal(false);
  protected readonly selectedReviewerId = signal('');
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly successMessage = signal<string | null>(null);

  protected readonly reassignOptions = computed<ReassignOption[]>(() => {
    const req = this.request();
    if (!req) {
      return [];
    }

    return this.personaService.reviewerPersonas().map((reviewer) => {
      const isCurrentAssignee = reviewer.id === req.assignedReviewerId;
      const hasConflict = this.api.hasConflictForReviewer(reviewer, req.patientId);
      const disabled = isCurrentAssignee || hasConflict;

      let labelSuffix = '';
      if (isCurrentAssignee) {
        labelSuffix = ' (Currently assigned)';
      } else if (hasConflict) {
        labelSuffix = ' (Blocked — Treating Provider Conflict)';
      }

      return {
        reviewer,
        isCurrentAssignee,
        hasConflict,
        disabled,
        labelSuffix,
      };
    });
  });

  protected readonly canReassign = computed(() => {
    const req = this.request();
    const targetId = this.selectedReviewerId();
    if (!req || req.status !== 'CLAIMED' || !targetId || this.reassigning()) {
      return false;
    }
    const option = this.reassignOptions().find((o) => o.reviewer.id === targetId);
    return option !== undefined && !option.disabled;
  });

  constructor() {
    effect(() => {
      const requestId = this.id();
      const persona = this.personaService.activePersona();
      this.api.stateVersion();
      if (persona.role === 'OPS_ADMIN' && requestId) {
        void this.loadRequest(persona, requestId);
      }
    });
  }

  protected async submitReassignment(): Promise<void> {
    const req = this.request();
    const targetId = this.selectedReviewerId();
    if (!req || !this.canReassign()) {
      return;
    }

    this.reassigning.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    try {
      const updated = await this.api.reassignRequest(
        this.personaService.activePersona(),
        req.id,
        targetId,
      );
      this.request.set(updated);
      this.selectedReviewerId.set('');
      this.successMessage.set(
        `Request reassigned to ${updated.assignedReviewerName}. Audit trail updated.`,
      );
    } catch (err) {
      this.errorMessage.set(
        err instanceof ApiError ? err.message : 'Unable to reassign this request.',
      );
    } finally {
      this.reassigning.set(false);
    }
  }

  private async loadRequest(
    persona: ReturnType<PersonaService['activePersona']>,
    requestId: string,
  ): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const record = await this.api.getAdminRequestById(persona, requestId);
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
