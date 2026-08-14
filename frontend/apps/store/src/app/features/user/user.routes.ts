import { Routes } from '@angular/router';
import { UserPage } from './components/user-page/user-page';
import {customerOnlyGuard} from '../../core/guards/customer-only.guard';

export const USER_ROUTES: Routes = [
  {
    path: '',
    component: UserPage,
  },
  {
    path: 'addresses',
    canActivate: [customerOnlyGuard],
    loadChildren: () =>
      import('../addresses/address.routes').then(m => m.ADDRESS_ROUTES),
  },
];
