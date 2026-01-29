import { Routes } from '@angular/router';
import { AccountsPage } from './components/accounts-page/accounts-page';
import { CreateAccountsPage } from './components/create-accounts-page/create-accounts-page';
import { EditAccountsPage } from './components/edit-accounts-page/edit-accounts-page';

export const ACCOUNTS_ROUTES: Routes = [
  {
    path: '',
    component: AccountsPage,
  },
  {
    path: 'create',
    component: CreateAccountsPage,
  },
  {
    path: 'edit/:account_id',
    component: EditAccountsPage,
  },
];
