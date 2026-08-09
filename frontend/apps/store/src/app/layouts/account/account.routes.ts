import { Routes } from '@angular/router';
import { AccountLayout } from './account-layout/account-layout';
import { customerOnlyGuard } from '../../core/guards/customer-only.guard';

export const ACCOUNT_ROUTES: Routes = [
  {
    path: '',
    component: AccountLayout,
    children: [
      {
        path: '',
        redirectTo: 'user',
        pathMatch: 'full',
      },
      {
        path: 'user',
        loadChildren: () => import('../../features/user/user.routes').then(m => m.USER_ROUTES),
      },
      // {
      //   path: 'payment',
      //   loadChildren: () =>
      //     import('../../features/payment/payment.routes').then(m => m.PAYMENT_ROUTES),
      // },
      // {
      //   path: 'payment-methods',
      //   redirectTo: 'payment',
      //   pathMatch: 'full',
      // },
      {
        path: 'coupons',
        loadChildren: () =>
          import('../../features/coupons/coupons.routes').then(m => m.COUPONS_ROUTES),
      },
      {
        path: 'orders',
        loadChildren: () =>
          import('../../features/orders/orders.routes').then(m => m.ORDERS_ROUTES),
      },
      {
        path: 'returns',
        loadChildren: () =>
          import('../../features/returns/returns.routes').then(m => m.RETURNS_ROUTES),
      },
      // {
      //   path: 'rewards',
      //   loadChildren: () =>
      //     import('../../features/rewards/rewards.routes').then(m => m.REWARDS_ROUTES),
      // },
      {
        path: 'wallet',
        canActivate: [customerOnlyGuard],
        loadChildren: () =>
          import('../../features/wallet/wallet.routes').then(m => m.WALLET_ROUTES),
      },
      {
        path: 'transactions',
        canActivate: [customerOnlyGuard],
        loadChildren: () =>
          import('../../features/transactions/transaction.routes').then(m => m.TRANSACTION_ROUTES),
      },
    ],
  },
];
