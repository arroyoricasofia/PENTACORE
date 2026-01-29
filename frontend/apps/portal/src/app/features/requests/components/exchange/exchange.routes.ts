import { Routes } from '@angular/router';
import { RequestDetailsPage } from '../shared/request-details-page/request-details-page';
import { ExchangePage } from './exchange-page/exchange-page';

export const EXCHANGE_ROUTES: Routes = [
  {
    path: '',
    component: ExchangePage,
  },
  {
    path: ':request_id',
    component: RequestDetailsPage,
    data: { type: 'exchange' },
  },
];
