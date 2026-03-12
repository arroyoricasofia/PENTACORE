import { Routes } from '@angular/router';

export const ORDERS_ROUTES: Routes = [
  {
    path: '',
    loadChildren: () => import('./components/order/order.routes').then(m => m.ORDER_ROUTES),
  },
];
