import { Routes } from '@angular/router';
import {OrdersListPage} from './components/order/orders-list-page/orders-list-page';
import {CreateQuotationPage} from './components/create-quotation-page/create-quotation-page';
import {QuotationDetailsPage} from './components/order/quotation-details-page/quotation-details-page';
import {OrdersContainerPage} from './components/orders-container-page/orders-container-page';
import {OrdersAgentsPage} from './components/orders-agents-page/orders-agents-page';

export const ORDERS_ROUTES: Routes = [
  {
    path: 'create',
    component: CreateQuotationPage,
  },
  {
    path: '',
    component: OrdersContainerPage,
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'list',
      },
      {
        path: 'list',
        component: OrdersListPage,
      },
      {
        path: 'agents',
        component: OrdersAgentsPage,
      },
    ],
  },
  {
    path: ':order-id',
    component: QuotationDetailsPage,
  },
];
