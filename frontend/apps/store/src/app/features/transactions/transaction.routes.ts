import { Routes } from '@angular/router';
import {TransactionsPage} from './components/transactions-page/transactions-page';
import {TransactionsDetailsPage} from './components/transactions-details-page/transactions-details-page';

export const TRANSACTION_ROUTES: Routes = [
  {
    path: '',
    component: TransactionsPage,
  },
  {
    path: ':id',
    component: TransactionsDetailsPage,
  },
];
