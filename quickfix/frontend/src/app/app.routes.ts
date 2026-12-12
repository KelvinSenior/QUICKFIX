import { Routes } from '@angular/router';

import { authGuard, roleGuard } from './core/auth/auth.guards';
import { AppShellComponent } from './core/layout/app-shell/app-shell.component';
import { AuthLayoutComponent } from './core/layout/auth-layout/auth-layout.component';

export const routes: Routes = [
  {
    path: 'auth',
    component: AuthLayoutComponent,
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },
  {
    path: '',
    component: AppShellComponent,
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage),
      },
      {
        path: 'search',
        title: 'Find a professional',
        loadComponent: () =>
          import('./features/discovery/search/search.page').then((m) => m.SearchPage),
      },
      {
        path: 'services/:id',
        loadComponent: () =>
          import('./features/discovery/offering/offering-detail.page').then((m) => m.OfferingDetailPage),
      },
      {
        path: 'pros/:slug',
        loadComponent: () =>
          import('./features/discovery/professional/professional.page').then((m) => m.ProfessionalPage),
      },
      {
        path: 'account',
        title: 'Account',
        canActivate: [authGuard],
        loadComponent: () => import('./features/account/account.page').then((m) => m.AccountPage),
      },
      {
        path: 'pro',
        canActivate: [roleGuard('professional')],
        loadChildren: () => import('./features/pro/pro.routes').then((m) => m.PRO_ROUTES),
      },
      {
        path: 'admin',
        canActivate: [roleGuard('admin')],
        loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
      },
      {
        path: '**',
        title: 'Page not found',
        loadComponent: () =>
          import('./features/not-found/not-found.page').then((m) => m.NotFoundPage),
      },
    ],
  },
];
