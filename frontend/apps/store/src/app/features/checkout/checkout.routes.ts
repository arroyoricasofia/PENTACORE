import { Routes } from '@angular/router';
import { CheckoutPage } from './components/checkout-page/checkout-page';
import { CheckoutConfirmPage } from './components/checkout-confirm-page/checkout-confirm-page';

export const CHECKOUT_ROUTES: Routes = [
  {
    path: '',
    component: CheckoutPage,
    children: [
      {
        path: 'confirmed/:order_id',
        component: CheckoutConfirmPage,
      },
    ],
  },
];
