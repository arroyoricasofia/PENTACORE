import { Routes } from '@angular/router';
import { OrdersPage } from './components/orders-page/orders-page';
import { OrdersDetailsPage } from './components/orders-details-page/orders-details-page';
import { OrdersRequestReturnPage } from './components/orders-request-return-page/orders-request-return-page';

export const ORDERS_ROUTES: Routes = [
  {
    path: '',
    component: OrdersPage,
    children: [
      {
        path: ':order_id',
        children: [
          {
            path: 'details',
            component: OrdersDetailsPage,
          },
          {
            path: 'timeline',
            component: OrdersRequestReturnPage,
          },
        ],
      },
    ],
  },
];
