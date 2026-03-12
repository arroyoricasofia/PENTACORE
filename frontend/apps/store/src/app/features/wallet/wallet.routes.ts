import { Routes } from '@angular/router';
import { WalletPage } from './components/wallet-page/wallet-page';
import { WalletTransactionsPage } from './components/wallet-transactions-page/wallet-transactions-page';

export const WALLET_ROUTES: Routes = [
  {
    path: '',
    component: WalletPage,
  },
  {
    path: 'transactions',
    component: WalletTransactionsPage,
  },
];
