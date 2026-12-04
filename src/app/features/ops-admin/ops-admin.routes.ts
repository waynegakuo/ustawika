import { Routes } from '@angular/router';

export const OPS_ADMIN_ROUTES: Routes = [
  {
    path: 'overview',
    loadComponent: () =>
      import('./ops-dashboard/ops-dashboard.component').then((m) => m.OpsDashboardComponent),
  },
  {
    path: 'requests/:id',
    loadComponent: () =>
      import('./ops-request-detail/ops-request-detail.component').then(
        (m) => m.OpsRequestDetailComponent,
      ),
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'overview',
  },
];
