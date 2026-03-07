import { Routes } from '@angular/router';
import { RequestDetailsPage } from '../shared/request-details-page/request-details-page';

export const REFUNDS_ROUTES: Routes = [
  {
    path: ':request_id',
    component: RequestDetailsPage,
    data: { type: 'refunds' },
  },
];
