import { Routes } from '@angular/router';
import { OrdersDashboardPage } from './components/orders-dashboard-page/orders-dashboard-page';

export const ORDERS_ROUTES: Routes = [
  {
    path: '',
    component: OrdersDashboardPage,
  },
  {
    path: 'Order',
    loadChildren: () => import('./components/order/order.routes').then((m) => m.ORDER_ROUTES),
  },
];
