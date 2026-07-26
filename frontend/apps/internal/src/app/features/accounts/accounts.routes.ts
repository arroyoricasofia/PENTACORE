import { Routes } from '@angular/router';
import { AccountsPage } from './components/accounts-page/accounts-page';

export const ACCOUNTS_ROUTES: Routes = [
  {
    path: '',
    component: AccountsPage,
  },
  {
    path: 'edit/:account_id',
    loadComponent: () =>
      import('./components/edit-accounts-page/edit-accounts-page').then(
        m => m.EditAccountsPage
      ),
  },
];
