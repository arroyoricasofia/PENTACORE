import { Routes } from '@angular/router';
import { TestPage } from '../../shared/components/test-page/test-page';

export const routes: Routes = [
  {
    path: '',
    component: TestPage,
    children: [
      {
        path: '',
        redirectTo: 'profile',
      },
      {
        path: 'profile',
        //loadComponent
      },
      {
        path: 'e-wallet',
      },
      {
        path: 'e-wallet/cash-in',
      },
      {
        path: 'e-wallet/transactions',
      },
      {
        path: 'rewards',
      },
      {
        path: 'rewards/transactions',
      },
      {
        path: 'convert-to-e-wallet',
      },
      {
        path: 'orders',
      },
      {
        path: 'orders/:order_id',
      },
      {
        path: 'orders/:order_id/details',
      },
      {
        path: 'orders/:order_id/request-return',
      },
      {
        path: 'return/:return_id/details',
      },
      {
        path: 'return/:return_id/timeline',
      },
      {
        path: 'coupons',
      },
    ],
  },
];
