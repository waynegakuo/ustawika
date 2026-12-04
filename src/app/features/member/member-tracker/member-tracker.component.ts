import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { ApiError, MemberRequestDTO, RequestStatus } from '../../../shared/models';
import { DisplayDatePipe } from '../../../shared/pipes';
import { PersonaService, PriorAuthApiService } from '../../../shared/services';
import {
  AlertBannerComponent,
  BadgeStatus,
  EmptyStateComponent,
  PageHeaderComponent,
  ProcedureTableComponent,
  StatusBadgeComponent,
} from '../../../shared/ui';

@Component({
  selector: 'app-member-tracker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PageHeaderComponent,
    StatusBadgeComponent,
    ProcedureTableComponent,
    AlertBannerComponent,
    EmptyStateComponent,
    DisplayDatePipe,
  ],
  templateUrl: './member-tracker.component.html',
  styleUrl: './member-tracker.component.scss',
})
export class MemberTrackerComponent {
  private readonly personaService = inject(PersonaService);
  private readonly api = inject(PriorAuthApiService);

  protected readonly activePersona = this.personaService.activePersona;
  /** Strictly typed to MemberRequestDTO — contains zero clinical notes, denial reasons, reviewer names, or audit logs */
  protected readonly authorizations = signal<readonly MemberRequestDTO[]>([]);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly procedureCounts = computed(() => {
    const allProcs = this.authorizations().flatMap((r) => r.procedures);
    return {
      totalRequests: this.authorizations().length,
      approved: allProcs.filter((p) => p.status === 'APPROVED').length,
      pending: allProcs.filter((p) => p.status === 'PENDING').length,
      denied: allProcs.filter((p) => p.status === 'DENIED').length,
    };
  });

  constructor() {
    effect(() => {
      const persona = this.personaService.activePersona();
      this.api.stateVersion();
      if (persona.role === 'MEMBER') {
        void this.loadAuthorizations(persona);
      }
    });
  }

  protected mapMemberBadgeStatus(status: RequestStatus): BadgeStatus {
    if (status === 'UNASSIGNED' || status === 'CLAIMED') {
      return 'PENDING';
    }
    return status;
  }

  private async loadAuthorizations(
    persona: ReturnType<PersonaService['activePersona']>,
  ): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const dtos = await this.api.getMemberRequests(persona);
      this.authorizations.set(dtos);
    } catch (err) {
      this.errorMessage.set(
        err instanceof ApiError ? err.message : 'Unable to load your authorization status.',
      );
    } finally {
      this.loading.set(false);
    }
  }
}
