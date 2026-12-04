import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError, PriorAuthRequest, ReviewerWorkloadSummary } from '../../../shared/models';
import { DisplayDatePipe, LocalTimestampPipe } from '../../../shared/pipes';
import { PersonaService, PriorAuthApiService } from '../../../shared/services';
import {
  AlertBannerComponent,
  EmptyStateComponent,
  PageHeaderComponent,
  StatusBadgeComponent,
} from '../../../shared/ui';

type OpsStatusFilter = 'ALL' | 'UNASSIGNED' | 'CLAIMED' | 'DECIDED';

@Component({
  selector: 'app-ops-dashboard',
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
  templateUrl: './ops-dashboard.component.html',
  styleUrl: './ops-dashboard.component.scss',
})
export class OpsDashboardComponent {
  private readonly personaService = inject(PersonaService);
  private readonly api = inject(PriorAuthApiService);

  protected readonly requests = signal<PriorAuthRequest[]>([]);
  protected readonly workloads = signal<ReviewerWorkloadSummary[]>([]);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly statusFilter = signal<OpsStatusFilter>('ALL');

  protected readonly counts = computed(() => {
    const list = this.requests();
    const unassigned = list.filter((r) => r.status === 'UNASSIGNED').length;
    const claimed = list.filter((r) => r.status === 'CLAIMED').length;
    const decided = list.filter(
      (r) =>
        r.status === 'APPROVED' || r.status === 'DENIED' || r.status === 'PARTIALLY_APPROVED',
    ).length;
    return { all: list.length, unassigned, claimed, decided };
  });

  protected readonly maxClaimedCount = computed(() =>
    Math.max(1, ...this.workloads().map((w) => w.claimedCount)),
  );

  protected readonly filteredRequests = computed(() => {
    const filter = this.statusFilter();
    const list = this.requests();
    switch (filter) {
      case 'UNASSIGNED':
        return list.filter((r) => r.status === 'UNASSIGNED');
      case 'CLAIMED':
        return list.filter((r) => r.status === 'CLAIMED');
      case 'DECIDED':
        return list.filter(
          (r) =>
            r.status === 'APPROVED' || r.status === 'DENIED' || r.status === 'PARTIALLY_APPROVED',
        );
      case 'ALL':
      default:
        return list;
    }
  });

  constructor() {
    effect(() => {
      const persona = this.personaService.activePersona();
      this.api.stateVersion();
      if (persona.role === 'OPS_ADMIN') {
        void this.loadOverview(persona);
      }
    });
  }

  protected setFilter(next: OpsStatusFilter): void {
    this.statusFilter.set(next);
  }

  protected workloadBarPercent(claimedCount: number): number {
    return Math.round((claimedCount / this.maxClaimedCount()) * 100);
  }

  private async loadOverview(
    persona: ReturnType<PersonaService['activePersona']>,
  ): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const [allRequests, reviewerWorkloads] = await Promise.all([
        this.api.getAllRequests(persona),
        this.api.getReviewerWorkloads(persona),
      ]);
      this.requests.set(allRequests);
      this.workloads.set(reviewerWorkloads);
    } catch (err) {
      this.errorMessage.set(
        err instanceof ApiError ? err.message : 'Unable to load operations overview.',
      );
    } finally {
      this.loading.set(false);
    }
  }
}
