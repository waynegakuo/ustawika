import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiError, PriorAuthRequest } from '../../../shared/models';
import { DisplayDatePipe, LocalTimestampPipe } from '../../../shared/pipes';
import { PersonaService, PriorAuthApiService } from '../../../shared/services';
import {
  AlertBannerComponent,
  EmptyStateComponent,
  PageHeaderComponent,
  StatusBadgeComponent,
} from '../../../shared/ui';

type QueueTab = 'ACTIVE' | 'UNASSIGNED' | 'CLAIMED' | 'DECIDED';

@Component({
  selector: 'app-reviewer-queue',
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
  templateUrl: './reviewer-queue.component.html',
  styleUrl: './reviewer-queue.component.scss',
})
export class ReviewerQueueComponent {
  private readonly personaService = inject(PersonaService);
  private readonly api = inject(PriorAuthApiService);
  private readonly router = inject(Router);

  protected readonly activePersona = this.personaService.activePersona;
  protected readonly unassigned = signal<PriorAuthRequest[]>([]);
  protected readonly claimedByMe = signal<PriorAuthRequest[]>([]);
  protected readonly decidedByMe = signal<PriorAuthRequest[]>([]);
  protected readonly loading = signal(true);
  protected readonly claimingId = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly activeTab = signal<QueueTab>('ACTIVE');

  protected readonly conflictCount = computed(() => {
    const reviewer = this.activePersona();
    return this.unassigned().filter((r) => this.api.hasConflictForReviewer(reviewer, r.patientId))
      .length;
  });

  protected readonly visibleRequests = computed(() => {
    switch (this.activeTab()) {
      case 'UNASSIGNED':
        return this.unassigned();
      case 'CLAIMED':
        return this.claimedByMe();
      case 'DECIDED':
        return this.decidedByMe();
      case 'ACTIVE':
      default:
        return [...this.claimedByMe(), ...this.unassigned()];
    }
  });

  constructor() {
    effect(() => {
      const persona = this.personaService.activePersona();
      this.api.stateVersion();
      if (persona.role === 'REVIEWER') {
        void this.loadQueue(persona);
      }
    });
  }

  protected setTab(tab: QueueTab): void {
    this.activeTab.set(tab);
  }

  protected hasConflict(req: PriorAuthRequest): boolean {
    return this.api.hasConflictForReviewer(this.activePersona(), req.patientId);
  }

  protected formatProcedureCodes(req: PriorAuthRequest): string {
    return req.procedures.map((p) => p.code).join(', ');
  }

  protected async claimRequest(req: PriorAuthRequest): Promise<void> {
    if (this.hasConflict(req)) {
      return;
    }
    this.claimingId.set(req.id);
    this.errorMessage.set(null);
    try {
      await this.api.claimRequest(this.activePersona(), req.id);
      await this.router.navigate(['/reviewer/requests', req.id]);
    } catch (err) {
      this.errorMessage.set(
        err instanceof ApiError ? err.message : 'Unable to claim authorization request.',
      );
    } finally {
      this.claimingId.set(null);
    }
  }

  private async loadQueue(persona: ReturnType<PersonaService['activePersona']>): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const queue = await this.api.getReviewerQueue(persona);
      this.unassigned.set(queue.unassigned);
      this.claimedByMe.set(queue.claimedByMe);
      this.decidedByMe.set(queue.decidedByMe);
    } catch (err) {
      this.errorMessage.set(
        err instanceof ApiError ? err.message : 'Unable to load reviewer triage queue.',
      );
    } finally {
      this.loading.set(false);
    }
  }
}
