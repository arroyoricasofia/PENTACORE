import { Routes } from '@angular/router';
import { ExchangeDetailsPage } from './exchange-details-page/exchange-details-page';

export const EXCHANGE_ROUTES: Routes = [
  {
    path: ':exchange_id',
    component: ExchangeDetailsPage,
  },
];
