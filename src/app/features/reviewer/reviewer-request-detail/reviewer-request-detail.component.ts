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
import {
  ApiError,
  PriorAuthRequest,
  ProcedureDecisionInput,
  RequestStatus,
} from '../../../shared/models';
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
import { deriveRequestDecisionStatus } from '../../../shared/utils';

interface ProcedureDraftDecision {
  status: 'APPROVED' | 'DENIED' | null;
  denialReason: string;
}

@Component({
  selector: 'app-reviewer-request-detail',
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
  templateUrl: './reviewer-request-detail.component.html',
  styleUrl: './reviewer-request-detail.component.scss',
})
export class ReviewerRequestDetailComponent {
  readonly id = input.required<string>();

  private readonly personaService = inject(PersonaService);
  private readonly api = inject(PriorAuthApiService);

  protected readonly activePersona = this.personaService.activePersona;
  protected readonly request = signal<PriorAuthRequest | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly successMessage = signal<string | null>(null);

  /** Map keyed by procedure.id storing in-progress reviewer line-item selections */
  protected readonly drafts = signal<Record<string, ProcedureDraftDecision>>({});

  protected readonly isConflict = computed(() => {
    const req = this.request();
    return req ? this.api.hasConflictForReviewer(this.activePersona(), req.patientId) : false;
  });

  protected readonly isClaimedByMe = computed(() => {
    const req = this.request();
    return (
      req !== null &&
      req.status === 'CLAIMED' &&
      req.assignedReviewerId === this.activePersona().id &&
      !this.isConflict()
    );
  });

  protected readonly isFinalized = computed(() => {
    const status = this.request()?.status;
    return status === 'APPROVED' || status === 'DENIED' || status === 'PARTIALLY_APPROVED';
  });

  /**
   * Master Submit Decision enablement (FR-3.4):
   * Disabled until EVERY procedure row has Approved/Denied AND every Denied row has a non-empty reason.
   */
  protected readonly canSubmitDecision = computed(() => {
    const req = this.request();
    if (!req || !this.isClaimedByMe() || this.busy()) {
      return false;
    }

    const draftMap = this.drafts();
    return req.procedures.every((proc) => {
      const entry = draftMap[proc.id];
      if (!entry || (entry.status !== 'APPROVED' && entry.status !== 'DENIED')) {
        return false;
      }
      if (entry.status === 'DENIED') {
        return entry.denialReason.trim().length > 0;
      }
      return true;
    });
  });

  protected readonly previewOverallStatus = computed<
    Extract<RequestStatus, 'APPROVED' | 'DENIED' | 'PARTIALLY_APPROVED'> | null
  >(() => {
    const req = this.request();
    if (!req || !this.canSubmitDecision()) {
      return null;
    }
    const draftMap = this.drafts();
    const decisions = req.procedures.map((proc) => ({
      status: draftMap[proc.id]!.status as 'APPROVED' | 'DENIED',
    }));
    return deriveRequestDecisionStatus(decisions);
  });

  constructor() {
    effect(() => {
      const requestId = this.id();
      const persona = this.personaService.activePersona();
      this.api.stateVersion();
      if (persona.role === 'REVIEWER' && requestId) {
        void this.loadRequest(persona, requestId);
      }
    });
  }

  protected getDraft(procedureId: string): ProcedureDraftDecision {
    return this.drafts()[procedureId] ?? { status: null, denialReason: '' };
  }

  protected setProcedureDecision(procedureId: string, status: 'APPROVED' | 'DENIED'): void {
    this.drafts.update((current) => {
      const existing = current[procedureId] ?? { status: null, denialReason: '' };
      return {
        ...current,
        [procedureId]: {
          status,
          // FR-3.3: Selecting Approve clears/hides the denial reason requirement
          denialReason: status === 'APPROVED' ? '' : existing.denialReason,
        },
      };
    });
  }

  protected setDenialReason(procedureId: string, reason: string): void {
    this.drafts.update((current) => {
      const existing = current[procedureId] ?? { status: 'DENIED', denialReason: '' };
      return {
        ...current,
        [procedureId]: {
          ...existing,
          denialReason: reason,
        },
      };
    });
  }

  protected async claimCurrentRequest(): Promise<void> {
    const req = this.request();
    if (!req || this.isConflict()) {
      return;
    }
    this.busy.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    try {
      const claimed = await this.api.claimRequest(this.activePersona(), req.id);
      this.request.set(claimed);
      this.initDrafts(claimed);
      this.successMessage.set('Request claimed and locked to your review queue.');
    } catch (err) {
      this.errorMessage.set(
        err instanceof ApiError ? err.message : 'Unable to claim this request.',
      );
    } finally {
      this.busy.set(false);
    }
  }

  protected async submitAtomicDecision(): Promise<void> {
    const req = this.request();
    if (!req || !this.canSubmitDecision()) {
      return;
    }

    const draftMap = this.drafts();
    const decisions: ProcedureDecisionInput[] = req.procedures.map((proc) => {
      const entry = draftMap[proc.id]!;
      return {
        procedureId: proc.id,
        status: entry.status as 'APPROVED' | 'DENIED',
        denialReason: entry.status === 'DENIED' ? entry.denialReason.trim() : undefined,
      };
    });

    this.busy.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    try {
      const finalized = await this.api.submitDecision(this.activePersona(), req.id, { decisions });
      this.request.set(finalized);
      this.successMessage.set(
        `Decision submitted atomically. Request is now finalized as ${finalized.status.replace('_', ' ')} and immutable.`,
      );
    } catch (err) {
      this.errorMessage.set(
        err instanceof ApiError ? err.message : 'Unable to submit clinical decision.',
      );
    } finally {
      this.busy.set(false);
    }
  }

  private initDrafts(record: PriorAuthRequest): void {
    const next: Record<string, ProcedureDraftDecision> = {};
    for (const proc of record.procedures) {
      next[proc.id] = {
        status: proc.status === 'APPROVED' || proc.status === 'DENIED' ? proc.status : null,
        denialReason: proc.denialReason ?? '',
      };
    }
    this.drafts.set(next);
  }

  private async loadRequest(
    persona: ReturnType<PersonaService['activePersona']>,
    requestId: string,
  ): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const record = await this.api.getReviewerRequestById(persona, requestId);
      this.request.set(record);
      this.initDrafts(record);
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
