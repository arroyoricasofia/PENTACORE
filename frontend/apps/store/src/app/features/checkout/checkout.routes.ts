import { Routes } from '@angular/router';
import { CheckoutPage } from './components/checkout-page/checkout-page';
import { CheckoutCallbackPage } from './components/checkout-callback-page/checkout-callback-page';

export const CHECKOUT_ROUTES: Routes = [
  {
    path: '',
    component: CheckoutPage,
  },
  {
    path: 'callback',
    component: CheckoutCallbackPage,
  },
];
