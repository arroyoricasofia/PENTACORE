import { Routes } from '@angular/router';
import { RewardsPage } from './components/rewards-page/rewards-page';
import { RewardsTransactionsPage } from './components/rewards-transactions-page/rewards-transactions-page';

export const REWARDS_ROUTES: Routes = [
  {
    path: '',
    component: RewardsPage,
    children: [
      {
        path: 'transactions',
        component: RewardsTransactionsPage,
      },
    ],
  },
];
