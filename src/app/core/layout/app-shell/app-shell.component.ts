import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { getRoleDefinition } from '../../config/role-registry';
import { Persona, RoleKey } from '../../../shared/models';
import { PersonaService, PriorAuthApiService } from '../../../shared/services';
import { ConfirmDialogComponent } from '../../../shared/ui';

interface PersonaGroup {
  role: RoleKey;
  roleLabel: string;
  personas: Persona[];
}

@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ConfirmDialogComponent],
  templateUrl: './app-shell.component.html',
  styleUrl: './app-shell.component.scss',
})
export class AppShellComponent {
  protected readonly personaService = inject(PersonaService);
  private readonly api = inject(PriorAuthApiService);

  protected readonly resetDialogOpen = signal(false);
  protected readonly resetting = signal(false);
  protected readonly resetFeedback = signal<string | null>(null);

  protected readonly activePersona = this.personaService.activePersona;
  protected readonly activeRoleDef = this.personaService.activeRoleDefinition;
  protected readonly activeClinic = this.personaService.activeClinic;

  protected readonly personaGroups = computed<PersonaGroup[]>(() => {
    const order: RoleKey[] = ['PROVIDER_OFFICE', 'REVIEWER', 'MEMBER', 'OPS_ADMIN'];
    return order
      .map((role) => ({
        role,
        roleLabel: getRoleDefinition(role).label,
        personas: this.personaService.personas.filter((p) => p.role === role),
      }))
      .filter((group) => group.personas.length > 0);
  });

  protected readonly hipaaBadgeLabel = computed(() =>
    this.activePersona().role === 'MEMBER' ? 'PHI Redacted' : 'PHI Isolated',
  );

  protected onPersonaChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.personaService.switchPersona(select.value);
  }

  protected openResetDialog(): void {
    this.resetDialogOpen.set(true);
  }

  protected closeResetDialog(): void {
    this.resetDialogOpen.set(false);
  }

  protected async confirmResetDemoData(): Promise<void> {
    this.resetting.set(true);
    try {
      await this.api.resetDemoData();
      this.resetDialogOpen.set(false);
      this.resetFeedback.set('Demo data restored to initial seed state.');
      setTimeout(() => this.resetFeedback.set(null), 4000);
    } finally {
      this.resetting.set(false);
    }
  }
}
