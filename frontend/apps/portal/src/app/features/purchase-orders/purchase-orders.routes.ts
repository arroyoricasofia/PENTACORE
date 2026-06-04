import { Routes } from '@angular/router';
import { PurchaseOrdersPage } from './components/purchase-orders-page/purchase-orders-page';
import { PurchaseOrderConfirmPage } from './components/purchase-order-confirm-page/purchase-order-confirm-page';
import { PurchaseOrderDetailsPage } from './components/purchase-order-details-page/purchase-order-details-page';
import { CreatePurchaseOrderPage } from './components/create-purchase-order-page/create-purchase-order-page';

export const PURCHASE_ORDERS_ROUTES: Routes = [
  {
    path: '',
    component: PurchaseOrdersPage,
  },
  {
    path: 'create',
    component: CreatePurchaseOrderPage,
  },
  {
    path: ':id/details',
    component: PurchaseOrderDetailsPage,
  },
  {
    path: ':id/confirm',
    component: PurchaseOrderConfirmPage,
  },
];
