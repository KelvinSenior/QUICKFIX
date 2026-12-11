import { Routes } from '@angular/router';

import { unsavedChangesGuard } from '../../shared/forms/unsaved-changes.guard';
import { ProLayoutComponent } from './pro-layout/pro-layout.component';

export const PRO_ROUTES: Routes = [
  {
    path: '',
    component: ProLayoutComponent,
    children: [
      {
        path: '',
        title: 'Professional dashboard',
        loadComponent: () => import('./overview/pro-overview.page').then((m) => m.ProOverviewPage),
      },
      {
        path: 'profile',
        title: 'Your profile',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () => import('./profile/pro-profile.page').then((m) => m.ProProfilePage),
      },
      {
        path: 'services',
        title: 'Services and prices',
        loadComponent: () => import('./services/pro-services.page').then((m) => m.ProServicesPage),
      },
      {
        path: 'services/new',
        title: 'Add a service',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./services/offering-editor.page').then((m) => m.OfferingEditorPage),
      },
      {
        path: 'services/:id',
        title: 'Edit service',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./services/offering-editor.page').then((m) => m.OfferingEditorPage),
      },
      {
        path: 'areas',
        title: 'Service areas',
        loadComponent: () => import('./areas/pro-areas.page').then((m) => m.ProAreasPage),
      },
      {
        path: 'verification',
        title: 'Verification',
        loadComponent: () =>
          import('./verification/pro-verification.page').then((m) => m.ProVerificationPage),
      },
    ],
  },
];
