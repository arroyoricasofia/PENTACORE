import { Routes } from '@angular/router';
import { NotFound, ServerError } from '@pentacore/ui';
import { InternalLayout } from './layouts/internal-layout/internal-layout';
import {authGuard} from './core/guards/auth-guard';
import {authPagesGuard} from './core/guards/auth-pages-guard';

export const routes: Routes = [
  {
    path: '',
    loadChildren: () => import('./features/auth/auth.routes').then(m => m.AUTH_ROUTES),
    canActivate: [authPagesGuard]
  },
  {
    path: 'auth/verify-email',
    redirectTo: 'verify-email',
    pathMatch: 'full'
  },
  {
    path: '404',
    component: NotFound,
  },
  {
    path: '500',
    component: ServerError,
  },
  {
    path: '',
    component: InternalLayout,
    canActivate: [authGuard],
    children: [
      { path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard'
      },
      {
        path: 'audit-logs',
        loadChildren: () =>
          import('./features/audit-logs/audit-logs.routes').then(m => m.AUDIT_LOGS_ROUTES),
      },
      {
        path: 'dashboard',
        loadChildren: () =>
          import('./features/dashboard/dashboard.routes').then(m => m.DASHBOARD_ROUTES),
      },
      {
        path: 'roles',
        loadChildren: () => import('./features/roles/roles.routes').then(m => m.ROLES_ROUTES),
      },
      {
        path: 'monitoring',
        loadChildren: () =>
          import('./features/monitoring/monitoring.routes').then(m => m.MONITORING_ROUTES),
      },
      {
        path: 'maintenance',
        loadChildren: () =>
          import('./features/maintenance/maintenance.routes').then(m => m.MAINTENANCE_ROUTES),
      },
      {
        path: 'database',
        loadChildren: () =>
          import('./features/database/database.routes').then(m => m.DATABASE_ROUTES),
      },
      {
        path: 'system-settings',
        loadChildren: () => import('./features/system/system.routes').then(m => m.SYSTEM_ROUTES),
      },
      {
        path: 'accounts',
        loadChildren: () =>
          import('./features/accounts/accounts.routes').then(m => m.ACCOUNTS_ROUTES),
      },
      {
        path: 'administrators',
        loadChildren: () =>
          import('./features/administrators/admins.routes').then(m => m.SYSTEM_ADMINS_ROUTES),
      },
      {
        path: 'settings',
        loadChildren: () =>
          import('./features/settings/settings.routes').then(m => m.SETTINGS_ROUTES),
      },
      {
        path: '404',
        component: NotFound,
      },
    ],
  },
  {
    path: '**',
    redirectTo: '/404',
  },
];
