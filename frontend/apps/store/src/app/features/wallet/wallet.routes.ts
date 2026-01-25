import { Routes } from '@angular/router';
import { WalletPage } from './components/wallet-page/wallet-page';
import { WalletCashInPage } from './components/wallet-cash-in-page/wallet-cash-in-page';
import { WalletTransactionsPage } from './components/wallet-transactions-page/wallet-transactions-page';

export const WALLET_ROUTES: Routes = [
  {
    path: 'e-wallet',
    component: WalletPage,
    children: [
      {
        path: 'cash-in',
        component: WalletCashInPage,
      },
      {
        path: 'transactions',
        component: WalletTransactionsPage,
      },
    ],
  },
];
