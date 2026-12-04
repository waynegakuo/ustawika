import { Routes } from '@angular/router';

export const PROVIDER_ROUTES: Routes = [
  {
    path: 'requests',
    loadComponent: () =>
      import('./provider-dashboard/provider-dashboard.component').then(
        (m) => m.ProviderDashboardComponent,
      ),
  },
  {
    path: 'new',
    loadComponent: () =>
      import('./prior-auth-intake/prior-auth-intake.component').then(
        (m) => m.PriorAuthIntakeComponent,
      ),
  },
  {
    path: 'requests/:id',
    loadComponent: () =>
      import('./provider-request-detail/provider-request-detail.component').then(
        (m) => m.ProviderRequestDetailComponent,
      ),
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'requests',
  },
];
