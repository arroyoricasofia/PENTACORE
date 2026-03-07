import { Routes } from '@angular/router';
import { RolesPage } from './components/roles-page/roles-page';
import { CreateRoles } from './components/create-roles/create-roles';
import { RolesContainer } from './components/roles-container/roles-container';

export const ROLES_ROUTES: Routes = [
  {
    path: '',
    component: RolesContainer,
    children: [
    {
      path: ':role-id',
      component: RolesPage,
    },
    {
      path: 'create',
      component: CreateRoles,
    },
  ]
  },
];
