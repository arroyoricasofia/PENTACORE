import { Routes } from '@angular/router';
import {OrdersListPage} from './components/order/orders-list-page/orders-list-page';
import {CreateQuotationPage} from './components/create-quotation-page/create-quotation-page';
import {QuotationDetailsPage} from './components/order/quotation-details-page/quotation-details-page';
import {OrdersContainerPage} from './components/orders-container-page/orders-container-page';
import { OrdersAgentsPage } from './components/orders-agents-page/orders-agents-page';
import { DeliverySettingsPage } from "./components/delivery-settings-page/delivery-settings-page";
import {ShippingZoneDetailsPage} from './components/shipping-zone-details-page/shipping-zone-details-page';
import {CreateShippingZonePage} from './components/create-shipping-zone-page/create-shipping-zone-page';

export const ORDERS_ROUTES: Routes = [
  {
    path: 'create',
    component: CreateQuotationPage,
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'list',
  },
  {
    path: 'list',
    component: OrdersContainerPage,
    children: [
      {
        path: '',
        component: OrdersListPage,
      },
    ],
  },
  {
    path: 'agents',
    component: OrdersContainerPage,
    children: [
      {
        path: '',
        component: OrdersAgentsPage,
      },
    ],
  },
  {
    path: 'delivery-fees',
    component: OrdersContainerPage,
    children: [
      {
        path: '',
        component: DeliverySettingsPage,
      },
      {
        path: 'create',
        component: CreateShippingZonePage,
      },
      {
        path: ':id',
        component: ShippingZoneDetailsPage,
      },
    ],
  },
  {
    path: ':order-id',
    component: QuotationDetailsPage,
  },
];

