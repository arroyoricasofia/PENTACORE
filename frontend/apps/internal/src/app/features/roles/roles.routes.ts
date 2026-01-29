import { Routes } from '@angular/router';
import { RolesPage } from './components/roles-page/roles-page';
import { CreateRoles } from './components/create-roles/create-roles';

export const ROLES_ROUTES: Routes = [
  {
    path: '',
  },
  {
    path: ':role-id',
    component: RolesPage,
  },
  {
    path: 'create',
    component: CreateRoles,
  },
];
