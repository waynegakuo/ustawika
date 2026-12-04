export type RoleKey = 'PROVIDER_OFFICE' | 'REVIEWER' | 'MEMBER' | 'OPS_ADMIN';

export interface RoleNavItem {
  label: string;
  route: string;
  icon: 'queue' | 'plus' | 'requests' | 'shield' | 'user' | 'audit';
  exact?: boolean;
}

export interface RoleCapabilities {
  canSubmit: boolean;
  canClaim: boolean;
  canDecide: boolean;
  canReassign: boolean;
  canViewAuditLog: boolean;
  canViewClinicalNotes: boolean;
  globalReadScope: boolean;
}

export interface RoleDefinition {
  key: RoleKey;
  label: string;
  shortLabel: string;
  description: string;
  defaultRoute: string;
  routePrefix: string;
  navItems: readonly RoleNavItem[];
  capabilities: RoleCapabilities;
}

export interface Persona {
  id: string;
  displayName: string;
  subtitle: string;
  initials: string;
  role: RoleKey;
  clinicId?: string;
  memberId?: string;
  physicianId?: string;
}
