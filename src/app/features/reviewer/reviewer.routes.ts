import { Routes } from '@angular/router';

export const REVIEWER_ROUTES: Routes = [
  {
    path: 'queue',
    loadComponent: () =>
      import('./reviewer-queue/reviewer-queue.component').then((m) => m.ReviewerQueueComponent),
  },
  {
    path: 'requests/:id',
    loadComponent: () =>
      import('./reviewer-request-detail/reviewer-request-detail.component').then(
        (m) => m.ReviewerRequestDetailComponent,
      ),
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'queue',
  },
];
