import { Routes } from '@angular/router';
import { SystemAdministratorsPage } from './components/system-administrators-page/system-administrators-page';
import { SystemAdministratorDetailsPage } from './components/system-administrator-details-page/system-administrator-details-page';

export const SYSTEM_ADMINS_ROUTES: Routes = [
  {
    path: '',
    component: SystemAdministratorsPage,
  },
  {
    path: ':id',
    component: SystemAdministratorDetailsPage,
  },
];
