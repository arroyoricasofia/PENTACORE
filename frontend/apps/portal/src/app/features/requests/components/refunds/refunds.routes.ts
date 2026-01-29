import { Routes } from '@angular/router';
import { RefundsPage } from './refunds-page/refunds-page';
import { RequestDetailsPage } from '../shared/request-details-page/request-details-page';

export const REFUNDS_ROUTES: Routes = [
  {
    path: '',
    component: RefundsPage,
  },
  {
    path: ':request_id',
    component: RequestDetailsPage,
    data: { type: 'refunds' },
  },
];
