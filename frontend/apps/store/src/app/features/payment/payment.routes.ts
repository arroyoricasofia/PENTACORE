import { Routes } from '@angular/router';
import { PaymentOptionsPage } from './components/payment-options-page/payment-options-page';

export const PAYMENT_ROUTES: Routes = [
  {
    path: '',
    component: PaymentOptionsPage,
  },
];
