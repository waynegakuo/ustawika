import { Routes } from '@angular/router';
import { defaultRoleRedirectGuard, roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: 'provider',
    canActivate: [roleGuard(['PROVIDER_OFFICE'])],
    loadChildren: () =>
      import('./features/provider/provider.routes').then((m) => m.PROVIDER_ROUTES),
  },
  {
    path: 'reviewer',
    canActivate: [roleGuard(['REVIEWER'])],
    loadChildren: () =>
      import('./features/reviewer/reviewer.routes').then((m) => m.REVIEWER_ROUTES),
  },
  {
    path: 'member',
    canActivate: [roleGuard(['MEMBER'])],
    loadChildren: () =>
      import('./features/member/member.routes').then((m) => m.MEMBER_ROUTES),
  },
  {
    path: 'ops-admin',
    canActivate: [roleGuard(['OPS_ADMIN'])],
    loadChildren: () =>
      import('./features/ops-admin/ops-admin.routes').then((m) => m.OPS_ADMIN_ROUTES),
  },
  {
    path: '',
    pathMatch: 'full',
    canActivate: [defaultRoleRedirectGuard],
    children: [],
  },
  {
    path: '**',
    canActivate: [defaultRoleRedirectGuard],
    children: [],
  },
];
