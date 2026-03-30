import { Routes } from '@angular/router';
import { ReleasingPage } from './components/releasing-page/releasing-page';
import { ReleasingDetailsPage } from './components/releasing-details-page/releasing-details-page';
import { PublicQueuePage } from './components/public-queue-page/public-queue-page';

export const RELEASING_ROUTES: Routes = [
  {
    path: '',
    component: ReleasingPage,
  },
  {
    path: ':order-id',
    component: ReleasingDetailsPage,
  },
  {
    path: 'public/:id',
    component: PublicQueuePage,
  },
];
