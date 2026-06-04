import { Routes } from '@angular/router';
import { PaymentOptionsPage } from './components/payment-options-page/payment-options-page';
import { PaymentAuthorizePage } from './components/payment-authorize-page/payment-authorize-page';

export const PAYMENT_ROUTES: Routes = [
  {
    path: '',
    component: PaymentOptionsPage,
  },
  {
    path: 'authorize/:id',
    component: PaymentAuthorizePage,
  },
];
