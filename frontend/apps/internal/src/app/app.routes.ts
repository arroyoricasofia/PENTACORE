import { Routes } from '@angular/router';
import { NotFound, ServerError } from '@pentacore/ui';
import { InternalLayout } from './layouts/internal-layout/internal-layout';

export const routes: Routes = [
  {
    path: '',
    component: InternalLayout,
    children: [
      {
        path: 'audit-logs',
        loadChildren: () =>
          import('./features/audit-logs/audit-logs.routes').then((m) => m.AUDIT_LOGS_ROUTES),
      },
      {
        path: 'dashboard',
        loadChildren: () =>
          import('./features/dashboard/dashboard.routes').then((m) => m.DASHBOARD_ROUTES),
      },
      {
        path: 'roles',
        loadChildren: () =>
          import('./features/roles/roles.routes').then((m) => m.ROLES_ROUTES),
      },
      {
        path: 'monitoring',
        loadChildren: () =>
          import('./features/monitoring/monitoring.routes').then((m) => m.MONITORING_ROUTES),
      },
      {
        path: 'maintenance',
        loadChildren: () =>
          import('./features/maintenance/maintenance.routes').then((m) => m.MAINTENANCE_ROUTES),
      },
      {
        path: 'database',
        loadChildren: () =>
          import('./features/database/database.routes').then((m) => m.DATABASE_ROUTES),
      },
      {
        path: 'system-settings',
        loadChildren: () =>
          import('./features/system/system.routes').then((m) => m.SYSTEM_ROUTES),
      },
      {
        path: 'accounts',
        loadComponent: () =>
          import('./shared/components/test-page/test-page').then((m) => m.TestPage),
      },
    ],
  },
  {
    path: 'login',
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },
  {
    path: 'error',
    children: [
      {
        path: '404',
        component: NotFound,
      },
      {
        path: '500',
        component: ServerError,
      },
    ],
  },
  {
    path: '**',
    redirectTo: '/error/404',
  },
];

