import { Routes } from '@angular/router';
import { LoginPage } from './features/auth/components/login-page/login-page';
import { NotFound, ServerError } from '@pentacore/ui';
import { InternalLayout } from './layouts/internal-layout/internal-layout';
import { AuditLogsPage } from './features/audit-logs/components/audit-logs-page/audit-logs-page';
import { MonitoringPage } from './features/monitoring/components/monitoring-page/monitoring-page';
import { MaintenancePage } from './features/maintenance/components/maintenance-page/maintenance-page';
import { DatabasePage } from './features/database/components/database-page/database-page';
import { SystemSettingsPage } from './features/system/components/system-settings-page/system-settings-page';
import { TestPage } from './shared/components/test-page/test-page';

export const routes: Routes = [
  {
    path: '',
    component: InternalLayout,
    children: [
      {
        path: 'audit-logs',
        component: AuditLogsPage,
      },
      {
        path: 'roles',
        loadChildren: () => import('./features/roles/roles.routes').then((m) => m.ROLES_ROUTES),
      },
      {
        path: 'monitoring',
        component: MonitoringPage,
      },
      {
        path: 'maintenance',
        component: MaintenancePage,
      },
      {
        path: 'database',
        component: DatabasePage,
      },
      {
        path: 'system-settings',
        component: SystemSettingsPage,
      },
      {
        path: 'accounts',
        component: TestPage,
      },
      {
        path: 'roles',
        component: TestPage,
      },
    ],
  },
  {
    path: '',
    children: [
      {
        path: 'login',
        component: LoginPage,
      },
    ],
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
