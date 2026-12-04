import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { RoleKey } from '../../shared/models';
import { PersonaService } from '../../shared/services';

/**
 * Functional route guard restricting access to authorized roles (FR-1.2).
 * Redirects unauthorized visits safely to the active persona's default landing route.
 */
export function roleGuard(allowedRoles: readonly RoleKey[]): CanActivateFn {
  return () => {
    const personaService = inject(PersonaService);
    const router = inject(Router);
    const currentRole = personaService.activeRole();

    if (allowedRoles.includes(currentRole)) {
      return true;
    }

    return router.parseUrl(personaService.activeRoleDefinition().defaultRoute);
  };
}

/**
 * Redirects root or unknown routes directly to the active persona's default route.
 */
export const defaultRoleRedirectGuard: CanActivateFn = () => {
  const personaService = inject(PersonaService);
  const router = inject(Router);
  return router.parseUrl(personaService.activeRoleDefinition().defaultRoute);
};
