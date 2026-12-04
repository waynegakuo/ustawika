import { RoleCapabilities, RoleDefinition, RoleKey } from '../../shared/models';

/**
 * Central Role Registry (NFR-2).
 * Navigation links, route guards, default landing routes, and capability checks
 * derive exclusively from this registry so adding Phase 2 roles (e.g., AUDITOR)
 * requires no changes to existing role components.
 */
export const ROLE_REGISTRY: Readonly<Record<RoleKey, RoleDefinition>> = {
  PROVIDER_OFFICE: {
    key: 'PROVIDER_OFFICE',
    label: 'Provider Office',
    shortLabel: 'Provider',
    description: 'Submit prior authorization requests for clinic-linked patients and track outcomes.',
    defaultRoute: '/provider/requests',
    routePrefix: 'provider',
    navItems: [
      { label: 'Clinic Requests', route: '/provider/requests', icon: 'requests', exact: true },
      { label: 'New Authorization', route: '/provider/new', icon: 'plus', exact: true },
    ],
    capabilities: {
      canSubmit: true,
      canClaim: false,
      canDecide: false,
      canReassign: false,
      canViewAuditLog: false,
      canViewClinicalNotes: true,
      globalReadScope: false,
    },
  },
  REVIEWER: {
    key: 'REVIEWER',
    label: 'Clinical Reviewer',
    shortLabel: 'Reviewer',
    description: 'Triage unassigned requests, enforce conflict checks, and issue atomic decisions.',
    defaultRoute: '/reviewer/queue',
    routePrefix: 'reviewer',
    navItems: [
      { label: 'Triage Queue', route: '/reviewer/queue', icon: 'queue', exact: true },
    ],
    capabilities: {
      canSubmit: false,
      canClaim: true,
      canDecide: true,
      canReassign: false,
      canViewAuditLog: true,
      canViewClinicalNotes: true,
      globalReadScope: false,
    },
  },
  MEMBER: {
    key: 'MEMBER',
    label: 'Member (Patient)',
    shortLabel: 'Member',
    description: 'Track upcoming procedure approval statuses with strict PHI redaction.',
    defaultRoute: '/member/authorizations',
    routePrefix: 'member',
    navItems: [
      { label: 'My Authorizations', route: '/member/authorizations', icon: 'user', exact: true },
    ],
    capabilities: {
      canSubmit: false,
      canClaim: false,
      canDecide: false,
      canReassign: false,
      canViewAuditLog: false,
      canViewClinicalNotes: false,
      globalReadScope: false,
    },
  },
  OPS_ADMIN: {
    key: 'OPS_ADMIN',
    label: 'Operations Admin',
    shortLabel: 'Ops Admin',
    description: 'Monitor reviewer workloads across clinics, reassign cases, and inspect audit trails.',
    defaultRoute: '/ops-admin/overview',
    routePrefix: 'ops-admin',
    navItems: [
      { label: 'Operations Overview', route: '/ops-admin/overview', icon: 'shield', exact: true },
    ],
    capabilities: {
      canSubmit: false,
      canClaim: false,
      canDecide: false,
      canReassign: true,
      canViewAuditLog: true,
      canViewClinicalNotes: true,
      globalReadScope: true,
    },
  },
};

export function getRoleDefinition(role: RoleKey): RoleDefinition {
  return ROLE_REGISTRY[role];
}

export function getDefaultRouteForRole(role: RoleKey): string {
  return ROLE_REGISTRY[role].defaultRoute;
}

export function roleHasCapability(role: RoleKey, capability: keyof RoleCapabilities): boolean {
  return ROLE_REGISTRY[role].capabilities[capability];
}
