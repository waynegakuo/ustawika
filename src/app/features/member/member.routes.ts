import { Routes } from '@angular/router';

export const MEMBER_ROUTES: Routes = [
  {
    path: 'authorizations',
    loadComponent: () =>
      import('./member-tracker/member-tracker.component').then((m) => m.MemberTrackerComponent),
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'authorizations',
  },
];
