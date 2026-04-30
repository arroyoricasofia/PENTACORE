import { Routes } from '@angular/router';
import { OrdersDetailsPage } from './components/orders-details-page/orders-details-page';
import { OrdersRequestReturnPage } from './components/orders-request-return-page/orders-request-return-page';
import { OrdersPage } from './components/orders-page/orders-page';
import { OrdersTransactionHistoryPage } from './components/orders-transaction-history-page/orders-transaction-history-page';

export const ORDERS_ROUTES: Routes = [
  {
    path: '',
    component: OrdersPage,
  },
  {
    path: ':order_id/details',
    component: OrdersDetailsPage,
  },
  {
    path: ':order_id/request-return',
    component: OrdersRequestReturnPage,
  },
  {
    path: ':order_id/transaction-history',
    component: OrdersTransactionHistoryPage,
  },
];
