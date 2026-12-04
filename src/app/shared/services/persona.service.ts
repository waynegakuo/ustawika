import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { getRoleDefinition } from '../../core/config/role-registry';
import { SEED_CLINICS, SEED_PERSONAS } from '../../core/seed/demo-seed.data';
import { Clinic, Persona, RoleDefinition, RoleKey } from '../models';
import { StorageService } from './storage.service';

const ACTIVE_PERSONA_STORAGE_KEY = 'ustawika_active_persona_id_v1';

@Injectable({ providedIn: 'root' })
export class PersonaService {
  private readonly storage = inject(StorageService);
  private readonly router = inject(Router);

  readonly personas: readonly Persona[] = SEED_PERSONAS;
  readonly clinics: readonly Clinic[] = SEED_CLINICS;

  private readonly activePersonaId = signal<string>(this.loadInitialPersonaId());

  readonly activePersona = computed<Persona>(() => {
    const id = this.activePersonaId();
    return this.personas.find((p) => p.id === id) ?? this.personas[0];
  });

  readonly activeRole = computed<RoleKey>(() => this.activePersona().role);

  readonly activeRoleDefinition = computed<RoleDefinition>(() =>
    getRoleDefinition(this.activeRole()),
  );

  readonly activeClinic = computed<Clinic | undefined>(() => {
    const clinicId = this.activePersona().clinicId;
    return clinicId ? this.clinics.find((c) => c.id === clinicId) : undefined;
  });

  readonly reviewerPersonas = computed<readonly Persona[]>(() =>
    this.personas.filter((p) => p.role === 'REVIEWER'),
  );

  /**
   * Switches active persona, persists selection, and immediately redirects
   * to the role's default landing route (FR-1.1 & FR-1.2).
   */
  switchPersona(personaId: string): void {
    const target = this.personas.find((p) => p.id === personaId);
    if (!target) {
      return;
    }

    this.activePersonaId.set(target.id);
    this.storage.setItem(ACTIVE_PERSONA_STORAGE_KEY, target.id);

    const targetRoute = getRoleDefinition(target.role).defaultRoute;
    void this.router.navigateByUrl(targetRoute);
  }

  /**
   * Sets active persona without navigation (useful in unit tests or guard sync).
   */
  setPersonaSilently(personaId: string): void {
    const target = this.personas.find((p) => p.id === personaId);
    if (!target) {
      return;
    }
    this.activePersonaId.set(target.id);
    this.storage.setItem(ACTIVE_PERSONA_STORAGE_KEY, target.id);
  }

  private loadInitialPersonaId(): string {
    const stored = this.storage.getItem<string>(ACTIVE_PERSONA_STORAGE_KEY);
    if (stored && this.personas.some((p) => p.id === stored)) {
      return stored;
    }
    return this.personas[0].id;
  }
}
