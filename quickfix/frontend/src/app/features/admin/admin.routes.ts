import { Routes } from '@angular/router';

import { AdminLayoutComponent } from './admin-layout.component';

/** Administration. Phase 8 adds the dashboard, users, bookings, payments and disputes. */
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: AdminLayoutComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'verifications' },
      {
        path: 'verifications',
        title: 'Professional verification',
        loadComponent: () =>
          import('./verifications/verification-list.page').then((m) => m.VerificationListPage),
      },
      {
        path: 'verifications/:id',
        title: 'Review submission',
        loadComponent: () =>
          import('./verifications/verification-detail.page').then((m) => m.VerificationDetailPage),
      },
    ],
  },
];
