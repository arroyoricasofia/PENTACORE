import { Routes } from '@angular/router';
import { RequestsPage } from './components/requests-page/requests-page';
import { FeedbackDetailsPage } from './components/feedback/feedback-details-page/feedback-details-page';

export const REQUESTS_ROUTES: Routes = [
  {
    path: '',
    component: RequestsPage,
    children: [
      {
        path: '',
        redirectTo: 'refunds',
        pathMatch: 'full',
      },
      {
        path: 'refunds',
        loadChildren: () =>
          import('./components/refunds/refunds.routes').then((m) => m.REFUNDS_ROUTES),
      },
      {
        path: 'exchange',
        loadChildren: () =>
          import('./components/exchange/exchange.routes').then((m) => m.EXCHANGE_ROUTES),
      },
      {
        path: 'feedback',
        component: FeedbackDetailsPage,
        data: { type: 'feedback' },
      },
    ],
  },
];
