import { Routes } from '@angular/router';
import { OrdersListPage } from './orders-list-page/orders-list-page';
import { CreateQuotationPage } from '../create-quotation-page/create-quotation-page';

export const ORDER_ROUTES: Routes = [
  {
    path: '',
    component: OrdersListPage,
  },
  {
    path: 'create',
    component: CreateQuotationPage,
  },
  {
    path: ':order-id',
  },
];
