import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError, PriorAuthRequest, RequestStatus } from '../../../shared/models';
import { DisplayDatePipe, LocalTimestampPipe } from '../../../shared/pipes';
import { PersonaService, PriorAuthApiService } from '../../../shared/services';
import {
  AlertBannerComponent,
  EmptyStateComponent,
  PageHeaderComponent,
  StatusBadgeComponent,
} from '../../../shared/ui';

type StatusFilter = 'ALL' | 'OPEN' | 'APPROVED' | 'PARTIALLY_APPROVED' | 'DENIED';

@Component({
  selector: 'app-provider-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    PageHeaderComponent,
    StatusBadgeComponent,
    AlertBannerComponent,
    EmptyStateComponent,
    DisplayDatePipe,
    LocalTimestampPipe,
  ],
  templateUrl: './provider-dashboard.component.html',
  styleUrl: './provider-dashboard.component.scss',
})
export class ProviderDashboardComponent {
  private readonly personaService = inject(PersonaService);
  private readonly api = inject(PriorAuthApiService);

  protected readonly activeClinic = this.personaService.activeClinic;
  protected readonly requests = signal<PriorAuthRequest[]>([]);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly filter = signal<StatusFilter>('ALL');

  protected readonly counts = computed(() => {
    const list = this.requests();
    return {
      all: list.length,
      open: list.filter((r) => r.status === 'UNASSIGNED' || r.status === 'CLAIMED').length,
      approved: list.filter((r) => r.status === 'APPROVED').length,
      partial: list.filter((r) => r.status === 'PARTIALLY_APPROVED').length,
      denied: list.filter((r) => r.status === 'DENIED').length,
    };
  });

  protected readonly filteredRequests = computed(() => {
    const f = this.filter();
    const list = this.requests();
    if (f === 'ALL') {
      return list;
    }
    if (f === 'OPEN') {
      return list.filter((r) => r.status === 'UNASSIGNED' || r.status === 'CLAIMED');
    }
    return list.filter((r) => r.status === f);
  });

  constructor() {
    effect(() => {
      const persona = this.personaService.activePersona();
      this.api.stateVersion();
      if (persona.role === 'PROVIDER_OFFICE') {
        void this.loadRequests(persona);
      }
    });
  }

  protected setFilter(next: StatusFilter): void {
    this.filter.set(next);
  }

  protected formatProcedureCodes(req: PriorAuthRequest): string {
    return req.procedures.map((p) => p.code).join(', ');
  }

  private async loadRequests(persona: ReturnType<PersonaService['activePersona']>): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const records = await this.api.getProviderRequests(persona);
      this.requests.set(records);
    } catch (err) {
      this.errorMessage.set(
        err instanceof ApiError ? err.message : 'Unable to load clinic authorization requests.',
      );
    } finally {
      this.loading.set(false);
    }
  }
}
